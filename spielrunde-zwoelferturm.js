/*
 * spielrunde-zwoelferturm.js – Das Brett von Zwölferturm.
 * ---------------------------------------------------------------------------
 * In der Mitte vier Türme, an denen alle bauen; darunter der eigene Vorrat
 * mit den vier Ablagen und die Hand. Die anderen stehen oben (oder rechts)
 * mit Vorrat und Ablagen. Die Regeln stehen in zwoelferturm-logik.js, der
 * Tisch darum herum in spielrunde-tisch.js.
 *
 * Gespielt wird mit Tippen (Karte, dann Ziel; ein zweiter Tipp auf die Karte
 * baut sie gleich ein) oder mit Ziehen.
 */
(() => {
  "use strict";

  const W = window.SpielrundeWerk;
  const { el } = W;
  const ART = "zt";
  const oben = (liste) => (liste.length ? liste[liste.length - 1] : null);

  function brett(U) {
    const L = window.ZwoelferturmLogik;
    let bild = null;
    let wahl = null;      // { art: "H"|"V"|"A", i, karte } – die Karte, die gewählt ist
    let abwurf = null;    // wo eine gezogene Karte losgelassen wurde
    let streifen = 3;     // so viele Karten schauen unter der obersten hervor
    const vorn = Math.max(0, U.sitz());

    const knoten = el("div", "zb");
    const gegner = el("div", "zb-gegner");
    const block = el("div", "zb-block");
    const mitte = el("div", "zb-reihe zb-mitte");
    const eigen = el("div", "zb-reihe zb-eigen");
    const handFeld = el("div", "zb-hand");
    block.append(mitte, U.satz, eigen, handFeld);
    knoten.append(gegner, block);

    // -- Die Mitte ----------------------------------------------------------------
    const stapelP = el("div", "zb-platz ist-stapel");
    const stapel = W.karte(ART, null);
    stapelP.append(stapel, el("small", "", "Stapel"));
    mitte.append(stapelP);
    const tuerme = [0, 1, 2, 3].map((t) => {
      const p = el("div", "zb-platz ist-turm");
      p.tabIndex = -1;
      p.setAttribute("role", "button");
      const k = W.karte(ART, null, "ist-leer");
      const unten = W.karte(ART, null, "ist-unten");
      const text = el("small");
      const wort = el("i", "", "braucht ");
      const zahl = el("b");
      text.append(wort, zahl);
      const stock = el("span", "zb-stock");
      const i = el("i");
      stock.append(i);
      p.append(unten, k, text, stock);
      mitte.append(p);
      return { p, k, unten, zahl, i, t };
    });

    // -- Mein Vorrat und meine Ablagen ------------------------------------------------
    const vorratP = el("div", "zb-platz ist-vorrat");
    const vorratUnten = W.karte(ART, null, "ist-unten");
    const vorrat = W.karte(ART, null);
    const vorratZahl = el("span", "zb-zahl");
    const vorratText = el("small", "", "Dein Vorrat");
    vorratP.append(vorratUnten, vorrat, vorratZahl, vorratText);
    vorratP.tabIndex = 0;
    vorratP.setAttribute("role", "button");
    eigen.append(vorratP);
    const ablagen = [0, 1, 2, 3].map((j) => {
      const p = el("div", "zb-platz ist-ablage");
      p.setAttribute("role", "button");
      p.tabIndex = -1;
      const leer = W.karte(ART, null, "ist-leer");
      const pack = el("div", "zb-pack");
      p.append(leer, pack);
      eigen.append(p);
      return { p, pack, leer, j, karten: [] };
    });

    // -- Die anderen ---------------------------------------------------------------------
    const felder = [];
    for (let s = 1; s < U.n; s += 1) {
      const sitz = (vorn + s) % U.n;
      const p = el("div", "tp zp");
      const obenZ = el("div", "tp-kopf");
      const kopf = el("span", "tp-bild");
      const name = el("span", "tp-name");
      const fahne = el("span", "tp-fahne");
      const summe = el("b", "tp-summe");
      obenZ.append(kopf, name, fahne, summe);
      const karten = el("div", "zp-karten");
      const v = W.karte(ART, null, "ist-mini ist-vorrat");
      const a = [0, 1, 2, 3].map(() => W.karte(ART, null, "ist-mini ist-leer"));
      karten.append(v, ...a);
      p.append(obenZ, karten);
      gegner.append(p);
      felder[sitz] = { p, kopf, name, fahne, summe, vorrat: v, ablagen: a };
    }
    felder[vorn] = { p: block, eigen: true };

    // -- Zeichnen ----------------------------------------------------------------------------
    const handKarten = new Map(); // u → Element
    const sortiert = (hand) => hand.map((k, i) => ({ k, i })).sort((a, b) => (a.k.w || 99) - (b.k.w || 99) || a.k.u - b.k.u);

    function turmZeichnen(t, liste) {
      const o = oben(liste);
      const T = tuerme[t];
      T.k.classList.toggle("ist-leer", !o);
      W.setze(T.k, o ? o.w : null, o ? o.als : 0);
      const u = liste[liste.length - 2];
      T.unten.hidden = !u;
      W.setze(T.unten, u ? u.w : null, u ? u.als : 0);
      T.zahl.textContent = String(liste.length + 1);
      T.i.style.setProperty("--voll", String(liste.length / L.HOCH));
      T.p.setAttribute("aria-label", `Turm ${t + 1}: braucht ${liste.length + 1}`);
    }
    function ablageZeichnen(j, liste) {
      const A = ablagen[j];
      const zeigeListe = liste.slice(-(streifen + 1));
      A.pack.replaceChildren();
      A.karten = zeigeListe.map((k, i) => {
        const e = W.karte(ART, k.w, i < zeigeListe.length - 1 ? "ist-streifen" : "ist-oberste");
        e.style.setProperty("--i", String(i));
        A.pack.append(e);
        return e;
      });
      A.leer.hidden = liste.length > 0;
      A.p.setAttribute("aria-label", liste.length ? `Ablage ${j + 1}: oben ${oben(liste).w || "Joker"}, ${liste.length} Karten` : `Ablage ${j + 1}: leer`);
    }
    function vorratZeichnen(liste) {
      const o = oben(liste);
      W.setze(vorrat, o ? o.w : null);
      vorrat.classList.toggle("ist-leer", !o);
      vorratUnten.hidden = liste.length < 2;
      vorratZahl.textContent = String(liste.length);
      vorratP.style.setProperty("--dick", String(Math.min(6, Math.ceil(liste.length / 4))));
    }
    // Die Hand: bekannte Karten rutschen an ihren neuen Platz. Gibt die neuen
    // zurück, damit sie vom Stapel herfliegen können.
    function handZeichnen(hand) {
      const offen = vorn === U.sitz();
      const vorher = new Map([...handKarten].map(([u, e]) => [u, e.getBoundingClientRect().left]));
      const da = new Set(hand.map((k) => k.u));
      handKarten.forEach((e, u) => { if (!da.has(u)) { e.remove(); handKarten.delete(u); } });
      const neue = [];
      // Was schon am richtigen Platz steht, bleibt unberührt: Eine Karte neu
      // einzuhängen, auf der gerade ein Finger liegt, nähme sie ihm weg.
      let platz = handFeld.firstElementChild;
      (offen ? sortiert(hand) : hand.map((k, i) => ({ k, i }))).forEach(({ k, i }) => {
        let e = handKarten.get(k.u);
        if (!e) {
          e = W.karte(ART, offen ? k.w : null, "ist-hand");
          e.tabIndex = 0;
          e.setAttribute("role", "button");
          if (offen) handVerbinden(e, k.u);
          handKarten.set(k.u, e);
          neue.push(e);
        }
        e.dataset.i = String(i);
        e.setAttribute("aria-label", offen ? (k.w ? `Handkarte ${k.w}` : "Handkarte Joker") : "Verdeckte Handkarte");
        if (e === platz) platz = platz.nextElementSibling; else handFeld.insertBefore(e, platz);
      });
      if (!W.ruhig()) {
        handKarten.forEach((e, u) => {
          if (!vorher.has(u)) return;
          const dx = vorher.get(u) - e.getBoundingClientRect().left;
          if (Math.abs(dx) > 1) e.animate?.([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.2,0.8,0.3,1)" });
        });
      }
      return neue;
    }
    function gegnerZeichnen(sitz, s) {
      const f = felder[sitz];
      const v = oben(s.vorrat[sitz]);
      W.setze(f.vorrat, v ? v.w : null);
      f.vorrat.classList.toggle("ist-leer", !v);
      f.summe.textContent = String(s.vorrat[sitz].length);
      s.ablagen[sitz].forEach((liste, j) => {
        const o = oben(liste);
        W.setze(f.ablagen[j], o ? o.w : null);
        f.ablagen[j].classList.toggle("ist-leer", !o);
      });
    }
    function zeichne(s, ohneHand = false) {
      bild = s;
      s.tuerme.forEach((liste, t) => turmZeichnen(t, liste));
      for (let i = 0; i < U.n; i += 1) if (i !== vorn) gegnerZeichnen(i, s);
      s.ablagen[vorn].forEach((liste, j) => ablageZeichnen(j, liste));
      vorratZeichnen(s.vorrat[vorn]);
      stapel.classList.toggle("ist-duenn", s.stapel.length < 20);
      if (!ohneHand) handZeichnen(s.hand[vorn]);
    }

    // -- Was geht ---------------------------------------------------------------------------------
    // Gefragt wird der Stand, nicht das Bild: Das hinkt nach, solange Karten
    // fliegen. Eine Handkarte ist darum ihre Nummer u (ihr Platz in der Hand
    // verschiebt sich), und von Vorrat und Ablagen gilt nur, was man sieht.
    const meine = () => {
      const s = U.stand();
      return U.sitz() >= 0 && bild && s ? { hand: s.hand[vorn], vorrat: s.vorrat[vorn], ablagen: s.ablagen[vorn] } : null;
    };
    const karteVon = (q) => {
      const m = meine();
      if (!m || !q) return null;
      if (q.art === "H") return m.hand.find((k) => k.u === q.u) || null;
      const k = oben(q.art === "V" ? m.vorrat : m.ablagen[q.i]);
      const zuSehen = oben(q.art === "V" ? bild.vorrat[vorn] : bild.ablagen[vorn][q.i]);
      return k && k.u === zuSehen?.u && (q.u === undefined || q.u === k.u) ? k : null;
    };
    const turmZiele = (k) => (k ? [0, 1, 2, 3].filter((t) => L.passt(U.stand(), k, t)) : []);

    function lage() {
      const s = bild;
      if (!s) return;
      const mein = U.amZug();
      if (!mein) wahl = null;
      if (wahl && !karteVon(wahl)) wahl = null;
      const ziele = wahl ? turmZiele(karteVon(wahl)) : [];
      tuerme.forEach((T, t) => { T.p.classList.toggle("ist-ziel", ziele.includes(t)); T.p.tabIndex = ziele.includes(t) ? 0 : -1; });
      ablagen.forEach((A, j) => {
        A.p.classList.toggle("ist-ziel", wahl?.art === "H");
        A.p.classList.toggle("ist-gewaehlt", wahl?.art === "A" && wahl.i === j);
        A.p.tabIndex = mein ? 0 : -1;
      });
      vorratP.classList.toggle("ist-gewaehlt", wahl?.art === "V");
      vorratP.classList.toggle("geht", mein && !wahl && turmZiele(oben(s.vorrat[vorn])).length > 0);
      const neuling = U.anfaenger();
      handKarten.forEach((e, u) => {
        e.classList.toggle("ist-gewaehlt", wahl?.art === "H" && wahl.u === u);
        const k = s.hand[vorn].find((x) => x.u === u);
        e.classList.toggle("geht", Boolean(mein && neuling && !wahl && k && turmZiele(k).length));
      });
      handFeld.classList.toggle("bin-dran", mein);
      const ich = U.person(vorn);
      vorratText.textContent = !ich.ich ? ich.name : knoten.classList.contains("ist-eng") ? "Vorrat" : "Dein Vorrat";
      for (let sitz = 0; sitz < U.n; sitz += 1) {
        if (sitz === vorn) continue;
        const f = felder[sitz];
        const p = U.person(sitz);
        if (f.name.textContent !== p.name) f.name.textContent = p.name;
        const kopfFuer = `${p.k}|${p.name}|${p.ersetzt}`;
        if (f.kopfFuer !== kopfFuer) { f.kopfFuer = kopfFuer; f.kopf.replaceChildren(W.kopf(p.ersetzt ? "bot1" : p.k, p.name)); }
        f.p.classList.toggle("ist-dran", s.am === sitz);
        f.p.classList.toggle("ist-fort", !p.online);
        f.fahne.textContent = !p.online && !p.ersetzt ? "weg" : "";
      }
    }

    function satz() {
      const s = bild;
      if (!s) return "";
      if (s.ende) return "Die Partie ist zu Ende";
      if (!U.amZug()) return "";
      if (wahl) {
        const geht = turmZiele(karteVon(wahl)).length;
        if (wahl.art === "H") return geht ? "Auf einen Turm – oder ablegen und fertig" : "Ablegen? Dann ist dein Zug fertig";
        return geht ? "Auf welchen Turm?" : "Passt gerade auf keinen Turm";
      }
      if (turmZiele(oben(s.vorrat[vorn])).length) return "Dein Vorrat passt auf einen Turm";
      return "Du bist dran: baue – und leg dann ab";
    }

    // -- Die Züge auf dem Bild -----------------------------------------------------------------------
    const mittig = (o, b) => o && { x: o.x + o.b / 2 - b / 2, y: o.y + o.h / 2 - b * 0.7, b, h: b * 1.4 };

    async function zeige(neu, schritt, tempo = 1) {
      const alt = bild;
      const l = schritt?.letzter;
      const ab = abwurf;
      abwurf = null;
      if (!alt || !l || neu.nr <= alt.nr) { zeichne(neu); return; }
      const bin = l.sitz === vorn;
      const meiner = l.sitz === U.sitz();
      const ms = (x) => x * tempo * (meiner ? 0.72 : 1);
      const f = felder[l.sitz];
      const b = ortBreite();
      // Die Wahl bleibt, auch wenn bei den anderen noch Karten fliegen.
      if (wahl?.u === l.karte.u) wahl = null;

      // Woher die Karte kommt.
      let von = null;
      let wVon = l.karte.w;
      if (bin) {
        if (l.art === "V") von = W.ort(vorrat);
        else if (l.art === "A") von = W.ort(oben(ablagen[l.von].karten));
        else { const e = handKarten.get(l.karte.u); von = W.ort(e); if (e && vorn !== U.sitz()) wVon = null; if (e) e.style.visibility = "hidden"; }
        if (ab && meiner) von = ab;
      } else if (l.art === "V") von = W.ort(f.vorrat);
      else if (l.art === "A") von = W.ort(f.ablagen[l.von]);
      else { von = mittig(W.ort(f.kopf), f.vorrat.offsetWidth || 24); wVon = null; }

      if (l.art === "E") {
        bild = neu;
        if (bin) ablageZeichnen(l.j, neu.ablagen[vorn][l.j]); else gegnerZeichnen(l.sitz, neu);
        const ziel = bin ? oben(ablagen[l.j].karten) : f.ablagen[l.j];
        await W.flug(ART, von, W.ort(ziel), { wVon, wZu: l.karte.w, ziel, dauer: ms(360) });
        if (bin) await handNeu(neu, tempo);
        zeichne(neu);
        return;
      }

      // Auf den Turm. Darunter zeigt sich schon, was danach da liegt.
      bild = neu;
      if (bin) {
        if (l.art === "V") { vorratZeichnen(neu.vorrat[vorn]); if (neu.vorrat[vorn].length) { const { u, w } = oben(neu.vorrat[vorn]); W.setze(vorrat, null); W.warte(ms(120)).then(() => { if (oben(bild.vorrat[vorn])?.u === u) W.drehe(vorrat, w, { dauer: ms(260), still: true }); }); } }
        if (l.art === "A") ablageZeichnen(l.von, neu.ablagen[vorn][l.von]);
      } else gegnerZeichnen(l.sitz, neu);
      const T = tuerme[l.turm];
      const zielOrt = W.ort(T.k);
      const davor = alt.tuerme[l.turm];
      const danach = [...davor, { ...l.karte, als: l.stock }];
      turmZeichnen(l.turm, danach);
      // Solange die Karte fliegt, liegt da noch die alte.
      const letzte = oben(davor);
      T.unten.hidden = !letzte;
      if (letzte) W.setze(T.unten, letzte.w, letzte.als);
      await W.flug(ART, von && von.b < 12 ? mittig(von, 24) : von, zielOrt, { wVon, wZu: l.karte.w, als: l.stock, ziel: T.k, dauer: ms(Math.min(460, 330 + b * 0.4)) });
      if (l.voll) await turmFertig(T, tempo);
      turmZeichnen(l.turm, neu.tuerme[l.turm]);
      if (bin) {
        if (l.fuenf) await handNeu(neu, tempo); else handZeichnen(neu.hand[vorn]);
      }
      zeichne(neu);
      if (neu.ende) return;
      if (l.art === "V" && neu.vorrat[l.sitz].length === 1 && alt.vorrat[l.sitz].length === 2 && !meiner) W.meldung(`${U.person(l.sitz).name} hat nur noch eine Karte im Vorrat`);
    }
    const ortBreite = () => stapel.offsetWidth || 60;

    async function handNeu(neu, tempo) {
      const neue = handZeichnen(neu.hand[vorn]);
      if (W.ruhig() || !neue.length) return;
      const von = W.ort(stapel);
      const offen = vorn === U.sitz();
      await Promise.all(neue.map((e, i) => W.flug(ART, von, W.ort(e), { wVon: null, wZu: offen ? W.wertVon(e) : null, ziel: e, dauer: 340 * tempo, nach: i * 65 * tempo, laut: i < 3 })));
    }

    async function turmFertig(T, tempo) {
      W.ton("turm");
      if (W.ruhig()) return;
      T.p.classList.add("ist-fertig");
      await W.warte(620 * Math.max(0.5, tempo));
      const o = W.ort(T.k);
      const ziel = W.ort(stapel);
      const w = W.wertVon(T.k);
      T.p.classList.remove("ist-fertig");
      T.k.classList.add("ist-leer");
      W.setze(T.k, null);
      T.unten.hidden = true;
      const reihe = [w, 11, 10, 9].map((x, i) => W.flug(ART, o, ziel, { wVon: x, wZu: null, als: 12, dauer: 420 * tempo, nach: i * 55 * tempo, laut: i === 0, bogen: 1.5 }));
      await Promise.all(reihe);
    }

    async function austeilen() {
      if (W.ruhig() || !knoten.animate) return;
      const von = W.ort(stapel);
      if (!von) return;
      const alle = [];
      const gib = (e, nach) => {
        const o = W.ort(e);
        if (!o) return;
        const a = e.animate([
          { transform: `translate(${von.x - o.x}px,${von.y - o.y}px) scale(${Math.min(2.4, von.b / o.b)})`, opacity: 0 },
          { opacity: 1, offset: 0.3 },
          { transform: "none", opacity: 1 },
        ], { duration: 400, delay: nach, easing: "cubic-bezier(0.2,0.75,0.25,1)", fill: "backwards" });
        alle.push(new Promise((r) => { a.onfinish = r; a.oncancel = r; }));
      };
      gib(vorrat, 0);
      felder.forEach((f, i) => { if (f.vorrat) gib(f.vorrat, 60 + i * 50); });
      [...handFeld.children].forEach((e, i) => gib(e, 260 + i * 80));
      W.ton("karte");
      [260, 420, 580].forEach((t) => window.setTimeout(() => W.ton("karte", 0.6), t));
      await Promise.race([Promise.all(alle), W.warte(1500)]);
    }

    // -- Spielen ------------------------------------------------------------------------------------------
    function zittern(k) {
      W.ton("nein");
      if (!W.ruhig()) k?.animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 200 });
    }
    const neuLage = () => { lage(); const t = satz(); if (t) U.satz.textContent = t; };
    // Der Platz in der Hand zählt erst im Augenblick des Zugs.
    function spiele(q, zug) {
      const k = karteVon(q);
      const i = k && q.art === "H" ? meine().hand.indexOf(k) : q.i;
      const ok = Boolean(k) && U.schicke(zug(i));
      if (ok) { wahl = null; lage(); }
      return ok;
    }
    const aufTurm = (q, t) => spiele(q, (i) => (q.art === "V" ? `V${t}` : `${q.art}${i}${t}`));
    const ablegen = (q, j) => spiele(q, (i) => `E${i}${j}`);

    function tippKarte(q, e) {
      if (U.zurueckHolen() || !U.amZug()) return;
      const k = karteVon(q);
      if (!k) return;
      const ziele = turmZiele(k);
      if (wahl && wahl.u === k.u && wahl.art === q.art) {
        // Der zweite Tipp baut ein. Beim Joker ist nicht klar, wohin.
        if (ziele.length && k.w !== 0) { aufTurm(q, ziele[0]); return; }
        wahl = null;
        neuLage();
        return;
      }
      if (q.art !== "H" && !ziele.length) { if (wahl) { wahl = null; neuLage(); } zittern(e); U.satz.textContent = "Passt gerade auf keinen Turm"; return; }
      wahl = { ...q, u: k.u };
      W.ton("nehmen");
      neuLage();
    }
    function tippTurm(t) {
      if (U.zurueckHolen() || !U.amZug()) return;
      if (!wahl) { zittern(tuerme[t].p); U.satz.textContent = "Wähle zuerst eine deiner Karten"; return; }
      if (turmZiele(karteVon(wahl)).includes(t)) aufTurm(wahl, t);
      else { zittern(tuerme[t].p); U.satz.textContent = `Dieser Turm braucht eine ${L.braucht(U.stand(), t)}`; }
    }
    function tippAblage(j) {
      if (U.zurueckHolen() || !U.amZug()) return;
      if (wahl?.art === "H") { ablegen(wahl, j); return; }
      if (meine().ablagen[j].length) tippKarte({ art: "A", i: j }, ablagen[j].p);
      else { zittern(ablagen[j].p); U.satz.textContent = "Wähle zuerst eine Karte aus der Hand"; }
    }
    const zielListe = (q) => {
      const k = karteVon(q);
      return [...turmZiele(k).map((t) => tuerme[t].p), ...(q.art === "H" ? ablagen.map((a) => a.p) : [])];
    };
    const loslassen = (q, ziel, o) => {
      abwurf = o;
      const t = tuerme.findIndex((x) => x.p === ziel);
      const ok = t >= 0 ? aufTurm(q, t) : ablegen(q, ablagen.findIndex((x) => x.p === ziel));
      if (!ok) abwurf = null;
      return ok;
    };
    function zieh(e, quelle, tipp, bildVon = null) {
      let q = null;
      W.ziehbar(e, {
        darf: () => U.amZug() && Boolean(karteVon(quelle())),
        nimm: () => {
          q = quelle();
          const k = karteVon(q);
          if (!k || (q.art !== "H" && !turmZiele(k).length)) return null;
          q = { ...q, u: k.u };
          wahl = q;
          neuLage();
          return { art: ART, w: k.w };
        },
        von: bildVon,
        ueber: (x, y) => W.trifft(zielListe(q), x, y, 18),
        los: (ziel, o) => loslassen(q, ziel, o),
        tipp,
        zurueck: () => { wahl = null; neuLage(); },
      });
    }
    function handVerbinden(e, u) {
      const quelle = () => ({ art: "H", u });
      zieh(e, quelle, () => tippKarte(quelle(), e));
    }
    zieh(vorratP, () => ({ art: "V", i: 0 }), () => tippKarte({ art: "V", i: 0 }, vorratP), () => vorrat);
    ablagen.forEach((A, j) => zieh(A.p, () => ({ art: "A", i: j }), () => tippAblage(j), () => oben(A.karten)));
    tuerme.forEach((T, t) => W.ziehbar(T.p, { darf: () => false, nimm: () => null, ueber: () => null, los: () => false, tipp: () => tippTurm(t) }));

    // -- Die Grössen ------------------------------------------------------------------------------------------
    function masse() {
      const B = knoten.clientWidth;
      const H = knoten.clientHeight;
      if (!B || !H) return;
      const g = U.n - 1;
      const quer = B > H * 1.12;
      const gross = B >= 900 && H >= 540;
      knoten.classList.toggle("ist-gross", gross);
      const mini = (breite, hoehe) => {
        let gut = { m: 0, c: 1 };
        for (let c = 1; c <= Math.min(g, quer ? 3 : 4); c += 1) {
          const r = Math.ceil(g / c);
          const m = Math.min((breite / c - 8 - (gross ? 31 : 27)) / 5.25, (hoehe / r - 7 - 12 - 20 - 3 - (gross ? 9 : 0)) / 1.75, gross ? 54 : quer ? 44 : 36);
          if (m > gut.m + 0.01) gut = { m, c, platz: breite / c - 8 };
        }
        return gut;
      };
      // Höhe des Blocks: drei Reihen, die Streifen der Ablagen, Beschriftungen.
      const hoehe = (k, st) => 4.2 * k + st * 0.25 * k + 26 + 30 + 18 + 22;
      const kMax = Math.min(132, (quer ? B * 0.56 : B) / 5 - 9);
      const mWunsch = quer ? 34 : 24;
      let gut = null;
      for (let k = kMax; k >= 34; k -= 1) {
        for (const st of [3, 2, 1]) {
          const h = hoehe(k, st);
          if (h > H) continue;
          const rest = quer ? mini(B - 5 * k - 62, H - 8) : mini(B - 12, H - h - 8);
          if (rest.m < 9) continue;
          const u = 1.25 * (k / kMax) + Math.min(1, rest.m / mWunsch) + st * 0.045 - (rest.m < 14 ? 0.5 : 0) - (k < 48 ? 0.5 : 0);
          if (!gut || u > gut.u) gut = { u, k, st, ...rest };
        }
      }
      if (!gut) gut = { k: Math.max(32, Math.min(kMax, (H - 150) / 5)), st: 1, m: 10, c: Math.min(3, g) };
      streifen = gut.st;
      knoten.classList.toggle("ist-quer", quer);
      knoten.classList.toggle("ist-eng", gut.k < 58);
      const breit = Math.floor(Math.min(gut.platz || 100, Math.max(gut.m * 5.25 + (gross ? 30 : 26), gross ? 190 : 126)));
      knoten.classList.toggle("ist-schmal", breit < 118);
      knoten.style.setProperty("--tp", `${breit}px`);
      knoten.style.setProperty("--k", `${Math.floor(gut.k)}px`);
      knoten.style.setProperty("--m", `${Math.floor(gut.m * 2) / 2}px`);
      knoten.style.setProperty("--spalten", String(gut.c || 1));
      knoten.style.setProperty("--streifen", String(gut.st));
      if (bild) bild.ablagen[vorn].forEach((liste, j) => ablageZeichnen(j, liste));
    }

    function tafel() {
      const s = U.stand();
      const t = el("div", "ts-tafel");
      L.plaetze(s).forEach((p) => {
        const wer = U.person(p.sitz);
        const z = el("div", `ts-zeile${wer.ich ? " bin-ich" : ""}${s.ende && p.platz === 1 ? " ist-erste" : ""}`);
        const balken = el("span", "ts-hoehe");
        const b = el("i");
        b.style.setProperty("--anteil", String(Math.max(0.02, (s.gross - p.punkte) / s.gross)));
        balken.append(b);
        z.append(el("span", "ts-platz", `${p.platz}.`), W.kopf(wer.k, wer.name), el("span", "ts-name", wer.ich ? "Du" : wer.name),
          el("span", "ts-neu", p.punkte ? "noch" : ""), el("b", "ts-total", p.punkte ? p.punkte : "fertig"), balken);
        t.append(z);
      });
      return t;
    }

    return {
      knoten, zeige, lage, satz, masse, tafel, austeilen,
      unter: () => (bild ? `Noch ${bild.vorrat[vorn].length} ${bild.vorrat[vorn].length === 1 ? "Karte" : "Karten"} im Vorrat` : ""),
      ortVon: (sitz) => (sitz === vorn ? vorratP : felder[sitz]?.p),
      weg: () => {},
      innen: { tuerme, ablagen, vorrat: vorratP, hand: handKarten, felder, wahl: () => wahl },
    };
  }

  function anleitung() {
    const karten = (...k) => { const r = el("div", "sr-kartenreihe"); k.forEach(([w, als]) => { const e = W.karte(ART, w); if (als) W.setze(e, w, als); r.append(e); }); return r; };
    const teil = (titel, ...rest) => { const t = el("section"); t.append(el("h3", "", titel), ...rest.map((x) => (typeof x === "string" ? el("p", "", x) : x))); return t; };
    return [
      teil("Ziel", "In der Mitte stehen vier Türme, an denen alle gemeinsam von 1 bis 12 bauen. Wer seinen eigenen Vorrat zuerst los ist, gewinnt."),
      teil("Dein Zug", "Leg so viele Karten auf die Türme, wie du willst und kannst: aus der Hand, vom Vorrat oder die oberste Karte einer deiner vier Ablagen. Ein Turm braucht immer die nächsthöhere Zahl.", karten([1], [2], [3], [0, 4])),
      teil("Joker", "Der Lift hält auf jedem Stock: Er steht für jede Zahl.", karten([0])),
      teil("Hand leer", "Sind alle fünf Handkarten verbaut, ziehst du sofort fünf neue und spielst weiter."),
      teil("Zug beenden", "Leg eine Handkarte auf eine deiner Ablagen. Danach wird die Hand auf fünf ergänzt, und die nächste Person ist dran.", "Gleiche oder absteigende Zahlen aufeinander halten die Ablagen brauchbar."),
      teil("Fertige Türme", "Ein Turm mit zwölf Karten kommt weg, an seiner Stelle beginnt ein neuer."),
    ];
  }

  window.SpielrundeZwoelferturm = { brett, anleitung };
})();
