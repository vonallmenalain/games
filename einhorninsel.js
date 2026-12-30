/*
 * Einhorninsel – ein Abenteuer zu zweit auf einer offenen Insel.
 *
 * Diese Datei baut den Rahmen (Namen, Magien, Insel, Geschichte, Ergebnis),
 * führt den Spielstand und meldet das Spiel bei zwei.js an. Dazu gehören:
 *   einhorninsel-logik.js   die Regeln und Züge
 *   einhorninsel-welt.js    die freie Welt, ohne Bild · -karten.js die Karten
 *   einhorninsel-buehne.js  die freie Welt, gezeichnet und abgeglichen
 *   einhorninsel-szenen.js  die vier Knobel-Orte · -szenen2.js drei weitere
 *   einhorninsel-ritt.js    der Reitplatz
 *   einhorninsel-fahrt.js   Lorenfahrt, Schatzsee, Drachenflug, Regenbogen
 *   einhorninsel-stall.js   Stall, Sattlerei, Inselkarte
 *   einhorninsel-bild.js    Bilder und Stimme · -texte.js alles Gesprochene
 *
 * Die Insel ist die Drehscheibe: Beide laufen frei herum, jede kann in den
 * Stall oder in die Sattlerei. Für ein Abenteuer ruft die eine, die andere
 * sagt ja. Was geschafft ist, merkt sich jedes Gerät (localStorage) und legt
 * es am Anfang auf den Tisch (Zug V…) – es gilt, was eines der beiden schon
 * weiss. So geht es morgen dort weiter, wo ihr heute aufgehört habt.
 *
 * Hinter dem Regenbogen liegt eine zweite Insel, die Geheime Insel (land 2):
 * eigene Karte, dreizehn Orte, eigene Sterne. Das Tor steht von Anfang an auf
 * der ersten Insel und geht auf, wenn dort in jeder Etappe mindestens zwei
 * der drei Sterne geholt sind (in der letzten des Murrturms reicht einer).
 *
 * Niemand sitzt fest: Fehlt die andere (wegZeigen), steht eine Tafel da, mit
 * der es weitergeht – auf die Insel, ohne sie weiter (K) oder allein mit
 * beiden Einhörnern. Der Weg zurück oben links führt aus jedem Ort zuerst
 * auf die Insel und erst von dort ins Menü.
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
  const BU = window.EinhornBuehne;
  const KARTEN = window.EinhornKarten;
  const SZ = window.EinhornSzenen;
  if (!Z || !L || !B || !T || !BU || !KARTEN || !SZ || document.body?.dataset?.page !== "einhorninsel") return;
  const { el } = B;
  const { knopf, kurz } = SZ;

  // --- Der Spielstand dieses Geräts ------------------------------------------
  const SPEICHER = "einhorninsel.stand2";
  const VORLESER = "einhorninsel.vorlesen";
  const tier = () => ({ name: 0, maehne: 0, magien: [], taler: 15, besitz: [], aus: L.leerAus(), deko: [], wand: 0, geholt: [], schmutz: 2, sauber: false, satt: false });
  const leer = () => ({ ich: tier(), partner: tier(), fort: L.leerFort(), mond: L.leerMond(), glanz: 0, gutschrift: [], erklaert: {}, ort: "stall", land: 1 });
  function stand() {
    const s = leer();
    try {
      const roh = JSON.parse(window.localStorage.getItem(SPEICHER) || "null");
      if (!roh || typeof roh !== "object") return s;
      for (const wer of ["ich", "partner"]) { Object.assign(s[wer], roh[wer] || {}); s[wer].aus = L.leerAus().map((_, i) => Number(s[wer].aus?.[i]) || 0); }
      s.fort = s.fort.map((l, n) => l.map((_, e) => Number(roh.fort?.[n]?.[e]) || 0));
      s.mond = s.mond.map((_, n) => Number(roh.mond?.[n]) || 0);
      for (const x of ["glanz", "gutschrift", "erklaert", "ort", "land"]) if (roh[x]) s[x] = roh[x];
    } catch { /* privat */ }
    return s;
  }
  function aendern(fn) {
    const s = stand();
    fn(s);
    try { window.localStorage.setItem(SPEICHER, JSON.stringify(s)); } catch { /* privat */ }
    return s;
  }
  const vonAdmin = () => { try { return new URLSearchParams(window.location.search).get("von") === "admin"; } catch { return false; } };

  const LOB = ["lob0", "lob1", "lob2", "lob3", "lob4"];
  const NAME = (n) => T.satz(`name${n}`);
  // Das Zeichen jedes Orts (Sammelbild, Nummer) – auf Tafeln und Karte.
  const ORTBILD = { stall: ["haeuser", 0], laden: ["haeuser", 1], reitplatz: ["haeuser", 2], wald: ["haeuser", 3], labyrinth: ["haeuser", 4], klinik: ["haeuser", 5], frost: ["haeuser", 6], tal: ["haeuser", 7], meer: ["haeuser", 8], flug: ["haeuser", 9], feuer: ["haeuser", 10], sturm: ["klein", 4], schloss: ["haeuser", 11], turm: ["land", 14],
    bruecke: ["haeuser2", 12], fluester: ["haeuser2", 0], raeuber: ["raeuber2", 0], baecker: ["haeuser2", 3], grotte: ["haeuser2", 2], dorf: ["haeuser2", 1], burg: ["haeuser2", 4], mine: ["haeuser2", 5], zucker: ["haeuser2", 6], palast: ["haeuser2", 7], garten: ["haeuser2", 8], bucht: ["haeuser2", 9], drachen: ["haeuser2", 10], sternschloss: ["haeuser2", 11] };
  const ortBild = (id, land) => (land === 2 && id === "stall" ? ["haeuser2", 14] : land === 2 && id === "laden" ? ["haeuser2", 15] : ORTBILD[id]);
  const MAGIENAME = ["licht", "pflanzen", "eis", "wasser", "feuer", "sturm", "regenbogen"];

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
    if (s.phase === "insel" && vonAdmin() && !s.alles) return `${sitz}Q`;
    const m = stand();
    const zeile = (f) => L.profilText({ name: f.name, maehne: f.maehne, magien: f.magien, aus: f.aus, fort: m.fort, mond: m.mond });
    // Zuerst, was zur Geheimen Insel gehört (O…), dann der Spielstand (V…).
    const zweite = (f) => L.insel2Text({ land: m.land, fort: m.fort, mond: m.mond, aus: f.aus });
    if (s.phase !== "profil") {
      // Hier ging es ohne mich weiter, oder ich bin allein weitergekommen:
      // Der Spielstand kommt noch einmal auf den Tisch.
      return s.allein ? null : [sitz + zweite(m.ich), sitz + zeile(m.ich)].find((z) => L.geht(s, z)) || null;
    }
    for (const [f, wer] of s.allein ? [["a", m.ich], ["b", m.partner]] : [[sitz, m.ich]]) {
      if (!s.insel2[f]) return f + zweite(wer);
      if (!s.profil[f]) return f + zeile(wer);
    }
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
    const funkel = knopf("ei-funkel", "Funkel gibt einen Tipp");
    funkel.append(B.figur("funkel"));
    const sagtText = el("p", "ei-sagt-text");
    sagtText.setAttribute("aria-live", "polite");
    const nochmal = knopf("ei-rund ei-nochmal", "Nochmals hören");
    nochmal.append(el("span", "ei-ohr"));
    const vorleser = knopf("ei-rund ei-vorleser", "");
    const punkte = el("div", "ei-punkte");
    sagt.append(funkel, sagtText, nochmal, vorleser, punkte);
    const heim = knopf("ei-heim", "Zurück auf die Insel", () => heimFragen());
    heim.append(B.ding("haeuser", 0));
    const rollen = el("div", "ei-rollen");
    const ausruf = el("div", "ei-ausruf");
    const ruf = el("div", "ei-ruf");
    const wegHinweis = el("div", "ei-weg");
    wegHinweis.setAttribute("aria-live", "polite");
    wegHinweis.inert = true;
    const meldung = el("p", "ei-meldung");
    meldung.setAttribute("aria-live", "polite");
    knoten.append(grund, feld, sagt, heim, rollen, ruf, ausruf, wegHinweis, meldung);

    let args = null;
    let s = null;
    let szene = null;
    let szeneName = "";
    let wer = "a";               // wessen Sicht (Sitz) – auf einem Gerät wechselbar
    let zuletztGesagt = [];
    let angesagt = "";
    let wegUhr = 0;
    let wegAlt = "";             // was die Tafel «nicht da» gerade zeigt
    let fehltSeit = 0;
    let wegGesagt = {};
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

    // In der freien Welt ist die Blase nur da, solange jemand spricht.
    let blaseUhr = 0;
    function blase(ids) {
      zuletztGesagt = ids;
      const texte = ids.map((id) => T.satz(id)).filter(Boolean).join(" ");
      sagtText.textContent = texte;
      sagt.classList.toggle("ist-lang", texte.length > (masse.hochkant ? 70 : knoten.clientWidth < 760 ? 60 : 125));
      sagt.dataset.wer = T.wer(ids[0]);
      sagt.classList.add("ist-da");
      window.clearTimeout(blaseUhr);
      blaseUhr = window.setTimeout(() => sagt.classList.remove("ist-da"), 2600 + texte.length * 75);
    }
    // sagen: für beide (nur das vorlesende Gerät spricht). eigen: nur hier.
    function sagen(ids, { eigen = false, still = false, hinten = false } = {}) {
      const liste = (Array.isArray(ids) ? ids : [ids]).filter((id) => T.TEXTE[id]);
      if (!liste.length) return Promise.resolve(false);
      if (!still) blase(liste);
      if (!eigen && !liest()) return new Promise((ok) => window.setTimeout(() => ok(true), Math.min(6000, 600 + T.satz(liste[0]).length * 45)));
      return B.sprich(liste, { hinten });
    }
    const nochmalSagen = () => { if (zuletztGesagt.length) { blase(zuletztGesagt); B.sprich(zuletztGesagt); } };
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
      ruhe = window.setTimeout(() => { if (knoten.isConnected && szene?.tipp) { funkel.classList.add("ist-ruf"); ruhe = 0; } }, 24000);
    }

    const weltId = () => L.WELTEN[s?.w]?.id || "";
    // Jede Gegend hat ihre Stimmung: leise zum Schleichen, mutig, wo es
    // rundgeht. In der Klanggrotte ist es still – dort spielen die beiden.
    const MUSIK = { flug: "m-flug", reitplatz: "m-ritt", bruecke: "m-sterne", fluester: "m-geheim", raeuber: "m-leise", raeuber4: "m-mutig", baecker: "m-zucker", grotte: "", dorf: "m-mutig", burg: "m-leise", burg4: "m-mutig", mine: "m-ritt", zucker: "m-zucker", zucker3: "m-mutig", palast: "m-sterne", garten: "m-leise", bucht: "m-ritt", drachen: "m-flug", sternschloss: "m-sterne", stern4: "m-mutig" };
    function musikFuer() {
      if (s?.phase === "geschichte" && s.g === `w${L.STERNSCHLOSS}nach`) return "m-fest";
      if (s?.phase !== "kapitel") return s?.land === 2 ? "m-geheim" : "m-insel";
      return MUSIK[s.k?.karte] ?? MUSIK[weltId()] ?? (L.WELTEN[s.w].art === "aufgabe" ? "m-insel" : "m-welt");
    }
    function musikStellen() {
      if (!liest() || document.hidden) { B.musikAus(); return; }
      const stueck = musikFuer();
      if (stueck) B.musikAn(stueck); else B.musikAus();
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
    // Wessen Spielstand hier geführt wird: im Duell nur der eigene.
    const meinTeil = (sitz) => (s.allein ? (sitz === "b" ? "partner" : "ich") : "ich");
    const trachtVon = (sitz) => { const aus = Object.fromEntries(L.TRACHT.map((x, i) => [x, s.figuren[sitz].aus[i] || 0])); return { ...aus, glanz: L.glanz(s.fort) }; };
    const aussehen = (sitz) => { const t = trachtVon(sitz); return { maehne: s.figuren[sitz].maehne || (sitz === "a" ? 3 : 1), schmuck: t, spur: t.spur }; };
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
      // Die andere ist gerade nicht da (Seite zu, Tablet weggelegt).
      fehlt: () => !s.allein && args.modus === "duell" && !args.gegenDa,
      einhorn: (figur, o = {}) => B.einhorn({ ...aussehen(L.sitzVon(s, figur)), ...o }),
      aussehen: (figur) => aussehen(L.sitzVon(s, figur)),
      einhornSitz: (sitz, o = {}) => B.einhorn({ ...aussehen(sitz), ...o }),
      name: (figur) => NAME(s.figuren[L.sitzVon(s, figur)].name) || "Einhorn",
      s: () => s,
      masse: () => masse,
      ausrufen,
      wechseln: (figur) => rolleSetzen(L.sitzVon(s, figur)),
      lob: () => LOB[(s.zahl + s.w) % LOB.length],
      schluessel: () => `${args?.modus}|${args?.raum}|${args?.nr}|${args?.saat}`,
      teilen: () => { meldung.textContent = ""; rahmen.teilen?.(meldung); },
      vonAdmin: vonAdmin(),
      tippUhr: ruheUhr,
      weiterKnopf,
      duell: () => args?.modus === "duell",
      konfetti: (ziel) => window.LernappKids?.burstConfetti?.(ziel || knoten, 46),
      live: () => (args.modus === "duell" ? Z.live(args.raum) : null),
      runde: () => ((Number(args.nr) || 0) % 100) * 100 + (s.takt % 100),
      ORTBILD, NAME, ortBild: (id) => ortBild(id, s.land),
      // Der Spielstand der Figur, die gerade schaut (oder von figur).
      mein: (figur = null) => stand()[meinTeil(figur === null ? wer : L.sitzVon(s, figur))],
      meinAendern: (fn, figur = null) => aendern((x) => fn(x[meinTeil(figur === null ? wer : L.sitzVon(s, figur))], x)),
      aussehenSetzen(aus, figur = null) { ctx.meinAendern((m) => { m.aus = [...aus]; }, figur);
        const da = s.figuren[figur === null ? wer : L.sitzVon(s, figur)].aus;
        const [neu, mehr] = [L.ausText(aus), L.mehrText(aus)];
        if (neu !== L.ausText(da)) ctx.zug(`A${neu}`, figur);
        if (mehr !== L.mehrText(da)) ctx.zug(`B${mehr}`, figur);
      },
      magien: (figur) => L.magienVon(s)[figur],
    };

    // Ein grosses Wort, das kurz über der Bühne steht.
    let ausrufUhr = 0;
    function ausrufen(text, klasse = "") {
      window.clearTimeout(ausrufUhr);
      ausruf.className = `ei-ausruf ${klasse}`.trim();
      ausruf.textContent = text;
      void ausruf.offsetWidth;
      ausruf.classList.add("ist-da");
      ausrufUhr = window.setTimeout(() => ausruf.classList.remove("ist-da"), 2600);
    }

    // Der Pfeil weiter: gross, unten rechts. Er kommt, wenn der Satz zu
    // Ende ist – oder nach ein paar Sekunden.
    function weiterKnopf(code) {
      const k = knopf("ei-weiter", "Weiter", () => { k.disabled = true; B.klang("tipp"); ctx.zug(code); window.setTimeout(() => { k.disabled = false; }, 900); });
      k.append(el("span", "ei-pfeil"));
      return k;
    }

    // Eine Frage mit Bild, Kreuz und Haken – der kleine Knopf davor ist
    // schnell getroffen.
    function fragen({ satz, bild, jaWort, ja, neinWort = "Nein, weiterspielen" }) {
      if (feld.querySelector(".ei-decke")) return;
      B.klang("tipp");
      const decke = el("div", "ei-decke");
      const tafel = el("div", "ei-frage");
      const gut = knopf("ei-los", jaWort, () => {
        const vorher = szene;
        decke.remove();
        ja();
        window.setTimeout(() => { if (szene === vorher && !feld.querySelector(".ei-decke")) vorher?.pause?.(false); }, 2500);
      });
      gut.append(el("span", "ei-haken"));
      const nein = knopf("ei-los ist-nein-knopf", neinWort, () => { B.klang("tipp"); decke.remove(); szene?.pause?.(false); });
      nein.append(el("span", "ei-kreuz"));
      const zeichen = el("div", "ei-frage-bild");
      zeichen.append(...bild);
      const reihe = el("div", "ei-frage-knoepfe");
      reihe.append(nein, gut);
      tafel.append(zeichen, el("p", "", T.satz(satz)), reihe);
      decke.append(tafel);
      feld.append(decke);
      szene?.pause?.(true);
      sagen(satz, { eigen: true, still: true });
    }
    // Mitten im Abenteuer heim auf die Insel – das geht immer, auch wenn die
    // andere fehlt. Wer die Magien neu verteilt, hat danach wieder die alten.
    const heimGeht = () => Boolean(s) && !ctx.zuschauer() && ((s.phase === "kapitel" && !s.ergebnis) || (s.phase === "magie" && Boolean(s.vorMagien)));
    function heimFragen() {
      if (!heimGeht()) return;
      const { takt } = s;
      fragen({ satz: "heim", bild: [B.ding("haeuser", 0)], jaWort: "Ja, zurück auf die Insel", ja: () => ctx.zug(`U${takt}`) });
    }
    // Allein weiter: beide Einhörner auf diesem Gerät. Der Raum bleibt, wo er
    // ist – im Menü unter «Weiterspielen».
    function alleinFragen() {
      if (!rahmen.allein || ctx.zuschauer()) return;
      const { ruft } = s;
      fragen({
        satz: "allein", bild: [paarZeichen()], jaWort: "Ja, allein weiterspielen",
        ja: () => { if (ruft?.von === wer) aendern((x) => { x.ort = weltName(ruft.n); }); B.klang("fertig"); rahmen.allein("zusammen"); },
      });
    }
    const weltName = (n) => L.WELTEN[n]?.id || "stall";
    function paarZeichen() {
      const paar = el("span", "ei-paar");
      for (const f of [0, 1]) { const k = el("span", `ei-paar-tier ist-${f}`); k.append(ctx.einhorn(f, { pose: "steh", gross: 200, klasse: f ? "ist-links" : "" }).knoten); paar.append(k); }
      return paar;
    }

    // --- Wenn die andere fehlt ---------------------------------------------------
    /*
     * Die Tafel sagt, wer fehlt, und zeigt, wie es trotzdem weitergeht. Sie
     * kommt, wenn das andere Gerät weg ist, die eigene Verbindung fehlt oder
     * man schon lange auf die andere wartet (sie ist da, tut aber nichts).
     */
    const WARTEN_MS = 15000;
    let wartetSeit = 0;
    const wartetAufAndere = () => Boolean(s) && !s.allein && !ctx.zuschauer() && ["wahl", "magie"].includes(s.phase) && s.bereit[wer] && !s.bereit[Z.anderer(wer)];
    function wegZeigen() {
      const jetzt = performance.now();
      const duell = args?.modus === "duell" && !ctx.zuschauer();
      const wartet = duell && wartetAufAndere();
      if (!wartet) wartetSeit = 0; else if (!wartetSeit) wartetSeit = jetzt;
      const offline = duell && args.verbunden === false;
      const fehlt = duell && (offline || !args.gegenDa);
      if (!fehlt) fehltSeit = 0; else if (!fehltSeit) fehltSeit = jetzt;
      const lange = fehlt && jetzt - fehltSeit > (offline ? 5000 : 1200);
      const langsam = !fehlt && wartet && jetzt - wartetSeit > WARTEN_MS;
      const zeigen = (lange || langsam) && !["profil", "ende"].includes(s.phase) && !s.ergebnis;
      const name = args?.namen?.[Z.anderer(wer)] || "Das andere Einhorn";
      const art = !zeigen ? "" : `${offline ? "netz" : langsam ? "langsam" : "weg"}|${name}|${heimGeht()}|${wartet}|${s.phase}`;
      if (art === wegAlt) { if (wegPlatz()) messen(); return; }
      const vorher = wegAlt;
      wegAlt = art;
      wegHinweis.classList.toggle("ist-da", zeigen);
      knoten.classList.toggle("hat-weg", zeigen);
      if (!zeigen) {
        wegHinweis.inert = true;
        if (wegPlatz()) messen();
        if (/^weg/.test(vorher) && args?.gegenDa && !s.ergebnis) einmalSagen("wegwieder", 20000);
        return;
      }
      wegHinweis.inert = false;
      wegHinweis.innerHTML = "";
      wegHinweis.append(el("b", "ei-weg-text", offline ? "Gerade keine Verbindung" : langsam ? `${name} braucht noch ein bisschen` : `${name} ist gerade nicht da`));
      const dazu = (klasse, wort, zeichen, tun) => { const k = knopf(`ei-weg-knopf ist-${klasse}`, wort, tun); k.append(zeichen, el("span", "", wort)); wegHinweis.append(k); };
      if (heimGeht()) dazu("heim", "Zur Insel", B.ding("haeuser", 0), heimFragen);
      if (wartet) dazu("weiter", "Schon weiter", el("i", "ei-pfeil"), () => { B.klang("tipp"); ctx.zug("K"); });
      if (rahmen.allein && !langsam && ["insel", "kapitel"].includes(s.phase)) dazu("allein", "Allein weiter", paarZeichen(), alleinFragen);
      if (wegPlatz()) messen();
      if (s.phase !== "geschichte") einmalSagen(offline ? "ohnenetz" : wartet ? "ohnewarten" : heimGeht() ? "wegort" : "weg", 90000);
    }
    /*
     * Die Tafel liegt auf nichts drauf: Sie hat ihren eigenen Platz unter der
     * Sprechblase, auf einem quer gehaltenen Handy als Spalte links, und die
     * Szene bekommt den Rest (--weg-hoch, --weg-breit am .ei-feld). Wo das
     * Bild alles füllt, rücken die Knöpfe am Rand darunter (--weg-unten).
     * Sagt, ob sich etwas verschoben hat: Dann muss neu gemessen werden.
     */
    let wegLage = "";
    let wegHoch = 0;
    let wegOben = 0;
    let wegFuer = "";
    function wegPlatz() {
      const hat = (k) => knoten.classList.contains(k);
      const an = Boolean(wegAlt) && !hat("ist-offen") && !hat("ist-buch");
      const ganz = hat("ist-frei") || knoten.dataset.szene === "flug";
      const spalte = an && hat("ist-flach") && !ganz;
      knoten.classList.toggle("ist-wegspalte", spalte);
      const breit = spalte ? wegHinweis.offsetWidth + 10 : 0;
      let hoch = 0;
      let unten = 0;
      // Die Spalte beginnt neben der Sprechblase; reicht die bis über sie, darunter.
      if (spalte && !hat("hat-heim")) wegOben = Math.max(66, sagt.offsetTop + sagt.offsetHeight + 7);
      else if (an && !spalte) {
        // Die Sprechblase wächst mit dem Satz. Die Tafel weicht aus, springt
        // beim nächsten kurzen Satz aber nicht zurück.
        const fuer = `${knoten.clientWidth}x${knoten.clientHeight}|${szeneName}`;
        if (fuer !== wegFuer) { wegFuer = fuer; wegOben = 0; }
        wegOben = Math.max(wegOben, sagt.offsetTop + sagt.offsetHeight + 9);
        unten = wegOben + wegHinweis.offsetHeight + 12;
        if (!ganz) hoch = Math.max(0, unten - (feld.offsetTop - wegHoch));
      }
      const oben = unten || (spalte && !hat("hat-heim")) ? wegOben : 0;
      const lage = `${breit}|${hoch}|${unten}|${oben}`;
      if (lage === wegLage) return false;
      wegLage = lage;
      wegHoch = hoch;
      wegHinweis.style.top = oben ? `${oben}px` : "";
      for (const [name, wert] of [["--weg-breit", breit], ["--weg-hoch", hoch], ["--weg-unten", unten]]) knoten.style.setProperty(name, `${wert}px`);
      return true;
    }
    // Auch hörbar, falls niemand lesen kann – aber nicht bei jedem Wackler.
    function einmalSagen(id, abstand) {
      const jetzt = performance.now();
      if (wegGesagt[id] && jetzt - wegGesagt[id] < abstand) return;
      wegGesagt[id] = jetzt;
      sagen(id, { eigen: true, hinten: true });
    }
    // Die Tafel hängt an der Zeit, nicht nur an neuen Zügen.
    function wegUhrStellen() {
      if (wegUhr) return;
      wegUhr = window.setInterval(() => {
        if (!knoten.isConnected) { window.clearInterval(wegUhr); wegUhr = 0; return; }
        if (s) wegZeigen();
      }, 500);
    }

    // ==========================================================================
    // Die Szenen des Rahmens
    // ==========================================================================
    /*
     * Zwei kurze Augenblicke, in denen beide Geräte etwas liefern: die
     * Spielstände am Anfang, und wenn die Liste der Züge lang geworden ist,
     * eine frische Partie. Kommt nichts, geht es von selbst weiter – hier
     * ist nichts zu tippen, also darf es hier nie stehen bleiben.
     */
    const OHNE_MS = { weg: 3500, da: 12000 };
    const warten = (tun) => {
      const k = el("div", "ei-warten");
      k.append(B.figur("funkel"));
      feld.append(k);
      hintergrund("b-stall", { klasse: "ist-dunkel" });
      const seit = performance.now();
      const uhr = window.setInterval(() => {
        if (!knoten.isConnected) { window.clearInterval(uhr); return; }
        if (s && !ctx.zuschauer()) tun(performance.now() - seit);
      }, 500);
      return { zeichne() {}, weg: () => window.clearInterval(uhr) };
    };
    const vorstellen = () => {
      let zuletzt = 0;
      return warten((ms) => {
        if (s.phase !== "profil" || ms - zuletzt < 2500) return;
        if (!s.profil[wer]) { if (ms > 4000) { zuletzt = ms; const z = auto(args.lage, wer); if (z) zug(z); } return; }
        if (!s.allein && ms > (args.gegenDa ? OHNE_MS.da : OHNE_MS.weg)) { zuletzt = ms; ctx.zug("K"); }
      });
    };
    const ende = () => {
      const erst = s.allein || args.ich === "a" ? 60 : 2600;
      let zuletzt = 0;
      window.setTimeout(() => { if (s?.phase === "ende") rahmen.nochmal?.(); }, erst);
      return warten((ms) => { if (s.phase === "ende" && ms > erst + 2000 && ms - zuletzt > 3000) { zuletzt = ms; rahmen.nochmal?.(); } });
    };

    // --- Name und Mähne ------------------------------------------------------------
    function wahl() {
      hintergrund("b-stall", { py: 0.7 });
      const wirt = el("div", "ei-stall");
      const links = el("div", "ei-stall-tier");
      const bild = ctx.einhornSitz(wer, { pose: "steh", gross: 560 });
      const namensschild = el("div", "ei-schild");
      links.append(bild.knoten, namensschild);
      const rechts = el("div", "ei-tafel");
      wirt.append(links, rechts);
      feld.append(wirt);
      let schritt = 0;           // 1 Name, 2 Mähne, 5 alles gewählt, 4 warten
      let gebaut = "";
      let fuer = wer;
      const schrittVon = (f, bereit) => (bereit ? 4 : !f.name ? 1 : !f.maehne ? 2 : 5);
      function bauen(f, bereit) {
        rechts.innerHTML = "";
        const w = el("div", `ei-wahl ist-${schritt}`);
        if (schritt === 1) for (let n = 1; n <= L.NAMEN; n += 1) { const k = knopf("ei-name-knopf", "", () => { ctx.sage(`name${n}`, { eigen: true }); B.klang("nimm"); ctx.zug(`N${n}`); }); k.textContent = NAME(n); w.append(k); }
        if (schritt === 2 || schritt === 5) w.append(...farbKnoepfe(f));
        rechts.append(w);
        if (schritt === 5) {
          const name = knopf("ei-name-knopf ei-name-neu", "Anderer Name", () => { const n = (f.name % L.NAMEN) + 1; ctx.sage(`name${n}`, { eigen: true }); ctx.zug(`N${n}`); });
          name.textContent = NAME(f.name);
          const los = knopf("ei-los", "Fertig", () => { B.klang("fertig"); ctx.zug("X"); });
          los.append(el("span", "ei-haken"));
          rechts.append(name, los);
        }
        if (bereit) warteZeile(rechts);
      }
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
          bild.aussehen(aussehen(wer));
          bild.knoten.classList.toggle("ist-blass", !f.maehne);
          namensschild.textContent = f.name ? NAME(f.name) : "";
          namensschild.hidden = !f.name;
          const schluessel = `${wer}|${neu}|${f.name}|${f.maehne}|${s.bereit.a}${s.bereit.b}`;
          if (schluessel === gebaut) return;
          gebaut = schluessel;
          const wechsel = neu !== schritt;
          schritt = neu;
          bauen(f, bereit);
          passen();
          if (!wechsel) return;
          if (schritt === 1 || schritt === 2) sagen(`stall${schritt}`, { eigen: true, hinten: schritt > 1 });
          else if (schritt === 4) sagen("stallwarte", { eigen: true });
          else { bild.pose("jubel"); window.setTimeout(() => { if (schritt === 5) bild.pose("steh"); }, 1300); }
        },
        tipp: () => (schritt === 1 || schritt === 2 ? `stall${schritt}` : schritt === 4 ? "stallwarte" : null),
      };
    }
    function farbKnoepfe(f) {
      return Array.from({ length: L.MAEHNE_BIS }, (_, i) => i + 1).filter((n) => L.maehneDa(s.fort, n)).map((n) => {
        const k = knopf(`ei-farbe${n === L.REGENBOGEN ? " ist-regenbogen" : ""}`, `Mähne ${n}`, () => { B.klang("nimm"); ctx.zug(`F${n}`); });
        k.dataset.farbe = String(n);
        if (n !== L.REGENBOGEN) k.style.background = B.cssFarbe(B.MAEHNEN[n]);
        k.classList.toggle("ist-gewaehlt", f.maehne === n);
        return k;
      });
    }
    function warteZeile(wirt) {
      const w = el("div", "ei-warte-zeile");
      w.append(ctx.einhornSitz(Z.anderer(wer), { pose: "steh", gross: 240, klasse: "ist-schatten" }).knoten);
      const zurueck = knopf("ei-rund ei-zurueck", "Nochmals ändern", () => ctx.zug("Y"));
      zurueck.append(el("span", "ei-pfeil ist-links"));
      wirt.append(w, zurueck);
    }

    // --- Die sechs Magien verteilen -------------------------------------------------
    /*
     * In der Mitte sechs Steine. Wer tippt, nimmt; ein Tipp auf den eigenen
     * legt zurück. Auf einem Gerät wählt das erste Einhorn drei, das zweite
     * bekommt von selbst den Rest.
     */
    function magie() {
      hintergrund("b-wald", { py: 0.8, klasse: "ist-weich" });
      const wirt = el("div", "ei-magiewahl");
      const seiten = [0, 1].map((f) => {
        const k = el("div", `ei-magieseite ist-${f}`);
        const t = ctx.einhorn(f, { pose: "steh", gross: 420, klasse: f ? "ist-links" : "" });
        const plaetze = [0, 1, 2].map(() => el("span", "ei-magieplatz"));
        const reihe = el("div", "ei-magieplaetze");
        reihe.append(...plaetze);
        const schild = el("div", "ei-schild", ctx.name(f));
        k.append(t.knoten, schild, reihe);
        return { k, t, plaetze };
      });
      const mitte = el("div", "ei-magiesteine");
      const steine = MAGIENAME.slice(0, L.MAGIEN).map((name, m) => {
        const b = knopf(`ei-magiestein ist-m${m}`, `${name} – Magie`, () => {
          if (ctx.zuschauer()) return;
          const sitz = s.allein ? (s.magien.a.length < 3 || s.magien.a.includes(m) ? "a" : "b") : wer;
          const hat = s.magien[sitz].includes(m);
          if (!hat && (s.magien.a.includes(m) || s.magien.b.includes(m))) { B.klang("boing"); kurz(b, "ist-nein", 450); return; }
          if (!hat && s.magien[sitz].length >= 3) { B.klang("boing"); kurz(seiten[L.figurVon(s, sitz)].k, "ist-nein", 450); return; }
          B.klang(hat ? "tipp" : SZ.MAGIEKLANG[m]);
          if (!hat) sagen(`magie${m}`, { eigen: true });
          ctx.zug(`${hat ? "G" : "T"}${m}`, L.figurVon(s, sitz));
        });
        b.style.setProperty("--farbe", SZ.FARBEM[m]);
        b.append(B.ding("magien", m));
        mitte.append(b);
        return b;
      });
      const los = knopf("ei-los ei-magielos", "Fertig", () => { B.klang("fertig"); if (s.allein) { ctx.zug("X", 0); ctx.zug("X", 1); } else ctx.zug("X"); });
      los.append(el("span", "ei-haken"));
      const doch = knopf("ei-rund ei-magiedoch", "Nochmals ändern", () => ctx.zug("Y"));
      doch.append(el("span", "ei-pfeil ist-links"));
      wirt.append(seiten[0].k, mitte, seiten[1].k, los, doch);
      feld.append(wirt);
      let begonnen = false;
      let warte = false;
      return {
        zeichne() {
          const M = L.magienVon(s);
          steine.forEach((b, m) => {
            const f = M[0].includes(m) ? 0 : M[1].includes(m) ? 1 : -1;
            b.classList.toggle("ist-weg", f >= 0);
            b.dataset.bei = String(f);
          });
          seiten.forEach(({ k, plaetze, t }, f) => {
            plaetze.forEach((p, i) => {
              const m = M[f][i];
              if (p.dataset.m === String(m)) return;
              p.dataset.m = String(m);
              p.innerHTML = "";
              p.style.setProperty("--farbe", m === undefined ? "#cfc3ea" : SZ.FARBEM[m]);
              if (m !== undefined) p.append(B.ding("magien", m));
            });
            const bereit = s.bereit[L.sitzVon(s, f)];
            if (k.classList.contains("ist-bereit") !== bereit) t.pose(bereit ? "jubel" : "steh");
            k.classList.toggle("ist-bereit", bereit);
            k.classList.toggle("ist-ich", !s.allein && f === ctx.figur());
          });
          // Auf einem Gerät: Hat das eine drei, bekommt das andere den Rest.
          if (s.allein && M[0].length === 3 && M[1].length < 3) { const rest = [0, 1, 2, 3, 4, 5].find((m) => !M[0].includes(m) && !M[1].includes(m)); window.setTimeout(() => { if (s.phase === "magie" && L.magienVon(s)[0].length === 3) ctx.zug(`T${rest}`, 1); }, 160); }
          const ich = s.allein ? M[0].length + M[1].length === 6 : M[ctx.figur()].length === 3;
          const bereit = !s.allein && s.bereit[wer];
          los.hidden = ctx.zuschauer() || !ich || bereit;
          doch.hidden = !bereit;
          if (!begonnen) { begonnen = true; sagen("magiewahl"); }
          if (bereit && !warte) sagen("stallwarte", { eigen: true });
          warte = bereit;
        },
        tipp: () => "tmagie",
      };
    }

    // --- Die Insel --------------------------------------------------------------------
    // Wohin es als Nächstes geht, und was dazu gesagt wird.
    const naechster = () => L.naechster(s.fort, s.land);
    const wohinSatz = (n) => (!n ? (s.land === 2 ? "zufertig2" : "zufertig") : L.fertig(s.fort, n) ? "zusterne" : `zu${n}`);
    // Die Truhen beider Inseln stehen in einer Liste; die der zweiten ab 40.
    const TRUHE2 = 40;
    function insel() {
      hintergrund("", {});
      const wirt = el("div", "ei-inselwirt");
      feld.append(wirt);
      const saat = (s.saat ^ Math.imul(s.takt + 7, 0x9e3779b1)) >>> 0;
      const figur = ctx.zuschauer() ? null : ctx.figur();
      // Was der Regenbogen schon hat und was er braucht: zwei je Etappe (sterneNoetig).
      const bogenStand = () => { const l = L.orte(1); return { sterne: l.reduce((x, n) => x + L.bogenSterne(s.fort, n), 0), alle: l.reduce((x, n) => x + L.bogenBraucht(n), 0) }; };
      const ortInfo = (name) => {
        const n = L.nummer(name);
        if (n < 1) return { auf: true };
        const auf = s.alles || L.offen(s.fort, n);
        // Der Regenbogen: grau, bis hier jede Etappe genug Sterne hat.
        if (n === L.BRUECKE) return auf ? { auf: true, offen: true, neu: !L.drueben(s.fort) } : { auf: true, offen: false, ...bogenStand() };
        const da = L.alleSterne(s.fort, L.WELTEN[n].land);
        return { auf, sterne: L.sterneVon(s.fort, n), alle: L.etappen(n) * 3, braucht: L.WELTEN[n].nach && da >= L.WELTEN[n].ab ? String(L.WELTEN[n].nach.length) : Math.max(0, L.WELTEN[n].ab - da), neu: auf && !L.sterneVon(s.fort, n), fertig: L.fertig(s.fort, n) };
      };
      let eisen = 0;
      let offenesHaus = null;    // die Tafel, die gerade offen ist
      const zweite = s.land === 2;
      const plus = zweite ? TRUHE2 : 0;
      // Drüben ist es dämmrig. Mit jedem Ort, der geschafft ist, wird es heller.
      const daemmer = zweite ? 0.9 * (1 - L.orte(2).filter((n) => L.fertig(s.fort, n)).length / L.orte(2).length) : 0;
      const bu = BU.baue(ctx, {
        karte: zweite ? KARTEN.insel2 : KARTEN.insel, name: zweite ? "insel2" : "insel", daemmer, siebte: s.alles || L.siebte(s.fort), magien: L.magienVon(s), saat, runde: ctx.runde(), ich: s.allein ? 0 : figur, allein: s.allein, live: ctx.live(),
        geholt: new Set(figur === null ? [] : ctx.mein().geholt.filter((x) => (x >= TRUHE2) === zweite).map((x) => x - plus)), startOrt: stand().ort, ort: ortInfo, wohin: () => L.WELTEN[naechster()]?.id || "stall",
        geld: () => (figur === null ? 0 : ctx.mein(bu?.aktiv?.() ?? 0).taler),
        beimOrt: (name, f) => schildZeigen(name, f), betreten: (name, f) => betreten(name, f),
        ereignis(e, W) {
          if (e.art === "gerufen") sagen("klingelt", { eigen: true });
          else if (e.art === "muede" && (s.allein || e.f === figur)) sagen("muede", { eigen: true });
          else if (e.art === "truhe" && !W.stumm && figur !== null) { const d = W.dinge.find((x) => x.id === e.id); const nr = d ? bu.E.truheNr(W, d) : -1; for (const f of s.allein ? [0, 1] : [figur]) ctx.meinAendern((m) => { if (nr >= 0 && !m.geholt.includes(nr + plus)) m.geholt.push(nr + plus); }, f); sagen("truhe", { eigen: true }); }
          einnehmen(W);
        },
      });
      wirt.append(bu.knoten);
      // Hufeisen, die auf der Insel gefunden werden, bekommen beide.
      const schon = bu.E.hufeisen(bu.W);
      function einnehmen(W) {
        const neu = bu.E.hufeisen(W) - schon - eisen;
        if (neu <= 0 || figur === null) return;
        eisen += neu;
        for (const f of s.allein ? [0, 1] : [figur]) ctx.meinAendern((m) => { m.taler += neu; }, f);
        bu.geldNeu();
      }

      // Das Schild vor einem Haus: Name, Zeichen, Tür auf.
      const schild = el("div", "ei-ortschild");
      schild.hidden = true;
      wirt.append(schild);
      const kartenKnopf = knopf("ei-kartenknopf", "Die Karte der Insel", () => oeffnen((zu) => window.EinhornStall.karte(ctx, { bu, zu, ortInfo, naechster: naechster() }), "karte"));
      kartenKnopf.append(B.ding("klein", 6));
      if (figur !== null) wirt.append(kartenKnopf);
      if (ctx.duell()) { const link = knopf("ei-linkknopf", "", () => ctx.teilen()); link.textContent = "Link"; wirt.append(link); }
      const platz = el("div", "ei-ueberplatz");
      wirt.append(platz);

      let schildFuer = "";
      function schildZeigen(name, f) {
        if (figur === null) return;
        schildFuer = name || "";
        schild.hidden = !name || Boolean(offenesHaus);
        if (!name) return;
        const n = L.nummer(name);
        const info = ortInfo(name);
        schild.innerHTML = "";
        schild.classList.toggle("ist-zu", info.auf === false);
        const text = el("div", "ei-ortschild-text");
        text.append(el("b", "", n > 0 ? T.satz(`titel${n}`) : name === "stall" ? "Stall" : "Sattlerei"));
        if (info.alle) text.append(sterneZeile(info.sterne, info.alle));
        const rein = knopf("ei-los ei-ortschild-los", "Hineingehen", () => betreten(name, f));
        rein.append(info.auf === false ? el("span", "ei-schloss") : el("span", "ei-pfeil"));
        schild.append(n === L.BRUECKE && !info.offen ? B.ding("haeuser2", 13, "ei-ortschild-bild") : B.ding(...ortBild(name, s.land), "ei-ortschild-bild"), text, rein);
      }
      function betreten(name, f) {
        if (offenesHaus || figur === null) return;
        if (s.allein && L.sitzVon(s, f) !== wer) { wer = L.sitzVon(s, f); }
        B.klang("tipp");
        const n = L.nummer(name);
        if (n === L.BRUECKE) oeffnen(brueckentafel, name);
        else if (n > 0) oeffnen((zu) => welttafel(n, zu), name);
        else if (name === "stall") oeffnen((zu) => window.EinhornStall.stall(ctx, { zu, umkleiden: () => bu.aussehenNeu(), farbKnoepfe }), name);
        else oeffnen((zu) => window.EinhornStall.laden(ctx, { zu, umkleiden: () => bu.aussehenNeu(), geld: () => bu.geldNeu() }), name);
      }
      function oeffnen(bauen, name) {
        if (offenesHaus) return;
        const decke = el("div", `ei-ueber ist-${name}`);
        const zu = () => {
          if (!offenesHaus) return;
          offenesHaus.innen?.weg?.();
          decke.remove();
          offenesHaus = null;
          bu.pause(false);
          bu.geldNeu();
          knoten.classList.remove("ist-offen");
          schildZeigen(schildFuer, bu.aktiv());
          szene?.punkte?.();
        };
        offenesHaus = { name, zu, innen: null };
        bu.pause(true, name);
        knoten.classList.add("ist-offen");
        schild.hidden = true;
        platz.append(decke);
        const innen = bauen(zu);
        offenesHaus.innen = innen;
        decke.append(innen.knoten);
        innen.nach?.();
        innen.groesse?.(masse.w, masse.h);
      }

      // Das Regenbogentor. Zu: Hier sieht man, wo noch Sterne fehlen – ein
      // Tipp, und das Einhorn läuft hin. Auf: hinüber!
      function brueckentafel(zu) {
        const k = el("div", "ei-welttafel ei-brueckentafel");
        const kopf = el("div", "ei-welttafel-kopf");
        const auf = s.alles || L.offen(s.fort, L.BRUECKE);
        kopf.append(B.ding("haeuser2", auf ? 12 : 13, "ei-welttafel-bild"), el("h2", "", T.satz(`titel${L.BRUECKE}`)));
        const weg = knopf("ei-rund ei-zu", "Zurück auf die Insel", () => { B.klang("tipp"); zu(); });
        weg.append(el("span", "ei-kreuz"));
        k.append(weg, kopf);
        if (auf) {
          const ziel = el("div", "ei-brueckenziel");
          ziel.style.backgroundImage = `url("${B.url(s.land === 2 ? "b-stall" : "b-geheim")}")`;
          const los = knopf("ei-los ei-welttafel-los", "Los", () => { B.klang("regenbogen"); zu(); ctx.zug(`R${L.BRUECKE}-0-0`); });
          los.append(el("span", "ei-pfeil"));
          k.append(ziel, los);
          sagen(s.land === 2 ? "brueckeheim" : "brueckeauf", { eigen: true });
          return { knoten: k };
        }
        const { sterne: da, alle } = bogenStand();
        const balken = el("div", "ei-brueckenbalken");
        balken.style.setProperty("--da", String(da / alle));
        balken.append(el("i"), stern(true), el("b", "", `${da} / ${alle}`));
        const liste = el("div", "ei-brueckenorte");
        for (const n of L.orte(1)) {
          const [hat, soll] = [L.bogenSterne(s.fort, n), L.bogenBraucht(n)];
          const b = knopf(`ei-brueckenort${hat === soll ? " ist-voll" : ""}`, `${T.satz(`titel${n}`)}: ${hat === soll ? "geschafft" : `${hat} von ${soll}`}`, () => { B.klang("nimm"); zu(); bu.gehe(L.WELTEN[n].id); });
          b.dataset.ort = L.WELTEN[n].id;
          b.append(B.ding(...ORTBILD[L.WELTEN[n].id]));
          const z = el("span", "ei-kartensterne");
          z.append(...(hat === soll ? [el("span", "ei-haken")] : [stern(true), el("b", "", `${hat}/${soll}`)]));
          b.append(z);
          liste.append(b);
        }
        k.append(balken, liste);
        sagen("brueckezu", { eigen: true });
        return { knoten: k };
      }

      // Die Tafel eines Abenteuer-Orts: Etappen, Sterne, Mondlicht, los.
      function welttafel(n, zu) {
        const w = L.WELTEN[n];
        const k = el("div", "ei-welttafel");
        const kopf = el("div", "ei-welttafel-kopf");
        kopf.append(B.ding(...ORTBILD[w.id], "ei-welttafel-bild"), el("h2", "", T.satz(`titel${n}`)));
        const weg = knopf("ei-rund ei-zu", "Zurück auf die Insel", () => { B.klang("tipp"); zu(); });
        weg.append(el("span", "ei-kreuz"));
        k.append(weg, kopf);
        const auf = s.alles || L.offen(s.fort, n);
        if (!auf) {
          const braucht = el("div", "ei-braucht");
          const da = L.alleSterne(s.fort, w.land);
          if (w.nach && da >= w.ab) w.nach.forEach((x) => { const o = el("span", L.fertig(s.fort, x) ? "ist-da" : ""); o.append(B.ding(...ORTBILD[L.WELTEN[x].id])); braucht.append(o); });
          else { braucht.append(el("span", "ei-schloss"), el("b", "", `${da} / ${w.ab}`), stern(true)); }
          k.append(braucht);
          sagen(w.nach && da >= w.ab ? (w.land === 2 ? "sternzu" : "turmzu") : "ortzu", { eigen: true });
          return { knoten: k };
        }
        const zahl = L.etappen(n);
        const frei = (e) => s.alles || L.etappeOffen(s.fort, n, e);
        let wahlE = 0;
        for (let e = 0; e < zahl; e += 1) if (frei(e) && !s.fort[n][e]) { wahlE = e; break; }
        let mond = false;
        const reihe = el("div", "ei-etappen");
        const knoepfe = Array.from({ length: zahl }, (_, e) => {
          const b = knopf("ei-etappe", `Etappe ${e + 1}`, () => { if (!frei(e)) { B.klang("boing"); kurz(b, "ist-nein", 400); return; } B.klang("tipp"); wahlE = e; if (!s.fort[n][e] && !s.alles) mond = false; zeigen(); });
          b.dataset.etappe = String(e);
          b.append(el("b", "", String(e + 1)), sterneZeile(s.fort[n][e], 3));
          if (s.mond[n] & (1 << e)) b.append(el("span", "ei-mondzeichen"));
          reihe.append(b);
          return b;
        });
        const mondKnopf = knopf("ei-mondknopf", "Bei Mondlicht spielen: schwieriger", () => { mond = !mond; B.klang(mond ? "glitzer" : "tipp"); if (mond) sagen("mond", { eigen: true }); zeigen(); });
        mondKnopf.append(el("span", "ei-mond"));
        const los = knopf("ei-los ei-welttafel-los", "Los", () => { B.klang("fertig"); const code = `R${n}-${wahlE}-${mond ? 1 : 0}`; zu(); ctx.zug(code); });
        los.append(el("span", "ei-pfeil"));
        const unten = el("div", "ei-welttafel-unten");
        unten.append(mondKnopf, los);
        k.append(reihe, unten);
        const zeigen = () => {
          knoepfe.forEach((b, e) => { b.classList.toggle("ist-zu", !frei(e)); b.classList.toggle("ist-gewaehlt", e === wahlE); });
          mondKnopf.hidden = !(s.alles || s.fort[n][wahlE]);
          mondKnopf.classList.toggle("ist-an", mond);
          k.classList.toggle("ist-nacht", mond);
        };
        zeigen();
        sagen(`titel${n}`, { eigen: true });
        return { knoten: k };
      }

      // Rufen: Die eine möchte los, die andere sagt ja.
      let rufAlt = "";
      function rufZeigen() {
        const r = s.ruft;
        const jetzt = r ? `${r.von}${r.n}-${r.e}-${r.m}` : "";
        if (jetzt === rufAlt) return;
        const vorher = rufAlt;
        rufAlt = jetzt;
        ruf.innerHTML = "";
        ruf.className = "ei-ruf";
        if (!r) { if (vorher && vorher[0] === wer && !ctx.zuschauer()) sagen("rufnein", { eigen: true }); return; }
        const meins = r.von === wer;
        const w = L.WELTEN[r.n];
        const t = ctx.einhornSitz(r.von, { pose: "steh", gross: 200 });
        const kopf = el("span", "ei-ruf-tier");
        kopf.append(t.knoten);
        const was = el("span", "ei-ruf-ort");
        was.append(B.ding(...ORTBILD[w.id]));
        if (r.n === L.BRUECKE) ruf.classList.add("ist-regenbogen");
        if (r.m) was.append(el("span", "ei-mondzeichen"));
        const text = el("b", "", meins ? "Kommst du mit?" : T.satz(`titel${r.n}`));
        ruf.append(kopf, was, text);
        const nein = knopf("ei-los ist-nein-knopf", meins ? "Doch nicht" : "Jetzt nicht", () => { B.klang("tipp"); ctx.zug("C"); });
        nein.append(el("span", "ei-kreuz"));
        if (!ctx.zuschauer()) ruf.append(nein);
        if (!meins && !ctx.zuschauer()) {
          const ja = knopf("ei-los", "Ja, los geht's", () => { B.klang("fertig"); offenesHaus?.zu(); ctx.zug("J"); });
          ja.append(el("span", "ei-haken"));
          ruf.append(ja);
          B.klang("glitzer");
          sagen(["rufkommt", `titel${r.n}`], { eigen: true });
        } else if (meins && args.gegenDa) sagen("rufwartet", { eigen: true });
        ruf.classList.add("ist-da", meins ? "ist-meins" : "ist-fremd");
      }

      let begonnen = false;
      let trachtAlt = "";
      return {
        zeichne() {
          rufZeigen();
          const t = JSON.stringify([s.figuren, s.fort]);
          if (trachtAlt && t !== trachtAlt) { bu.aussehenNeu(); offenesHaus?.innen?.zeichne?.(); }
          trachtAlt = t;
          if (begonnen) return;
          begonnen = true;
          const n = naechster();
          const erst = !zweite && !stand().erklaert.insel0;
          if (erst) aendern((x) => { x.erklaert.insel0 = 1; });
          // Das graue Tor fällt auf – einmal gesagt, was es damit auf sich hat.
          const tor = !zweite && !erst && !L.offen(s.fort, L.BRUECKE) && !stand().erklaert.tor && L.fertig(s.fort, L.TURM);
          if (tor) aendern((x) => { x.erklaert.tor = 1; });
          sagen([...(erst ? ["insel0"] : []), tor ? "brueckezu" : wohinSatz(n)]);
          window.setTimeout(() => { if (szene?.bu === bu && !offenesHaus) bu.rat(); }, 1200);
          // Jeder Ort der Geheimen Insel schenkt etwas zum Anziehen – meist ein
          // Tierchen, das von da an mitläuft.
          if (figur !== null) {
            let erstes = false;
            for (const f of s.allein ? [0, 1] : [figur]) {
              const neu = Object.entries(window.EinhornStall.GESCHENK).filter(([ort, ware]) => L.fertig(s.fort, Number(ort)) && !ctx.mein(f).besitz.includes(ware)).map(([, ware]) => ware);
              if (!neu.length) continue;
              ctx.meinAendern((m) => { m.besitz.push(...neu); }, f);
              const tier2 = neu.find((x) => x.startsWith("begleiter"));
              const aus = [...ctx.mein(f).aus];
              if (tier2 && !aus[10]) { aus[10] = Number(tier2.slice(9)); erstes = true; window.setTimeout(() => ctx.aussehenSetzen(aus, f), 900 + f * 500); }
            }
            if (erstes) sagen("begleiterda", { eigen: true, hinten: true });
          }
          // Das erste Geschenk nach der ersten Etappe: ein brauner Sattel.
          if (figur !== null && L.alleSterne(s.fort, 1) > 0 && !ctx.mein().besitz.includes("sattel1")) {
            for (const f of s.allein ? [0, 1] : [figur]) { ctx.meinAendern((m) => { m.besitz.push("sattel1"); }, f); const aus = [...ctx.mein(f).aus]; if (!aus[2]) { aus[2] = 1; window.setTimeout(() => ctx.aussehenSetzen(aus, f), 700 + f * 500); } }
            sagen("geschenk", { eigen: true, hinten: true });
          }
        },
        groesse(w, h) { bu.groesse(); offenesHaus?.innen?.groesse?.(w, h); },
        tipp: () => { if (offenesHaus) return offenesHaus.innen?.tipp?.() || null; bu.rat(); return naechster() ? "tinsel" : wohinSatz(0); },
        weg() { offenesHaus?.innen?.weg?.(); bu.weg(); ruf.innerHTML = ""; ruf.className = "ei-ruf"; knoten.classList.remove("ist-offen"); },
        pause: (an) => bu.pause(an),
        zu: () => { if (!offenesHaus) return false; B.klang("tipp"); offenesHaus.zu(); return true; },
        frei: true, bu,
        fuerPruefung: { betreten, offen: () => offenesHaus?.name || "" },
      };
    }
    function stern(voll) { const x = el("span", `ei-stern${voll ? " ist-voll" : ""}`); return x; }
    function sterneZeile(da, alle) {
      const z = el("span", "ei-sterne");
      if (alle <= 3) for (let i = 0; i < alle; i += 1) z.append(stern(i < da));
      else z.append(stern(da > 0), el("b", "", `${da}/${alle}`));
      return z;
    }

    // --- Ein Abenteuer in der freien Welt -------------------------------------------
    const IST = (id) => T.TEXTE[id] && id;
    // Funkels Rat (einhorninsel-welt.js) in einen Satz.
    function ratSatz(r, W, f) {
      if (!r) return "t_ziel";
      if (r.schluessel) return "t_schluessel";
      if (r.art === "zauber") {
        const kann = s.allein || r.fuer === f;
        if (r.schalter && kann) return r.magie === 4 ? "t_schale" : r.magie === 5 ? "t_kristall" : `t_${MAGIENAME[r.magie]}`;
        return `t_${kann ? "" : "du"}${MAGIENAME[r.magie]}`;
      }
      if (r.art === "runen") return "t_beide";
      if (r.art === "platte") return r.bleibt ? "t_platte" : "t_tor";
      if (r.art === "kampf") return "t_froh";
      if (r.gefangen) return "t_gefangen";
      if (r.art === "warte" || r.art === "nichts") return "t_warte";
      const w = r.wunsch?.art;
      if (w === "befreien") return W.spieler[1 - f].kerker ? "t_kerker" : "t_netz";
      if (w === "monster") return W.karte.wellen ? (s.land === 2 ? "t_torte" : "t_baum") : "t_froh";
      return IST(`t_${w}`) || "t_geh";
    }
    function abenteuer() {
      hintergrund("", {});
      const karte = KARTEN[s.k.karte];
      const figur = ctx.zuschauer() ? null : ctx.figur();
      const herzen = [0, 1].map((f) => (figur === null || (!s.allein && f !== figur) ? 0 : Number(ctx.mein(f).sauber) + Number(ctx.mein(f).satt)));
      const { e, takt } = s;
      const gesagt = new Set();
      const einmal = (id, o = {}) => { if (gesagt.has(id)) return; gesagt.add(id); sagen(id, { hinten: true, ...o }); };
      // Was man einmal im Leben erklärt bekommt – kurz, wenn es passiert.
      const neulich = (id) => { if (stand().erklaert[id]) return; aendern((x) => { x.erklaert[id] = 1; }); einmal(id, { eigen: true, hinten: false }); };
      let zuletztWas = performance.now();
      const bu = BU.baue(ctx, {
        karte, name: s.k.karte, magien: s.k.magien, saat: s.k.saat, schwer: s.k.schwer, siebte: s.k.siebte, runde: ctx.runde(), ich: s.allein ? 0 : figur, allein: s.allein, live: ctx.live(), herzen,
        geschafft(r) { if (figur !== null) ctx.zug(`E${e}-${r.sterne}-${Math.min(150, r.hufeisen)}`); },
        ereignis(x) {
          const mein = s.allein || x.f === figur;
          if (["auf", "schalter", "stern", "fohlen", "daheim", "froh", "truhe", "rast", "gross", "befreit", "ring", "huepf", "doppelbogen"].includes(x.art)) zuletztWas = performance.now();
          if (x.art === "gerufen") sagen("klingelt", { eigen: true });
          else if (x.art === "muede" && mein) sagen("muede", { eigen: true });
          else if (x.art === "zieloffen") einmal("zieloffen", { hinten: false });
          else if (x.art === "welle" && x.nr > 1) sagen("nochmehr");
          else if (x.art === "geklaut" && mein) einmal("geklaut", { eigen: true });
          else if (x.art === "truhe" && mein) einmal("truhe", { eigen: true });
          else if (x.art === "kerker") einmal(mein && !s.allein ? "t_gefangen" : "t_kerker", { eigen: true, hinten: false });
          else if (x.art === "netz") einmal(mein && !s.allein ? "netzich" : "t_netz", { eigen: true, hinten: false });
          else if (x.art === "ueberfall") einmal("ueberfall", { hinten: false });
          else if (x.art === "blume" && mein) neulich(`blume${{ riesig: 0, unsichtbar: 1, sternig: 2 }[x.wirkung]}`);
          else if (x.art === "ring" && mein) neulich("feenring");
          else if (x.art === "gepustet" && mein) neulich("gepustet");
          else if (x.art === "riese" && x.was === "blinzelt") neulich("riese");
          else if (x.art === "doppelbogen") neulich("doppelbogen");
        },
      });
      feld.append(bu.knoten);
      if (s.k.schwer) knoten.classList.add("ist-mondnacht");
      // Wer zum ersten Mal vor einer Sperre steht, bekommt sie erklärt.
      const lehrer = window.setInterval(() => {
        if (!knoten.isConnected || figur === null || document.hidden || bu.W.fertig) return;
        const f = s.allein ? bu.aktiv() : figur;
        const P = bu.W.spieler[f];
        const r = P.muede ? null : bu.E.rat(bu.W, f);
        if (r && ["zauber", "runen", "platte"].includes(r.art) && Math.hypot((r.x ?? 99) - P.x, (r.y ?? 99) - P.y) < 3.2) {
          const id = ratSatz(r, bu.W, f);
          if (!stand().erklaert[id] && !gesagt.has(id)) { aendern((x) => { x.erklaert[id] = 1; }); einmal(id, { eigen: true }); }
        }
        if (performance.now() - zuletztWas > 55000) { zuletztWas = performance.now(); funkel.classList.add("ist-ruf"); }
      }, 1500);
      let tafel = null;
      let begonnen = false;
      return {
        zeichne() {
          if (!begonnen) {
            begonnen = true;
            const jetzt = `${args.nr}|${takt}`;
            if (angesagt !== jetzt && !s.ergebnis) { angesagt = jetzt; ausrufen(karte.name, "ist-titel"); sagen(`z_${s.k.karte}`); }
          }
          if (s.ergebnis && !tafel) { bu.pause(true); tafel = ergebnisTafel(); feld.append(tafel); }
        },
        groesse: () => bu.groesse(),
        tipp: () => { if (s.ergebnis) return null; const f = s.allein ? bu.aktiv() : figur ?? 0; return ratSatz(bu.rat(), bu.W, f); },
        weg() { window.clearInterval(lehrer); bu.weg(); knoten.classList.remove("ist-mondnacht"); },
        pause: (an) => bu.pause(an),
        rolle: () => true,
        frei: true, bu,
      };
    }

    // --- Der Reitplatz -------------------------------------------------------------------
    function ritt() {
      hintergrund("b-reitplatz", { py: 0.6 });
      const innen = window.EinhornRitt(ctx, s.k);
      let tafel = null;
      let begonnen = false;
      return {
        zeichne() {
          innen.zeichne(s.k);
          if (!begonnen) { begonnen = true; const jetzt = `${args.nr}|${s.takt}`; if (angesagt !== jetzt && !s.ergebnis) { angesagt = jetzt; sagen(`z_ritt${s.e}`); } }
          if (s.ergebnis && !tafel) { tafel = ergebnisTafel(); feld.append(tafel); }
        },
        groesse: (w, h) => innen.groesse?.(w, h),
        tipp: () => "tritt",
        weg: () => innen.weg?.(),
        pause: (an) => innen.pause?.(an),
        rolle: () => true,
        frei: true, innen,
      };
    }

    // --- Zusammen unterwegs: Lorenfahrt, Schatzsee, Drachenflug --------------------------
    function fahrt() {
      const innen = window.EinhornFahrt[weltId()](ctx, s.k, { geschafft: ({ sterne, hufeisen }) => { if (!ctx.zuschauer()) ctx.zug(`E${s.e}-${sterne}-${Math.min(150, hufeisen)}`); } });
      let tafel = null;
      let begonnen = false;
      return {
        zeichne() {
          if (!begonnen) { begonnen = true; const jetzt = `${args.nr}|${s.takt}`; if (angesagt !== jetzt && !s.ergebnis) { angesagt = jetzt; sagen(`z_${weltId()}${s.e}`); } }
          if (s.ergebnis && !tafel) { innen.pause?.(true); tafel = ergebnisTafel(); feld.append(tafel); }
        },
        groesse: (w, h) => innen.groesse?.(w, h),
        tipp: () => (s.ergebnis ? null : `tf_${weltId()}`),
        weg: () => innen.weg?.(),
        pause: (an) => innen.pause?.(an),
        rolle: () => true,
        frei: true, innen,
      };
    }
    // Der Weg über den Regenbogen: Beide halten den Finger, dann laufen sie.
    function bruecke() {
      const { takt } = s;
      const innen = window.EinhornFahrt.bruecke(ctx, { erst: !L.drueben(s.fort), heim: s.land === 2, allein: () => s.allein || !args.gegenDa, fertig: () => { if (!ctx.zuschauer()) ctx.zug(`L${takt}`); } });
      let begonnen = false;
      return {
        zeichne() { if (begonnen) return; begonnen = true; if (!L.drueben(s.fort)) sagen("bruecke0"); },
        groesse: (w, h) => innen.groesse?.(w, h),
        tipp: () => "bruecke0",
        weg: () => innen.weg?.(),
        pause: (an) => innen.pause?.(an),
        rolle: () => true,
        frei: true, innen,
      };
    }

    // --- Eine Seite der Geschichte ----------------------------------------------------
    function geschichte() {
      const seite = T.GESCHICHTEN[s.g][s.seite];
      const wirt = el("div", "ei-geschichte");
      const bild = el("div", "ei-seite");
      const boden = el("div", "ei-seite-bild");
      const ZWEITEILIG = { tagnacht: ["b-tag", "b-nacht"], tuerme: ["b-turm0", "b-turm1"] };
      if (ZWEITEILIG[seite.bild]) ZWEITEILIG[seite.bild].forEach((n, i) => { const h = el("div", `ei-seite-haelfte ist-${i}`); h.style.backgroundImage = `url("${B.url(n)}")`; boden.append(h); });
      else boden.style.backgroundImage = `url("${B.url(seite.bild)}")`;
      if (seite.nacht) boden.classList.add("ist-nacht");
      bild.append(boden);
      (seite.wer || []).forEach(([art, x, unten, breite, wie = "", spiegel = false], i) => {
        let k;
        if (art === "a" || art === "b") k = ctx.einhornSitz(art, { pose: wie || "steh", gross: 560 }).knoten;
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
      const wieder = knopf("ei-rund ei-seite-nochmal", "Nochmals hören", () => sagen(seite.text, { eigen: true }));
      wieder.append(el("span", "ei-ohr"));
      text.append(wieder, p, w);
      const buehne = el("div", "ei-seite-buehne");
      buehne.append(bild);
      wirt.append(buehne, text);
      feld.append(wirt);
      hintergrund((ZWEITEILIG[seite.bild] || [seite.bild])[0], { klasse: "ist-weich ist-dunkel" });
      let gesagt = false;
      return {
        zeichne() {
          if (gesagt) return;
          gesagt = true;
          sagen(seite.text).then(() => w.classList.add("ist-reif"));
          window.setTimeout(() => w.classList.add("ist-reif"), 9000);
          // Die nächste Seite schon holen.
          const naechste = T.GESCHICHTEN[s.g]?.[s.seite + 1];
          if (naechste) { B.saetzeLaden([naechste.text]); if (/^b-/.test(naechste.bild)) B.bild(naechste.bild); }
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

    // --- Eine Knobel-Aufgabe ---------------------------------------------------------------
    function aufgabe() {
      const innen = SZ[weltId()](ctx, s.k);
      const kennung = `${s.w}|${s.e}|${args.nr}|${wer}`;
      let gezeigt = false;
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
          if (s.ergebnis && !gezeigt) {
            gezeigt = true;
            window.setTimeout(() => { if (szene?.kennung === kennung && s.ergebnis) feld.append(ergebnisTafel()); }, B.ruhig() ? 200 : innen.jubelNach || 1500);
          }
        },
        groesse: (w, h) => innen.groesse?.(w, h),
        tipp: () => (s.k?.geschafft ? null : innen.tipp?.(s.k)),
        weg: () => innen.weg?.(),
        rolle: () => innen.rolle?.(),
        kennung,
        innen,
      };
    }

    // --- Geschafft: Sterne, Hufeisen und was neu ist ----------------------------------------
    function ergebnisTafel() {
      const r = s.ergebnis;
      const { w: n, e, takt } = s;
      const W = L.WELTEN[n];
      const decke = el("div", "ei-ergebnis");
      const t = el("div", "ei-ergebnis-tafel");
      const paar = el("div", "ei-ergebnis-paar");
      [0, 1].forEach((f) => paar.append(ctx.einhorn(f, { pose: "jubel", gross: 420, klasse: f ? "ist-links" : "" }).knoten));
      const sterne = el("div", "ei-ergebnis-sterne");
      for (let i = 0; i < 3; i += 1) { const x = stern(i < r.sterne); x.style.setProperty("--d", `${300 + i * 380}ms`); sterne.append(x); }
      const lohn = el("div", "ei-ergebnis-lohn");
      lohn.append(B.ding("sachen", 13), el("b", "", `+${r.hufeisen}`));
      t.append(paar, sterne, lohn);
      if (W.art === "parcours") t.insertBefore(B.ding("reiten", 8 + (3 - r.sterne), "ei-ergebnis-schleife"), sterne);
      const neues = el("div", "ei-ergebnis-neu");
      if (r.ganz && W.stein !== undefined) neues.append(B.ding("magien", W.stein, "ist-stein"));
      // Nach dem Räuberwald können beide die siebte Magie.
      if (r.ganz && n === L.RAEUBER) neues.append(B.ding("magie7", 0, "ist-stein"));
      if (r.ganz) {
        const ware = /^([a-z]+)(\d+)$/.exec(window.EinhornStall.GESCHENK[n] || "");
        if (ware) { const o = el("span", "ei-ergebnis-geschenk"); o.append(window.EinhornStall.warenbild(ware[1], Number(ware[2]))); neues.append(o); }
        const farbe = Object.keys(L.MAEHNE_ORT).find((x) => L.MAEHNE_ORT[x] === n);
        if (farbe) { const o = el("span", `ei-ergebnis-maehne${Number(farbe) === L.REGENBOGEN ? " ist-regenbogen" : ""}`); if (Number(farbe) !== L.REGENBOGEN) o.style.background = B.cssFarbe(B.MAEHNEN[farbe]); neues.append(o); }
      }
      r.neu.forEach((x) => { const o = el("span", "ei-ergebnis-ort"); o.append(B.ding(...ORTBILD[L.WELTEN[x].id]), el("b", "", T.satz(`titel${x}`))); neues.append(o); });
      if (r.mondNeu) neues.append(el("span", "ei-mond"));
      if (neues.children.length) t.append(neues);
      const knoepfe = el("div", "ei-ergebnis-knoepfe");
      const zurInsel = knopf("ei-los ei-ergebnis-insel", "Zurück auf die Insel", () => { B.klang("tipp"); ctx.zug(`I${takt}`); });
      zurInsel.append(B.ding("haeuser", 0));
      const weiter = weiterKnopf(`W${takt}`);
      weiter.classList.add("ist-reif", "ist-gross");
      if (r.neu.includes(L.BRUECKE)) { t.classList.add("hat-regenbogen"); B.klang("doppelbogen"); }
      const gehtWeiter = r.ganz || e + 1 < L.etappen(n);
      if (!ctx.zuschauer()) knoepfe.append(...(gehtWeiter ? (r.ganz ? [weiter] : [zurInsel, weiter]) : [zurInsel]));
      if (!gehtWeiter) zurInsel.classList.add("ist-gross");
      t.append(knoepfe);
      decke.append(t);
      window.setTimeout(() => decke.classList.add("ist-da"), 20);
      B.klang("fertig");
      ctx.konfetti();
      sagen([W.art === "parcours" ? `ritt${r.sterne}` : `sterne${r.sterne}`, ...(r.ganz && n === L.RAEUBER ? ["magie6"] : r.neu.includes(L.BRUECKE) ? ["brueckeda"] : r.neu.length ? ["neuort"] : []), ...(r.glanz ? [`glanz${r.glanz}`] : [])]);
      return decke;
    }

    // ==========================================================================
    // Zeichnen
    // ==========================================================================
    function rolleSetzen(sitz) {
      if (!s?.allein || wer === sitz) return;
      wer = sitz;
      rollenZeigen();
      B.klang("wusch");
      // Wo jede etwas anderes sieht, wird die Szene neu gebaut.
      if (s.phase === "kapitel" && !szene?.rolle?.()) { szeneName = ""; zeichneSzene(); } else szene?.zeichne?.();
    }
    function rollenZeigen() {
      const da = Boolean(s?.allein && s.phase === "kapitel" && L.WELTEN[s.w].art === "aufgabe" && !SZ[weltId()].einSicht);
      rollen.hidden = !da;
      if (!da) return;
      rollen.innerHTML = "";
      for (const sitz of ["a", "b"]) {
        const k = knopf(`ei-rolle ist-f${L.figurVon(s, sitz)}${sitz === wer ? " ist-da" : ""}`, sitz === wer ? "Diese Seite siehst du gerade" : "Zur anderen Seite wechseln", () => rolleSetzen(sitz));
        k.dataset.sitz = sitz;
        k.append(ctx.einhornSitz(sitz, { pose: "steh", gross: 200 }).knoten);
        rollen.append(k);
      }
    }

    function szeneFuer() {
      const x = args.nr;
      if (s.phase === "profil") return [`profil|${x}`, vorstellen];
      if (s.phase === "wahl" || holtNach()) return [`wahl|${x}`, wahl];
      if (s.phase === "magie") return [`magie|${x}|${s.takt}`, magie];
      if (s.phase === "insel") return [`insel|${x}|${s.takt}|${s.alles}|${s.land}`, insel];
      if (s.phase === "geschichte") return [`g|${x}|${s.g}|${s.seite}`, geschichte];
      if (s.phase === "kapitel") {
        const art = L.WELTEN[s.w].art;
        if (art === "aufgabe") return [`k|${x}|${s.w}|${s.e}|${s.takt}|${SZ[weltId()].einSicht ? "" : wer}`, aufgabe];
        return [`w|${x}|${s.w}|${s.e}|${s.takt}`, { welt: abenteuer, parcours: ritt, fahrt, bruecke }[art]];
      }
      return [`ende|${x}`, ende];
    }
    // Wer beim Wählen gefehlt hat, holt Name und Mähne auf der Insel nach.
    const holtNach = () => s.phase === "insel" && !s.allein && !ctx.zuschauer() && !s.ersatz[wer] && !L.ganzeFigur(s.figuren[wer]);
    const szenenArt = () => (s.phase !== "kapitel" ? (holtNach() ? "wahl" : s.phase) : L.WELTEN[s.w].art === "welt" ? "welt" : weltId());

    function messen() {
      const W = knoten.clientWidth;
      const H = knoten.clientHeight;
      const hochkant = W < H * 1.05;
      knoten.classList.toggle("ist-hochkant", hochkant);
      knoten.classList.toggle("ist-flach", !hochkant && H < 480);
      knoten.classList.toggle("ist-klein", W < 380);
      knoten.classList.toggle("ist-buch", Boolean(szene?.geschichte));
      wegPlatz();
      masse = { w: feld.clientWidth, h: feld.clientHeight, hochkant };
      knoten.style.setProperty("--w", `${masse.w}px`);
      knoten.style.setProperty("--h", `${masse.h}px`);
      szene?.groesse?.(masse.w, masse.h, hochkant);
    }

    function zeichneSzene() {
      const [name, bauen] = szeneFuer();
      if (name !== szeneName) {
        szene?.weg?.();
        szene = null;
        szeneName = name;
        feld.innerHTML = "";
        feld.dataset.szene = szenenArt();
        knoten.dataset.szene = feld.dataset.szene;
        // Vor dem Bauen gemessen: Die Szenen fragen gleich nach dem Platz.
        messen();
        szene = bauen();
        knoten.classList.toggle("ist-buch", Boolean(szene.geschichte));
        knoten.classList.toggle("ist-frei", Boolean(szene.frei));
        rollenZeigen();
        punkteZeigen();
        messen();
        musikStellen();
        ruheUhr();
      }
      heim.hidden = !heimGeht();
      knoten.classList.toggle("hat-heim", !heim.hidden);
      szene.zeichne(s);
    }
    function punkteZeigen() {
      punkte.innerHTML = "";
      if (s.phase !== "kapitel" || L.WELTEN[s.w].art !== "aufgabe") return;
      for (let i = 0; i < L.etappen(s.w); i += 1) punkte.append(el("span", `ei-punkt${i === s.e ? " ist-jetzt" : s.fort[s.w][i] ? " ist-fertig" : ""}`));
    }

    // Was dieses Gerät sich merkt: Namen, Magien, Fortschritt – und einmal
    // je Etappe den Lohn.
    let gesichert = "";
    function sichern() {
      if (s.phase === "profil" || ctx.zuschauer()) return;
      const lohn = s.ergebnis ? `${ctx.schluessel()}|${s.takt}` : "";
      const jetzt = JSON.stringify([s.figuren, s.magien, s.fort, s.mond, lohn, s.phase === "kapitel" ? s.w : 0, s.land]);
      if (jetzt === gesichert) return;
      gesichert = jetzt;
      aendern((x) => {
        for (const sitz of s.allein ? ["a", "b"] : [args.ich]) {
          // Vertreten: Hier steht noch nicht, wie ich aussehe.
          if (s.ersatz[sitz]) continue;
          const m = x[meinTeil(sitz)];
          const f = s.figuren[sitz];
          if (f.name) m.name = f.name;
          if (f.maehne) m.maehne = f.maehne;
          if (s.magien[sitz].length === 3) m.magien = [...s.magien[sitz]];
          if (s.phase !== "wahl") m.aus = [...f.aus];
          if (lohn && !x.gutschrift.includes(lohn)) {
            m.taler += s.ergebnis.hufeisen;
            m.schmutz = Math.min(5, m.schmutz + (["aufgabe", "fahrt"].includes(L.WELTEN[s.w].art) ? 1 : 2));
            if (L.WELTEN[s.w].art === "welt") { m.sauber = false; m.satt = false; }
          }
        }
        // Spielt dieses Gerät einmal allein weiter, ist das zweite Einhorn
        // das, mit dem es zuletzt zu zweit unterwegs war.
        const mit = s.allein ? null : s.figuren[Z.anderer(args.ich)];
        if (mit && !x.partner.name && L.ganzeFigur(mit)) { x.partner.name = mit.name; x.partner.maehne = mit.maehne; }
        if (lohn && !x.gutschrift.includes(lohn)) x.gutschrift = [lohn, ...x.gutschrift].slice(0, 12);
        if (!s.alles || s.ergebnis) x.fort = x.fort.map((l, n) => l.map((v, e) => Math.max(v, s.fort[n][e])));
        x.mond = x.mond.map((v, n) => v | s.mond[n]);
        if (s.phase === "kapitel") x.ort = weltId();
        x.land = s.land;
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
      args.gegenDa = !(neu.ich && neu.weg?.[Z.anderer(neu.ich)]);
      knoten.dataset.zuege = String(neu.zuege.length);
      knoten.dataset.phase = s.phase;
      knoten.classList.toggle("ist-allein", s.allein);
      zeichneSzene();
      wegZeigen();
      wegUhrStellen();
    }
    // Der Weg zurück oben links: ein offenes Haus zu, aus dem Ort auf die
    // Insel – und wer die Frage dazu schon sieht und nochmals tippt, geht
    // ganz hinaus.
    function zurueck() {
      if (!s || feld.querySelector(".ei-decke")) return false;
      if (szene?.zu?.()) return true;
      if (!heimGeht()) return false;
      heimFragen();
      return true;
    }

    const waechter = typeof ResizeObserver === "function" ? new ResizeObserver(() => { if (s) messen(); }) : null;
    waechter?.observe(knoten);
    // Ein langer Satz macht die Sprechblase hoch: Das Schliessen-Kreuz weicht aus.
    if (waechter) new ResizeObserver(() => knoten.style.setProperty("--sagt-unten", `${sagt.offsetTop + sagt.offsetHeight}px`)).observe(sagt);
    B.laden(["steh", "magien", "sachen", "haeuser"]);
    // Für die Prüfung im Browser.
    knoten.einhorn = { szene: () => szene, s: () => s, ctx };

    return { knoten, zeichne, fokus: () => {}, zurueck };
  }

  // --- Das Titelbild im Menü -------------------------------------------------------
  function held() {
    const b = el("div", "ei-held");
    b.style.backgroundImage = `url("${B.url("titel")}")`;
    return b;
  }

  window.EinhornInsel = { stand, aendern, leer, SPEICHER };

  Z.starte({
    id: "einhorninsel",
    titel: "Einhorninsel",
    seite: "einhorninsel",
    unter: "Eine offene Insel zum Herumlaufen, sechs Magien, freche Murrlinge und ein eigener Stall: Holt zu zweit die Magiesteine zurück. Jedes Einhorn kann drei Magien – nur zusammen schafft ihr es. Und wer in jedem Spiel zwei von drei Sternen holt, kommt über den Regenbogen auf die Geheime Insel. Alles wird vorgelesen, und morgen geht es dort weiter, wo ihr aufgehört habt.",
    held,
    trenner: ".",
    gemeinsam: true,
    eigeneBuehne: true,
    stufen: { zusammen: { name: "Auf einem Gerät", sterne: 0, satz: "Ein Tablet für beide: Jede lenkt ihr Einhorn auf ihrer Seite" } },
    stufenTitel: "Ohne zweites Gerät",
    liveZuerst: true,
    texte: { geschafft: "Geschafft – zusammen!" },
    lage,
    darf,
    auto,
    brett,
    computer: () => null,
    neuePartie: () => ({ saat: (1 + Math.floor(Math.random() * 0xfffffffe)) >>> 0 }),
    satz: () => ({ text: "Ihr spielt zusammen", sitz: null }),
    vorlesen: () => "",
    fuerPruefung: { L, T },
  });
})();
