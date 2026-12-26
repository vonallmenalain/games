/*
 * Einhorninsel – ein Abenteuer zu zweit in fünf Kapiteln.
 *
 * Diese Datei baut die Bühne (Stall, Karte, Geschichte, Ausklang), führt den
 * Spielstand und meldet das Spiel beim Rahmen an (zwei.js). Die Regeln
 * stehen in einhorninsel-logik.js, die Szenen der Kapitel in
 * einhorninsel-szenen.js, Bilder und Stimme in einhorninsel-bild.js, alles
 * Gesprochene in einhorninsel-texte.js.
 *
 * Eine Partie ist ein Kapitel: Ist es geschafft, geht es mit einer neuen
 * Partie zurück auf die Karte. Was geschafft ist, merkt sich jedes Gerät
 * (localStorage) und legt es am Anfang auf den Tisch (Zug V…) – es gilt, was
 * eines der beiden schon weiss. So geht es morgen dort weiter, wo ihr heute
 * aufgehört habt, auch in einem neuen Duell.
 *
 * Vorgelesen wird die Geschichte nur auf einem der beiden Geräte: Zwei
 * Tablets, die fast gleichzeitig dasselbe sagen, versteht niemand. Umschalten
 * kann man es mit dem Lautsprecher in der Sprechblase. Was nur ein Kind
 * wissen soll, sagt das eigene Gerät.
 */
