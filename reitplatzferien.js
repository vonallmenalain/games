/* =====================================================================
   Reitplatzferien – Titel, Auswahl, Knöpfe und Steuerung

   Ein eigenes Spiel: allein oder zu zweit an einem Gerät, ohne Wertung,
   ohne Bestenliste, ohne Netz. Gespeichert wird nur auf dem Gerät
   (localStorage).

     Finger ziehen      das Mädchen reitet dorthin
     kurz tippen        dorthin reiten / auf Böse zaubern / in ein Haus
     grosse Knöpfe      Magie, Sprung (halten = fliegen), Absteigen, Spirale
     kleine Knöpfe      Feldstecher, Krone, Glöckchen, Sternenglanz
                        (Einhorn ↔ Pferd), Ninja (nur Malvina)
     zu zweit           linke und rechte Hälfte, jede mit eigenen Knöpfen

   Teile: reitplatz-atlas (Karte der Bilder), -bild (Zeichenfläche),
   -figuren (Puppen), -land (Landschaften), -spiel (Welt), -abenteuer
   (Geschichte), -weite (Insel, Nacht), -alltag (was von selbst läuft),
   -stuben und -haus (Räume), -bauernhof, -tore (altes Tor, Ninja,
   Bösewichtländer, Thronsaal), -klang (Stimme und Töne).
   ===================================================================== */

