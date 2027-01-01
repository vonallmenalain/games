/*
 * spielrunde-tiefstapler.js – Das Brett von Tiefstapler.
 * ---------------------------------------------------------------------------
 * Oben (oder rechts) die anderen mit ihren zwölf kleinen Karten, in der Mitte
 * Stapel, gezogene Karte und Ablage, unten die eigenen zwölf. Die Regeln
 * stehen in tiefstapler-logik.js, der Tisch darum herum in
 * spielrunde-tisch.js.
 *
 * Gespielt wird mit Tippen (erst Stapel oder Ablage, dann eine eigene Karte)
 * oder mit Ziehen.
 */
(() => {
  "use strict";

  const W = window.SpielrundeWerk;
  const { el } = W;
  const SP = 4;
  const ART = "ts";

  function brett(U) {
    const L = window.TiefstaplerLogik;
    let bild = null;        // der Stand, der gerade zu sehen ist
    let abwurf = null;      // wo eine gezogene Karte losgelassen wurde
    let modus = "";         // "ablage": Ablage genommen, "weg": gezogene weglegen
    let vorgemerkt = false; // auf die Ablage getippt, als dort noch eine Karte flog
    const knoten = el("div", "tb");
    const gegner = el("div", "tb-gegner");
    const mitte = el("div", "tb-mitte");
    const ich = el("div", "tb-ich");
    knoten.append(gegner, mitte, U.satz, ich);

    // Die Mitte
    const platz = (klasse, name) => {
      const p = el("div", `tb-stelle ${klasse}`);
      const k = W.karte(ART, null);
      p.append(k, el("small", "", name));
      mitte.append(p);
      return { p, k, name: p.lastChild };
    };
    const stapel = platz("ist-stapel", "Stapel");
    const hand = platz("ist-hand", "");
    const ablage = platz("ist-ablage", "Ablage");
    stapel.p.tabIndex = 0; ablage.p.tabIndex = 0;
    stapel.p.setAttribute("role", "button"); ablage.p.setAttribute("role", "button");
    stapel.p.setAttribute("aria-label", "Vom Stapel ziehen");
    // Was unter der obersten Karte der Ablage liegt: sieht man, wenn sie weg ist.
    const ablageUnten = W.karte(ART, null, "ist-unten");
    ablage.p.prepend(ablageUnten);

    // Die Personen: ich unten (wer zuschaut, sieht den ersten Platz gross).
    const vorn = () => Math.max(0, U.sitz());
    const reihe = Array.from({ length: U.n }, (_, i) => (vorn() + i) % U.n);
    const felder = [];
    reihe.forEach((sitz, stelle) => {
      const gross = stelle === 0;
      const p = el("div", gross ? "tb-eigen" : "tp");
      const oben = el("div", "tp-kopf");
      const name = el("span", "tp-name");
      const fahne = el("span", "tp-fahne");
      const summe = el("b", "tp-summe");
      const kopf = el("span", "tp-bild");
      oben.append(kopf, name, fahne, summe);
      const karten = el("div", "tp-karten");
      const zellen = Array.from({ length: 12 }, (_, i) => {
        const z = W.karte(ART, null, gross ? "" : "ist-mini");
        z.dataset.i = String(i);
        karten.append(z);
        return z;
      });
      p.append(oben, karten);
      (gross ? ich : gegner).append(p);
      felder[sitz] = { p, kopf, name, fahne, summe, zellen, gross, karten };
    });

    // -- Zeichnen ----------------------------------------------------------------
    const spitze = (s) => s.ablage[s.ablage.length - 1];
    function zelleSetzen(z, k) {
      z.classList.toggle("ist-weg", k.weg);
      W.setze(z, k.weg ? null : k.offen ? k.w : null);
    }
    function zeichne(s) {
      bild = s;
      s.karten.forEach((r, sitz) => {
        r.forEach((k, i) => zelleSetzen(felder[sitz].zellen[i], k));
        felder[sitz].summe.textContent = W.zahlText(L.summe(r));
      });
      mitteZeichnen(s);
    }
    function mitteZeichnen(s) {
      const a = s.ablage;
      W.setze(ablage.k, a.length ? spitze(s) : null);
      ablage.k.classList.toggle("ist-leer", !a.length);
      W.setze(ablageUnten, a.length > 1 ? a[a.length - 2] : null);
      ablageUnten.hidden = a.length < 2;
      stapel.p.classList.toggle("ist-duenn", s.stapel.length < 12);
      const hat = s.hand !== null && s.hand !== undefined;
      hand.p.classList.toggle("hat", hat);
      if (hat) W.setze(hand.k, s.hand);
      if (!hat || !U.amZug()) modus = modus === "weg" ? "" : modus;
      if (hat && modus === "ablage") modus = "";
      modusZeigen();
    }
    function modusZeigen() {
      knoten.dataset.modus = modus;
      const hat = bild?.hand !== null && bild?.hand !== undefined;
      const weg = modus === "weg" && hat;
      ablage.k.classList.toggle("ist-gewaehlt", modus === "ablage" || weg);
      // Zum Ablegen bestimmt: Die gezogene liegt schon drauf, zurück geht noch.
      if (weg !== hand.p.classList.contains("liegt-ab")) {
        hand.p.classList.toggle("liegt-ab", weg);
        if (weg) { W.setze(ablageUnten, spitze(bild)); ablageUnten.hidden = false; W.setze(ablage.k, bild.hand); } else if (bild) { W.setze(ablage.k, spitze(bild)); ablageUnten.hidden = bild.ablage.length < 2; if (!ablageUnten.hidden) W.setze(ablageUnten, bild.ablage[bild.ablage.length - 2]); }
      }
      hand.name.textContent = hat && modus !== "weg" ? "Gezogen" : "";
    }

    // Ist zu sehen, was gilt? Solange die Karten der anderen fliegen, nicht:
    // Dann liegt auf der Ablage gleich eine andere Karte als im Bild.
    const aktuell = () => Boolean(bild && bild.nr === U.stand()?.nr);
    // Zu Beginn decken alle zugleich auf: Da stört nicht, was bei anderen läuft.
    const amZug = () => U.amZug() && (aktuell() || (bild?.phase === "aufdecken" && U.stand().phase === "aufdecken"));
    // Wer dran ist, wer fehlt, was man antippen kann.
    function lage() {
      const s = bild;
      if (!s) return;
      const wer = L.dran(s);
      const mein = amZug();
      if (vorgemerkt && (mein || !U.amZug())) {
        if (mein && s.phase === "zug" && s.hand === null && !modus) { modus = "ablage"; modusZeigen(); }
        vorgemerkt = false;
      }
      felder.forEach((f, sitz) => {
        const p = U.person(sitz);
        if (f.name.textContent !== p.name) { f.name.textContent = p.ich ? "Du" : p.name; }
        const kopfFuer = `${p.k}|${p.name}|${p.ersetzt}`;
        if (f.kopfFuer !== kopfFuer) { f.kopfFuer = kopfFuer; f.kopf.replaceChildren(W.kopf(p.ersetzt ? "bot1" : p.k, p.name)); }
        f.p.classList.toggle("ist-dran", wer.includes(sitz) && s.phase !== "runde");
        f.p.classList.toggle("ist-fort", !p.online);
        f.p.classList.toggle("ist-schluss", s.schluss === sitz && s.phase === "zug");
        f.fahne.textContent = s.schluss === sitz && s.phase === "zug" ? "fertig" : !p.online && !p.ersetzt ? "weg" : "";
      });
      const ziehen = mein && s.phase === "zug" && s.hand === null;
      stapel.p.classList.toggle("geht", ziehen);
      ablage.p.classList.toggle("geht", mein && s.phase === "zug");
      const meine = U.sitz() >= 0 ? s.karten[U.sitz()] : null;
      if (meine) {
        felder[U.sitz()].zellen.forEach((z, i) => {
          const k = meine[i];
          const geht = mein && !k.weg && (s.phase === "aufdecken" ? !k.offen : s.hand !== null ? (modus !== "weg" || !k.offen) : modus === "ablage");
          z.classList.toggle("geht", geht);
          if (!k.weg) { z.tabIndex = geht ? 0 : -1; z.setAttribute("role", "button"); z.setAttribute("aria-label", k.offen ? `Deine Karte ${k.w}` : "Deine verdeckte Karte"); }
        });
      }
      ablage.p.setAttribute("aria-label", s.hand === null ? `Ablage: ${spitze(s)}` : "Gezogene Karte ablegen");
    }

    // -- Die Züge auf dem Bild ------------------------------------------------------
    async function zeige(neu, schritt, tempo = 1) {
      const alt = bild;
      const l = schritt?.letzter;
      if (!alt || !l || neu.nr <= alt.nr) { if (!alt || neu.nr !== alt.nr || !schritt) modus = ""; zeichne(neu); return; }
      if (l.art === "B") {
        const geben = neu.runde !== alt.runde;
        zeichne(neu);
        if (geben) { lage(); await austeilen(); }
        return;
      }
      const meiner = l.sitz === U.sitz();
      const ms = (x) => x * tempo * (meiner ? 0.72 : 1);
      const f = felder[l.sitz];
      const z = f.zellen[l.i];
      if (l.art === "O") {
        await W.drehe(z, neu.karten[l.sitz][l.i].w, { dauer: ms(260) });
        rundeVorbei(alt, neu) ? await abdecken(neu) : zeichne(neu);
        return;
      }
      if (l.art === "Z") {
        const von = W.ort(stapel.k);
        bild = neu;
        hand.p.classList.add("hat");
        W.setze(hand.k, neu.hand);
        modusZeigen();
        await W.flug(ART, von, W.ort(hand.k), { wVon: null, wZu: neu.hand, ziel: hand.k, dauer: ms(360) });
        zeichne(neu);
        return;
      }
      const altKarte = alt.karten[l.sitz][l.i];
      const neuKarte = neu.karten[l.sitz][l.i];
      const geworfen = meiner ? abwurf : null;
      abwurf = null;
      const handOrt = W.ort(hand.k);
      const ablageOrt = W.ort(ablage.k);
      const zelleOrt = W.ort(z);
      const liegtSchon = meiner && modus === "weg";
      modus = "";
      hand.p.classList.remove("liegt-ab");
      if (l.art === "W") {
        // Die gezogene geht auf die Ablage, dafür dreht sich eine um.
        hand.p.classList.remove("hat");
        const w = alt.hand;
        ablageUnten.hidden = false;
        W.setze(ablageUnten, spitze(alt));
        W.setze(ablage.k, w);
        modusZeigen();
        const a = liegtSchon ? null : W.flug(ART, handOrt, ablageOrt, { wVon: w, ziel: ablage.k, dauer: ms(300) });
        if (!liegtSchon && !W.ruhig()) await W.warte(ms(130));
        await Promise.all([a, W.drehe(z, neuKarte.w, { dauer: ms(280) })]);
      } else {
        const rein = l.art === "T" ? spitze(alt) : alt.hand;
        const reinVon = geworfen || (l.art === "T" ? ablageOrt : handOrt);
        if (l.art === "T") { W.setze(ablage.k, alt.ablage.length > 1 ? alt.ablage[alt.ablage.length - 2] : null); ablage.k.classList.toggle("ist-leer", alt.ablage.length < 2); ablageUnten.hidden = true; } else { hand.p.classList.remove("hat"); ablageUnten.hidden = false; W.setze(ablageUnten, spitze(alt)); }
        modusZeigen();
        W.setze(z, rein);
        const unten = ablage.k;
        const raus = altKarte.w;
        const hin = W.flug(ART, reinVon, zelleOrt, { wVon: rein, ziel: z, dauer: ms(390) });
        const her = W.flug(ART, zelleOrt, ablageOrt, { wVon: altKarte.offen ? raus : null, wZu: raus, dauer: ms(430), nach: ms(70), bogen: 1.6 });
        await Promise.all([hin, her]);
        W.setze(unten, raus);
        unten.classList.remove("ist-leer");
      }
      f.summe.textContent = W.zahlText(L.summe(neu.karten[l.sitz]));
      if (l.dreier) await dreierWeg(neu, l.sitz, l.i % SP, tempo);
      if (rundeVorbei(alt, neu)) await abdecken(neu);
      else {
        zeichne(neu);
        if (l.schluss) {
          W.ton("schluss");
          W.meldung(meiner ? "Alles aufgedeckt! Die anderen sind noch einmal dran." : `${U.person(l.sitz).name} hat alles aufgedeckt – alle anderen sind noch einmal dran.`, { dauer: 4200 });
        }
      }
    }
    const rundeVorbei = (alt, neu) => alt.phase === "zug" && neu.phase !== "zug";

    async function dreierWeg(neu, sitz, spalte, tempo = 1) {
      const f = felder[sitz];
      const drei = [0, 1, 2].map((r) => f.zellen[r * SP + spalte]);
      if (W.ruhig()) { drei.forEach((z) => z.classList.add("ist-weg")); return; }
      W.ton("dreier", f.gross ? 1 : 0.5);
      drei.forEach((z) => z.classList.add("ist-dreier"));
      await W.warte(420 * tempo);
      const ziel = W.ort(ablage.k);
      const fluege = drei.map((z, i) => {
        const o = W.ort(z);
        const w = W.wertVon(z);
        z.classList.remove("ist-dreier");
        z.classList.add("ist-weg");
        W.setze(z, null);
        return W.flug(ART, o, ziel, { wVon: w, dauer: 340 * tempo, nach: i * 60 * tempo, laut: i === 0 });
      });
      await Promise.all(fluege);
    }

    // Am Ende der Runde: alles aufdecken, reihum.
    async function abdecken(neu) {
      const dreh = [];
      let n = 0;
      reihe.forEach((sitz) => {
        neu.karten[sitz].forEach((k, i) => {
          const z = felder[sitz].zellen[i];
          if (!z.classList.contains("ist-zu") || z.classList.contains("ist-weg")) return;
          const nach = (n += 1) * 28;
          dreh.push(W.warte(W.ruhig() ? 0 : nach).then(() => W.drehe(z, k.w, { dauer: 260, still: n > 6 && i % 3 !== 0 })));
        });
      });
      await Promise.all(dreh);
      if (!W.ruhig()) await W.warte(250);
      const weg = [];
      neu.karten.forEach((r, sitz) => {
        for (let c = 0; c < SP; c += 1) if (r[c].weg && !felder[sitz].zellen[c].classList.contains("ist-weg")) weg.push(dreierWeg(neu, sitz, c));
      });
      await Promise.all(weg);
      zeichne(neu);
    }

    async function austeilen() {
      if (W.ruhig() || !knoten.animate) return;
      const von = W.ort(stapel.k);
      if (!von) return;
      W.ton("karte");
      const alle = [];
      reihe.forEach((sitz, s) => felder[sitz].zellen.forEach((z, i) => {
        const o = W.ort(z);
        if (!o) return;
        const a = z.animate([
          { transform: `translate(${von.x - o.x}px,${von.y - o.y}px) scale(${Math.min(2.2, von.b / o.b)})`, opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: "none", opacity: 1 },
        ], { duration: 380, delay: i * 42 + s * 14, easing: "cubic-bezier(0.2,0.75,0.25,1)", fill: "backwards" });
        alle.push(new Promise((f) => { a.onfinish = f; a.oncancel = f; }));
      }));
      window.setTimeout(() => W.ton("karte", 0.6), 160);
      window.setTimeout(() => W.ton("karte", 0.5), 330);
      await Promise.race([Promise.all(alle), W.warte(1600)]);
    }

    // -- Die Hand am Tisch ---------------------------------------------------------------
    const bewegt = () => lageUndSatz();
    function lageUndSatz() { modusZeigen(); lage(); const t = satz(); if (t) U.satz.textContent = t; }
    function zittern(k) {
      W.ton("nein");
      if (!W.ruhig()) k.animate?.([{ transform: "translateX(0)" }, { transform: "translateX(-5px)" }, { transform: "translateX(5px)" }, { transform: "translateX(0)" }], { duration: 200 });
    }
    function stapelTipp() {
      if (U.zurueckHolen()) return;
      const s = U.stand();
      if (!U.amZug() || s.phase !== "zug") return;
      if (s.hand !== null) { zittern(hand.p); return; }
      modus = "";
      vorgemerkt = false;
      U.schicke("Z");
    }
    function ablageTipp() {
      if (U.zurueckHolen()) return;
      if (!U.amZug() || U.stand().phase !== "zug") return;
      // Gewählt wird die Karte erst, wenn sie liegt.
      if (!aktuell()) { if (U.stand().hand === null) { vorgemerkt = true; W.ton("nehmen"); } return; }
      modus = modus ? "" : bild.hand === null ? "ablage" : "weg";
      W.ton("nehmen");
      bewegt();
    }
    function karteTipp(i) {
      if (U.zurueckHolen()) return;
      if (!U.amZug()) return;
      const k = U.stand().karten[U.sitz()][i];
      if (k.weg) return;
      if (U.stand().phase === "aufdecken") { if (!k.offen) U.schicke(`O${i}`); return; }
      if (!aktuell() || bild.phase !== "zug") return;
      if (bild.hand === null) {
        if (modus === "ablage") U.schicke(`T${i}`); else { zittern(mitte); U.satz.textContent = "Nimm zuerst eine Karte: Stapel oder Ablage"; }
      } else if (modus === "weg") {
        if (k.offen) zittern(felder[U.sitz()].zellen[i]); else U.schicke(`W${i}`);
      } else U.schicke(`S${i}`);
    }
    const frei = () => amZug() && bild.phase === "zug";
    const zellenZiele = (x, y) => W.trifft(felder[U.sitz()].zellen.filter((z) => !z.classList.contains("ist-weg")), x, y);
    W.ziehbar(stapel.p, { darf: () => false, nimm: () => null, ueber: () => null, los: () => false, tipp: stapelTipp });
    W.ziehbar(ablage.p, {
      darf: () => frei() && bild.hand === null,
      nimm: () => ({ art: ART, w: spitze(bild) }),
      ueber: zellenZiele,
      von: () => ablage.k,
      los: (z, o) => { abwurf = o; return U.schicke(`T${z.dataset.i}`); },
      tipp: ablageTipp,
    });
    W.ziehbar(hand.p, {
      darf: () => frei() && bild.hand !== null,
      nimm: () => ({ art: ART, w: bild.hand }),
      ueber: (x, y) => W.trifft([ablage.k], x, y) || zellenZiele(x, y),
      von: () => hand.k,
      los: (z, o) => { if (z === ablage.k) { modus = "weg"; W.ton("karte"); bewegt(); return true; } abwurf = o; return U.schicke(`S${z.dataset.i}`); },
      tipp: () => { if (modus === "weg") ablageTipp(); },
    });
    if (U.sitz() >= 0) {
      felder[U.sitz()].zellen.forEach((z, i) => W.ziehbar(z, { darf: () => false, nimm: () => null, ueber: () => null, los: () => false, tipp: () => karteTipp(i) }));
    }

    function satz() {
      const s = bild;
      if (!s || s.ende) return s?.ende ? "Die Partie ist zu Ende" : "";
      if (s.phase === "aufdecken") {
        if (!amZug()) return U.sitz() < 0 ? "Alle decken zwei Karten auf" : "Die anderen decken noch auf …";
        return L.offene(s.karten[U.sitz()]) ? "Noch eine Karte aufdecken" : "Deck zwei deiner Karten auf";
      }
      if (s.phase === "runde") return "Runde vorbei";
      if (!amZug()) return s.schluss >= 0 ? `Letzter Zug: ${U.namen(s.am)}` : "";
      if (modus === "ablage") return "Gegen welche deiner Karten tauschen?";
      if (modus === "weg") return "Welche verdeckte Karte aufdecken?";
      if (s.hand !== null) return "Tausche sie ein – oder leg sie ab";
      return s.schluss >= 0 ? "Dein letzter Zug: Stapel oder Ablage?" : "Du bist dran: Stapel oder Ablage?";
    }

    // -- Die Grössen ------------------------------------------------------------------------
    function masse() {
      const B = knoten.clientWidth;
      const H = knoten.clientHeight;
      if (!B || !H) return;
      const g = U.n - 1;
      const quer = B > H * 1.12;
      const kopfH = 24;
      const gross = B >= 900 && H >= 540;
      const dazu = gross ? 9 : 0;
      knoten.classList.toggle("ist-gross", gross);
      const mini = (breite, hoehe) => {
        let gut = { m: 0, c: 1 };
        for (let c = 1; c <= g; c += 1) {
          const r = Math.ceil(g / c);
          const mb = (breite / c - 8 - 20 - (gross ? 4 : 0)) / 4;
          const mh = (hoehe / r - 7 - 10 - 20 - 4 - dazu) / 4.2;
          const m = Math.min(mb, mh, quer ? 46 : 40);
          if (m > gut.m + 0.01) gut = { m, c, platz: breite / c - 8 };
        }
        return gut;
      };
      // Drei Aufteilungen: quer (Stapel, eigene, andere nebeneinander), hoch
      // (alles untereinander) und neben (hoch, aber Stapel und Ablage links
      // neben den eigenen Karten – das spart Höhe, wenn viele mitspielen).
      let gut = null;
      const kGross = Math.min(150, quer ? (H - kopfH - 34 - 12) / 4.2 : (B - 20 - 18) / 4);
      const mWunsch = quer ? 34 : g <= 3 ? 30 : 23;
      for (const art of quer ? ["quer"] : ["hoch", "neben"]) {
        for (let k = kGross; k >= 30; k -= 1) {
          const eigenB = 4 * k + 18;
          const eigenH = 4.2 * k + 12 + kopfH;
          let c = Math.min(k * 0.9, 104);
          let rest = null;
          if (art === "hoch") rest = mini(B - 12, H - eigenH - (1.4 * c + 24) - 32 - 14);
          else {
            c = Math.min(k, ((art === "quer" ? H - 8 : eigenH) / 3 - 22) / 1.4);
            if (art === "quer") rest = mini(B - eigenB - c - 62, H - 8);
            else if (eigenB + c + 18 + 14 <= B) rest = mini(B - 12, H - eigenH - 32 - 14);
          }
          if (!rest || rest.m < 8) continue;
          const u = 1.15 * Math.min(1, k / kGross) + Math.min(1, rest.m / mWunsch) - (rest.m < 13 ? 0.5 : 0) - (k < 46 ? 0.4 : 0) + (art === "hoch" ? 0.12 : 0);
          if (!gut || u > gut.u) gut = { u, k, mk: c, art, ...rest };
        }
      }
      if (!gut) gut = { k: 34, mk: 30, m: 8, c: Math.min(5, g), platz: 70, art: quer ? "quer" : "neben" };
      knoten.classList.toggle("ist-quer", gut.art === "quer");
      knoten.classList.toggle("ist-neben", gut.art === "neben");
      // Schmale Felder: lieber den ganzen Namen als einen Kopf davor.
      const breit = Math.floor(Math.min(gut.platz || 90, Math.max(gut.m * 4 + (gross ? 24 : 20), gross ? 170 : 122)));
      knoten.classList.toggle("ist-schmal", breit < 114);
      knoten.style.setProperty("--tp", `${breit}px`);
      knoten.style.setProperty("--k", `${Math.floor(gut.k)}px`);
      knoten.style.setProperty("--mk", `${Math.max(26, Math.floor(gut.mk))}px`);
      knoten.style.setProperty("--m", `${Math.floor(gut.m * 2) / 2}px`);
      knoten.style.setProperty("--spalten", String(gut.c || 1));
    }

    // -- Die Tafel: nach der Runde und am Schluss --------------------------------------------
    function tafel() {
      const s = U.stand();
      const letzte = s.verlauf[s.verlauf.length - 1];
      const t = el("div", "ts-tafel");
      const hoch = Math.max(s.ziel || 0, ...s.punkte, 1);
      L.plaetze(s).forEach((p) => {
        const wer = U.person(p.sitz);
        const z = el("div", `ts-zeile${wer.ich ? " bin-ich" : ""}${s.ende && p.platz === 1 ? " ist-erste" : ""}`);
        const name = el("span", "ts-name", wer.ich ? "Du" : wer.name);
        const neu = el("span", "ts-neu");
        if (letzte) {
          const x = letzte.punkte[p.sitz];
          neu.textContent = x < 0 ? W.zahlText(x) : `+${x}`;
          if (letzte.doppelt && letzte.schluss === p.sitz) { neu.append(el("em", "", "doppelt")); neu.title = "Hat die Runde beendet, hatte aber nicht die tiefste Summe"; }
        }
        const balken = el("span", "ts-hoehe");
        const b = el("i");
        b.style.setProperty("--anteil", String(Math.max(0.02, Math.min(1, p.punkte / hoch))));
        balken.append(b);
        z.append(el("span", "ts-platz", `${p.platz}.`), W.kopf(wer.k, wer.name), name, neu, el("b", "ts-total", W.zahlText(p.punkte)), balken);
        t.append(z);
      });
      return t;
    }

    return {
      knoten, zeige, lage, satz, masse, tafel, austeilen,
      unter: () => { const s = bild; return s ? `Runde ${s.runde}${s.ziel ? ` · bis ${s.ziel} Punkte` : ""}` : ""; },
      ortVon: (sitz) => felder[sitz]?.p,
      weg: () => {},
      // Für die Prüfungen
      innen: { felder, stapel: stapel.p, hand: hand.p, ablage: ablage.p, modus: () => modus },
    };
  }

  function anleitung() {
    const karten = (werte, klasse = "") => { const r = el("div", `sr-kartenreihe ${klasse}`.trim()); werte.forEach((w) => r.append(W.karte(ART, w))); return r; };
    const teil = (titel, ...rest) => { const t = el("section"); t.append(el("h3", "", titel), ...rest.map((x) => (typeof x === "string" ? el("p", "", x) : x))); return t; };
    return [
      teil("Ziel", "Jede Person hat zwölf verdeckte Karten mit Werten von −2 bis 12. Am Schluss zählt die Summe, und die tiefste gewinnt.", karten([-2, 0, 5, 12])),
      teil("Beginn", "Alle decken zwei Karten auf. Wer zusammen den höchsten Wert hat, beginnt."),
      teil("Dein Zug", "Nimm die offene Karte der Ablage und tausche sie gegen eine deiner Karten.", "Oder zieh vom Stapel: Diese Karte tauschst du ein, oder du legst sie ab und deckst dafür eine verdeckte Karte auf."),
      teil("Drei gleiche", "Liegen in einer Spalte drei gleiche Karten offen, kommen sie weg und zählen nicht mehr.", karten([9, 9, 9], "ist-weg-reihe")),
      teil("Ende der Runde", "Hat jemand alle Karten offen, sind die anderen noch einmal dran. Dann wird gezählt.", "Wer die Runde beendet und nicht allein die tiefste Summe hat, zählt doppelt (nur, wenn die Summe über null liegt)."),
      teil("Ende der Partie", "Gespielt wird, bis jemand die vereinbarte Punktzahl erreicht. Die tiefste Gesamtsumme gewinnt."),
    ];
  }

  window.SpielrundeTiefstapler = { brett, anleitung };
})();
