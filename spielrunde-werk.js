/*
 * spielrunde-werk.js – Das Werkzeug der Spielrunde.
 * ---------------------------------------------------------------------------
 * Was der Bereich (spielrunde.js), der Tisch (spielrunde-tisch.js) und die
 * beiden Bretter gemeinsam brauchen: kleine Bausteine, die Verbindung zur
 * Realtime Database, die Karten, ihr Flug über den Tisch, das Ziehen mit dem
 * Finger, die Töne, Blätter und Meldungen.
 *
 * Alles hängt an window.SpielrundeWerk.
 */
(() => {
  "use strict";

  const mini = () => window.LernappMini || null;
  const cloud = () => window.MiniCloud || null;
  const kids = () => window.LernappKids || null;
  // Die Prüfungen leiten auf den Emulator um (scripts/vier-geraete.mjs).
  const TEST = window.__zweiTest || null;

  const ZEICHEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const RAUM_MUSTER = /^[A-Z2-9]{10}$/;
  const SCHLAF_MS = 12000; // so lange zu: danach frisch verbinden

  // ---------------------------------------------------------------------------
  // Bausteine
  // ---------------------------------------------------------------------------
  function el(art, klasse = "", text) {
    const k = document.createElement(art);
    if (klasse) k.className = klasse;
    if (text !== undefined && text !== null) k.textContent = String(text);
    return k;
  }
  function knopf(text, klasse = "", beiKlick = null, zeichen = "") {
    const k = el("button", `sr-knopf ${klasse}`.trim());
    k.type = "button";
    if (zeichen) k.append(bild(zeichen));
    if (text) k.append(el("span", "", text));
    if (beiKlick) k.addEventListener("click", beiKlick);
    return k;
  }
  // Ein runder Knopf nur mit Zeichen; name sagt Vorleseprogrammen, was er tut.
  function rund(zeichen, name, beiKlick, klasse = "") {
    const k = el("button", `sr-rund ${klasse}`.trim());
    k.type = "button";
    k.title = name;
    k.setAttribute("aria-label", name);
    k.append(bild(zeichen));
    if (beiKlick) k.addEventListener("click", beiKlick);
    return k;
  }

  const STRICHE = {
    zurueck: "M15 5l-7 7 7 7",
    mehr: "M5 12h.01M12 12h.01M19 12h.01",
    teilen: "M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5",
    leute: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.6-3.6 3-5.5 6.500-5.500s5.900 1.900 6.500 5.500M16 4.500a3.500 3.500 0 0 1 0 6.300M18 14.900c1.900.8 3.100 2.500 3.500 5.100",
    schluessel: "M14.500 9.500a5 5 0 1 0-4.300 4.950L12 16.200h2v2h2v2h4v-3.400l-5.700-5.700c.1-.5.2-1 .2-1.600M8.500 8.500h.01",
    einstellen: "M4 7h9M17 7h3M4 17h3M11 17h9M15 7a2 2 0 1 0 0 .01M9 17a2 2 0 1 0 0 .01",
    zu: "M6 6l12 12M18 6L6 18",
    start: "M7 4.500v15l12-7.500z",
    mischen: "M4 7h3c5 0 5 10 10 10h3M4 17h3c1.800 0 2.900-1.300 3.800-3M13.200 10c.9-1.700 2-3 3.800-3h3M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500",
    buch: "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10",
    krone: "M4 18h16M4.500 15L3.500 7l5 3.500L12 5l3.500 5.500 5-3.500-1 8z",
    haken: "M5 12.500l4.500 4.500L19 7.500",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    computer: "M4 5h16v11H4zM12 16v4M8.500 20h7",
    stift: "M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500",
    tuer: "M13 4H6v16h7M10 12h10M16.500 8.500L20 12l-3.500 3.500",
    uhr: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7.500V12l3 2",
    weg: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13",
    auge: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  };
  function bild(name, klasse = "") {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.setAttribute("class", `sr-zeichen ${klasse}`.trim());
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", STRICHE[name] || "");
    if (name === "start") p.setAttribute("class", "ist-gefuellt");
    s.append(p);
    return s;
  }

  function liesJson(schluessel, ersatz) {
    try { const roh = localStorage.getItem(schluessel); return roh ? JSON.parse(roh) : ersatz; } catch { return ersatz; }
  }
  function schreibeJson(schluessel, wert) {
    try {
      if (wert === null || wert === undefined) localStorage.removeItem(schluessel);
      else localStorage.setItem(schluessel, JSON.stringify(wert));
    } catch { /* privates Fenster */ }
  }
  const warte = (ms) => new Promise((weiter) => { window.setTimeout(weiter, ms); });
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());
  const kopie = (x) => JSON.parse(JSON.stringify(x));

  function zahlen(n) {
    const z = new Uint32Array(n);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(z);
    else for (let i = 0; i < n; i += 1) z[i] = Math.floor(Math.random() * 4294967296);
    return [...z];
  }
  const zufallsText = (laenge, zeichen = ZEICHEN) => zahlen(laenge).map((n) => zeichen[n % zeichen.length]).join("");
  const saat = () => zahlen(1)[0] >>> 0;
  function mischen(liste) {
    const l = [...liste];
    const z = zahlen(l.length + 1);
    for (let i = l.length - 1; i > 0; i -= 1) { const j = z[i] % (i + 1); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }

  const meinName = () => mini()?.name?.() || "";
  const meineKennung = () => mini()?.kennung?.() || "";

  // ---------------------------------------------------------------------------
  // Personen: ein Kreis mit dem Anfangsbuchstaben, die Farbe aus der Kennung.
  // ---------------------------------------------------------------------------
  const FARBEN = ["#d9604a", "#3f8fc9", "#6f9f3f", "#a25fc0", "#d08a26", "#2f9a8c", "#d2558c", "#6a72d4", "#9a7350", "#4f9a5c", "#b8485f", "#64809a"];
  // Im selben Bereich hat jede Person ihre eigene Farbe, in der Reihenfolge,
  // in der sie dazugekommen ist (spielrunde.js).
  let farbePlatz = new Map();
  const farbenReihe = (kennungen) => { farbePlatz = new Map(kennungen.map((k, i) => [k, i])); };
  function farbeVon(kennung) {
    if (farbePlatz.has(kennung)) return FARBEN[farbePlatz.get(kennung) % FARBEN.length];
    let h = 7;
    for (const z of String(kennung || "")) h = (h * 31 + z.charCodeAt(0)) >>> 0;
    return FARBEN[h % FARBEN.length];
  }
  const istBot = (k) => /^bot[1-9]$/.test(String(k || ""));
  function kopf(kennung, name, klasse = "") {
    const k = el("span", `sr-kopf ${klasse}${istBot(kennung) ? " ist-bot" : ""}`.trim());
    k.setAttribute("aria-hidden", "true");
    k.style.setProperty("--wer", istBot(kennung) ? "#59627a" : farbeVon(kennung));
    if (istBot(kennung)) k.append(bild("computer"));
    else k.textContent = [...String(name || "?").trim()][0]?.toLocaleUpperCase("de") || "?";
    return k;
  }
  // Die Mitspieler, die der Computer spielt.

  // ---------------------------------------------------------------------------
  // Die Verbindung
  // ---------------------------------------------------------------------------
  const V = { db: null, verbunden: false, versatz: 0, nr: 0, hoerer: new Set() };

  function db() {
    if (V.db) return V.db;
    const app = cloud()?.app?.();
    if (!app || !window.firebase?.database) return null;
    try {
      const d = window.firebase.database(app);
      if (TEST?.emulator) { const [host, port] = TEST.emulator.split(":"); d.useEmulator(host, Number(port)); }
      d.ref(".info/serverTimeOffset").on("value", (s) => { V.versatz = Number(s.val()) || 0; });
      d.ref(".info/connected").on("value", (s) => {
        V.verbunden = s.val() === true;
        if (V.verbunden) V.nr += 1;
        V.hoerer.forEach((f) => { try { f(V.verbunden); } catch (fehler) { console.warn(fehler); } });
      });
      // Nach dem Schlafen merkt ein Handy oft lange nicht, dass die Leitung
      // tot ist. Darum frisch verbinden, statt darauf zu warten.
      let zuSeit = 0;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") { zuSeit = Date.now(); return; }
        if (zuSeit && Date.now() - zuSeit > SCHLAF_MS) { d.goOffline(); d.goOnline(); }
        zuSeit = 0;
      });
      window.addEventListener("online", () => { d.goOffline(); d.goOnline(); });
      V.db = d;
    } catch (fehler) {
      console.warn("Die Realtime Database liess sich nicht öffnen", fehler);
      return null;
    }
    return V.db;
  }
  const jetzt = () => Date.now() + V.versatz;
  const TIMESTAMP = () => window.firebase?.database?.ServerValue?.TIMESTAMP;
  function beiVerbindung(f) { V.hoerer.add(f); return () => V.hoerer.delete(f); }
  // Hören, bis man aufhört: gibt das Abmelden zurück.
  function hoere(ref, art, f, beiFehler) {
    ref.on(art, f, (fehler) => { if (beiFehler) beiFehler(fehler); else console.warn("Nicht lesbar", fehler); });
    return () => ref.off(art, f);
  }

  // ---------------------------------------------------------------------------
  // Töne: kurz und tief, über den Regler von kids.js (Ton-Knopf oben rechts)
  // ---------------------------------------------------------------------------
  let rauschen = null;
  function ton(art, staerke = 1) {
    const ctx = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (!ctx || !aus) return;
    const t0 = ctx.currentTime + 0.005;
    const note = (f, start, dauer, { typ = "sine", laut = 0.14, bis = 0 } = {}) => {
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = typ;
        o.frequency.setValueAtTime(f, t0 + start);
        if (bis) o.frequency.exponentialRampToValueAtTime(bis, t0 + start + dauer);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut * staerke), t0 + start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
        o.connect(g); g.connect(aus);
        o.start(t0 + start); o.stop(t0 + start + dauer + 0.03);
      } catch { /* ohne Ton */ }
    };
    const wisch = (start, dauer, von, bis, laut) => {
      try {
        if (!rauschen || rauschen.sampleRate !== ctx.sampleRate) {
          rauschen = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.4), ctx.sampleRate);
          const d = rauschen.getChannelData(0);
          for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
        }
        const q = ctx.createBufferSource();
        const f = ctx.createBiquadFilter();
        const g = ctx.createGain();
        q.buffer = rauschen;
        f.type = "bandpass"; f.Q.value = 0.9;
        f.frequency.setValueAtTime(von, t0 + start);
        f.frequency.exponentialRampToValueAtTime(bis, t0 + start + dauer);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.exponentialRampToValueAtTime(laut * staerke, t0 + start + dauer * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
        q.connect(f); f.connect(g); g.connect(aus);
        q.start(t0 + start); q.stop(t0 + start + dauer + 0.02);
      } catch { /* ohne Ton */ }
    };
    if (art === "karte") { wisch(0, 0.13, 1500, 700, 0.16); note(150, 0.09, 0.07, { laut: 0.16, bis: 80 }); }
    else if (art === "drehen") { wisch(0, 0.07, 900, 1900, 0.1); note(210, 0.04, 0.05, { laut: 0.07, bis: 130 }); }
    else if (art === "nehmen") { wisch(0, 0.08, 700, 1300, 0.08); }
    else if (art === "dran") { note(392, 0, 0.16, { laut: 0.1, typ: "triangle" }); note(523.25, 0.11, 0.24, { laut: 0.1, typ: "triangle" }); }
    else if (art === "dreier") { [261.63, 329.63, 392].forEach((f, i) => note(f, i * 0.07, 0.26, { laut: 0.11, typ: "triangle" })); wisch(0.14, 0.25, 500, 1700, 0.07); }
    else if (art === "turm") { [196, 246.94, 293.66, 392, 493.88].forEach((f, i) => note(f, i * 0.065, 0.3, { laut: 0.1, typ: "triangle" })); note(98, 0, 0.5, { laut: 0.16 }); }
    else if (art === "schluss") { note(196, 0, 0.35, { laut: 0.16, typ: "triangle" }); note(293.66, 0.16, 0.5, { laut: 0.14, typ: "triangle" }); }
    else if (art === "runde") { [293.66, 349.23, 440].forEach((f, i) => note(f, i * 0.1, 0.3, { laut: 0.1, typ: "triangle" })); }
    else if (art === "sieg") { [261.63, 329.63, 392, 523.25].forEach((f, i) => note(f, i * 0.12, i === 3 ? 0.7 : 0.24, { laut: 0.13, typ: "triangle" })); note(130.81, 0.36, 0.8, { laut: 0.14 }); }
    else if (art === "erinnern") { note(220, 0, 0.09, { laut: 0.2, typ: "triangle" }); note(220, 0.14, 0.09, { laut: 0.2, typ: "triangle" }); note(294, 0.28, 0.2, { laut: 0.2, typ: "triangle" }); }
    else if (art === "da") { note(262, 0, 0.1, { laut: 0.08, typ: "triangle" }); note(392, 0.09, 0.2, { laut: 0.08, typ: "triangle" }); }
    else if (art === "nein") { note(150, 0, 0.12, { laut: 0.12, bis: 110 }); }
  }
  const spuere = (muster) => { try { kids()?.vibrate?.(muster); } catch { /* ohne */ } };

  // ---------------------------------------------------------------------------
  // Karten: ein Element, das man auf- und zudeckt. art: "ts" (Tiefstapler)
  // oder "zt" (Zwölferturm); w: der Wert, null heisst verdeckt.
  // ---------------------------------------------------------------------------
  const zahlText = (w) => (w < 0 ? `−${-w}` : String(w));
  function karte(art, w = null, klasse = "") {
    const k = el("span", `sk sk-${art} ${klasse}`.trim());
    k.append(el("b"));
    return setze(k, w);
  }
  const drehungen = new WeakMap(); // Karte → die Drehung, die gerade läuft
  // als: der Stock, für den ein Joker steht.
  function setze(k, w, als = 0) {
    // Dreht sie sich gerade? Auf denselben Wert: lassen. Sonst gilt das Neue.
    const d = drehungen.get(k);
    if (d) { if (d.w === w && d.als === als) return k; d.schluss(); }
    const zu = w === null || w === undefined;
    k.classList.toggle("ist-zu", zu);
    if (zu) { delete k.dataset.w; k.firstChild.textContent = ""; } else {
      const joker = k.classList.contains("sk-zt") && w === 0;
      k.dataset.w = String(w);
      k.firstChild.textContent = joker ? (als ? String(als) : "") : zahlText(w);
      k.classList.toggle("ist-joker", joker);
    }
    return k;
  }
  const wertVon = (k) => (k.dataset.w === undefined ? null : Number(k.dataset.w));

  // Eine Karte an ihrem Platz umdrehen.
  function drehe(k, w, { dauer = 260, als = 0, still = false } = {}) {
    if (ruhig() || !k.animate) { setze(k, w, als); return Promise.resolve(); }
    if (!still) ton("drehen");
    const halb = dauer / 2;
    drehungen.get(k)?.schluss();
    return new Promise((fertig) => {
      let lauf = k.animate([{ transform: "scaleX(1) translateY(0)" }, { transform: "scaleX(0.02) translateY(-5%)" }], { duration: halb, easing: "cubic-bezier(0.5,0,0.9,0.6)", fill: "forwards" });
      let uhr = 0;
      // Zu Ende, wie auch immer: fertig gedreht, von einer neuen Karte
      // überholt, oder der Browser hat die Bewegung verschluckt (uhr). Ein
      // Tisch, der auf eine Drehung wartet, darf nie stehen bleiben.
      const d = {
        w, als,
        schluss: () => {
          if (drehungen.get(k) === d) drehungen.delete(k);
          window.clearTimeout(uhr);
          lauf.onfinish = null;
          lauf.cancel();
          fertig();
        },
      };
      const zeigen = () => { drehungen.delete(k); setze(k, w, als); };
      lauf.onfinish = () => {
        zeigen();
        lauf.cancel();
        lauf = k.animate([{ transform: "scaleX(0.02) translateY(-5%)" }, { transform: "scaleX(1) translateY(0)" }], { duration: halb, easing: "cubic-bezier(0.1,0.5,0.3,1)" });
        lauf.onfinish = d.schluss;
      };
      uhr = window.setTimeout(() => { if (drehungen.get(k) === d) zeigen(); d.schluss(); }, dauer + 300);
      drehungen.set(k, d);
    });
  }

  const ort = (k) => {
    if (!k) return null;
    const r = k.getBoundingClientRect();
    return r.width ? { x: r.left, y: r.top, b: r.width, h: r.height } : null;
  };

  // Eine Karte fliegt von einem Ort zum anderen. Der Flug geht über allem,
  // das Ziel bleibt solange unsichtbar. wVon/wZu: was sie unterwegs zeigt.
  let himmel = null;
  function flug(art, von, zu, { wVon = null, wZu = wVon, als = 0, dauer = 380, nach = 0, ziel = null, bogen = 1, mini = false, laut = true } = {}) {
    if (!von || !zu || ruhig() || document.visibilityState === "hidden") { return Promise.resolve(); }
    if (!himmel?.isConnected) { himmel = el("div", "sr-himmel"); himmel.setAttribute("aria-hidden", "true"); document.body.append(himmel); }
    // Gebaut in der grösseren der beiden Grössen, damit nichts unscharf wird.
    // Aussen der Flug, innen die Karte: So kann sie sich unterwegs drehen.
    const gross = von.b > zu.b ? von : zu;
    const karteInnen = karte(art, wVon, mini || gross.b < 40 ? "ist-mini" : "");
    if (wVon === 0 && als) setze(karteInnen, wVon, als);
    const k = el("span", "sr-flieger");
    k.append(karteInnen);
    k.style.cssText = `--k:${gross.b}px;width:${gross.b}px;height:${gross.h}px`;
    himmel.append(k);
    if (ziel) ziel.style.visibility = "hidden";
    const lage = (o, s = 1) => `translate3d(${o.x - (s - 1) * o.b / 2}px,${o.y - (s - 1) * o.h / 2}px,0) scale(${(o.b / gross.b) * s})`;
    const weit = Math.hypot(zu.x - von.x, zu.y - von.y);
    const mitte = { x: (von.x + zu.x) / 2, y: (von.y + zu.y) / 2 - Math.min(46, weit * 0.16) * bogen, b: (von.b + zu.b) / 2, h: (von.h + zu.h) / 2 };
    return new Promise((fertig) => {
      let zuende = false;
      const ende = () => {
        if (zuende) return;
        zuende = true;
        k.remove();
        if (ziel) ziel.style.visibility = "";
        fertig();
      };
      const a = k.animate([
        { transform: lage(von), easing: "cubic-bezier(0.3,0,0.6,0.6)" },
        { transform: lage(mitte, 1.1), offset: 0.45, easing: "cubic-bezier(0.25,0.5,0.3,1)" },
        { transform: lage(zu) },
      ], { duration: dauer, delay: nach, fill: "both" });
      if (wZu !== wVon) window.setTimeout(() => { if (!zuende) drehe(karteInnen, wZu, { dauer: Math.min(220, dauer * 0.5), still: true, als }); }, nach + dauer * 0.2);
      if (laut) window.setTimeout(() => ton("karte", 0.9), nach + Math.max(0, dauer - 130));
      a.onfinish = ende; a.oncancel = ende;
      window.setTimeout(ende, nach + dauer + 250);
    });
  }

  // ---------------------------------------------------------------------------
  // Ziehen mit Finger oder Maus. Ein kurzer Tipp bleibt ein Tipp.
  //   darf()       ob hier gerade gezogen werden darf
  //   nimm()       → { art, w, als? } was man in der Hand hat (oder null)
  //   ueber(x, y)  → Ziel-Element unter dem Finger (oder null)
  //   los(ziel, ort)  losgelassen über einem Ziel; true: angenommen
  //   von()        das Bild der Karte, wenn es nicht der Knoten selbst ist
  //   zurueck()    losgelassen, aber nichts daraus geworden
  // ---------------------------------------------------------------------------
  function ziehbar(knoten, { darf, nimm, ueber, los, tipp, von, zurueck }) {
    const bildVon = () => von?.() || knoten;
    let z = null;
    const ende = (abbruch) => {
      if (!z) return;
      const alt = z;
      z = null;
      window.removeEventListener("pointermove", bewegt, true);
      window.removeEventListener("pointerup", hoch, true);
      window.removeEventListener("pointercancel", abgebrochen, true);
      alt.ziel?.classList.remove("ist-ueber");
      if (!alt.geist) { if (!abbruch) tipp?.(); return; }
      alt.bild.classList.remove("ist-gezogen");
      const angenommen = !abbruch && alt.ziel && los(alt.ziel, ort(alt.geist));
      if (angenommen) { alt.geist.remove(); return; }
      zurueck?.();
      // Zurück an den Platz.
      const o = ort(alt.bild);
      const jetztT = alt.geist.style.transform;
      const a = o && alt.geist.animate([{ transform: jetztT }, { transform: `translate3d(${o.x}px,${o.y}px,0)` }], { duration: 180, easing: "cubic-bezier(0.2,0.7,0.3,1)" });
      if (a) { a.onfinish = () => alt.geist.remove(); } else alt.geist.remove();
    };
    const bewegt = (e) => {
      if (!z || e.pointerId !== z.id) return;
      const dx = e.clientX - z.x;
      const dy = e.clientY - z.y;
      if (!z.geist) {
        if (Math.hypot(dx, dy) < 9) return;
        if (z.stumm) return;
        const was = darf() ? nimm() : null;
        if (!was) { z.stumm = true; return; }
        z.bild = bildVon();
        const o = ort(z.bild);
        if (!himmel?.isConnected) { himmel = el("div", "sr-himmel"); himmel.setAttribute("aria-hidden", "true"); document.body.append(himmel); }
        z.geist = karte(was.art, was.w, "ist-inhand");
        z.geist.style.cssText = `position:fixed;left:0;top:0;--k:${o.b}px;width:${o.b}px;height:${o.h}px;margin:0`;
        himmel.append(z.geist);
        z.o = o;
        z.bild.classList.add("ist-gezogen");
        ton("nehmen");
      }
      z.geist.style.transform = `translate3d(${z.o.x + dx}px,${z.o.y + dy - 14}px,0) rotate(${Math.max(-7, Math.min(7, dx / 22))}deg) scale(1.08)`;
      const ziel = ueber(e.clientX, e.clientY - 10);
      if (ziel !== z.ziel) {
        z.ziel?.classList.remove("ist-ueber");
        ziel?.classList.add("ist-ueber");
        z.ziel = ziel;
      }
    };
    const hoch = (e) => { if (z && e.pointerId === z.id) ende(false); };
    const abgebrochen = (e) => { if (z && e.pointerId === z.id) ende(true); };
    // Losgelassen wird am Fenster gehört, nicht am Knoten: Rutscht die Karte
    // unter dem Finger weg (die Hand rückt nach, sobald die vorige Karte
    // liegt), käme das Ende sonst nie bei ihr an.
    knoten.addEventListener("pointerdown", (e) => {
      if (e.button > 0) return;
      // Der erste Finger, der neu aufsetzt: Ein alter kann nicht mehr da sein.
      if (z && e.isPrimary) ende(true);
      if (z) return;
      z = { id: e.pointerId, x: e.clientX, y: e.clientY, geist: null, ziel: null, stumm: false };
      try { knoten.setPointerCapture(e.pointerId); } catch { /* dann ohne */ }
      window.addEventListener("pointermove", bewegt, true);
      window.addEventListener("pointerup", hoch, true);
      window.addEventListener("pointercancel", abgebrochen, true);
    });
    // Mit der Tastatur wie ein Tipp.
    knoten.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tipp?.(); } });
  }
  // Das Ziel unter einem Punkt: das nächste aus einer Liste, mit etwas Rand.
  function trifft(liste, x, y, rand = 14) {
    let gut = null;
    liste.forEach((k) => {
      const r = k.getBoundingClientRect();
      if (!r.width) return;
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = Math.hypot(dx, dy);
      if (d <= rand && (!gut || d < gut.d)) gut = { k, d };
    });
    return gut?.k || null;
  }

  // ---------------------------------------------------------------------------
  // Blätter: ein Fenster, das von unten kommt (am Computer in der Mitte)
  // ---------------------------------------------------------------------------
  const offeneBlaetter = new Set();
  function blatt({ titel = "", klasse = "", inhalt = [], beiZu = null, fest = false } = {}) {
    const d = el("dialog", `sr-blatt ${klasse}`.trim());
    const innen = el("div", "sr-blatt-innen");
    let zu = false;
    const schliesse = () => {
      if (zu) return;
      zu = true;
      offeneBlaetter.delete(schliesse);
      const weg = () => { try { d.close(); } catch { /* schon zu */ } d.remove(); };
      if (ruhig() || !d.animate) weg();
      else { d.classList.add("geht"); window.setTimeout(weg, 170); }
      beiZu?.();
    };
    if (titel || !fest) {
      const oben = el("div", "sr-blatt-kopf");
      oben.append(el("h2", "", titel));
      if (!fest) oben.append(rund("zu", "Schliessen", schliesse, "ist-still"));
      innen.append(oben);
    }
    const koerper = el("div", "sr-blatt-koerper");
    koerper.append(...[].concat(inhalt));
    innen.append(koerper);
    d.append(innen);
    d.addEventListener("cancel", (e) => { e.preventDefault(); if (!fest) schliesse(); });
    d.addEventListener("click", (e) => { if (e.target === d && !fest) schliesse(); });
    document.body.append(d);
    try { d.showModal(); } catch { d.setAttribute("open", ""); }
    // Kein Feld soll von selbst die Tastatur öffnen.
    try { innen.tabIndex = -1; if (!koerper.querySelector("[autofocus]")) innen.focus({ preventScroll: true }); } catch { /* egal */ }
    offeneBlaetter.add(schliesse);
    return { knoten: d, koerper, schliesse, offen: () => !zu };
  }
  const blaetterZu = () => [...offeneBlaetter].forEach((f) => f());

  function frage(titel, text, { ja = "Ja", nein = "Abbrechen", gefahr = false } = {}) {
    return new Promise((fertig) => {
      let antwort = false;
      const reihe = el("div", "sr-reihe ist-rechts");
      const b = blatt({ titel, klasse: "ist-klein", inhalt: text ? [el("p", "sr-text", text)] : [], beiZu: () => fertig(antwort) });
      reihe.append(
        knopf(nein, "ist-still", () => b.schliesse()),
        knopf(ja, gefahr ? "ist-gefahr" : "ist-voll", () => { antwort = true; b.schliesse(); }),
      );
      b.koerper.append(reihe);
    });
  }

  // Kurze Meldungen oben; eine nach der anderen ersetzt die vorige.
  let meldungJetzt = null;
  function meldung(text, { dauer = 3200, tat = null, klasse = "" } = {}) {
    meldungJetzt?.();
    const m = el("div", `sr-meldung ${klasse}`.trim());
    m.setAttribute("role", "status");
    m.append(el("span", "", text));
    const weg = () => {
      if (meldungJetzt === weg) meldungJetzt = null;
      m.classList.add("geht");
      window.setTimeout(() => m.remove(), 220);
    };
    if (tat) m.append(knopf(tat.text, "ist-klein", () => { weg(); tat.tun(); }));
    // Über einem offenen Blatt sähe man sie sonst nicht.
    (document.querySelector("dialog[open]") || document.body).append(m);
    meldungJetzt = weg;
    if (dauer) window.setTimeout(() => { if (meldungJetzt === weg) weg(); }, dauer);
    return weg;
  }

  // Ein Link zum Weitergeben: das Teilen-Blatt des Handys, sonst kopieren.
  async function teilen({ titel, text, url }) {
    const handy = window.matchMedia?.("(pointer: coarse)")?.matches;
    if (handy && navigator.share) {
      try { await navigator.share({ title: titel, text, url }); return "geteilt"; } catch (fehler) {
        if (fehler?.name === "AbortError") return "abgebrochen";
      }
    }
    return kopiere(url);
  }
  async function kopiere(text) {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = el("textarea");
      t.value = text;
      t.style.cssText = "position:fixed;left:-99px;top:0;opacity:0";
      (document.querySelector("dialog[open]") || document.body).append(t);
      t.select();
      try { document.execCommand("copy"); } catch { /* dann von Hand */ }
      t.remove();
    }
    meldung("Link kopiert – jetzt einfügen und verschicken.");
    return "kopiert";
  }

  // Eine Auswahl aus wenigen Möglichkeiten: [{ wert, text, unter? }]
  function auswahl(moeglich, wert, beiWahl, klasse = "") {
    const reihe = el("div", `sr-auswahl ${klasse}`.trim());
    reihe.setAttribute("role", "radiogroup");
    const knoepfe = moeglich.map((m) => {
      const k = el("button", "sr-wahl");
      k.type = "button";
      k.setAttribute("role", "radio");
      k.append(el("span", "", m.text));
      if (m.unter) k.append(el("small", "", m.unter));
      k.addEventListener("click", () => { setzen(m.wert); beiWahl(m.wert); });
      reihe.append(k);
      return [m.wert, k];
    });
    const setzen = (w) => knoepfe.forEach(([wertHier, k]) => { const an = wertHier === w; k.classList.toggle("ist-an", an); k.setAttribute("aria-checked", String(an)); });
    setzen(wert);
    return { knoten: reihe, setzen };
  }
  function schalter(text, an, beiWahl, unter = "") {
    const l = el("label", "sr-schalter");
    const t = el("span", "sr-schalter-text");
    t.append(el("span", "", text));
    if (unter) t.append(el("small", "", unter));
    const i = el("input");
    i.type = "checkbox";
    i.setAttribute("role", "switch");
    i.checked = Boolean(an);
    i.addEventListener("change", () => beiWahl(i.checked));
    l.append(t, i);
    return { knoten: l, eingabe: i };
  }
  function zaehler(wert, { von, bis }, beiWahl) {
    const k = el("div", "sr-zaehler");
    let w = wert;
    const zahl = el("output", "", w);
    const setzen = (neu, melden = true) => {
      w = Math.max(von, Math.min(typeof bis === "function" ? bis() : bis, neu));
      zahl.textContent = String(w);
      ab.disabled = w <= von;
      auf.disabled = w >= (typeof bis === "function" ? bis() : bis);
      if (melden) beiWahl(w);
    };
    const ab = rund("minus", "Weniger", () => setzen(w - 1), "ist-still");
    const auf = rund("plus", "Mehr", () => setzen(w + 1), "ist-still");
    k.append(ab, zahl, auf);
    setzen(w, false);
    return { knoten: k, setzen };
  }


  // Der Bildschirm bleibt an, solange gespielt wird.
  let wach = null;
  let wachGewollt = false;
  async function wachHalten(an) {
    wachGewollt = an;
    try {
      if (an && !wach && document.visibilityState === "visible" && navigator.wakeLock) {
        wach = await navigator.wakeLock.request("screen");
        wach.addEventListener?.("release", () => { wach = null; });
        if (!wachGewollt) { wach?.release(); wach = null; }
      } else if (!an && wach) { await wach.release(); wach = null; }
    } catch { wach = null; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wachGewollt) wachHalten(true); });

  window.SpielrundeWerk = {
    TEST, RAUM_MUSTER,
    el, knopf, rund, bild, liesJson, schreibeJson, warte, ruhig, kopie, zufallsText, saat, mischen,
    meinName, meineKennung, farbeVon, farbenReihe, istBot, kopf,
    db, jetzt, TIMESTAMP, verbunden: () => V.verbunden, beiVerbindung, hoere,
    ton, spuere, karte, setze, wertVon, drehe, ort, flug, zahlText, ziehbar, trifft,
    blatt, blaetterZu, frage, meldung, teilen, kopiere, auswahl, schalter, zaehler, wachHalten,
  };
})();