(() => {
  const Z = window.LernappZwei;
  const L = window.EinhornLogik;
  const B = window.EinhornBild;
  const T = window.EinhornTexte;
  if (!Z || !L || !B || !T || document.body?.dataset?.page !== "einhorninsel") return;
  const { el } = B;

  // --- Der Spielstand dieses Geräts ------------------------------------------
  const SPEICHER = "einhorninsel.stand";
  const VORLESER = "einhorninsel.vorlesen";
  const leer = () => ({ ich: { name: 0, maehne: 0, magie: 0 }, partner: { name: 0, maehne: 0 }, fort: 0, lager: "00000", gezeigt: 0 });
  function stand() {
    try { const s = JSON.parse(window.localStorage.getItem(SPEICHER) || "null"); if (s && s.ich) return { ...leer(), ...s }; } catch { /* privat */ }
    return leer();
  }
  function merken(neu) {
    try { window.localStorage.setItem(SPEICHER, JSON.stringify({ ...stand(), ...neu })); } catch { /* privat */ }
  }
  const vonAdmin = () => { try { return new URLSearchParams(window.location.search).get("von") === "admin"; } catch { return false; } };

  const LOB = ["lob0", "lob1", "lob2", "lob3", "lob4"];
  const NAME = (n) => T.satz(`name${n}`);
  const schmuckVon = (fort) => ({ kranz: L.fertig(fort, 2), decke: L.fertig(fort, 3), fluegel: L.fertig(fort, 4), krone: L.fertig(fort, 5) });
  // Wo die Kapitel auf der Karte liegen (in Prozent des Bilds).
  const ORTE = [null, [25.5, 70], [74, 66], [50, 49], [26.5, 27], [74, 25]];

  // --- Die Regeln, wie der Rahmen sie braucht ----------------------------------
  function lage(zuege, { saat, stufe }) {
    const s = L.stand(zuege, { saat, stufe });
    return { s, ende: s.ende, dran: s.ende ? null : stufe ? "a" : "beide", zahl: zuege.length };
  }
  function darf(l, zug, sitz) {
    if (!l.s || (!l.s.allein && zug[0] !== sitz)) return false;
    return L.geht(l.s, zug);
  }
  // Was ein Gerät von selbst auf den Tisch legt: den eigenen Spielstand.
  function auto(l, sitz) {
    const s = l.s;
    if (!s) return null;
    if (s.phase === "karte" && vonAdmin() && !s.alles) return `${sitz}Q`;
    if (s.phase !== "profil") return null;
    const m = stand();
    const zeile = (f, magie) => `V${f.name || 0}-${f.maehne || 0}-${magie}-${m.fort}-${m.lager}`;
    if (!s.profil[sitz]) return sitz + zeile(m.ich, m.ich.magie || 0);
    if (s.allein && !s.profil.b) return `b${zeile(m.partner, m.ich.magie ? 3 - m.ich.magie : 0)}`;
    return null;
  }

  // ==========================================================================
  // Die Bühne
  // ==========================================================================
  function brett({ zug, rahmen = {} }) {
    const knoten = el("div", "ei");
    const grund = el("div", "ei-grund");
    const grundNeu = el("div", "ei-grund-bild");
    grund.append(grundNeu);
    const feld = el("div", "ei-feld");
    // Die Sprechblase oben: wer spricht, was, nochmals hören, Funkels Tipp.
    const sagt = el("div", "ei-sagt");
    const funkel = el("button", "ei-funkel");
    funkel.type = "button";
    funkel.setAttribute("aria-label", "Funkel gibt einen Tipp");
    funkel.append(B.figur("funkel"));
    const sagtText = el("p", "ei-sagt-text");
    sagtText.setAttribute("aria-live", "polite");
    const nochmal = el("button", "ei-rund ei-nochmal");
    nochmal.type = "button";
    nochmal.setAttribute("aria-label", "Nochmals hören");
    nochmal.append(el("span", "ei-ohr"));
    const vorleser = el("button", "ei-rund ei-vorleser");
    vorleser.type = "button";
    const punkte = el("div", "ei-punkte");
    sagt.append(funkel, sagtText, nochmal, vorleser, punkte);
    const rollen = el("div", "ei-rollen");
    const ausruf = el("div", "ei-ausruf");
    const wegHinweis = el("div", "ei-weg", "");
    const meldung = el("p", "ei-meldung");
    meldung.setAttribute("aria-live", "polite");
    knoten.append(grund, feld, sagt, rollen, ausruf, wegHinweis, meldung);

    let args = null;
    let s = null;
    let szene = null;
    let szeneName = "";
    let wer = "a";               // wessen Sicht (Sitz) – auf einem Gerät wechselbar
    let zuletztGesagt = [];
    let angesagt = "";
    let wegUhr = 0;
    let grundName = "";
    let masse = { w: 0, h: 0, hochkant: false };

    // --- Vorlesen: auf welchem Gerät ----------------------------------------
    function liest() {
      if (!args) return true;
      if (args.modus !== "duell") return true;
      let w = null;
      try { w = window.localStorage.getItem(VORLESER); } catch { /* privat */ }
      if (w === "1") return true;
      if (w === "0") return false;
      return args.ich === "a";
    }
    function vorleserZeigen() {
      const an = liest();
      vorleser.hidden = args?.modus !== "duell";
      vorleser.classList.toggle("ist-an", an);
      vorleser.innerHTML = "";
      vorleser.append(el("span", an ? "ei-laut" : "ei-stumm"));
      vorleser.setAttribute("aria-label", an ? "Die Geschichte wird auf diesem Gerät vorgelesen – hier ausschalten" : "Die Geschichte auf diesem Gerät vorlesen");
    }
    vorleser.addEventListener("click", () => {
      const neu = !liest();
      try { window.localStorage.setItem(VORLESER, neu ? "1" : "0"); } catch { /* privat */ }
      vorleserZeigen();
      if (neu) nochmalSagen(); else { B.schweig(); B.musikAus(); }
      musikStellen();
    });

    function blase(ids) {
      zuletztGesagt = ids;
      const texte = ids.map((id) => T.satz(id)).filter(Boolean).join(" ");
      sagtText.textContent = texte;
      sagt.classList.toggle("ist-lang", texte.length > (masse.hochkant ? 70 : 125));
      sagt.dataset.wer = T.wer(ids[0]);
    }
    // sagen: für beide (nur das vorlesende Gerät spricht). eigen: nur hier.
    function sagen(ids, { eigen = false, still = false, hinten = false } = {}) {
      const liste = (Array.isArray(ids) ? ids : [ids]).filter((id) => T.TEXTE[id]);
      if (!liste.length) return Promise.resolve(false);
      if (!still) blase(liste);
      if (!eigen && !liest()) return new Promise((ok) => window.setTimeout(() => ok(true), Math.min(6000, 600 + T.satz(liste[0]).length * 45)));
      return B.sprich(liste, { hinten });
    }
    const nochmalSagen = () => { if (zuletztGesagt.length) B.sprich(zuletztGesagt); };
    nochmal.addEventListener("click", nochmalSagen);
    funkel.addEventListener("click", () => {
      funkel.classList.remove("ist-ruf");
      const id = szene?.tipp?.() || null;
      if (id) sagen(id, { eigen: true }); else nochmalSagen();
      ruheUhr();
    });
    // Tut sich lange nichts, winkt Funkel.
    let ruhe = 0;
    function ruheUhr() {
      window.clearTimeout(ruhe);
      funkel.classList.remove("ist-ruf");
      ruhe = window.setTimeout(() => { if (knoten.isConnected && szene?.tipp?.()) { funkel.classList.add("ist-ruf"); ruhe = 0; } }, 24000);
    }

    function musikStellen() {
      if (!liest() || document.hidden) { B.musikAus(); return; }
      B.musikAn(s?.phase === "kapitel" && s.kap === 4 ? "m-flug" : "m-insel");
    }
    document.addEventListener("visibilitychange", () => { if (knoten.isConnected && args) musikStellen(); });

    // --- Der Hintergrund --------------------------------------------------------
    // px: welcher Teil des Bilds sichtbar bleibt, wenn es breiter ist als
    // die Bühne (0 links, 1 rechts).
    let grundLage = { px: 0.5, py: 0.5 };
    function hintergrund(name, { grau = false, px = 0.5, py = 0.5, klasse = "" } = {}) {
      grundLage = { px, py };
      grundNeu.style.backgroundPosition = `${px * 100}% ${py * 100}%`;
      grundNeu.className = `ei-grund-bild ${klasse}`.trim();
      grundNeu.classList.toggle("ist-grau", grau);
      if (name === grundName) return;
      grundName = name;
      if (!name) { grundNeu.style.backgroundImage = "none"; return; }
      B.bild(name).then((b) => { if (b && grundName === name) grundNeu.style.backgroundImage = `url("${B.url(name)}")`; });
    }
    // Wo ein Punkt des Hintergrundbilds (3:2) auf der Bühne liegt.
    function grundPunkt(x, y) {
      const W = knoten.clientWidth;
      const H = knoten.clientHeight;
      const f = Math.max(W / 3, H / 2);
      const bw = 3 * f;
      const bh = 2 * f;
      const r = feld.getBoundingClientRect();
      const k = knoten.getBoundingClientRect();
      return { x: (W - bw) * grundLage.px + bw * x - (r.left - k.left), y: (H - bh) * grundLage.py + bh * y - (r.top - k.top), b: bw };
    }

    // --- Was die Szenen brauchen ---------------------------------------------------
    const aussehen = (sitz) => {
      const f = s.figuren[sitz];
      return { maehne: f.maehne || (sitz === "a" ? 3 : 1), schmuck: schmuckVon(s.fort) };
    };
    const ctx = {
      feld, el, B, L, T,
      zug: (code, figur = null) => {
        if (!args || args.aus) return;
        if (!s.allein && !args.ich) return;
        const sitz = figur === null || !s.allein ? (s.allein ? wer : args.ich) : L.sitzVon(s, figur);
        ruheUhr();
        zug(sitz + code);
      },
      sagen,
      sage: (id, o) => sagen(id, { ...o, still: true }),
      schweig: B.schweig,
      hintergrund, grundPunkt,
      figur: () => L.figurVon(s, wer),
      allein: () => s.allein,
      sitz: () => wer,
      zuschauer: () => !s.allein && !args.ich,
      einhorn: (figur, o = {}) => B.einhorn({ ...aussehen(L.sitzVon(s, figur)), ...o }),
      aussehen: (figur) => aussehen(L.sitzVon(s, figur)),
      einhornSitz: (sitz, o = {}) => B.einhorn({ ...aussehen(sitz), ...o }),
      name: (figur) => NAME(s.figuren[L.sitzVon(s, figur)].name) || (figur ? "Blumen-Einhorn" : "Eis-Einhorn"),
      s: () => s,
      masse: () => masse,
      ausrufen,
      wechseln: (figur) => rolleSetzen(L.sitzVon(s, figur)),
      lob: () => LOB[(s.zahl + s.kap) % LOB.length],
      schluessel: () => `${args?.modus}|${args?.raum}|${args?.nr}|${args?.saat}`,
      nochmal: () => rahmen.nochmal?.(),
      teilen: () => { meldung.textContent = ""; rahmen.teilen?.(meldung); },
      vonAdmin: vonAdmin(),
      tippUhr: ruheUhr,
      halten: haltenBauen,
      weiterKnopf,
      duell: () => args?.modus === "duell",
      konfetti: (ziel) => window.LernappKids?.burstConfetti?.(ziel || knoten, 46),
    };

    // Ein grosses Wort, das kurz über der Bühne steht.
    let ausrufUhr = 0;
    function ausrufen(text, klasse = "") {
      window.clearTimeout(ausrufUhr);
      ausruf.className = `ei-ausruf ${klasse}`.trim();
      ausruf.textContent = text;
      void ausruf.offsetWidth;
      ausruf.classList.add("ist-da");
      ausrufUhr = window.setTimeout(() => ausruf.classList.remove("ist-da"), 1900);
    }

    // Der Pfeil weiter: gross, unten rechts. Er kommt, wenn der Satz zu
    // Ende ist – oder nach ein paar Sekunden.
    function weiterKnopf(code) {
      const k = el("button", "ei-weiter");
      k.type = "button";
      k.setAttribute("aria-label", "Weiter");
      k.append(el("span", "ei-pfeil"));
      k.addEventListener("click", () => { k.disabled = true; B.klang("tipp"); ctx.zug(code); window.setTimeout(() => { k.disabled = false; }, 900); });
      return k;
    }

    /*
     * Beide zusammen halten: zwei grosse Hörner, das eigene und das der
     * anderen. Leuchten beide, ist es geschafft. Auf einem einzigen Gerät
     * rastet ein Tipp ein – mit einer Maus kann man nicht zwei halten.
     */
    function haltenBauen() {
      const wirt = el("div", "ei-halten");
      const knoepfe = [0, 1].map((figur) => {
        const k = el("button", `ei-horn ist-${figur ? "blumen" : "eis"}`);
        k.type = "button";
        k.setAttribute("aria-label", figur ? "Horn des Blumen-Einhorns halten" : "Horn des Eis-Einhorns halten");
        const kopf = ctx.einhorn(figur, { pose: "zauber", gross: 260 });
        k.append(el("span", "ei-horn-ring"), kopf.knoten);
        const meins = () => s.allein || L.figurVon(s, wer) === figur;
        let soll = false;
        const melde = () => { const ist = s.k?.haelt?.[figur]; if (ist !== undefined && ist !== soll && !s.k.geschafft) ctx.zug(`H${soll ? 1 : 0}`, figur); };
        const setze = (an) => { if (!meins() || ctx.zuschauer()) return; soll = an; k.classList.toggle("ist-gedrueckt", an); if (an) B.klang("zauber", { hoehe: figur ? 1.12 : 1 }); melde(); };
        k.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          if (s.allein) { setze(!soll); return; }
          try { k.setPointerCapture(e.pointerId); } catch { /* egal */ }
          setze(true);
        });
        for (const art of ["pointerup", "pointercancel", "lostpointercapture"]) k.addEventListener(art, () => { if (!s.allein && soll) setze(false); });
        k.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); setze(s.allein ? !soll : true); } });
        k.addEventListener("keyup", (e) => { if ((e.key === " " || e.key === "Enter") && !s.allein) setze(false); });
        k.addEventListener("contextmenu", (e) => e.preventDefault());
        wirt.append(k);
        return { k, melde, meins };
      });
      return {
        knoten: wirt,
        zeichne(k) {
          knoepfe.forEach((x, figur) => {
            x.k.classList.toggle("ist-an", Boolean(k.haelt[figur]));
            x.k.classList.toggle("ist-meins", x.meins());
            x.k.disabled = !x.meins();
            x.melde();
          });
          wirt.classList.toggle("ist-beide", Boolean(k.geschafft));
        },
      };
    }

    // ==========================================================================
    // Die Szenen des Rahmens
    // ==========================================================================
    const warten = () => {
      const k = el("div", "ei-warten");
      k.append(B.figur("funkel"));
      feld.append(k);
      hintergrund("b-stall", { klasse: "ist-dunkel" });
      return { zeichne() {} };
    };

    // --- Der Stall ---------------------------------------------------------------
    function stall() {
      hintergrund("b-stall", { py: 0.7 });
      const wirt = el("div", "ei-stall");
      const links = el("div", "ei-stall-tier");
      const tier = ctx.einhornSitz(wer, { pose: "steh", gross: 560 });
      const namensschild = el("div", "ei-schild");
      const besuch = el("div", "ei-stall-besuch");
      links.append(tier.knoten, besuch, namensschild);
      const rechts = el("div", "ei-tafel");
      wirt.append(links, rechts);
      feld.append(wirt);
      let schritt = 0;           // 1 Name, 2 Mähne, 3 Magie, 4 warten
      let gebaut = "";
      let fuer = wer;
      const schrittVon = (f, bereit) => (bereit ? 4 : !f.name ? 1 : !f.maehne ? 2 : f.magie === null ? 3 : 5);

      function bauen(f, bereit) {
        rechts.innerHTML = "";
        const wahl = el("div", `ei-wahl ist-${schritt}`);
        if (schritt === 1) {
          for (let n = 1; n <= L.NAMEN; n += 1) {
            const k = el("button", "ei-name-knopf", NAME(n));
            k.type = "button";
            k.addEventListener("click", () => { ctx.sage(`name${n}`, { eigen: true }); B.klang("nimm"); ctx.zug(`N${n}`); });
            wahl.append(k);
          }
        } else if (schritt === 2 || schritt === 5) {
          const zahl = L.fertig(s.fort, 5) ? L.REGENBOGEN : L.MAEHNEN;
          for (let n = 1; n <= zahl; n += 1) {
            const k = el("button", `ei-farbe${n === L.REGENBOGEN ? " ist-regenbogen" : ""}`);
            k.type = "button";
            k.dataset.farbe = String(n);
            k.setAttribute("aria-label", `Mähne ${n}`);
            if (n !== L.REGENBOGEN) k.style.background = B.MAEHNEN[n];
            k.classList.toggle("ist-gewaehlt", f.maehne === n);
            k.addEventListener("click", () => { B.klang("nimm"); ctx.zug(`F${n}`); });
            wahl.append(k);
          }
        }
        if (schritt === 3 || schritt === 5) {
          const magien = el("div", "ei-magien");
          for (const n of [0, 1]) {
            const k = el("button", `ei-magie ist-${n ? "blumen" : "eis"}`);
            k.type = "button";
            k.setAttribute("aria-label", n ? "Blumen-Magie" : "Eis-Magie");
            k.append(B.ding("wald", n ? 6 : 5), el("span", "ei-magie-wort", n ? "Blumen" : "Eis"));
            k.classList.toggle("ist-gewaehlt", f.magie === n);
            k.disabled = Boolean(s.bereit[Z.anderer(wer)] && f.magie !== n);
            k.addEventListener("click", () => { ctx.sage(`magie${n}`, { eigen: true }); B.klang(n ? "blumen" : "eis"); ctx.zug(`M${n}`); });
            magien.append(k);
          }
          wahl.append(magien);
        }
        rechts.append(wahl);
        if (schritt === 5) {
          const name = el("button", "ei-name-knopf ei-name-neu", NAME(f.name));
          name.type = "button";
          name.setAttribute("aria-label", "Anderer Name");
          name.addEventListener("click", () => { const n = (f.name % L.NAMEN) + 1; ctx.sage(`name${n}`, { eigen: true }); ctx.zug(`N${n}`); });
          const los = el("button", "ei-los");
          los.type = "button";
          los.setAttribute("aria-label", "Fertig");
          los.append(el("span", "ei-haken"));
          los.addEventListener("click", () => { B.klang("fertig"); ctx.zug("X"); });
          rechts.append(name, los);
        }
        if (bereit) {
          const w = el("div", "ei-warte-zeile");
          const andere = ctx.einhornSitz(Z.anderer(wer), { pose: "steh", gross: 240, klasse: "ist-schatten" });
          w.append(andere.knoten);
          rechts.append(w);
          const zurueck = el("button", "ei-rund ei-zurueck");
          zurueck.type = "button";
          zurueck.setAttribute("aria-label", "Nochmals ändern");
          zurueck.append(el("span", "ei-pfeil ist-links"));
          zurueck.addEventListener("click", () => ctx.zug("Y"));
          rechts.append(zurueck);
        }
      }

      if (L.fertig(s.fort, 1)) besuch.append(B.figur("fohlen"));
      // Hochkant steht das Einhorn über der Tafel – so gross, wie dort Platz ist.
      const passen = () => { links.style.width = masse.hochkant ? `${Math.max(110, Math.min(masse.w * 0.76, masse.h - rechts.offsetHeight - 22))}px` : ""; };
      return {
        groesse: passen,
        zeichne() {
          if (fuer !== wer) { fuer = wer; schritt = 0; }
          const f = s.figuren[wer];
          const bereit = s.bereit[wer];
          // Auf einem Gerät: Ist das eine Einhorn fertig, kommt das andere.
          if (s.allein && bereit && !s.bereit[Z.anderer(wer)]) { rolleSetzen(Z.anderer(wer)); return; }
          const neu = schrittVon(f, bereit);
          tier.aussehen({ maehne: f.maehne || 1, schmuck: schmuckVon(s.fort) });
          tier.knoten.classList.toggle("ist-blass", !f.maehne);
          namensschild.textContent = f.name ? NAME(f.name) : "";
          namensschild.hidden = !f.name;
          links.dataset.magie = f.magie === null ? "" : f.magie ? "blumen" : "eis";
          const schluessel = `${wer}|${neu}|${f.name}|${f.maehne}|${f.magie}|${s.bereit.a}${s.bereit.b}`;
          if (schluessel === gebaut) return;
          gebaut = schluessel;
          const wechsel = neu !== schritt;
          schritt = neu;
          bauen(f, bereit);
          passen();
          if (wechsel) {
            if (schritt >= 1 && schritt <= 3) sagen(`stall${schritt}`, { eigen: true, hinten: schritt > 1 });
            else if (schritt === 4) sagen("stallwarte", { eigen: true });
            else if (schritt === 5) { tier.pose("jubel"); window.setTimeout(() => { if (schritt === 5) tier.pose("steh"); }, 1300); }
          }
        },
        tipp: () => (schritt >= 1 && schritt <= 3 ? `stall${schritt}` : schritt === 4 ? "stallwarte" : null),
      };
    }

    // --- Die Karte -----------------------------------------------------------------
    function karte() {
      hintergrund("", {});
      const wirt = el("div", "ei-karte");
      const blatt = el("div", "ei-karte-blatt");
      const grau = el("div", "ei-karte-grau");
      grau.style.backgroundImage = `url("${B.url("karte-grau")}")`;
      blatt.append(grau);
      const alles = L.fertig(s.fort, 5);
      const vorher = stand().gezeigt;
      for (let n = 1; n <= 5; n += 1) {
        if (!L.fertig(s.fort, n)) continue;
        const f = el("div", "ei-karte-bunt");
        f.style.backgroundImage = `url("${B.url("karte")}")`;
        const maske = alles ? "none" : `radial-gradient(circle at ${ORTE[n][0]}% ${ORTE[n][1]}%, #000 0, #000 15%, transparent 27%)`;
        f.style.webkitMaskImage = maske;
        f.style.maskImage = maske;
        if (!L.fertig(vorher, n)) f.classList.add("ist-neu");
        blatt.append(f);
      }
      merken({ gezeigt: s.fort });
      const naechstes = [1, 2, 3, 4, 5].find((n) => !L.fertig(s.fort, n)) || 0;
      for (let n = 1; n <= 5; n += 1) {
        const auf = s.alles || L.offen(s.fort, n);
        const k = el("button", `ei-ort${auf ? "" : " ist-zu"}${n === naechstes ? " ist-naechstes" : ""}${L.fertig(s.fort, n) ? " ist-fertig" : ""}`);
        k.type = "button";
        k.dataset.kapitel = String(n);
        k.style.left = `${ORTE[n][0]}%`;
        k.style.top = `${ORTE[n][1]}%`;
        k.setAttribute("aria-label", `Kapitel ${n}: ${T.satz(`titel${n}`)}`);
        k.append(el("span", "ei-ort-zahl", auf ? String(n) : ""));
        k.addEventListener("click", () => { if (auf) waehlen(n); else { B.klang("boing"); sagen("kartezu", { eigen: true }); } });
        blatt.append(k);
      }
      // Die beiden Einhörner stehen beim nächsten Ort.
      const wo = ORTE[naechstes || 3];
      const paar = [0, 1].map((f) => ctx.einhorn(f, { pose: "steh", gross: 200, klasse: "ei-karte-tier" }));
      paar.forEach((p, f) => { p.knoten.style.left = `${wo[0] + (f ? 6.2 : -6.2)}%`; p.knoten.style.top = `${wo[1] + 9}%`; if (f) p.knoten.classList.add("ist-links"); blatt.append(p.knoten); });
      wirt.append(blatt);
      const leiste = el("div", "ei-karte-leiste");
      const zumStall = el("button", "ei-karte-knopf");
      zumStall.type = "button";
      zumStall.setAttribute("aria-label", "In den Stall");
      zumStall.append(B.ding("wald", 8), el("span", "", "Stall"));
      zumStall.addEventListener("click", () => ctx.zug("T"));
      leiste.append(zumStall);
      if (ctx.duell()) {
        const link = el("button", "ei-karte-knopf ist-klein");
        link.type = "button";
        link.append(el("span", "", "Link"));
        link.addEventListener("click", () => ctx.teilen());
        leiste.append(link);
      }
      wirt.append(leiste);
      const karteiPlatz = el("div", "ei-kartei-platz");
      wirt.append(karteiPlatz);
      feld.append(wirt);

      function waehlen(n) {
        B.klang("tipp");
        karteiPlatz.innerHTML = "";
        const zu = el("button", "ei-kartei-zu");
        zu.type = "button";
        zu.setAttribute("aria-label", "Zurück zur Karte");
        const k = el("div", "ei-kartei");
        k.style.setProperty("--bild", `url("${B.url(["", "b-lichtung", "b-klinik", "b-tag", "b-himmel", "b-turm0"][n])}")`);
        k.append(el("div", "ei-kartei-bild"), el("p", "ei-kartei-nr", `Kapitel ${n}`), el("h2", "ei-kartei-titel", T.satz(`titel${n}`)));
        const e = s.alles ? 0 : s.lager[n - 1];
        const los = el("button", "ei-los ei-kartei-los");
        los.type = "button";
        los.setAttribute("aria-label", e ? "Beim Lagerfeuer weiterspielen" : "Los");
        if (e) los.append(B.ding("wald", 11));
        los.append(el("span", "ei-pfeil"));
        los.addEventListener("click", () => ctx.zug(`K${n}-${e}`));
        k.append(los);
        if (e || s.alles) {
          const etappen = el("div", "ei-etappen");
          const bis = s.alles ? L.KAPITEL[n].etappen : 1;
          for (let i = 0; i < bis; i += 1) {
            const x = el("button", "ei-etappe", s.alles ? String(i + 1) : "Von vorn");
            x.type = "button";
            x.dataset.etappe = String(i);
            x.addEventListener("click", () => ctx.zug(`K${n}-${i}`));
            etappen.append(x);
          }
          k.append(etappen);
        }
        zu.addEventListener("click", () => { karteiPlatz.innerHTML = ""; });
        karteiPlatz.append(zu, k);
        sagen(`titel${n}`, { eigen: true });
      }

      let gesagt = false;
      return {
        zeichne() {
          if (gesagt) return;
          gesagt = true;
          const fertigBis = [1, 2, 3, 4, 5].filter((n) => L.fertig(s.fort, n)).length;
          sagen(alles ? "karte5" : `karte${naechstes ? naechstes - 1 : fertigBis}`);
        },
        groesse(w, h) {
          // Hochkant darf vom Meer links und rechts etwas wegfallen.
          const b = Math.min(w < h ? w * 1.14 : w, h * 1.5);
          blatt.style.width = `${b}px`;
          blatt.style.height = `${b / 1.5}px`;
        },
        tipp: () => (alles ? "karte5" : `karte${(naechstes || 1) - 1}`),
      };
    }

    // --- Eine Seite der Geschichte ----------------------------------------------------
    function geschichte() {
      const seite = T.GESCHICHTEN[s.g][s.seite];
      const wirt = el("div", "ei-geschichte");
      const bild = el("div", "ei-seite");
      const boden = el("div", "ei-seite-bild");
      const ZWEITEILIG = { tagnacht: ["b-tag", "b-nacht"], tuerme: ["b-turm0", "b-turm1"] };
      if (ZWEITEILIG[seite.bild]) {
        ZWEITEILIG[seite.bild].forEach((n, i) => { const h = el("div", `ei-seite-haelfte ist-${i}`); h.style.backgroundImage = `url("${B.url(n)}")`; boden.append(h); });
      } else if (seite.bild === "schloss") {
        boden.style.backgroundImage = `url("${B.url("karte")}")`;
        boden.classList.add("ist-schloss");
      } else boden.style.backgroundImage = `url("${B.url(seite.bild)}")`;
      if (seite.grau) boden.classList.add("ist-grau");
      bild.append(boden);
      (seite.wer || []).forEach(([art, x, unten, breite, wie = "", spiegel = false], i) => {
        let k;
        if (art === "eis" || art === "blumen") k = ctx.einhorn(art === "eis" ? 0 : 1, { pose: wie || "steh", gross: 560 }).knoten;
        else if (art === "mama") k = B.einhorn({ maehne: 4, pose: wie || "steh", gross: 560 }).knoten;
        else if (/:/.test(art)) { const [b, n] = art.split(":"); k = B.ding(b, Number(n)); if (wie) k.classList.add(`ist-${wie}`); } else k = B.figur(art);
        k.classList.add("ei-auf-seite", `ist-${art.split(":")[0]}`);
        k.style.left = `${x}%`;
        k.style.bottom = `${unten}%`;
        k.style.width = `${breite}%`;
        k.style.setProperty("--d", `${i * 120}ms`);
        if (spiegel) k.classList.add("ist-links");
        bild.append(k);
      });
      const text = el("div", "ei-seite-text");
      const p = el("p", "", T.satz(seite.text));
      p.dataset.wer = T.wer(seite.text);
      const w = weiterKnopf(`W${s.takt}`);
      const wieder = el("button", "ei-rund ei-seite-nochmal");
      wieder.type = "button";
      wieder.setAttribute("aria-label", "Nochmals hören");
      wieder.append(el("span", "ei-ohr"));
      wieder.addEventListener("click", () => sagen(seite.text, { eigen: true }));
      text.append(wieder, p, w);
      const buehne = el("div", "ei-seite-buehne");
      buehne.append(bild);
      wirt.append(buehne, text);
      feld.append(wirt);
      hintergrund((ZWEITEILIG[seite.bild] || [seite.bild === "schloss" ? "karte" : seite.bild])[0], { klasse: "ist-weich ist-dunkel", grau: Boolean(seite.grau) });
      let gesagt = false;
      return {
        zeichne() {
          if (gesagt) return;
          gesagt = true;
          sagen(seite.text).then(() => w.classList.add("ist-reif"));
          window.setTimeout(() => w.classList.add("ist-reif"), 9000);
          // Die nächste Seite schon holen.
          const naechste = T.GESCHICHTEN[s.g]?.[s.seite + 1];
          if (naechste) { B.saetzeLaden([naechste.text]); if (/^b-|karte|titel/.test(naechste.bild)) B.bild(naechste.bild); }
        },
        groesse(W, H) {
          // Quer: das Bild füllt den Platz über dem Text, oben darf etwas
          // wegfallen. Hochkant: Bild oben, Text gross darunter.
          const hoch = W < H * 1.05;
          wirt.classList.toggle("ist-hoch", hoch);
          const platz = Math.max(120, H - text.offsetHeight);
          const breit = hoch ? Math.min(W * 1.12, H * 0.6 * 1.5) : Math.min(Math.max(W, platz * 1.5), (platz * 1.5) / 0.74);
          bild.style.width = `${breit}px`;
          bild.style.height = `${breit / 1.5}px`;
        },
        tipp: () => seite.text,
        geschichte: true,
      };
    }

    // --- Ein Kapitel ---------------------------------------------------------------------
    function kapitel() {
      const n = s.kap;
      const e = s.e;
      const bau = window.EinhornSzenen[n];
      const innen = bau(ctx, s.k);
      const kennung = `${n}|${e}|${args.nr}|${wer}`;
      let geschafftGezeigt = false;
      const fertigTafel = el("div", "ei-geschafft");
      let begonnen = false;
      return {
        zeichne() {
          innen.zeichne(s.k);
          if (!begonnen) {
            begonnen = true;
            // Wechselt man auf einem Gerät die Seite, wird die Szene neu
            // gebaut – angesagt wird die Etappe nur einmal.
            const jetzt = `${args.nr}|${s.takt}`;
            if (angesagt !== jetzt) { angesagt = jetzt; if (!s.k.geschafft) innen.anfang?.(); }
          }
          if (s.k.geschafft && !geschafftGezeigt) {
            geschafftGezeigt = true;
            const letzte = e + 1 >= L.KAPITEL[n].etappen;
            Promise.resolve(innen.warten?.()).then(() => window.setTimeout(() => {
              if (szene?.kennung !== kennung) return;
              B.klang("fertig");
              ctx.konfetti();
              if (!letzte) sagen(ctx.lob(), { hinten: true });
              const w = weiterKnopf(`W${s.takt}`);
              w.classList.add("ist-reif", "ist-gross");
              fertigTafel.append(w);
              feld.append(fertigTafel);
              window.setTimeout(() => fertigTafel.classList.add("ist-da"), 20);
            }, B.ruhig() ? 200 : innen.jubelNach || 1500));
          }
        },
        groesse: (w, h) => innen.groesse?.(w, h),
        tipp: () => (s.k.geschafft ? null : innen.tipp?.(s.k)),
        weg: () => innen.weg?.(),
        rolle: () => innen.rolle?.(),
        kennung,
        innen,
      };
    }

    // --- Der Ausklang: was es zu gewinnen gab -----------------------------------------
    function ende() {
      hintergrund("b-stall", {});
      const wirt = el("div", "ei-ende");
      const paar = el("div", "ei-ende-paar");
      const tiere = [0, 1].map((f) => ctx.einhorn(f, { pose: "jubel", gross: 480 }));
      tiere.forEach((t, f) => { if (f) t.knoten.classList.add("ist-links"); paar.append(t.knoten); });
      const preis = el("div", "ei-preis");
      const was = [null, () => B.figur("fohlen"), () => B.ding("schmuck", 0), () => B.ding("schmuck", 1), () => B.ding("schmuck", 2), () => B.ding("schmuck", 3)][s.kap];
      if (was) preis.append(el("span", "ei-strahlen"), was());
      const los = el("button", "ei-los ei-zur-insel");
      los.type = "button";
      los.setAttribute("aria-label", "Zurück zur Insel");
      const inselBild = el("span", "ei-insel-bild");
      inselBild.style.backgroundImage = `url("${B.url("karte")}")`;
      los.append(inselBild, el("span", "ei-pfeil"));
      los.addEventListener("click", () => ctx.nochmal());
      los.hidden = ctx.zuschauer();
      wirt.append(paar, preis, los);
      feld.append(wirt);
      return { zeichne() {}, tipp: () => null };
    }

    // ==========================================================================
    // Zeichnen
    // ==========================================================================
    function rolleSetzen(sitz) {
      if (!s?.allein || wer === sitz) return;
      wer = sitz;
      rollenZeigen();
      B.klang("wusch");
      // In den Kapiteln mit zwei Sichten wird die Szene neu gebaut.
      if (s.phase === "kapitel" && !szene?.rolle?.()) { szeneName = ""; zeichneSzene(); } else szene?.zeichne?.();
    }
    function rollenZeigen() {
      const da = Boolean(s?.allein && s.phase === "kapitel" && s.kap !== 4);
      rollen.hidden = !da;
      if (!da) return;
      rollen.innerHTML = "";
      for (const sitz of ["a", "b"]) {
        const f = L.figurVon(s, sitz);
        const k = el("button", `ei-rolle ist-${s.figuren[sitz].magie === null ? "offen" : f ? "blumen" : "eis"}${sitz === wer ? " ist-da" : ""}`);
        k.type = "button";
        k.dataset.sitz = sitz;
        k.setAttribute("aria-label", sitz === wer ? "Diese Seite siehst du gerade" : "Zur anderen Seite wechseln");
        k.append(ctx.einhornSitz(sitz, { pose: "steh", gross: 200 }).knoten);
        k.addEventListener("click", () => rolleSetzen(sitz));
        rollen.append(k);
      }
    }

    function szeneFuer() {
      const x = args.nr;
      if (s.phase === "profil") return [`profil|${x}`, warten];
      if (s.phase === "stall") return [`stall|${x}`, stall];
      if (s.phase === "karte") return [`karte|${x}|${s.alles}`, karte];
      if (s.phase === "geschichte") return [`g|${x}|${s.g}|${s.seite}`, geschichte];
      if (s.phase === "kapitel") return [`k|${x}|${s.kap}|${s.e}|${s.takt}|${window.EinhornSzenen[s.kap].einSicht ? "" : wer}`, kapitel];
      return [`ende|${x}`, ende];
    }

    function messen() {
      const W = knoten.clientWidth;
      const H = knoten.clientHeight;
      const hochkant = W < H * 1.05;
      knoten.classList.toggle("ist-hochkant", hochkant);
      knoten.classList.toggle("ist-flach", !hochkant && H < 480);
      knoten.classList.toggle("ist-buch", Boolean(szene?.geschichte));
      masse = { w: feld.clientWidth, h: feld.clientHeight, hochkant };
      knoten.style.setProperty("--w", `${masse.w}px`);
      knoten.style.setProperty("--h", `${masse.h}px`);
      szene?.groesse?.(masse.w, masse.h, hochkant);
    }

    function zeichneSzene() {
      const [name, bauen] = szeneFuer();
      if (name !== szeneName) {
        szene?.weg?.();
        szeneName = name;
        feld.innerHTML = "";
        feld.dataset.szene = s.phase === "kapitel" ? `k${s.kap}` : s.phase;
        knoten.dataset.szene = feld.dataset.szene;
        szene = bauen();
        knoten.classList.toggle("ist-buch", Boolean(szene.geschichte));
        rollenZeigen();
        punkteZeigen();
        messen();
        musikStellen();
        ruheUhr();
      }
      szene.zeichne(s);
    }
    function punkteZeigen() {
      punkte.innerHTML = "";
      if (s.phase !== "kapitel") return;
      for (let i = 0; i < L.KAPITEL[s.kap].etappen; i += 1) punkte.append(el("span", `ei-punkt${i < s.e ? " ist-fertig" : i === s.e ? " ist-jetzt" : ""}`));
    }

    // Was dieses Gerät sich merkt.
    function sichern() {
      if (s.phase === "profil") return;
      const alt = stand();
      const sitz = s.allein ? "a" : args.ich;
      if (!sitz) return;
      const f = s.figuren[sitz];
      const p = s.figuren[Z.anderer(sitz)];
      const lager = [...alt.lager].map(Number).map((x, i) => Math.max(x, s.lager[i]));
      if (s.phase === "ende") lager[s.kap - 1] = 0;
      if (s.phase === "kapitel" && !s.alles && s.e > 0 && !L.fertig(s.fort, s.kap)) lager[s.kap - 1] = Math.max(lager[s.kap - 1], s.e);
      merken({
        ich: { name: f.name || alt.ich.name, maehne: f.maehne || alt.ich.maehne, magie: f.magie === null ? alt.ich.magie : f.magie + 1 },
        partner: { name: p.name || alt.partner.name, maehne: p.maehne || alt.partner.maehne },
        fort: alt.fort | (s.alles && s.phase !== "ende" ? 0 : s.fort), lager: lager.join(""),
      });
    }

    function zeichne(neu) {
      const vorher = args;
      args = neu;
      s = neu.lage.s;
      if (!s) return;
      if (!s.allein) wer = neu.ich || "a";
      if (!vorher) vorleserZeigen();
      sichern();
      const gegen = neu.ich ? Z.anderer(neu.ich) : null;
      const fehlt = Boolean(gegen && neu.weg?.[gegen]);
      wegHinweis.textContent = fehlt ? `${neu.namen?.[gegen] || "Das andere Einhorn"} ist gerade nicht da` : "";
      if (fehlt !== wegHinweis.classList.contains("ist-da")) {
        wegHinweis.classList.toggle("ist-da", fehlt);
        window.clearTimeout(wegUhr);
        // Auch hörbar, falls niemand lesen kann – aber nicht bei jedem Wackler.
        if (fehlt) wegUhr = window.setTimeout(() => { if (knoten.isConnected && wegHinweis.classList.contains("ist-da")) sagen("weg", { eigen: true, still: true, hinten: true }); }, 4000);
      }
      knoten.dataset.zuege = String(neu.zuege.length);
      knoten.dataset.phase = s.phase;
      knoten.classList.toggle("ist-allein", s.allein);
      zeichneSzene();
    }

    const waechter = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (s) messen(); }) : null;
    waechter?.observe(knoten);
    B.laden(["wald", "steh"]);

    return { knoten, zeichne, fokus: () => {} };
  }

  // --- Das Titelbild im Menü -------------------------------------------------------
  function held() {
    const b = el("div", "ei-held");
    b.style.backgroundImage = `url("${B.url("titel")}")`;
    return b;
  }

  window.EinhornInsel = { stand, merken, SPEICHER };

  Z.starte({
    id: "einhorninsel",
    titel: "Einhorninsel",
    seite: "einhorninsel",
    unter: "Ein Abenteuer zu zweit: Graumel hat der Insel alle Farben genommen. Holt sie zurück – fünf Kapitel lang, und nur zusammen. Alles wird vorgelesen, und morgen geht es dort weiter, wo ihr aufgehört habt.",
    held,
    trenner: ".",
    gemeinsam: true,
    eigeneBuehne: true,
    stufen: { zusammen: { name: "Auf einem Gerät", sterne: 0, satz: "Ein Tablet für beide: Mit den zwei Köpfen wechselt ihr die Seite" } },
    stufenTitel: "Ohne zweites Gerät",
    liveZuerst: true,
    texte: { geschafft: "Kapitel geschafft – zusammen!" },
    lage,
    darf,
    auto,
    brett,
    computer: () => null,
    neuePartie: () => ({ saat: (1 + Math.floor(Math.random() * 0xfffffffe)) >>> 0 }),
    satz: (l) => ({ text: l.ende ? "Kapitel geschafft – zusammen!" : "Ihr spielt zusammen", sitz: null }),
    vorlesen: () => "",
    fuerPruefung: { L, T },
  });
})();