(function () {
  "use strict";

  const R = window.Reitplatz;
  const W = R.W;
  const A = W.abenteuer;
  const ST = R.ST;
  const kids = () => window.LernappKids;
  const wurzel = document.querySelector("[data-reitplatzferien]");
  const { hypot, max, min, abs } = Math;
  const SCHLUESSEL = "reitplatzferien-v1";
  const ruhig = Boolean(kids()?.prefersReducedMotion?.());

  /* ---------------------------------------------------------------- *
   *  Was bleibt
   * ---------------------------------------------------------------- */
  const neuerStand = () => ({ v: 1, zwei: false, kinder: ["regenbogen", "gewitter"], looks: {}, glitzer: 0, kapitel: 0, horn: false, waffe: null, pokal: 0, schleifen: [], haus: [], dhaus: [], toeggel: [], geschirr: {}, schicksal: {}, masken: [], bank: 0, futter: 5, ring: 0, fertig: {}, tore: {}, hufeisen: [], tag: 0, merk: {}, knopf: {}, kette: true, jahr: "sommer", siege: 0, wilde: 0, besitz: [], boese: { nr: 0, auf: [], fertig: 0, siege: 0 }, zimmer: [{ id: "i-teppich", x: 800, y: 1000 }, { id: "i-baer", x: 1010, y: 940 }], stall: [], boxLeer: false, sternbild: 0, bilder: {} });
  const speicher = {
    lesen(k, sonst) { try { return kids()?.readJSON ? kids().readJSON(k, sonst) : JSON.parse(localStorage.getItem(k)) || sonst; } catch { return sonst; } },
    schreiben(k, w) { try { if (kids()?.writeJSON) kids().writeJSON(k, w); else localStorage.setItem(k, JSON.stringify(w)); } catch { /* voll oder gesperrt */ } },
  };
  const S = Object.assign(neuerStand(), speicher.lesen(SCHLUESSEL, {}) || {});
  R.stand = S;
  S.kinder = (Array.isArray(S.kinder) ? S.kinder : []).filter((k, i, l) => R.KIND[k] && l.indexOf(k) === i);
  for (const k of R.KINDER) if (S.kinder.length < 2 && !S.kinder.includes(k.id)) S.kinder.push(k.id);
  /* Jedes Mädchen behält sein eigenes Aussehen, auch wenn man wechselt */
  Object.defineProperty(S, "look", { enumerable: false, get: () => S.kinder.map((k) => (S.looks[k] = S.looks[k] || {})) });
  let sichernUhr = 0;
  R.sichern = () => { if (sichernUhr) return; sichernUhr = window.setTimeout(() => { sichernUhr = 0; speicher.schreiben(SCHLUESSEL, S); }, 250); };
  const sofortSichern = () => { window.clearTimeout(sichernUhr); sichernUhr = 0; speicher.schreiben(SCHLUESSEL, S); };

  /* ---------------------------------------------------------------- *
   *  Bausteine
   * ---------------------------------------------------------------- */
  function el(art, klasse, inhalt, mehr = {}) {
    const n = document.createElement(art);
    if (klasse) n.className = klasse;
    if (typeof inhalt === "string") n.textContent = inhalt; else if (inhalt) n.append(...[inhalt].flat().filter(Boolean));
    for (const [k, w] of Object.entries(mehr)) { if (k === "tipp") tippbar(n, w); else if (k === "stil") n.style.cssText = w; else n.setAttribute(k, w); }
    if (art === "button") n.type = "button";
    return n;
  }
  function tippbar(n, tu) { n.addEventListener("click", (e) => { e.stopPropagation(); R.tonWecken(); tu(e); }); }
  const leeren = (n) => { while (n.firstChild) n.firstChild.remove(); };
  const PFAD = {
    links: "M15 4 7 12l8 8", rechts: "M9 4l8 8-8 8",
    hand: "M9 14.2V4.6a1.7 1.7 0 0 1 3.4 0v5.6l5.5 1.1c1.3.3 2 1.4 1.8 2.6l-.8 4.4a3.4 3.4 0 0 1-3.3 2.7h-4.4c-1.1 0-2.1-.5-2.7-1.4L4.9 15c-.6-.9-.4-2 .4-2.5.8-.5 1.7-.4 2.3.3z",
    haus: "M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-6h4v6", raus: "M14 4h5v16h-5M4 12h10M8 8l-4 4 4 4", neu: "M4.5 12a7.5 7.5 0 1 0 2.4-5.5M7 2.8v4.4h4.4", haken: "M4.5 12.5 10 18 20 6.5", zurueck: "M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2",
  };
  const NS = "http://www.w3.org/2000/svg";
  function zeichnung(name) { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS(NS, "path"); p.setAttribute("d", PFAD[name]); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2.6"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); s.append(p); return s; }

  /* Zeichen aus a-zeichen.webp (freigestellt, für Knöpfe) */
  let zeichenBild = null;
  const raender = {}; // wo in seinem Feld ein Zeichen wirklich steht
  function zeichenAuf(x, name, mx, my, g) {
    if (!raender[name]) {
      const [a, b, w, h] = window.ReitplatzAtlas.zeichen[name];
      const c = el("canvas"); c.width = w; c.height = h; const t = c.getContext("2d", { willReadFrequently: true }); t.drawImage(zeichenBild, a, b, w, h, 0, 0, w, h);
      const d = t.getImageData(0, 0, w, h).data; let l = w, o = h, r = 0, u = 0;
      for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (d[(j * w + i) * 4 + 3] > 24) { l = min(l, i); r = max(r, i); o = min(o, j); u = max(u, j); }
      raender[name] = [a + l, b + o, max(8, r - l + 2), max(8, u - o + 2)];
    }
    const [a, b, w, h] = raender[name]; const f = g / max(w, h);
    x.drawImage(zeichenBild, a, b, w, h, mx - (w * f) / 2, my - (h * f) / 2, w * f, h * f);
  }
  function zeichen(name) {
    const c = el("canvas", "rpf-zeichen"); c.width = c.height = 150;
    const q = window.ReitplatzAtlas.zeichen[name];
    const malen = () => { if (zeichenBild && q) zeichenAuf(c.getContext("2d"), name, 75, 75, 146); };
    if (zeichenBild) malen(); else R.lade("a-zeichen").then((b) => { zeichenBild = b; malen(); });
    return c;
  }

  /* Ein Foto von der Zeichenfläche: So sehen Köpfe und Kleider auf den
     Kärtchen genau gleich aus wie im Spiel. */
  function foto(b, h, grund, malen, klasse = "rpf-foto") {
    const c = el("canvas", klasse); c.width = b; c.height = h;
    const B = R.B;
    if (!B || !B.bereit || B.verloren) return c;
    const k = min(1, R.leinwand.width / b, R.leinwand.height / h); // kleine Zeichenfläche: kleiner malen, nachher grossziehen
    const f = k / B.dichte;
    B.leer(grund);
    B.setz(f, 0, 0, f, 0, 0); B.norm();
    malen(B);
    B.norm(); B.schwung();
    c.getContext("2d").drawImage(R.leinwand, 0, 0, Math.floor(b * k), Math.floor(h * k), 0, 0, b, h);
    return c;
  }
  const FARBTOENE = { blau: "#cfeaf7", gelb: "#fff0c2", rosa: "#ffdfe9", gruen: "#dff2cd", lila: "#e6dcfa", papier: "#fff8ea", nacht: "#3b3170" };
  R.kopfBild = (m, g = 120, grund = FARBTOENE.gelb) => { const n = g * 2 > 240 ? 240 : g * 2; return foto(n, n, grund, (B) => R.kopfAllein(B, m, n * 0.47, n * 0.93, (n / 640) * (m.krone ? 0.9 : 1), 0)); };
  const bildFoto = (name, g = 200, grund = FARBTOENE.papier, luft = 0.8) => (window.ReitplatzAtlas.zeichen[name] && !R.B?.mass(name) ? zeichenFoto(name, g, grund, luft) : ausAtlas(name, g, grund, luft));
  const zeichenFoto = (name, g, grund, luft) => { const c = el("canvas", "rpf-foto"); c.width = c.height = g; const x = c.getContext("2d"); x.fillStyle = grund; x.fillRect(0, 0, g, g); if (zeichenBild) zeichenAuf(x, name, g / 2, g / 2, g * luft * 0.92); return c; };
  const ausAtlas = (name, g, grund, luft) => foto(g, g, grund, (B) => { const q = B.mass(name); if (!q) return; const f = (g * luft) / max(q.w, q.h); if (name === "~stern") B.ton("#ffc83a"); if (name === "~herz") B.ton("#ff7fa8"); B.bild(name, g / 2, g / 2, q.h * f, 0.5, 0.5); });
  const paarFoto = (id, b = 300, h = 300, grund = FARBTOENE.blau, o = {}) => foto(b, h, grund, (B) => {
    const K = R.KIND[id]; const s = S.looks[id] || {};
    B.ton("#ffffff", 0.55); B.bild("~scheibe", b * 0.5, h * 0.62, b * 0.98, 0.5, 0.5);
    B.norm(); B.ton(K.farbe, 0.16); B.bild("~scheibe", b * 0.52, h * 0.955, b * 0.82, 0.5, 0.5, 1, 0, 0.16); B.norm();
    R.einhorn(B, { fell: s.fell || K.fell, mane: s.mane || K.mane, licht: K.farbe }, b * 0.5, h * 0.96, 0, (h / 1000) * 0.92, { dir: 1, horn: S.horn ? 1 : 0, fluegel: S.horn ? 1 : 0, zeit: 1.2, reiterin: { kopf: s.kopf || K.kopf, haar: s.haar || K.haar, str: s.str || K.str, kleid: s.kleid || 1, krone: s.krone }, ...o });
  });

  /* ---------------------------------------------------------------- *
   *  Aufbau der Seite
   * ---------------------------------------------------------------- */
  const leinwand = el("canvas", "rpf-leinwand", null, { "aria-hidden": "true" });
  R.leinwand = leinwand;
  const hud = el("div", "rpf-hud");
  const decke = el("div", "rpf-decke"); // Auswahlen, Titel
  const blatt = el("div", "rpf-blatt", el("i")); // die Seite, die umblättert
  const buch = el("div", "rpf-buch");
  wurzel.append(leinwand, hud, decke, blatt, buch);
  const [spielname, wem] = (() => { const t = wurzel.dataset.titel || document.title; const m = /^(.*?)\s*(\(.*\))?$/.exec(t); return [m[1], m[2] || ""]; })();

  let ansicht = "buch"; // buch, titel, wahl, welt, stube
  R.inStube = () => ansicht === "stube";
  R.ansicht = () => ansicht;
  window.LernappBusy = () => ansicht === "welt" || ansicht === "stube";

  // Ganz hinaus: zurück ins Turnier, aus dem man kam (?turnier=…), in den
  // Adminbereich (?von=admin; in seinem Fenster geht nur dieses zu) – sonst
  // auf die Startseite.
  function hinaus() {
    sofortSichern();
    const p = new URLSearchParams(window.location.search);
    const turnier = p.get("turnier") || "";
    const admin = p.get("von") === "admin";
    if (admin && window.parent !== window && !window.LernappVollbild?.imRahmen?.()) { window.parent.postMessage({ miniAdmin: "zu" }, window.location.origin); return; }
    const wohin = admin ? "/admin" : /^[a-z0-9-]{6,48}$/.test(turnier) ? `/turnier?t=${encodeURIComponent(turnier)}` : "/";
    if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(wohin); else window.location.href = wohin;
  }

  /* ---- Umblättern: eine Papierseite wischt über das Bild ---- */
  let blaettert = false;
  function umblaettern(tu) {
    if (blaettert) return false;
    blaettert = true;
    R.klang("seite");
    blatt.className = `rpf-blatt ist-zu${ruhig ? " ist-ruhig" : ""}`;
    window.setTimeout(async () => {
      try { await tu(); } finally {
        window.setTimeout(() => { blatt.className = `rpf-blatt ist-auf${ruhig ? " ist-ruhig" : ""}`; blaettert = false; window.setTimeout(() => { if (!blaettert) blatt.className = "rpf-blatt"; }, 420); }, 60);
      }
    }, 380);
    return true;
  }

  /* ---------------------------------------------------------------- *
   *  Knöpfe im Spiel
   * ---------------------------------------------------------------- */
  const H = {}; // alle Knöpfe und Anzeigen
  function hudBauen() {
    leeren(hud);
    H.haus = el("button", "rpf-rund rpf-haus", zeichnung("haus"), { "aria-label": "Zum Titelbild", title: "Titelbild", tipp: () => (ansicht === "stube" ? R.raus() : titel(true)) });
    H.stecher = el("button", "rpf-rund rpf-werk", zeichen("z-stecher"), { "aria-label": "Feldstecher: Was kann ich machen?", title: "Feldstecher", tipp: () => { stopPuls("stecher"); stecherAuf(); } });
    H.krone = el("button", "rpf-rund rpf-werk", zeichen("z-krone"), { "aria-label": "Krone: Wetter und Jahreszeit", title: "Krone", tipp: () => { stopPuls("krone"); kroneAuf(); } });
    H.glocke = el("button", "rpf-rund rpf-werk", zeichen("z-glocke"), { "aria-label": "Glöckchen: Einhörner rufen", title: "Glöckchen", tipp: () => { stopPuls("glocke"); A.glocke(); } });
    H.pokal = el("button", "rpf-rund rpf-werk rpf-pokal", bildFoto("pokal", 200, "#fff3cf", 0.94), { "aria-label": "Pokal in den Himmel schiessen", title: "Pokal", tipp: () => { stopPuls("pokal"); A.pokalSchuss(); } });
    H.glitzer = el("div", "rpf-glitzer", [el("i"), el("b", "", String(S.glitzer))], { "aria-label": "Glitzer" });
    H.zaehler = el("div", "rpf-zaehler");
    treppeBauen();
    const voll = window.LernappVollbild?.knopf("rpf-rund rpf-voll");
    hud.append(el("div", "rpf-oben", [el("div", "rpf-links", [H.haus, H.treppe, H.stecher, H.krone, H.glocke, H.pokal]), el("div", "rpf-rechts", [H.glitzer, voll])]), H.zaehler, H.stiege);
    H.spieler = [0, 1].slice(0, S.zwei ? 2 : 1).map((i) => {
      const k = R.KIND[S.kinder[i]];
      const h = () => W.helden[i];
      const q = {};
      q.magie = el("button", "rpf-tat rpf-magie", zeichen(k.zeichen), { "aria-label": "Zaubern", stil: `--farbe:${k.farbe}` });
      q.sprung = el("button", "rpf-tat rpf-sprung", null, { "aria-label": "Springen und fliegen" });
      q.ab = el("button", "rpf-tat rpf-ab", null, { "aria-label": "Absteigen und aufsteigen" });
      q.spirale = el("button", "rpf-tat rpf-spirale", zeichen("z-spirale"), { "aria-label": "Aufheben" });
      q.strick = el("button", "rpf-tat rpf-strick", null, { "aria-label": "Führstrick in die Hand nehmen oder loslassen" });
      q.stern = el("button", "rpf-tat rpf-stern-knopf", bildFoto("k-stern", 200, FARBTOENE.papier, 0.98), { "aria-label": "Sternenglanz: Einhorn oder gewöhnliches Pferd" });
      q.ninja = el("button", "rpf-tat rpf-ninja", null, { "aria-label": "In einen Ninja verwandeln" });
      druck(q.stern, () => { stopPuls("stern"); if (h()) A.sternTipp(h()); });
      druck(q.ninja, () => { stopPuls("ninja"); if (h()) A.ninjaTipp(h()); });
      druck(q.magie, () => { stopPuls("magie"); if (h()) { h().halt = true; W.zaubere(h()); } }, () => { if (h()) h().halt = false; });
      druck(q.sprung, () => { stopPuls("sprung"); if (!h()) return; h().taste.sprung = true; W.springe(h()); }, () => { if (h()) h().taste.sprung = false; });
      druck(q.ab, () => { stopPuls("ab"); if (h()) { W.steigAbAuf(h()); R.hudNeu(); } });
      druck(q.spirale, () => { if (h()) { W.hebe(h()); R.hudNeu(); } });
      druck(q.strick, () => { stopPuls("strick"); if (ansicht === "stube") { if (ST.raum && ST.raum().strickTipp) ST.raum().strickTipp(i); } else if (h()) A.strickTipp(h()); R.hudNeu(); });
      q.feld = el("div", `rpf-taten ${S.zwei && i === 0 ? "ist-links" : "ist-rechts"}${S.zwei ? " ist-paar" : ""}`, [q.stern, q.strick, q.ab, q.spirale, q.ninja, q.sprung, q.magie]);
      hud.append(q.feld);
      return q;
    });
    H.stock = [0, 1].map(() => { const n = el("div", "rpf-stock", el("i")); hud.append(n); return n; });
    H.hand = el("div", "rpf-hand"); H.hand.hidden = true; hud.append(H.hand);
    R.hudNeu();
  }
  /* Grosse Knöpfe wirken beim Drücken, nicht erst beim Loslassen */
  function druck(n, ab, auf) {
    n.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); R.tonWecken(); try { n.setPointerCapture(e.pointerId); } catch { /* egal */ } n.classList.add("ist-unten"); ab(); });
    const los = () => { if (!n.classList.contains("ist-unten")) return; n.classList.remove("ist-unten"); if (auf) auf(); };
    n.addEventListener("pointerup", los); n.addEventListener("pointercancel", los); n.addEventListener("lostpointercapture", los);
    n.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); ab(); if (auf) auf(); } });
    n.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  /* ---- Die Treppe: Knopf drücken, dann fährt sie herunter; zwei Pfeile führen hinauf und hinunter ---- */
  const treppenBild = () => { const c = el("canvas"); const [, x, y, b, h] = window.ReitplatzAtlas.plan["treppe-bild"]; c.width = b; c.height = h; R.lade("a-hof").then((q) => { if (q) c.getContext("2d").drawImage(q, x, y, b, h, 0, 0, b, h); }); return c; };
  const STUFENPFEIL = { hoch: ["M2.5 21h5v-4.5h5V12h5V7.5h4", "M7 12.5V3M3 7l4-4 4 4"], runter: ["M2.5 7.5h4V12h5v4.5h5V21h5", "M17 3v9.5M13 8.5l4 4 4-4"] };
  function treppenPfeil(w) { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); STUFENPFEIL[w].forEach((d, i) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", i ? "3.4" : "2.4"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round"); if (!i) p.setAttribute("opacity", "0.72"); s.append(p); }); return s; }
  function treppeBauen() {
    H.treppe = el("button", "rpf-rund rpf-werk rpf-treppenknopf", treppenBild(), { "aria-label": "Treppe", title: "Treppe", tipp: () => { stopPuls("treppe"); treppeStellen(!H.stiege.classList.contains("ist-da")); } });
    H.hoch = el("button", "rpf-stufe ist-hoch", treppenPfeil("hoch"), { "aria-label": "Die Treppe hinauf", title: "Die Treppe hinauf", tipp: () => treppeGeh(true) });
    H.runter = el("button", "rpf-stufe ist-runter", treppenPfeil("runter"), { "aria-label": "Die Treppe hinunter", title: "Die Treppe hinunter", tipp: () => treppeGeh(false) });
    H.stiege = el("div", "rpf-stiege", [treppenBild(), H.hoch, H.runter]);
    H.treppe.hidden = true;
  }
  function treppeStellen(an) {
    const n = H.stiege; if (n.classList.contains("ist-da") === an) return;
    n.classList.toggle("ist-da", an);
    if (!an) { R.klang("ab"); return; }
    const w = A.treppenWege(); H.hoch.hidden = !w.hoch; H.runter.hidden = !w.runter;
    R.klang("treppe");
    if (!S.merk.treppe1) { S.merk.treppe1 = 1; R.sichern(); R.sprich("treppe-1"); }
  }
  function treppeGeh(hoch) { R.klang("tipp"); H.stiege.classList.remove("ist-da"); A.treppeGeh(hoch); }
  let treppeT = 0;
  function treppenTakt(dt) { // in jeder Stube: Gibt es hier gerade eine Treppe?
    const haus = ansicht === "stube" && ST.an === "treppe", darf = ansicht === "stube" && !blaettert && !wahlFeld && A.treppeDarf();
    hud.classList.toggle("ist-treppenhaus", haus);
    if (haus) { H.hoch.hidden = H.runter.hidden = false; }
    if (H.treppe.hidden === darf) { H.treppe.hidden = !darf; treppeT = 0; if (!darf) H.stiege.classList.remove("ist-da"); }
    if (darf && !S.merk.treppe0 && (treppeT += dt) > 7 && !R.redet()) { S.merk.treppe0 = 1; R.sichern(); R.sprich("treppe-0"); R.hudPuls("treppe"); }
  }
  const setzBild = (n, name, art) => { if (n.dataset.bild === name) return; n.dataset.bild = name; leeren(n); n.append(art === "foto" ? bildFoto(name, 160, FARBTOENE.papier, 0.9) : zeichen(name)); };
  R.hudNeu = () => {
    if (!H.spieler) return;
    const k = S.knopf;
    const stube = ansicht === "stube";
    hud.classList.toggle("ist-stube", stube);
    const frei = !stube && !A.rennen;
    H.stecher.hidden = !(k.stecher && frei); H.krone.hidden = !(k.krone && frei && W.land && W.land.id === "hof" && !(A.nacht && A.nacht.phase === "schleichen")); H.glocke.hidden = !(k.glocke && !stube && !A.rennen); H.pokal.hidden = !(A.pokalDarf() && frei);
    leeren(H.haus); H.haus.append(zeichnung(stube ? "raus" : "haus")); H.haus.setAttribute("aria-label", stube ? "Hinaus" : "Zum Titelbild");
    H.spieler.forEach((q, i) => {
      const h = W.helden[i];
      // Im Stall gibt es nur den Führstrick
      const imStall = stube && ST.an === "stall" && !ST.opt.schlafen && !ST.opt.satteln;
      q.feld.hidden = stube && !imStall;
      q.magie.hidden = stube || !k.magie || Boolean(A.rennen);
      q.sprung.hidden = stube || !k.sprung || Boolean(A.rennen);
      q.ab.hidden = stube || !k.ab || Boolean(A.rennen) || Boolean(h && h.wartet);
      q.strick.hidden = !k.ab || !S.horn || Boolean(A.rennen) || Boolean(h && (h.wartet || h.imLoch || h.gefangen));
      q.stern.hidden = stube || !S.horn || S.kapitel < 4 || Boolean(A.rennen) || Boolean(h && (h.wartet || h.imLoch || h.gefangen));
      q.ninja.hidden = stube || !A.ninjaDarf(h) || Boolean(A.rennen) || Boolean(h && (h.wartet || h.imLoch || h.gefangen));
      if (stube) q.spirale.hidden = true;
      setzBild(q.strick, "horn", "foto");
      q.strick.classList.toggle("ist-an", Boolean(h && h.strick));
      if (!h) return;
      setzBild(q.sprung, S.horn && !h.pferd ? "z-fluegel" : "stange-1", S.horn && !h.pferd ? "" : "foto");
      q.stern.classList.toggle("ist-an", Boolean(h.pferd));
      // Als Ninja zeigt der Knopf das Mädchen: So geht es zurück
      const maske = A.dachDarf(h) ? "dach-1" : "k-ninja"; // auf der Häuserinsel wartet der Dach-Ninja
      const nin = h.ninja ? `kopf-${JSON.stringify(S.looks[h.kind] || {})}` : maske;
      if (q.ninja.dataset.bild !== nin) { q.ninja.dataset.bild = nin; leeren(q.ninja); const s = S.looks[h.kind] || {}; q.ninja.append(h.ninja ? R.kopfBild({ kopf: s.kopf || h.K.kopf, haar: s.haar || h.K.haar, str: s.str || h.K.str }, 80, FARBTOENE.papier) : bildFoto(maske, 200, FARBTOENE.papier, 0.98)); }
      q.ninja.classList.toggle("ist-an", Boolean(h.ninja));
      const zu = h.reitet ? `kopf-${h.kind}-${JSON.stringify(S.looks[h.kind] || {})}` : "einhorn";
      if (q.ab.dataset.bild !== zu) { q.ab.dataset.bild = zu; leeren(q.ab); const s = S.looks[h.kind] || {}; q.ab.append(h.reitet ? R.kopfBild({ kopf: s.kopf || h.K.kopf, haar: s.haar || h.K.haar, str: s.str || h.K.str }, 80, FARBTOENE.papier) : el("span", "rpf-abpferd", zeichen("einhorn"))); }
      if (W.land && W.land.art.zaeh) setzBild(q.magie, "messer"); else if (h.ninja) setzBild(q.magie, h.ninja === "dach" ? "dach-1" : "k-ninja", "foto"); else if (h.reitet || !S.waffe) setzBild(q.magie, R.KIND[W.magieVon(h)].zeichen); else setzBild(q.magie, S.waffe);
      q.magie.classList.toggle("ist-stumm", Boolean(h.gefangen || h.entzaubert));
    });
    H.glitzer.querySelector("b").textContent = String(S.glitzer);
  };
  function hudTakt() { // was von der Lage abhängt
    if (!H.pokal.hidden) { const p = A.pokalStand(), v = `${p.an}${Math.round(p.teil * 50)}`; if (H.pokal.dataset.voll !== v) { H.pokal.dataset.voll = v; H.pokal.style.setProperty("--voll", `${p.teil * 360}deg`); H.pokal.classList.toggle("ist-an", Boolean(p.an)); H.pokal.classList.toggle("ist-leer", !p.an && p.teil < 1); } } else if (A.pokalDarf() && !A.rennen) R.hudNeu();
    H.spieler.forEach((q, i) => { const h = W.helden[i]; if (!h) return; const an = !A.rennen && S.horn && (h.traegt || (!h.imLoch && W.nahHeb(h))); if (q.spirale.hidden === Boolean(an)) { q.spirale.hidden = !an; if (an && !S.merk.spirale) { S.merk.spirale = 1; R.sprich("spirale-1"); q.spirale.classList.add("ist-puls"); window.setTimeout(() => q.spirale.classList.remove("ist-puls"), 6000); } } const reit = `${h.reitet ? 1 : 0}${h.strick ? 1 : 0}${h.imLoch || h.gefangen ? 1 : 0}${h.pferd ? 1 : 0}${h.ninja ? 1 : 0}${A.ninjaDarf(h) ? 1 : 0}${A.dachDarf(h) ? 1 : 0}`; if (q.reit !== reit) { q.reit = reit; R.hudNeu(); } });
  }
  const pulse = {};
  const pulsKnoepfe = (name) => (["sprung", "magie", "ab", "strick", "stern", "ninja"].includes(name) ? H.spieler.map((q) => q[name]) : [H[name]]);
  R.hudPuls = (name) => { if (!H.spieler) return; for (const n of pulsKnoepfe(name)) if (n) { n.classList.remove("ist-puls"); void n.offsetWidth; n.classList.add("ist-puls"); } window.clearTimeout(pulse[name]); pulse[name] = window.setTimeout(() => stopPuls(name), 14000); };
  function stopPuls(name) { window.clearTimeout(pulse[name]); if (H.spieler) for (const n of pulsKnoepfe(name)) if (n) n.classList.remove("ist-puls"); }

  R.verdiene = (n, x, y) => {
    S.glitzer = max(0, S.glitzer + n);
    if (H.glitzer) { H.glitzer.querySelector("b").textContent = String(S.glitzer); H.glitzer.classList.remove("ist-neu"); void H.glitzer.offsetWidth; H.glitzer.classList.add("ist-neu"); }
    if (n >= 3 && x !== undefined && ansicht === "welt") { const p = R.B.zuSchirm(x, y); const m = el("div", "rpf-plus", [el("i"), `+${n}`], { stil: `left:${p.x}px;top:${p.y}px` }); hud.append(m); window.setTimeout(() => m.remove(), 1300); }
    R.sichern();
  };
  let zaehlerStand = "";
  R.zaehler = (n, von, bild) => {
    if (!H.zaehler) return;
    if (!von) { H.zaehler.classList.remove("ist-da"); zaehlerStand = ""; return; }
    const key = `${bild}|${von}`;
    if (zaehlerStand !== key) { zaehlerStand = key; leeren(H.zaehler); for (let i = 0; i < von; i++) H.zaehler.append(el("span", "", bildFoto(bild, 88, FARBTOENE.papier, 0.86))); }
    [...H.zaehler.children].forEach((c, i) => c.classList.toggle("ist-voll", i < n));
    H.zaehler.classList.add("ist-da");
  };
  R.gross = (t) => { const n = el("div", "rpf-gross", t); hud.append(n); window.setTimeout(() => n.remove(), 950); };
  R.zeigeHand = () => { if (!H.hand) return; leeren(H.hand); H.hand.append(zeichnung("hand")); H.hand.hidden = false; };
  const handWeg = () => { if (H.hand && !H.hand.hidden) H.hand.hidden = true; };
  R.pokalZeigen = () => { const n = el("div", "rpf-pokal", [el("i"), bildFoto("pokal", 440, "#fff2c4", 0.86)]); decke.append(n); window.setTimeout(() => { n.classList.add("ist-weg"); window.setTimeout(() => n.remove(), 500); }, 3600); };

  /* ---------------------------------------------------------------- *
   *  Auswahlen (Kärtchen über dem Spiel)
   * ---------------------------------------------------------------- */
  let wahlFeld = null;
  R.wahlZu = () => { if (!wahlFeld) return; const n = wahlFeld; wahlFeld = null; n.classList.add("ist-weg"); W.still = false; window.setTimeout(() => n.remove(), 260); };
  function wahlAuf(karten, o = {}) {
    R.wahlZu();
    const n = el("div", `rpf-wahl ${o.klasse || ""}`, null, { role: "dialog", "aria-label": o.name || "Auswahl" });
    const reihe = el("div", "rpf-karten", karten.map((k, i) => { const b = el("button", `rpf-karte ${k.klasse || ""}`, k.inhalt, { "aria-label": k.name, title: k.name, stil: `--n:${i % 12};${k.stil || ""}`, tipp: () => { R.klang("tipp"); if (k.tu(b) !== false) R.wahlZu(); else { b.classList.remove("ist-nein"); void b.offsetWidth; b.classList.add("ist-nein"); } } }); return b; }));
    n.append(reihe);
    if (o.zu !== false) { const x = el("button", "rpf-rund rpf-zu", zeichnung("raus"), { "aria-label": "Zu", tipp: () => { R.klang("tipp"); R.wahlZu(); if (o.dannZu) o.dannZu(); } }); n.append(x); n.addEventListener("click", (e) => { if (e.target === n) { R.wahlZu(); if (o.dannZu) o.dannZu(); } }); }
    decke.append(n); wahlFeld = n;
    // So gross wie möglich, aber alles auf einmal zu sehen
    const passen = () => { const b = n.clientWidth - 24, h = n.clientHeight - (o.zu !== false ? 84 : 24), z = karten.length, L = 12; let best = 60; for (let s = 1; s <= z; s++) { const r = Math.ceil(z / s); best = max(best, min((b - L * (s - 1)) / s, (h - L * (r - 1)) / r)); } reihe.style.setProperty("--gr", `${Math.floor(min(best - 1, o.max || 190))}px`); let s = 1; const g = min(best - 1, o.max || 190); s = max(1, Math.floor((b + L) / (g + L))); reihe.style.maxWidth = `${s * (g + L) + 2}px`; };
    passen(); n.passen = passen;
    return n;
  }
  R.magieWahl = (ids, cb) => { wahlAuf(ids.map((id) => { const K = R.KIND[id]; return { name: `${K.name} hilft`, inhalt: [R.kopfBild({ kopf: K.kopf, haar: K.haar, str: K.str }, 120, FARBTOENE.gelb), el("span", "rpf-marke", zeichen(K.zeichen))], stil: `--rand:${K.farbe}`, tu: () => cb(id) }; }), { zu: false, max: 170, klasse: "ist-unten", name: "Welche Magie hilft?" }); };
  R.waffenWahl = (cb) => { wahlAuf([["schwert", "Leuchtschwert"], ["messer", "Flugmesser"]].map(([id, name]) => ({ name, inhalt: bildFoto(id, 300, "#fff0b8", 0.84), tu: () => { cb(id); } })), { zu: false, max: 230, name: "Schwert oder Messer" }); };
  R.freundWahl = (l, cb) => { wahlAuf(l.map((K) => ({ name: K.name, inhalt: R.kopfBild({ kopf: K.kopf, haar: K.haar, str: K.str }, 120, FARBTOENE.gruen), stil: `--rand:${K.farbe}`, tu: () => { cb(K.id); } })), { max: 180, name: "Wen rufst du an?" }); };
  // Wohin fährt der Bus? Was willst du bei der Show machen? Welchen Film?
  const BUSZIEL = { haus: ["Nach Hause", "haustuer", "#ffdfe9"], halt1: ["Zum Hof", "h-hof", "#dff2cd"], halt2: ["Zur Grasinsel", "t-gras", "#d4f0c4"], halt3: ["Zur Häuserinsel", "dorf-3", "#bfe6fa"] };
  R.busWahl = (ziele, cb, zu) => { wahlAuf(ziele.map((z) => ({ name: BUSZIEL[z][0], inhalt: bildFoto(BUSZIEL[z][1], 300, BUSZIEL[z][2], 0.84), tu: () => { cb(z); } })), { max: 210, name: "Wohin fährt der Bus?", dannZu: zu }); };
  R.showWahl = (cb, zu) => { wahlAuf([{ name: "Mithelfen", inhalt: bildFoto("kanone", 300, "#fff0b8", 0.84), tu: () => { cb("mithelfen"); } }, { name: "Ganz vorne zuschauen", inhalt: bildFoto("popcorn", 300, "#ffdfe9", 0.84), tu: () => { cb("zuschauen"); } }], { max: 240, name: "Mithelfen oder zuschauen?", dannZu: zu }); };
  const FILMNAME = { ritter: "Die Ritter am Berg", mond: "Das Einhornbaby und der Mond", drache: "Der Drache und das Glitzerschiff" };
  R.filmWahl = (filme, cb, zu) => { wahlAuf(filme.map(([n, f]) => ({ name: FILMNAME[n], inhalt: bildFoto(f.bild, 300, f.grund, 0.84), tu: () => { cb(n); } })), { max: 220, name: "Welchen Film schauen wir?", dannZu: zu }); };
  R.wahlOffen = () => Boolean(wahlFeld);
  R.bettWahl = (cb) => { wahlAuf([{ name: "Schlafen", inhalt: bildFoto("z-bett", 300, "#ffdfe9", 0.86), tu: () => { cb("schlafen"); } }, { name: "Leise hinausschleichen", inhalt: bildFoto("handlaterne", 300, FARBTOENE.nacht, 0.84), tu: () => { cb("hinaus"); } }], { max: 230, name: "Schlafen oder hinausschleichen?" }); };
  function kroneAuf() {
    R.klang("funkeln");
    const jahr = (j, name, grund) => ({ name, inhalt: j === "winter" ? bildFoto("schneemann", 240, grund, 0.86) : bildFoto(`baum-${R.JAHRESZEIT[j]}`, 240, grund, 0.9), klasse: S.jahr === j ? "ist-an" : "", tu: () => A.wetter(j) });
    wahlAuf([
      { name: "Sonne", inhalt: bildFoto("z-sonne", 240, "#bfe6fa", 0.84), tu: () => A.wetter("sonne") }, { name: "Regen", inhalt: bildFoto("z-regen", 240, "#c9d3e6", 0.84), tu: () => A.wetter("regen") },
      jahr("fruehling", "Frühling", "#ffe6ef"), jahr("sommer", "Sommer", "#dff2cd"), jahr("herbst", "Herbst", "#fde3c0"), jahr("winter", "Winter", "#d9ecf8"),
      ...(S.kapitel >= 6 ? [{ name: "Nacht", inhalt: mondFoto(), klasse: W.nacht ? "ist-an" : "", tu: () => { if (W.nacht) A.nachtEnde(); else { R.sprich("will-nacht"); A.nachtStart("reiten"); } } }] : []),
    ], { max: 170, name: "Wetter und Jahreszeit" });
  }
  const mondFoto = () => foto(240, 240, "#2c2a63", (B) => { for (const [x, y, g] of [[60, 60, 30], [206, 50, 24], [66, 186, 22], [188, 190, 32]]) { B.ton("#fff6c2"); B.bild("~stern", x, y, g, 0.5, 0.5); } B.ton("#ffe9a0"); B.bild("~scheibe", 116, 122, 128, 0.5, 0.5); B.ton("#2c2a63"); B.bild("~scheibe", 148, 104, 112, 0.5, 0.5); });
  const WILLNAME = { basteln: "Masken basteln", bank: "Einhornbank", futter: "Rüebli holen", nacht: "Nacht", landschaft: "Über die Berge", kochen: "Kochen", meer: "Meer", palast: "Flirrfeen-Palast", toeggel: "Töggel suchen", dornen: "Dornenwald", wild2: "Wilde Einhörner", duester: "Düsterland", zurueck: "Zurück zum Hof", weiter: "Geschichte", springen: "Springen", rennen: "Rennen", hufeisen: "Hufeisen suchen", boese: "Böse besiegen", wild: "Wilde Einhörner", teich: "Leuchtteich", tunnel: "Tunnel", grummoria: "Grummoria", waffe: "Waffe holen", zimmer: "Zimmer", stall: "Stall", kamera: "Kameras", malen: "Malen", baeckerei: "Backen", stern: "Sterne", feen: "Flirrfeen", fest: "Fest", bauernhof: "Bauernhof", emiliana: "Emiliana teleportiert", ninja: "Ninja", altestor: "Altes Tor nach Hause", steintor: "Steinernes Tor", schule: "Schule", show: "Einhornshow", kino: "Einhornkino", internet: "Internethaus", himmel: "Über die Wolken", gras: "Grasland", bus: "Bus", grasinsel: "Grasinsel", hausinsel: "Häuserinsel", dach: "Dach-Ninja", rossstall: "Rössli und grosse Einhörner", bauer: "Bäuerin und Bauer", weide: "Weide", nett: "Nettes Haus", versteck: "Bösewichthaus", glace: "Glacehaus", musik: "Musikhaus", blumen: "Blumenhaus", tierhaus: "Tierhaus", laternen: "Laternenhaus", fische: "Fischhaus" };
  const WILLGRUND = { weiter: "#fff0b8", grummoria: "#cdbfe6", boese: "#e2d8f2", stern: "#c9c4ee", feen: "#cdf1ec", teich: "#cdf1ec", kamera: "#d8e2f0", rennen: "#ffe9c9", zimmer: "#ffdfe9", malen: "#ffdfe9", hufeisen: "#fff0c2", tunnel: "#d9ecf8", bauernhof: "#fde9c0", ninja: "#dfe3f2", steintor: "#e0d2e8", altestor: "#ffe9c9", schule: "#fff0c2", show: "#d9d2f5", kino: "#e6d5f2", internet: "#cfeaf2", himmel: "#cfe6fa", bus: "#e6ecf5", grasinsel: "#bfe6fa", hausinsel: "#bfe6fa", dach: "#dfe3f2", rossstall: "#fde0cf", bauer: "#fde9c0", weide: "#dff0c8", nett: "#ffdfe9", versteck: "#dfe3f2", glace: "#ffdfe9", musik: "#d9e6f8", blumen: "#dff0c8", tierhaus: "#fde9c0", laternen: "#ddd6f3", fische: "#cdeaf2" };
  // Drei Blätter: beim Reitplatz, hinter den Bergen, Schule mit Show und Inseln
  const BLATT = [["Beim Reitplatz", "h-hof"], ["Hinter den Bergen", "berg-1"], ["Schule, Show und Inseln", "h-kino"]];
  const blattJetzt = () => { const x = W.helden[0].a.x, k = A.kap && A.kap.id; return W.land.id !== "hof" ? 0 : x > 9700 || ["schule", "show", "ferne", "kino", "himmel", "gras", "bus"].includes(k) ? 2 : x > 5300 ? 1 : 0; };
  function stecherAuf(blatt = blattJetzt(), still = false) {
    R.klang("funkeln"); if (!still) R.sprich("will-0");
    const alle = A.vorschlaege(), teilen = W.land.id === "hof" && alle.some((v) => v.fern), da = BLATT.map((_, n) => alle.some((v) => !v.geschichte && (v.fern || 0) === n));
    if (teilen && !da[blatt]) blatt = 0;
    const pfeilKarte = (n, seite) => ({ name: BLATT[n][0], klasse: "ist-blatt", inhalt: [bildFoto(BLATT[n][1], 220, "#bfe6fa", 0.8), el("span", "rpf-blaettern", zeichnung(seite))], tu: () => { window.setTimeout(() => stecherAuf(n, true), 0); } });
    const vor = teilen ? [1, 2].map((d) => blatt - d).find((n) => n >= 0 && da[n]) : undefined, nach = teilen ? [1, 2].map((d) => blatt + d).find((n) => n < 3 && da[n]) : undefined;
    wahlAuf([...(vor === undefined ? [] : [pfeilKarte(vor, "links")]), ...alle.filter((v) => !teilen || (v.fern || 0) === blatt || v.geschichte).map((v) => ({ name: WILLNAME[v.id] || v.id, inhalt: bildFoto(v.bild, 220, WILLGRUND[v.id] || FARBTOENE.gruen, 0.84), klasse: v.geschichte ? "ist-geschichte" : "", tu: () => { A.waehle(v); } })), ...(nach === undefined ? [] : [pfeilKarte(nach, "rechts")])], { max: 150, name: "Was möchtest du machen?" });
  }

  /* ---- Leiste unten in den Stuben: Sachen, Kleider, Farben ---- */
  let leisteFeld = null;
  R.leisteZu = () => { if (leisteFeld) { leisteFeld.remove(); leisteFeld = null; } ST.leisteHoch = 0; hud.style.setProperty("--leiste", "0px"); };
  R.leiste = (liste, tu, o = {}) => {
    const alt = leisteFeld?.querySelector(".rpf-band"); const war = alt ? alt.scrollLeft : 0; const key = (o.reiter || []).find((r) => r.an)?.id || ""; const gleich = leisteFeld?.dataset.art === key;
    if (leisteFeld) leisteFeld.remove();
    const bildVon = (e) => { if (e.el) return e.el; if (e.farben) return el("span", "rpf-farbe", null, { stil: `background:${e.farben.length === 1 ? e.farben[0] : e.farben.length === 2 ? `linear-gradient(135deg, ${e.farben[0]} 50%, ${e.farben[1]} 50%)` : `linear-gradient(135deg, ${e.farben.join(",")})`}` }); return window.ReitplatzAtlas.zeichen[e.bild] ? zeichen(e.bild) : bildFoto(e.bild, 170, FARBTOENE.papier, 0.9); };
    const karte = (e, f, klasse) => el("button", `rpf-ding ${klasse || ""} ${e.an ? "ist-an" : ""}`, [bildVon(e), e.preis ? el("span", "rpf-preis", [el("i"), String(e.preis)]) : null], { "aria-pressed": e.an ? "true" : "false", "aria-label": e.preis ? `Kostet ${e.preis} Glitzer` : "Auswählen", tipp: f });
    const band = el("div", "rpf-band", liste.map((e) => { const k = karte(e, () => { const vor = S.glitzer; tu(e); if (e.preis && S.glitzer === vor && S.glitzer < e.preis) { k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); } }); return k; }));
    const teile = [];
    if (o.wer) teile.push(el("div", "rpf-reiter", o.wer.map((w) => karte(w, () => o.werWechsel(w.id), "ist-klein"))));
    if (o.reiter) teile.push(el("div", "rpf-reiter", o.reiter.map((r) => karte(r, () => o.wechsel(r.id), "ist-klein"))));
    teile.push(band);
    if (o.fertig) teile.push(el("button", "rpf-rund rpf-fertig", zeichnung("haken"), { "aria-label": "Fertig", tipp: () => { R.klang("tipp"); o.fertig(); } }));
    leisteFeld = el("div", "rpf-leiste", teile); leisteFeld.dataset.art = key;
    hud.append(leisteFeld);
    if (gleich) band.scrollLeft = war;
    ST.leisteHoch = leisteFeld.getBoundingClientRect().height; hud.style.setProperty("--leiste", `${Math.round(ST.leisteHoch)}px`); // der Knopf mit dem Horn steht darüber
  };

  /* ---------------------------------------------------------------- *
   *  Malstube
   * ---------------------------------------------------------------- */
  const MAL = { b: 1200, h: 900 };
  let brett = null;
  const MALFARBEN = ["#e8504f", "#f79a3c", "#f8d648", "#8fd05a", "#3fa35f", "#6fd6e0", "#4a8fe0", "#8a63d8", "#f08ad0", "#ffc9a8", "#a9744a", "#ffffff", "#8d8a9c", "#3a2f4a"];
  R.malbrett = async () => {
    if (brett) brett.remove();
    const farb = el("canvas", "rpf-malfarbe"), linie = el("canvas", "rpf-mallinie");
    for (const c of [farb, linie]) { c.width = MAL.b; c.height = MAL.h; }
    const fx = farb.getContext("2d", { willReadFrequently: true }), lx = linie.getContext("2d");
    let art = "eimer", farbe = MALFARBEN[0], nr = S.merk.blatt || 1, sperr = null, vor = [], geaendert = false;
    const papier = el("div", "rpf-papier", [farb, linie]);
    const spielt = brett = el("div", "rpf-malstube", papier);
    const sichernBild = () => {
      if (!geaendert) return; geaendert = false;
      const c = el("canvas"); c.width = 800; c.height = 600; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 800, 600); x.drawImage(farb, 0, 0, 800, 600);
      try { localStorage.setItem(`reitplatzferien-blatt-${nr}`, c.toDataURL("image/webp", 0.8)); S.bilder[nr] = 1; S.merk.bild = nr; R.sichern(); } catch { /* kein Platz: das Bild bleibt nur bis zum Schliessen */ }
    };
    const blattLaden = async (n) => {
      sichernBild(); nr = n; S.merk.blatt = n; vor = [];
      const b = await R.lade(`ausmalen-${n}`);
      if (brett !== spielt || nr !== n || !b) return;
      lx.clearRect(0, 0, MAL.b, MAL.h); lx.drawImage(b, 0, 0, MAL.b, MAL.h);
      const d = lx.getImageData(0, 0, MAL.b, MAL.h).data;
      sperr = new Uint8Array(MAL.b * MAL.h);
      for (let i = 0; i < sperr.length; i++) sperr[i] = d[i * 4] < 150 ? 1 : 0;
      fx.fillStyle = "#fff"; fx.fillRect(0, 0, MAL.b, MAL.h);
      let alt = null; try { alt = localStorage.getItem(`reitplatzferien-blatt-${n}`); } catch { /* gesperrt */ }
      if (alt) { const i = new Image(); i.onload = () => { if (nr === n) fx.drawImage(i, 0, 0, MAL.b, MAL.h); }; i.src = alt; }
    };
    const merken = () => { if (vor.length > 7) vor.shift(); vor.push(fx.getImageData(0, 0, MAL.b, MAL.h)); geaendert = true; };
    function fuellen(px, py) {
      if (!sperr) return;
      let s = Math.floor(py) * MAL.b + Math.floor(px);
      if (sperr[s]) { let gut = -1; for (let r = 1; r < 14 && gut < 0; r++) for (let w = 0; w < 12; w++) { const x = Math.floor(px + Math.cos(w / 1.9) * r), y = Math.floor(py + Math.sin(w / 1.9) * r); if (x >= 0 && y >= 0 && x < MAL.b && y < MAL.h && !sperr[y * MAL.b + x]) { gut = y * MAL.b + x; break; } } if (gut < 0) return; s = gut; }
      merken();
      const bild = fx.getImageData(0, 0, MAL.b, MAL.h), d = new Uint32Array(bild.data.buffer);
      const [r, g, b] = R.farbe(farbe); const neu = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      const war = new Uint8Array(sperr.length); const st = [s]; war[s] = 1;
      while (st.length) { const p = st.pop(); d[p] = neu; const x = p % MAL.b; for (const q of [x > 0 ? p - 1 : -1, x < MAL.b - 1 ? p + 1 : -1, p - MAL.b, p + MAL.b]) if (q >= 0 && q < war.length && !war[q]) { war[q] = 1; if (!sperr[q]) st.push(q); else { d[q] = neu; const y = q % MAL.b; for (const z of [y > 0 ? q - 1 : -1, y < MAL.b - 1 ? q + 1 : -1, q - MAL.b, q + MAL.b]) if (z >= 0 && z < war.length && sperr[z]) d[z] = neu; } } }
      fx.putImageData(bild, 0, 0); R.klang("farbe");
    }
    let zug = null;
    const ort = (e) => { const r = farb.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * MAL.b, ((e.clientY - r.top) / r.height) * MAL.h]; };
    const sternlein = (x, y, r, f) => { fx.fillStyle = f; fx.beginPath(); for (let i = 0; i < 8; i++) { const w = (i / 8) * 6.283, k = i % 2 ? r * 0.36 : r; fx.lineTo(x + Math.cos(w) * k, y + Math.sin(w) * k); } fx.fill(); };
    const malZug = (x, y) => {
      if (art === "pinsel") { fx.strokeStyle = farbe; fx.lineWidth = 26; fx.lineCap = fx.lineJoin = "round"; fx.beginPath(); fx.moveTo(zug.x, zug.y); fx.lineTo(x + 0.01, y); fx.stroke(); } else { const [r, g, b] = R.farbe(farbe); const hell = `rgb(${[r, g, b].map((v) => Math.round(v + (255 - v) * 0.6)).join(",")})`; for (let i = 0; i < 5; i++) sternlein(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, 5 + Math.random() * 13, [farbe, hell, "#fff6c2", "#ffffff"][i % 4]); if (Math.random() < 0.3) R.klang("glitzer", { laut: 0.3 }); }
      zug.x = x; zug.y = y;
    };
    papier.addEventListener("pointerdown", (e) => { e.preventDefault(); R.tonWecken(); const [x, y] = ort(e); if (art === "eimer") { fuellen(x, y); return; } merken(); zug = { x, y, id: e.pointerId }; try { papier.setPointerCapture(e.pointerId); } catch { /* egal */ } malZug(x, y); });
    papier.addEventListener("pointermove", (e) => { if (zug && zug.id === e.pointerId) malZug(...ort(e)); });
    for (const n of ["pointerup", "pointercancel"]) papier.addEventListener(n, () => { zug = null; });
    const farben = el("div", "rpf-malfarben", MALFARBEN.map((f) => el("button", `rpf-topf ${f === farbe ? "ist-an" : ""}`, null, { stil: `background:${f}`, "aria-label": "Farbe", tipp: (e) => { farbe = f; R.klang("tipp"); farben.querySelectorAll(".ist-an").forEach((q) => q.classList.remove("ist-an")); e.currentTarget.classList.add("ist-an"); } })));
    const werk = (id, inhalt, name) => el("button", `rpf-malwerk ${art === id ? "ist-an" : ""}`, inhalt, { "aria-label": name, title: name, tipp: (e) => { art = id; R.klang("tipp"); werke.querySelectorAll(".ist-an").forEach((q) => q.classList.remove("ist-an")); e.currentTarget.classList.add("ist-an"); } });
    const blaetter = [1, 2, 3].map((n) => el("button", "rpf-malblatt", String(n), { "aria-label": `Blatt ${n}`, stil: `background-image:url(${R.ORDNER}ausmalen-${n}.webp${R.STAND})`, tipp: () => { R.klang("seite"); blattLaden(n); } }));
    const werke = el("div", "rpf-malwerke", [werk("eimer", el("span", "rpf-eimer"), "Fläche füllen"), werk("pinsel", zeichen("z-pinsel"), "Pinsel"), werk("glitzer", el("span", "rpf-glitzerstift", el("i")), "Pinselzauber"), el("button", "rpf-malwerk", zeichnung("zurueck"), { "aria-label": "Zurück", title: "Zurück", tipp: () => { const v = vor.pop(); if (v) { fx.putImageData(v, 0, 0); geaendert = true; R.klang("ab"); } } }), ...blaetter]);
    spielt.append(farben, werke);
    spielt.sichernBild = () => { const hatte = geaendert; sichernBild(); return hatte; };
    hud.append(spielt);
    await blattLaden(nr);
  };
  R.malbrettZu = () => { if (!brett) return; if (brett.sichernBild()) { R.sprich("malen-2"); R.klang("sieg"); } brett.remove(); brett = null; };
  /* Das eigene Bild kommt gerahmt an die Zimmerwand */
  async function zimmerMitBild(bild) {
    const nr = S.merk.bild; let roh = null; try { roh = nr && localStorage.getItem(`reitplatzferien-blatt-${nr}`); } catch { /* gesperrt */ }
    if (!roh) return bild;
    const linien = await R.lade(`ausmalen-${nr}`);
    const farben = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = roh; });
    if (!linien || !farben) return bild;
    const c = el("canvas"); c.width = bild.naturalWidth; c.height = bild.naturalHeight;
    const x = c.getContext("2d"); x.drawImage(bild, 0, 0);
    const [a, b, w, h] = [1206, 212, 200, 150];
    x.save(); x.shadowColor = "rgba(70,40,40,.45)"; x.shadowBlur = 12; x.shadowOffsetY = 7; x.fillStyle = "#e9a45a"; x.fillRect(a - 13, b - 13, w + 26, h + 26); x.restore();
    x.drawImage(farben, a, b, w, h); x.globalCompositeOperation = "multiply"; x.drawImage(linien, a, b, w, h);
    return c;
  }
  const ladeRoh = R.lade;
  R.lade = async (name) => { const b = await ladeRoh(name); return name === "s-zimmer" && b ? zimmerMitBild(b) : b; };

  /* ---------------------------------------------------------------- *
   *  Stuben betreten und verlassen
   * ---------------------------------------------------------------- */
  R.stube = (name, opt = {}) => umblaettern(async () => {
    R.wahlZu(); tastenLos();
    for (const h of W.helden) A.ninjaWeg(h); // in der Stube ist Malvina wieder Malvina
    if (ST.an) ST.zu();
    const gut = await ST.auf(name, opt);
    ansicht = gut ? "stube" : "welt";
    R.hudNeu();
  });
  R.raus = (grund) => {
    if (ST.an === "film" && ST.opt.zurueck) { R.stube(ST.opt.zurueck); return; }
    if (ST.an === "piste") { ST.raum().heim(); return; }
    if (ST.an === "zimmer" && ST.raum().holt) { R.stube("hofstaat", { [ST.raum().holt.da === 7 ? "magie" : "holt"]: 1 }); return; } // die Magie-Geschichte geht in der Burg weiter
    umblaettern(async () => {
      const stall = ST.an === "stall" || Boolean(ST.opt.von && ST.opt.von.name === "stall"); // auch wer aus dem Keller des Stalls hinausgeht, war im Stall
      R.wahlZu(); ST.zu(); ansicht = "welt"; tastenLos();
      if (stall) A.ausDemStall();
      if (S.tag !== W.tagDa && W.land.id === "hof") { const t = W.tueren.find((q) => q.stube === "zimmer"), a = grund === "schlafen" && t ? { x: t.x, y: t.y + 80 } : W.helden[0].a; W.tagDa = S.tag; S.uhr = 0; A.betrete("hof", a.x, a.y); A.ausDemHaus(); tuerenRuhe(); }
      if (grund === "schlafen" && A.kap && (A.kap.id === "regen" || A.kap.id === "nacht")) A.weiter(); else A.raus(grund);
      R.hudNeu();
    });
  };
  function tuerenRuhe() { for (const t of W.tueren) if (W.helden.some((h) => hypot(h.a.x - t.x, h.a.y - t.y) < 130)) t.ruhe = true; }
  function tuerTakt(dt) {
    if (blaettert || A.rennen || W.zeit < W.sperre || wahlFeld) return;
    for (const t of W.tueren) {
      const h = W.helden.find((q) => hypot(q.a.x - t.x, q.a.y - t.y) < 60 && (q.a.z < 30 || W.land.id === "himmel") && !q.imLoch && !q.gefangen);
      if (!h) { t.drin = 0; if (t.ruhe && !W.helden.some((q) => hypot(q.a.x - t.x, q.a.y - t.y) < 105)) t.ruhe = false; continue; }
      if (t.ruhe || (t.aus && t.aus())) continue;
      if (t.stube === "bus" && h.ziel && abs(h.ziel.x - t.x) > 170) continue; // wer nur am Bus vorbeireitet, steigt nicht ein
      t.drin = (t.drin || 0) + dt;
      if (t.drin < 0.22) continue;
      t.ruhe = true; t.drin = 0;
      if (t.stube) { let opt = {}; let name = t.stube; if (A.kap && A.kap.stube) { const s = A.kap.stube(name); if (s === "schlafen") { opt = { schlafen: 1 }; name = "stall"; } } if (A.zuerstStall(name)) return; Object.assign(opt, A.stubeWunsch(name)); opt.ding = t.ding; R.klang("tuer"); R.stube(name, opt); return; }
      const preis = t.preis ? t.preis() : 0;
      if (preis) { if (S.glitzer < preis) { R.klang("stumpf"); R.sprich(`preis-${preis}`); return; } R.verdiene(-preis); S.tore[t.tor] = 1; R.klang("schatz"); R.sprich("preis-auf"); R.sichern(); }
      if (W.land.id === "hof") A.vonTor = t.ding && t.ding.id; // dorthin kommt man zurück
      if (t.tor === "haus") durchsAlteTor(); else reise(t.tor);
      return;
    }
  }
  // Durch das alte Tor: Man steht gleich im eigenen Zimmer, egal woher man kommt
  function durchsAlteTor() {
    umblaettern(async () => {
      R.wahlZu(); tastenLos();
      const opt = { ausTor: 1, ...A.stubeWunsch("zimmer") };
      A.heimReise(); tuerenRuhe(); W.tagDa = S.tag;
      const gut = await ST.auf("zimmer", opt);
      ansicht = gut ? "stube" : "welt";
      R.hudNeu();
    });
  }
  function reise(tor) {
    const von = W.land.id;
    umblaettern(async () => {
      tastenLos(); A.vorReise(tor);
      if (tor === "hof") { const l = R.baueLand("hof"); const d = l.dinge.find((q) => q.tor === von && q.id === A.vonTor) || l.dinge.find((q) => q.tor === von); A.betrete("hof", d ? d.x : undefined, d ? d.y + d.ry + 110 : undefined); } else A.betrete(tor);
      tuerenRuhe(); W.tagDa = W.tagDa === undefined ? S.tag : W.tagDa; R.hudNeu();
    });
  }

  /* ---------------------------------------------------------------- *
   *  Finger und Tasten
   * ---------------------------------------------------------------- */
  const finger = new Map();
  const RAD = 58;
  function tastenLos() { for (const f of finger.values()) if (f.stock) f.stock.classList.remove("ist-da"); finger.clear(); tasten.clear(); for (const h of W.helden) { h.taste.x = h.taste.y = 0; h.taste.sprung = false; h.halt = false; } }
  leinwand.addEventListener("pointerdown", (e) => {
    e.preventDefault(); R.tonWecken();
    try { leinwand.setPointerCapture(e.pointerId); } catch { /* egal */ }
    if (ansicht === "stube") { if (finger.size) return; finger.set(e.pointerId, {}); ST.zeiger("ab", e.clientX, e.clientY); return; }
    if (ansicht !== "welt") return;
    const i = S.zwei && e.clientX > R.B.breit / 2 ? 1 : 0;
    if ([...finger.values()].some((f) => f.i === i)) return;
    finger.set(e.pointerId, { i, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), weit: 0, stock: H.stock[i] });
  });
  leinwand.addEventListener("pointermove", (e) => {
    const f = finger.get(e.pointerId);
    if (!f) return;
    if (ansicht === "stube") { ST.zeiger("zieh", e.clientX, e.clientY); return; }
    if (ansicht !== "welt" || f.i === undefined) return;
    let dx = e.clientX - f.x, dy = e.clientY - f.y;
    const d = hypot(dx, dy);
    f.weit = max(f.weit, hypot(e.clientX - f.sx, e.clientY - f.sy));
    if (f.weit < 13) return;
    if (d > RAD) { f.x += (dx / d) * (d - RAD); f.y += (dy / d) * (d - RAD); dx = e.clientX - f.x; dy = e.clientY - f.y; }
    const h = W.helden[f.i];
    const v = max(0.35, min(1, hypot(dx, dy) / (RAD * 0.72)));
    const l = hypot(dx, dy) || 1;
    if (l > 9) { h.taste.x = (dx / l) * v; h.taste.y = (dy / l) * v; handWeg(); }
    f.stock.style.transform = `translate(${f.x}px, ${f.y}px)`; f.stock.firstChild.style.transform = `translate(${dx}px, ${dy}px)`; f.stock.classList.add("ist-da");
  });
  const loslassen = (e) => {
    const f = finger.get(e.pointerId);
    if (!f) return;
    finger.delete(e.pointerId);
    if (ansicht === "stube") { ST.zeiger("auf", e.clientX, e.clientY); return; }
    if (f.i === undefined) return;
    f.stock.classList.remove("ist-da");
    const h = W.helden[f.i];
    if (h) { h.taste.x = h.taste.y = 0; if (e.type === "pointerup" && f.weit < 13 && performance.now() - f.t < 600 && ansicht === "welt") tippWelt(h, e.clientX, e.clientY); }
  };
  leinwand.addEventListener("pointerup", loslassen);
  leinwand.addEventListener("pointercancel", loslassen);
  leinwand.addEventListener("contextmenu", (e) => e.preventDefault());

  function tippWelt(h, sx, sy) {
    if (A.rennen || W.zeit < W.sperre) return;
    handWeg();
    const p = R.B.zuWelt(sx, sy);
    const k = h.a;
    if (h.imLoch || h.gefangen) { W.zaubere(h); return; }
    if (A.tipp(h, p)) return;
    // auf etwas Verzaubertes oder Böses
    let b = null, bd = 1e9;
    for (const z of W.zielListe()) { const mitte = z.y - (z.z || 0) - (z.h || 80) * (z.schweb ? 0 : 0.45); const d = hypot(p.x - z.x, (p.y - mitte) * 0.8) - max(46, (z.h || 80) * 0.42); if (d < 0 && d < bd) { bd = d; b = z; } }
    if (b && S.knopf.magie) {
      const nah = () => { const q = h.a; if (hypot(b.x - q.x, b.y - q.y) < 520 + (b.r || 0)) W.zaubere(h, b); };
      if (hypot(b.x - k.x, b.y - k.y) < 520 + (b.r || 0)) { W.zaubere(h, b); return; }
      h.ziel = { x: b.x, y: b.y + 30, r: 380, dann: nah }; return;
    }
    // etwas Leichtes in Reichweite: die Spirale
    if (h.traegt) { W.hebe(h); return; }
    // ein Haus
    for (const t of W.tueren) if (!(t.aus && t.aus()) && abs(p.x - t.x) < min(150, t.h * 0.42) && p.y > t.oben && p.y < t.y + 34) { t.ruhe = false; h.ziel = { x: t.x, y: t.y, r: 24 }; marke(t.x, t.y); return; }
    if (!h.reitet && !h.strick && h.stall !== 2 && S.knopf.ab && hypot(p.x - h.p.x, p.y - (h.p.y - 100)) < 74) { W.steigAbAuf(h); return; } // auf das eigene Einhorn getippt: aufsteigen
    if (h.reitet && hypot(p.x - k.x, p.y - (k.y - 100)) < 80) { R.klang("wieher"); for (let i = 0; i < 4; i++) W.P.wurf({ x: k.x + W.rnd(-40, 40), y: k.y, z: k.z + 210, vx: W.rnd(-30, 30), vz: 80, form: "~herz", f: "#ff7fa8", s: W.rnd(18, 32), dauer: 1.1, licht: 0 }); return; }
    h.ziel = { x: p.x, y: p.y, r: 26 }; marke(p.x, p.y);
  }
  const marke = (x, y) => { W.ringe.push({ x, y, t: 0, d: 0.5, r: 90, f: "#fff6d8" }); R.klang("tipp", { laut: 0.5 }); };

  const tasten = new Set();
  const PFEILE = [{ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, { a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }];
  const taste = (k) => (k.length === 1 ? k.toLowerCase() : k);
  // allein: beide Tastenfelder; zu zweit: links WASD + Leertaste, rechts Pfeile + Enter
  const TAT = () => (S.zwei ? { " ": [0, "magie"], x: [0, "sprung"], q: [0, "ab"], e: [0, "heb"], f: [0, "strick"], r: [0, "stern"], t: [0, "ninja"], Enter: [1, "magie"], Shift: [1, "sprung"], "-": [1, "ab"], ".": [1, "heb"], ",": [1, "strick"], o: [1, "stern"], p: [1, "ninja"] } : { " ": [0, "magie"], Enter: [0, "magie"], Shift: [0, "sprung"], x: [0, "sprung"], q: [0, "ab"], e: [0, "heb"], f: [0, "strick"], r: [0, "stern"], t: [0, "ninja"] });
  function pfeilTakt() {
    W.helden.forEach((h, i) => {
      let x = 0, y = 0; const felder = S.zwei ? [PFEILE[1 - i]] : PFEILE;
      for (const f of felder) for (const [k, [a, b]] of Object.entries(f)) if (tasten.has(k)) { x += a; y += b; }
      if (x || y) { const l = hypot(x, y); h.taste.x = x / l; h.taste.y = y / l; h.mitTasten = true; handWeg(); } else if (h.mitTasten) { h.taste.x = h.taste.y = 0; h.mitTasten = false; }
    });
  }
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = taste(e.key);
    if (k === "Escape") { if (wahlFeld) R.wahlZu(); else if (ansicht === "stube") R.raus(); return; }
    if (ansicht !== "welt" || e.target.closest?.("button")) return;
    if (PFEILE.some((f) => f[k])) { e.preventDefault(); tasten.add(k); return; }
    const t = TAT()[k];
    if (!t || e.repeat) return;
    e.preventDefault(); R.tonWecken();
    const h = W.helden[t[0]]; const zu = { magie: S.knopf.magie, sprung: S.knopf.sprung, ab: S.knopf.ab, heb: S.horn, strick: S.knopf.ab && S.horn, stern: S.horn && S.kapitel >= 4, ninja: A.ninjaDarf(h) }[t[1]];
    if (!h || !zu || A.rennen) return;
    if (t[1] === "magie") { h.halt = true; W.zaubere(h); } else if (t[1] === "sprung") { h.taste.sprung = true; W.springe(h); } else if (t[1] === "ab") W.steigAbAuf(h); else if (t[1] === "strick") A.strickTipp(h); else if (t[1] === "stern") A.sternTipp(h); else if (t[1] === "ninja") A.ninjaTipp(h); else W.hebe(h);
  });
  window.addEventListener("keyup", (e) => { const k = taste(e.key); tasten.delete(k); const t = TAT()[k]; const h = t && W.helden[t[0]]; if (h && t[1] === "sprung") h.taste.sprung = false; if (h && t[1] === "magie") h.halt = false; });

  /* ---------------------------------------------------------------- *
   *  Fährten lesen: Regenbogenmagie zeigt den Weg zum Hufeisen
   * ---------------------------------------------------------------- */
  A.leerZauber = (h) => {
    if (h.kind !== "regenbogen" || W.zeit < (A.faehrteT || 0)) return;
    const q = W.sachen.filter((s) => s.hufeisen).sort((a, b) => hypot(a.x - h.a.x, a.y - h.a.y) - hypot(b.x - h.a.x, b.y - h.a.y))[0];
    if (!q) return;
    A.faehrteT = W.zeit + 9;
    const pt = W.pfad(h.a.x, h.a.y, q.x, q.y, 40);
    let n = 0;
    for (let i = 2; i < pt.length && n < 90; i += 2) { const dx = pt[i] - pt[i - 2], dy = pt[i + 1] - pt[i - 1], l = hypot(dx, dy); for (let s = 0; s < l; s += 34) { const f = s / l; W.spuren.push({ x: pt[i - 2] + dx * f + (n % 2 ? 9 : -9), y: pt[i - 1] + dy * f, t: -n * 0.05, d: 9, f: R.BOGEN[n % 7][0], a: 0.95, s: 30, glut: 0.25 }); n += 1; } }
    if (!S.merk.faehrte || W.zeit > (A.faehrteSagt || 0)) { S.merk.faehrte = 1; A.faehrteSagt = W.zeit + 60; R.sprich("faehrte-1"); }
  };

  /* Wer länger nicht weiterkommt, hört den Auftrag noch einmal */
  const erinnerung = { kap: "", mal: 0, t: 0 };
  function erinnern(dt) {
    const k = A.kap;
    if (!k || A.ereignis || A.rennen || A.nacht || A.hilfe || R.redet() || W.zeit < W.sperre) { erinnerung.t = 0; return; }
    if (erinnerung.kap !== k.id) { erinnerung.kap = k.id; erinnerung.mal = 0; erinnerung.t = 0; }
    if (erinnerung.mal >= 4 || A.wunsch) return;
    erinnerung.t += dt;
    if (erinnerung.t < 24 + erinnerung.mal * 12) return;
    erinnerung.t = 0; erinnerung.mal += 1;
    const imLoch = W.helden.some((h) => h.imLoch);
    const satz = W.land.id === "boese" ? A.boeseSatz() : W.land.id === "himmel" ? (S.merk.himmelRinge ? null : "himmel-1") : W.land.id === "gras" ? (S.merk.grasGut ? null : "gras-2") : { springen: k.n ? null : "start-2", teich: "teich-2", zaubern: "zauber-1", moosloch: imLoch ? "loch-3" : "loch-1", regen: "schlaf-1", rennen: "rennen-0", waffe: k.da ? null : "waffe-1", grummoria: W.land.id === "hof" ? "gang-1" : W.helden[0].entzaubert ? "fessel-2" : S.haus.length < 6 ? "grumm-2" : S.fertig.troll ? null : "grumm-4", fest: k.da ? null : "fest-0", berge: k.da ? null : W.helden[0].reitet ? "berge-2" : "steig-1", meer: "meer-1", insel: k.br ? "insel-3" : "insel-2", raeuber: k.f ? "raeuber-3" : "raeuber-1", nacht: "nacht-2", pokal: k.da ? null : "pokal-1", duester: W.land.id === "duester" ? ((S.dhaus || []).length < 5 ? "duester-2" : "duester-4") : "duester-0", fest2: k.da ? null : "fest2-0", bauernhof: k.fertig ? null : A.farmSatz(), steintor: "steintor-0", schule: "schule-0", show: S.merk.plakat ? (A.show.U.offen > 0 ? "show-jetzt" : "will-show") : "show-0", ferne: A.ferneSatz(), kino: "kino-0", himmel: "himmel-0", gras: "gras-0", bus: "bus-0" }[k.id];
    if (satz) { R.sprich(satz); if (satz === "zauber-1" || satz === "loch-3") R.hudPuls("magie"); if (satz === "start-2") R.zeigeHand(); }
  }

  /* ---------------------------------------------------------------- *
   *  Los: Welt aufbauen
   * ---------------------------------------------------------------- */
  function weltBauen() {
    W.helden = (S.zwei ? [0, 1] : [0]).map((i) => W.reiter(S.kinder[i], 0, 0, { held: i, horn: S.horn ? 1 : 0, fluegel: S.horn ? 1 : 0 }));
    S.kinder.slice(0, W.helden.length).forEach((k) => { S.looks[k] = S.looks[k] || {}; if (S.kapitel > 5 || S.knopf.krone) S.looks[k].krone = 1; });
    W.tagDa = S.tag;
  }
  function losreiten(neu) {
    umblaettern(async () => {
      R.schweig(); R.wahlZu(); leeren(decke); decke.className = "rpf-decke"; titelAn = false;
      weltBauen(); W.kamZiel = null; W.leise = false;
      hudBauen();
      const o = S.kapitel === 0 ? R.ORTE.start : { x: 1200, y: 1760 };
      ansicht = "welt";
      A.betrete("hof", o.x, o.y);
      tuerenRuhe(); W.still = false;
      if (S.zwei && neu) R.sprich("zwei-1");
      A.kapitel();
      R.hudNeu(); hud.classList.add("ist-da"); sofortSichern();
    });
  }

  /* ---------------------------------------------------------------- *
   *  Titelbild und Auswahl
   * ---------------------------------------------------------------- */
  let titelAn = false;
  const TITELORT = { x: 1500, y: 1700 };
  function titelWelt() { // die Welt lebt hinter dem Titel weiter
    W.helden = [];
    R.zaehler(0, 0);
    A.kap = null; A.ereignis = null; A.rennen = null; A.fest = null; A.welt = null; A.uhr.length = 0; A.wunsch = null; W.wegweiser = null; W.lenken = null; W.saug = 0; W.sperre = 0;
    W.jahr = W.altJahr = S.jahr || "sommer"; W.welle.r = 99999; W.still = true; W.leise = true;
    W.betrete("hof", TITELORT.x, TITELORT.y);
    W.freunde.length = 0;
    R.KINDER.forEach((k, i) => { const h = W.reiter(k.id, 1200 + i * 150, 1810 + (i % 2) * 90, { nr: i, horn: S.horn ? 1 : 0, fluegel: S.horn ? 1 : 0, ki: () => [0, 0] }); const s = S.looks[k.id] || {}; h.hornZ = h.horn; h.flZ = h.fluegel; h.p.dir = i < 3 ? 1 : -1; h.look = { fell: s.fell || k.fell, mane: s.mane || k.mane, licht: k.farbe, m: { kopf: s.kopf || k.kopf, haar: s.haar || k.haar, str: s.str || k.str, kleid: s.kleid || 1, krone: s.krone } }; h.ki = () => { if (h.p.z < 1 && Math.random() < 0.0016) h.p.vz = 420; return [0, 0]; }; W.freunde.push(h); });
    W.funkel.length = 0;
    W.kamZiel = { ...TITELORT, z: 1 };
    W.springKamera(TITELORT.x, TITELORT.y);
    W.tueren.length = 0;
  }
  const kopfzeile = () => el("div", "rpf-kopf", [el("button", "rpf-rund", zeichnung("raus"), { "aria-label": "Fertig gespielt: zu den anderen Spielen", title: "Fertig", tipp: hinaus }), window.LernappVollbild?.knopf("rpf-rund rpf-voll")]);
  const schrift = () => el("h1", "rpf-titel", [el("span", "rpf-wort", [...spielname].map((b, i) => el("span", "", b, { "aria-hidden": "true", stil: `--n:${i}` }))), wem ? el("small", "", wem) : null], { "aria-label": `${spielname} ${wem}`.trim() });
  const begonnen = () => S.kapitel > 0 || S.glitzer > 0;
  function titel(vomSpiel) {
    const zeigen = () => {
      if (ST.an) ST.zu();
      R.schweig(); tastenLos(); hud.classList.remove("ist-da"); leeren(hud); H.spieler = null; R.wahlZu(); sofortSichern();
      ansicht = "titel"; titelWelt(); R.musik("hof");
      leeren(decke); decke.className = "rpf-decke ist-titel";
      const karten = [];
      if (begonnen()) karten.push(el("button", "rpf-start ist-weiter", [...S.kinder.slice(0, S.zwei ? 2 : 1).map((k) => paarFoto(k, 300, 300, FARBTOENE.gelb)), el("span", "rpf-los", zeichnung("haken"))], { "aria-label": "Weiterreiten", tipp: () => { R.klang("sieg"); losreiten(false); } }));
      karten.push(el("button", "rpf-start", zeichen("einhorn"), { "aria-label": "Alleine reiten", title: "Alleine", tipp: () => { R.klang("tipp"); auswahl(false); } }), el("button", "rpf-start ist-zwei", zeichen("zwei"), { "aria-label": "Zu zweit reiten", title: "Zu zweit", tipp: () => { R.klang("tipp"); auswahl(true); } }));
      const neu = begonnen() ? el("button", "rpf-rund rpf-neu", zeichnung("neu"), { "aria-label": "Ganz von vorne beginnen: gedrückt halten", title: "Von vorne (halten)" }) : null;
      if (neu) halten(neu, 1600, () => { const w = S.zwei; Object.keys(S).forEach((k) => { if (k !== "look") delete S[k]; }); Object.assign(S, neuerStand()); S.zwei = w; for (const n of [1, 2, 3]) try { localStorage.removeItem(`reitplatzferien-blatt-${n}`); } catch { /* gesperrt */ } sofortSichern(); R.klang("wandel"); titel(true); }, () => R.sprich("wahl-neu"));
      const kopf = kopfzeile(); if (neu) kopf.insertBefore(neu, kopf.children[1] || null);
      decke.append(kopf, schrift(), el("div", "rpf-starts", karten));
      if (vomSpiel || geoeffnet) R.sprich(begonnen() ? "wahl-wieder" : "wahl-1");
      titelAn = true;
    };
    if (vomSpiel) umblaettern(async () => zeigen()); else zeigen();
  }
  /* Halten statt tippen: So fängt niemand aus Versehen von vorne an */
  function halten(n, ms, tu, kurz) {
    let uhr = 0;
    n.addEventListener("pointerdown", (e) => { e.preventDefault(); R.tonWecken(); n.classList.add("ist-haelt"); uhr = window.setTimeout(() => { uhr = 0; n.classList.remove("ist-haelt"); tu(); }, ms); });
    const los = () => { n.classList.remove("ist-haelt"); if (uhr) { window.clearTimeout(uhr); uhr = 0; if (kurz) kurz(); } };
    n.addEventListener("pointerup", los); n.addEventListener("pointercancel", los); n.addEventListener("pointerleave", los); n.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function auswahl(zwei) {
    ansicht = "wahl";
    const genommen = [];
    leeren(decke); decke.className = "rpf-decke ist-auswahl";
    let gewaehlt = null;
    const gut = el("button", "rpf-rund rpf-nimm", zeichnung("haken"), { "aria-label": "Die nehme ich", tipp: () => { if (!gewaehlt) return; R.klang("sieg"); genommen.push(gewaehlt); if (genommen.length < (zwei ? 2 : 1)) { const k = karten.find((q) => q.dataset.kind === gewaehlt); k.classList.add("ist-weg"); k.classList.remove("ist-an"); k.disabled = true; gewaehlt = null; gut.hidden = true; R.sprich("wer-2"); return; } S.zwei = zwei; const rest = S.kinder.filter((q) => !genommen.includes(q)); S.kinder = [...genommen, ...rest, ...R.KINDER.map((q) => q.id)].filter((q, i, l) => l.indexOf(q) === i).slice(0, 2); losreiten(true); } });
    gut.hidden = true;
    const karten = R.KINDER.map((K, i) => { const b = el("button", "rpf-kind", [paarFoto(K.id, 400, 400, ["#ffe3ec", "#e8defa", "#d8eefa", "#e2f3d2", "#d2f0ee"][i]), el("span", "rpf-marke", zeichen(K.zeichen))], { "aria-label": `${K.name} und ${K.pferd}`, stil: `--rand:${K.farbe};--n:${i}`, tipp: () => { R.klang("tipp"); gewaehlt = K.id; karten.forEach((q) => q.classList.toggle("ist-an", q === b)); gut.hidden = false; R.sprich(`da-${K.id}`); } }); b.dataset.kind = K.id; return b; });
    const kopf = el("div", "rpf-kopf", [el("button", "rpf-rund", zeichnung("zurueck"), { "aria-label": "Zurück", tipp: () => { R.klang("tipp"); titel(false); } }), window.LernappVollbild?.knopf("rpf-rund rpf-voll")]);
    decke.append(kopf, el("div", "rpf-kinder", karten), gut);
    R.sprich("wer-1");
  }

  /* Das geschlossene Buch: der erste Tipp klappt es auf (und weckt den Ton) */
  let geoeffnet = false;
  function buchZeigen() {
    const balken = el("i");
    const auf = el("button", "rpf-aufklappen", [el("span", "rpf-stern"), el("span", "rpf-laden", balken)], { "aria-label": "Buch öffnen" });
    auf.disabled = true;
    const deckel = el("div", "rpf-deckel", [el("div", "rpf-praegung", [schrift(), auf])]);
    buch.append(el("div", "rpf-einband", deckel));
    const kopf = kopfzeile(); buch.append(kopf);
    return { balken, auf, deckel };
  }

  /* ---------------------------------------------------------------- *
   *  Takt
   * ---------------------------------------------------------------- */
  let alt = 0, laeuft = false, neuGross = 0;
  const mass = { n: 0, s: 0 };
  function takt(t) {
    if (!laeuft) return;
    window.requestAnimationFrame(takt);
    const roh = (t - alt) / 1000; alt = t;
    const dt = min(0.05, max(0.001, roh));
    if (!R.B.bereit || R.B.verloren) return;
    if (neuGross) { R.B.groesse(neuGross === 2); neuGross = 0; } // nur unmittelbar vor dem Zeichnen, sonst blitzt es schwarz
    R.schritt(dt);
    // Zu langsam? Dann etwas gröber zeichnen, damit es flüssig bleibt.
    if (roh < 0.25) { mass.n += 1; mass.s += roh; if (mass.n >= 50) { const m = mass.s / mass.n; mass.n = mass.s = 0; if (m > 0.026 && R.B.guete > 0.5) { R.B.guete = max(0.5, R.B.guete * 0.84); neuGross = 2; } } }
  }
  R.schritt = (dt) => {
    if (blaettert && ansicht === "welt") { W.malen(); R.B.schwung(); return; } // unter der Seite steht alles still
    if (H.stiege) treppenTakt(dt);
    if (ansicht === "stube") { if (ST.an) ST.tick(dt); if (ST.an) ST.malen(); } else if (ansicht !== "buch" || geoeffnet) {
      if (ansicht === "welt") { pfeilTakt(); for (const h of W.helden) if (h.halt) W.zaubere(h); }
      W.tick(dt);
      if (ansicht === "welt") { tuerTakt(dt); hudTakt(); erinnern(dt); }
      W.malen();
    }
    R.B.schwung();
  };
  const an = () => { if (laeuft) return; laeuft = true; alt = performance.now(); window.requestAnimationFrame(takt); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) { laeuft = false; sofortSichern(); R.schweig(); R.musikAus(); } else if (R.B?.bereit) { an(); if (geoeffnet && R.musikName) R.musik(R.musikName); } });
  window.addEventListener("pagehide", sofortSichern);
  const groesse = () => { if (!R.B) return; if (laeuft) neuGross = neuGross || 1; else { R.B.groesse(); if (R.B.bereit) R.schritt(0.001); } if (ST.an) { ST.sicht = null; if (leisteFeld) ST.leisteHoch = leisteFeld.getBoundingClientRect().height; } if (wahlFeld?.passen) wahlFeld.passen(); };
  window.addEventListener("resize", groesse);
  if (window.ResizeObserver) new ResizeObserver(groesse).observe(leinwand);

  async function start() {
    const { balken, auf, deckel } = buchZeigen();
    R.B = null;
    try { R.B = R.buehne(leinwand); } catch { /* unten */ }
    if (!R.B) { buch.classList.add("ist-fehler"); buch.append(el("p", "rpf-fehler", "Dieses Gerät kann das Spiel leider nicht zeichnen.")); return; }
    const zeichenDa = R.lade("a-zeichen").then((b) => { zeichenBild = zeichenBild || b; });
    const gut = await R.B.laden((v) => { balken.style.transform = `scaleX(${v})`; });
    if (!gut) { buch.append(el("button", "rpf-fehler", "Die Bilder sind nicht angekommen. Nochmals laden?", { tipp: () => window.location.reload() })); return; }
    await zeichenDa;
    titel(false); ansicht = "buch"; decke.classList.add("ist-wartet");
    R.schritt(0.016);
    buch.classList.add("ist-bereit"); auf.disabled = false; auf.focus({ preventScroll: true });
    const oeffnen = () => {
      if (geoeffnet) return; geoeffnet = true;
      R.tonWecken(); R.klang("seite");
      for (const d of W.land.dinge) { d.auf = 0; d.va = 0; d.offen = false; }
      ansicht = "titel"; buch.classList.add("ist-offen"); decke.classList.remove("ist-wartet"); an();
      window.setTimeout(() => { buch.remove(); }, ruhig ? 300 : 1300);
      window.setTimeout(() => { R.musik("hof"); R.sprich(begonnen() ? "wahl-wieder" : "wahl-1"); }, 500);
    };
    tippbar(auf, oeffnen); deckel.addEventListener("click", oeffnen);
  }
  Object.assign(R, { losreiten, titel, auswahl, reise, umblaettern, tippWelt, H });
  start();
})();
