/*
 * himmelszauber.js – «Himmelszauber»: die Seiten rund um den Flug.
 * ---------------------------------------------------------------------------
 *   wahl     Pegasus oder Einhorn?
 *   magie    zwei von fünf Magien, dazu die Stufe
 *   flug     der Flug selbst (himmelszauber-flug.js)
 *   stall    Mähne, Schweif, Sattel und Zaumzeug, Reiterin – der Zurück-Knopf
 *            führt von überall hierher, und nur von hier geht es ganz hinaus
 *
 * Gespeichert wird nur auf dem Gerät (localStorage): wie die Tiere aussehen,
 * die Rekorde je Stufe und was geschafft ist. Keine Namen, kein Netz.
 */
(() => {
  const B = window.HimmelBild;
  const F = window.HimmelFlug;
  const kids = () => window.LernappKids;
  const wurzel = document.querySelector("[data-himmelszauber]");
  const SCHLUESSEL = "himmelszauber-v1";

  // --- Was bleibt -----------------------------------------------------------------
  const NEU = {
    tier: "pegasus", magien: [], stufe: 1, geschafft: 0, rekorde: {}, gelernt: {},
    looks: {
      pegasus: { maehne: "blau", schweif: "blau", leder: "rot", sattel: false, zaum: false, reiter: 0 },
      einhorn: { maehne: "rosa", schweif: "rosa", leder: "braun", sattel: false, zaum: false, reiter: 0 },
    },
  };
  const Z = (() => {
    const alt = kids()?.readJSON?.(SCHLUESSEL, null) || {};
    const z = { ...structuredClone(NEU), ...alt };
    z.looks = { pegasus: { ...NEU.looks.pegasus, ...alt.looks?.pegasus }, einhorn: { ...NEU.looks.einhorn, ...alt.looks?.einhorn } };
    if (!B.TIERE[z.tier]) z.tier = "pegasus";
    z.magien = (Array.isArray(z.magien) ? z.magien : []).filter((m) => F.MAGIEN.some((q) => q.id === m)).slice(0, 2);
    z.stufe = Math.max(1, Math.min(F.STUFEN.length, z.geschafft + 1, Number(z.stufe) || 1));
    return z;
  })();
  const merken = () => { try { kids()?.writeJSON?.(SCHLUESSEL, Z); } catch { /* ohne Speicher spielt es sich auch */ } };
  const look = (tier = Z.tier) => Z.looks[tier];
  const bestes = () => Math.max(0, ...Object.values(Z.rekorde));
  const lernen = (id) => { if (Z.gelernt[id]) return false; Z.gelernt[id] = 1; merken(); return true; };

  // Ein Browser macht aus dem Tipp eines zweiten Fingers keinen Klick. Im Flug
  // steuert aber meist schon einer – darum hören die Magieknöpfe auf die
  // Berührung selbst (und auf den Klick nur, wenn er von der Tastatur kommt).
  function sofort(n, tun) {
    n.addEventListener("pointerdown", (e) => { if (e.button > 0) return; e.preventDefault(); tun(); });
    n.addEventListener("click", (e) => { if (e.detail === 0) tun(); });
  }

  // Ganz hinaus: zurück ins Turnier, aus dem man kam (?turnier=…), in den
  // Adminbereich (?von=admin; in seinem Fenster geht nur dieses zu) – sonst
  // auf die Startseite.
  function hinaus() {
    const p = new URLSearchParams(window.location.search);
    const turnier = p.get("turnier") || "";
    const admin = p.get("von") === "admin";
    if (admin && window.parent !== window && !window.LernappVollbild?.imRahmen?.()) {
      window.parent.postMessage({ miniAdmin: "zu" }, window.location.origin);
      return;
    }
    const wohin = admin ? "/admin" : /^[a-z0-9-]{6,48}$/.test(turnier) ? `/turnier?t=${encodeURIComponent(turnier)}` : "/";
    if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(wohin); else window.location.href = wohin;
  }

  // --- Bausteine ------------------------------------------------------------------
  function el(art, klasse, inhalt, mehr = {}) {
    const n = document.createElement(art);
    if (klasse) n.className = klasse;
    if (typeof inhalt === "string") n.textContent = inhalt; else if (inhalt) n.append(...[inhalt].flat().filter(Boolean));
    Object.entries(mehr).forEach(([k, w]) => { if (k === "tipp") n.addEventListener("click", w); else if (k === "sofort") sofort(n, w); else n.setAttribute(k, w); });
    if (art === "button") n.type = "button";
    return n;
  }
  const NS = "http://www.w3.org/2000/svg";
  function zeichen(pfad, voll = false) {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", pfad);
    p.setAttribute("fill", voll ? "currentColor" : "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", voll ? "0" : "2.8"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
    s.append(p); return s;
  }
  const PFAD = {
    zurueck: "M15 5l-7 7 7 7", stall: "M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10", raus: "M14 4h5v16h-5M4 12h11M10 7l5 5-5 5",
    schloss: "M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zM9.4 10h5.2V7a2.6 2.6 0 0 0-5.2 0z", haken: "M5 13l5 5 9-11", nein: "M6 6l12 12M18 6L6 18", los: "M7 4l13 8-13 8z",
    nochmal: "M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5",
  };
  const bildEl = (name, klasse, alt = "") => el("img", klasse, null, { src: B.url(name), alt, draggable: "false", decoding: "async" });
  const knopf = (klasse, wort, pfad, tipp, voll) => el("button", `hmz-knopf ${klasse}`, [pfad && zeichen(PFAD[pfad], voll), el("span", "", wort)], { tipp });

  const konfetti = (count) => kids()?.burstConfetti?.(wurzel, count);

  // --- Die Bühne --------------------------------------------------------------------
  let raeumen = null;
  let ansicht = "";
  let bildLauf = 0;
  function zeige(name, inhalt, { himmel = null, aufraeumen = null } = {}) {
    raeumen?.(); raeumen = aufraeumen;
    window.cancelAnimationFrame(bildLauf);
    ansicht = name;
    wurzel.dataset.ansicht = name;
    if (himmel) wurzel.style.setProperty("--himmel", `url("${B.url(himmel)}")`);
    wurzel.replaceChildren(...[inhalt].flat());
  }
  const lebendig = (mal) => {
    let von = 0;
    const lauf = (jetzt) => { bildLauf = window.requestAnimationFrame(lauf); if (!von) von = jetzt; mal((jetzt - von) / 1000); };
    bildLauf = window.requestAnimationFrame(lauf);
  };
  function flaeche(c, hoechstens = 900) {
    const r = c.getBoundingClientRect(); const d = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.min(hoechstens, Math.round(r.width * d))); const h = Math.max(1, Math.round((w * r.height) / Math.max(1, r.width)));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return [c.getContext("2d"), w, h];
  }
  const zurueckKnopf = () => el("button", "hmz-rund hmz-zurueck", zeichen(PFAD.zurueck), { "aria-label": "Zurück in den Stall", title: "In den Stall", tipp: () => { B.klang("tipp"); stall(); } });
  const vollbild = () => window.LernappVollbild?.knopf?.("hmz-rund hmz-vollbild") || null;

  // Ein Tier, das auf der Stelle fliegt.
  async function schwebeTier(c, tier) {
    await B.ladeAlle(B.namenFuer("flug", tier, look(tier)));
    const [, w] = flaeche(c, 760);
    return B.flugBilder(tier, look(tier), w / B.RAHMEN.w, 18);
  }

  // --- 1. Pegasus oder Einhorn? -------------------------------------------------------
  function wahl() {
    const karten = Object.entries(B.TIERE).map(([id, name], i) => {
      const c = el("canvas", "hmz-tier-bild");
      const k = el("button", `hmz-tier ist-${id}`, [c, el("span", "hmz-tier-name", name)], { "aria-label": name, tipp: () => { Z.tier = id; merken(); B.klang("auf"); B.sprich(id, ...(Z.magien.length < 2 ? ["magie"] : [])); k.classList.add("ist-gewaehlt"); window.setTimeout(() => { if (ansicht === "wahl") magie(true); }, 620); } });
      return { id, c, k, i, frames: null };
    });
    zeige("wahl", [
      el("header", "hmz-kopf", [zurueckKnopf(), el("h1", "hmz-titel", "Wer möchtest du sein?"), vollbild()]),
      el("div", "hmz-tiere", karten.map((k) => k.k)),
    ], { himmel: "himmel-1" });
    B.musikAn("musik-stall"); B.sprich("wer");
    karten.forEach(async (k) => { k.frames = await schwebeTier(k.c, k.id); });
    lebendig((t) => karten.forEach((k) => {
      if (!k.frames) return;
      const [x, w, h] = flaeche(k.c, 760);
      x.clearRect(0, 0, w, h);
      const n = k.frames.length; const p = (t * 1.05 + k.i * 0.4) % 1; const f = k.frames[Math.floor(p * n) % n];
      const hh = (w * f.height) / f.width;
      x.drawImage(f, 0, (h - hh) / 2 + Math.sin(p * 6.283) * -h * 0.02, w, hh);
    }));
  }

  // --- 2. Zwei Magien und die Stufe -----------------------------------------------------
  // «gesagt»: Der Satz dazu läuft schon und soll nicht abgeschnitten werden.
  function magie(gesagt = false) {
    let gewaehlt = [...Z.magien];
    let zuletzt = gewaehlt[1] || gewaehlt[0] || null;
    const los = knopf("hmz-los", "Fliegen!", "los", () => { if (gewaehlt.length < 2) { B.klang("nein"); B.sprich("magie"); return; } Z.magien = gewaehlt; merken(); fliegen(); }, true);
    const vorschau = el("div", "hmz-vorschau");
    const kugeln = F.MAGIEN.map((m) => {
      const k = el("button", "hmz-kugel", [el("span", "hmz-kugel-bild", bildEl(`magie-${m.id}`)), el("i", "hmz-kugel-haken", zeichen(PFAD.haken)), el("span", "hmz-kugel-name", m.name)], {
        "aria-label": m.name, style: `--farbe:${m.farbe}`,
        tipp: () => {
          if (gewaehlt.includes(m.id)) { gewaehlt = gewaehlt.filter((q) => q !== m.id); B.klang("tipp"); } else {
            // Eine dritte löst die ältere ab.
            gewaehlt = [...gewaehlt, m.id].slice(-2); B.klang(m.id); B.sprich(m.id === "sturm" ? 850 : 450, `m-${m.id}`);
          }
          zuletzt = m.id; frisch();
        },
      });
      return { m, k };
    });
    const stufen = F.STUFEN.map((s, i) => {
      const n = i + 1;
      const offen = n <= Z.geschafft + 1;
      const k = el("button", `hmz-stufe${offen ? "" : " ist-zu"}`, [bildEl(`himmel-${n}`), el("b", "", String(n)), offen ? el("small", "", Z.rekorde[n] ? `★ ${Z.rekorde[n]}` : "neu") : zeichen(PFAD.schloss, true)], {
        "aria-label": `Stufe ${n}: ${s.name}${offen ? "" : " (noch zu)"}`,
        tipp: () => {
          if (!offen) { B.klang("nein"); B.sprich("zu-stufe"); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); return; }
          Z.stufe = n; merken(); B.klang("tipp"); frisch();
        },
      });
      return k;
    });
    const stufenName = el("p", "hmz-stufen-name");
    let gezeigt = "";
    function frisch() {
      kugeln.forEach(({ m, k }) => { const an = gewaehlt.includes(m.id); k.classList.toggle("ist-an", an); k.setAttribute("aria-pressed", String(an)); });
      stufen.forEach((k, i) => k.classList.toggle("ist-an", i + 1 === Z.stufe));
      stufenName.textContent = `Stufe ${Z.stufe}: ${F.STUFEN[Z.stufe - 1].name}`;
      wurzel.style.setProperty("--himmel", `url("${B.url(`himmel-${Z.stufe}`)}")`);
      los.classList.toggle("ist-bereit", gewaehlt.length === 2);
      if (gezeigt === (zuletzt || "-")) return;
      gezeigt = zuletzt || "-";
      const m = F.MAGIEN.find((q) => q.id === zuletzt);
      vorschau.replaceChildren(...(m ? m.zauber.map((z, i) => el("button", "hmz-zauberbild", [bildEl(`zauber-${m.id}-${i + 1}`), el("span", "", z.name)], { style: `--farbe:${m.farbe}`, tipp: () => { B.klang("tipp"); B.sprich(`z-${m.id}-${i + 1}`); } })) : [el("p", "hmz-vorschau-leer", "Tipp auf eine Magie: Dann siehst du, was du damit zaubern kannst.")]));
    }
    zeige("magie", [
      el("header", "hmz-kopf", [zurueckKnopf(), el("h1", "hmz-titel", "Wähle zwei Magien"), vollbild()]),
      el("div", "hmz-kugeln", kugeln.map((k) => k.k)),
      el("div", "hmz-magie-unten", [vorschau, el("div", "hmz-start", [stufenName, el("div", "hmz-stufen", stufen), los])]),
    ]);
    frisch();
    B.musikAn("musik-stall");
    if (gewaehlt.length < 2 && !gesagt) B.sprich("magie");
    // Klänge und Sätze der Magien gleich holen: Der erste Tipp soll klingen.
    [...B.PROBEN, ...F.MAGIEN.map((m) => `s-m-${m.id}`)].forEach((n) => B.klangLaden(n));
    // Den Flug schon holen, während gewählt wird.
    B.ladeAlle([...F.alleBilder, ...B.namenFuer("flug", Z.tier, look())]);
  }

  // --- 3. Der Flug -----------------------------------------------------------------------
  let flug = null;
  async function fliegen() {
    const stufe = Z.stufe;
    const c = el("canvas", "hmz-himmel");
    const punkte = el("b", "hmz-punkte-zahl", "0");
    const rekord = el("small", "hmz-rekord", "");
    const balken = el("i", "hmz-balken-voll");
    const herzen = el("div", "hmz-herzen", [1, 2, 3].map(() => bildEl("herz")), { "aria-label": "Herzen" });
    const hinweis = el("p", "hmz-hinweis", "", { "aria-live": "polite" });
    const zauberTafel = el("div", "hmz-zaubertafel");
    const hand = el("div", "hmz-hand", zeichen("M9 11V4.8a1.6 1.6 0 0 1 3.2 0V10m0 .4V9a1.5 1.5 0 0 1 3 0v1.8m0 0a1.4 1.4 0 0 1 2.8 0V15a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-4-2L3.6 14.600a1.500 1.500 0 0 1 2.300-1.900L9 15.500V11"));
    const alterRekord = Z.rekorde[stufe] || 0;
    let offen = -1;
    let rekordGesagt = false;
    const magien = [...Z.magien];
    const knoepfe = magien.map((id, i) => {
      const m = F.MAGIEN.find((q) => q.id === id);
      return el("button", "hmz-magieknopf", [bildEl(`magie-${id}`), el("i", "hmz-laden")], { "aria-label": `Magie ${m.name}`, style: `--farbe:${m.farbe}`, sofort: () => tafel(i) });
    });
    const laedt = el("div", "hmz-laedt", [bildEl("stern"), el("span", "", "Gleich geht's los…")]);
    zeige("flug", [c,
      el("div", "hmz-oben", [zurueckKnopf(), herzen, el("div", "hmz-punkte", [bildEl("stern"), punkte, el("div", "hmz-balken", balken), rekord]), vollbild()]),
      hinweis, hand, el("div", "hmz-magieplatz", [zauberTafel, el("div", "hmz-magieknoepfe", knoepfe)]), laedt,
    ], { himmel: `himmel-${stufe}`, aufraeumen: () => { sichern(); flug?.stop(); flug = null; window.clearTimeout(uhr); document.removeEventListener("visibilitychange", weg); window.removeEventListener("keydown", tasten); } });

    let uhr = 0;
    const sage = (wort, wielange = 3600) => { hinweis.textContent = wort; hinweis.classList.remove("ist-da"); void hinweis.offsetWidth; hinweis.classList.add("ist-da"); window.clearTimeout(uhr); uhr = window.setTimeout(() => hinweis.classList.remove("ist-da"), wielange); };
    function sichern() { const p = flug?.R.punkte || 0; if (p > (Z.rekorde[stufe] || 0)) { Z.rekorde[stufe] = p; merken(); } }
    const rekordZeigen = (p) => { rekord.textContent = `Rekord ${Math.max(alterRekord, p)}`; };
    rekordZeigen(0);

    // Die Zauberbilder einer Magie. Solange sie offen sind, steht die Zeit fast still.
    function tafel(i) {
      if (!flug || flug.R.ende) return;
      if (offen === i || i < 0) { zu(); return; }
      if (flug.R.laden[i] > 0) { B.klang("nein"); knoepfe[i].classList.remove("ist-nein"); void knoepfe[i].offsetWidth; knoepfe[i].classList.add("ist-nein"); return; }
      offen = i; B.klang("menue"); flug.menue(true); hand.classList.remove("ist-da");
      const m = F.MAGIEN.find((q) => q.id === magien[i]); const hilft = flug.hilft();
      zauberTafel.replaceChildren(...m.zauber.map((z, n) => el("button", `hmz-zauberbild${hilft && (z.hilft === hilft || z.hilft === "alles") ? " hilft" : ""}`, [bildEl(`zauber-${m.id}-${n + 1}`), el("span", "", z.name)], {
        style: `--farbe:${m.farbe}; --n:${n}`, sofort: () => { if (flug?.zaubern(i, n + 1)) { zu(); hinweis.classList.remove("ist-da"); } },
      })));
      zauberTafel.classList.add("ist-offen");
      knoepfe.forEach((k, q) => k.classList.toggle("ist-offen", q === i));
    }
    function zu() { offen = -1; zauberTafel.classList.remove("ist-offen"); knoepfe.forEach((k) => k.classList.remove("ist-offen")); flug?.menue(false); }
    const tasten = (e) => {
      if (e.repeat) return;
      if (e.key === "Escape") { zu(); return; }
      const n = Number(e.key); if (!(n >= 1 && n <= 3)) return;
      if (offen >= 0) { if (flug?.zaubern(offen, n)) zu(); } else if (n <= 2) tafel(n - 1);
    };
    const weg = () => { if (document.hidden) { flug?.halt(); } else if (!tafelDa) flug?.weiter(); };
    let tafelDa = false;

    B.musikAn("musik-flug");
    await B.ladeAlle([...F.alleBilder, `himmel-${stufe}`, ...B.namenFuer("flug", Z.tier, look()), ...magien.flatMap((m) => [1, 2, 3].map((n) => `zauber-${m}-${n}`))]);
    if (ansicht !== "flug" || !c.isConnected) return;
    laedt.remove();
    document.addEventListener("visibilitychange", weg); window.addEventListener("keydown", tasten);

    const bei = {
      punkte(p) {
        punkte.textContent = String(p); balken.style.width = `${Math.min(100, p)}%`;
        punkte.parentElement.classList.remove("ist-plus"); void punkte.offsetWidth; punkte.parentElement.classList.add("ist-plus");
        rekordZeigen(p);
        if (alterRekord > 0 && p > alterRekord && !rekordGesagt) { rekordGesagt = true; sage("Neuer Rekord!", 2400); rekord.classList.add("ist-neu"); konfetti(26); B.klang("kristall"); }
      },
      herzen(n) { [...herzen.children].forEach((h, i) => h.classList.toggle("ist-weg", i >= n)); },
      laden(anteile) { knoepfe.forEach((k, i) => { const a = Math.round(anteile[i] * 100); if (k.dataset.a === String(a)) return; k.dataset.a = String(a); k.style.setProperty("--a", `${a}%`); k.classList.toggle("ist-leer", a < 100); }); },
      lernen(id) {
        if (!lernen(id)) return false;
        const wort = { zauber: "Tipp auf eine Magie!", fels: "Vorsicht, fliegende Felsen!", gewitter: "Pass auf die Blitze auf!", meteor: "Weich den Linien aus!" }[id];
        sage(wort, id === "zauber" ? 7000 : 3600); B.sprich(id);
        if (id === "zauber") { hand.className = "hmz-hand ist-da ist-tipp"; window.setTimeout(() => hand.classList.remove("ist-da"), 7000); }
        return true;
      },
      wand() { sage("Eine Wolkenwand! Zaubere sie weg!", 4200); if (lernen("wand") || Math.random() < 0.25) B.sprich("wand"); knoepfe.forEach((k) => { k.classList.remove("ist-ruf"); void k.offsetWidth; k.classList.add("ist-ruf"); }); },
      beruehrt() { if (offen >= 0) zu(); },
      gezogen() { if (hand.classList.contains("ist-zieh")) hand.className = "hmz-hand"; if (Z.gelernt.steuern !== 1) { Z.gelernt.steuern = 1; merken(); } },
      hundert() {
        const neuGeschafft = Z.geschafft < stufe; if (neuGeschafft) Z.geschafft = stufe; sichern(); merken();
        const hoechste = stufe >= F.STUFEN.length;
        zu(); tafelDa = true;
        window.setTimeout(() => {
          if (ansicht !== "flug") return;
          flug?.halt(); B.klang("freude"); konfetti(90);
          B.sprich(hoechste ? "alle" : "hundert", ...(neuGeschafft && stufe === 1 ? ["reiterinnen"] : []));
          const w = el("div", "hmz-tafel", [
            el("p", "hmz-tafel-klein", `Stufe ${stufe} geschafft!`), el("p", "hmz-tafel-gross", [bildEl("stern"), "100"]),
            neuGeschafft && stufe === 1 ? el("p", "hmz-tafel-neu", [bildEl("reiterin-1"), bildEl("reiterin-4"), el("span", "", "Neu im Stall: Reiterinnen und eine Ritterin!")]) : null,
            !hoechste ? knopf("ist-gold", `Hoch zu Stufe ${stufe + 1}`, "los", () => { B.klang("auf"); Z.stufe = stufe + 1; merken(); fliegen(); }, true) : null,
            knopf(hoechste ? "ist-gold" : "", "Hier weiterfliegen", null, () => { B.klang("tipp"); B.schweig(); w.remove(); tafelDa = false; flug?.heilen(); flug?.weiter(); }),
          ]);
          wurzel.append(w);
        }, 500);
      },
      vorbei() { zu(); hand.className = "hmz-hand"; hinweis.classList.remove("ist-da"); },
      ende(p) {
        const neu = p > alterRekord; sichern();
        if (neu && p >= 5) { B.klang("freude"); konfetti(70); }
        B.sprich(neu && alterRekord > 0 ? "rekord" : "ende");
        tafelDa = true;
        wurzel.append(el("div", "hmz-tafel", [
          el("p", "hmz-tafel-klein", neu && alterRekord > 0 ? "Neuer Rekord!" : "Schöner Flug!"), el("p", "hmz-tafel-gross", [bildEl("stern"), String(p)]),
          el("p", "hmz-tafel-rekord", neu && alterRekord > 0 ? `Vorher waren es ${alterRekord}.` : `Dein Rekord: ${Math.max(alterRekord, p)}`),
          knopf("ist-gold", "Nochmal!", "nochmal", () => { B.klang("auf"); fliegen(); }), knopf("", "In den Stall", "stall", () => { B.klang("tipp"); stall(); }),
        ]));
      },
    };
    flug = F.starten(c, { tier: Z.tier, look: { ...look() }, magien, stufe, bei });
    window.Himmelszauber.flug = flug;
    if (Z.gelernt.steuern !== 1) { sage("Zieh mit dem Finger!", 5200); B.sprich("steuern"); hand.className = "hmz-hand ist-da ist-zieh"; window.setTimeout(() => { if (hand.classList.contains("ist-zieh")) hand.className = "hmz-hand"; }, 6500); }
    else { sage(F.STUFEN[stufe - 1].name, 2200); B.sprich("los"); }
  }

  // --- 4. Der Stall ------------------------------------------------------------------------
  let reiter = "maehne"; // welches Fach offen ist
  function stall() {
    raeumen?.(); raeumen = null; // ein laufender Flug sichert hier seinen Rekord
    const c = el("canvas", "hmz-stall-tier", null, { "aria-label": "Dein Tier" });
    const inhalt = el("div", "hmz-fach");
    const freude = { t: -9 };
    const frisch = () => { merken(); B.ladeAlle(B.namenFuer("steh", Z.tier, look())); };
    const farbtupfer = (liste, feld, farbe) => el("div", "hmz-farben", liste.map((h) => {
      const k = el("button", `hmz-farbe${look()[feld] === h.id ? " ist-an" : ""}`, zeichen(PFAD.haken), { style: `--farbe:${farbe(h)}`, "aria-label": h.id, tipp: () => { look()[feld] = h.id; if (feld === "leder" && !look().sattel && !look().zaum) look().sattel = true; B.klang("stern"); freude.t = performance.now(); frisch(); fach(); } });
      return k;
    }));
    const schalter = (feld, wort) => el("button", `hmz-schalter${look()[feld] ? " ist-an" : ""}`, [el("i"), el("span", "", wort)], { "aria-pressed": String(Boolean(look()[feld])), tipp: () => { look()[feld] = !look()[feld]; B.klang(look()[feld] ? "gutgemacht" : "tipp"); freude.t = performance.now(); frisch(); fach(); } });
    const FAECHER = {
      maehne: ["Mähne", () => [farbtupfer(B.HAARE, "maehne", (h) => B.verlauf(h.farben))]],
      schweif: ["Schweif", () => [farbtupfer(B.HAARE, "schweif", (h) => B.verlauf(h.farben))]],
      sattel: ["Sattel", () => [el("div", "hmz-schalter-reihe", [schalter("sattel", "Sattel"), schalter("zaum", "Zaumzeug")]), farbtupfer(B.LEDER, "leder", (l) => l.farbe)]],
      reiter: ["Reiterin", () => {
        const offen = Z.geschafft >= 1;
        const wahlen = [0, 1, 2, 3, 4].map((n) => {
          const name = n === 0 ? "Ohne" : n === 4 ? "Ritterin" : "Reiterin";
          const k = el("button", `hmz-reiterin${look().reiter === n ? " ist-an" : ""}${n && !offen ? " ist-zu" : ""}`, [n ? bildEl(`reiterin-${n}`) : zeichen(PFAD.nein), el("span", "", name), n && !offen ? zeichen(PFAD.schloss, true) : null], { tipp: () => {
            if (n && !offen) { B.klang("nein"); B.sprich("zu-reiterin"); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); return; }
            look().reiter = n; if (n) { look().sattel = true; look().zaum = true; } B.klang(n ? "auf" : "tipp"); freude.t = performance.now(); frisch(); fach();
          } });
          return k;
        });
        return [el("div", "hmz-reiterinnen", wahlen), offen ? null : el("p", "hmz-fach-hinweis", "Hol 100 Punkte in Stufe 1, dann kommen sie!")];
      }],
    };
    const laschen = Object.entries(FAECHER).map(([id, [wort]]) => el("button", "hmz-lasche", wort, { "data-fach": id, tipp: () => { reiter = id; B.klang("tipp"); fach(); } }));
    function fach() {
      laschen.forEach((l) => { l.classList.toggle("ist-an", l.dataset.fach === reiter); });
      inhalt.replaceChildren(...FAECHER[reiter][1]().filter(Boolean));
      tiere.forEach((t) => t.classList.toggle("ist-an", t.dataset.tier === Z.tier));
    }
    const tiere = Object.entries(B.TIERE).map(([id, name]) => el("button", "hmz-tierwahl", name, { "data-tier": id, tipp: () => { if (Z.tier === id) return; Z.tier = id; B.klang("auf"); B.sprich(id); freude.t = performance.now(); frisch(); fach(); } }));
    zeige("stall", [
      el("header", "hmz-kopf", [
        el("button", "hmz-rund hmz-raus", zeichen(PFAD.raus), { "aria-label": "Fertig gespielt: zu den anderen Spielen", title: "Fertig", tipp: hinaus }),
        el("h1", "hmz-titel", "Stall"), bestes() ? el("p", "hmz-stall-rekord", [bildEl("stern"), `Rekord ${bestes()}`]) : null, vollbild()]),
      el("div", "hmz-stall-platz", [c, el("div", "hmz-tierwahlen", tiere)]),
      el("aside", "hmz-schrank", [el("nav", "hmz-laschen", laschen), inhalt, knopf("ist-gold hmz-abflug", "Fliegen!", "los", () => { B.klang("auf"); magie(); }, true)]),
    ], { himmel: "stall" });
    fach(); frisch();
    B.musikAn("musik-stall"); B.sprich("stall");
    c.addEventListener("pointerdown", () => { freude.t = performance.now(); B.klang("gutgemacht"); });
    lebendig((t) => {
      const [x, w, h] = flaeche(c, 1300); x.clearRect(0, 0, w, h);
      // Das Pferd im Bild: 0.12 … 0.86 breit, 0.14 … 0.87 hoch; die Flügel stehen links über.
      const g = Math.min(w / 0.96, h / 0.93); const f = Math.max(0, 1 - (performance.now() - freude.t) / 900);
      const hopp = Math.abs(Math.sin(f * 6.283)) * f * 0.05;
      x.save(); x.translate(w / 2 - g * 0.46, h - g * 0.9);
      x.fillStyle = "rgba(70, 40, 20, 0.28)"; x.beginPath(); x.ellipse(g * 0.51, g * 0.855, g * 0.3 * (1 - hopp * 3), g * 0.028, 0, 0, 7); x.fill();
      x.scale(g, g); x.translate(0, -hopp - 0.001 * Math.sin(t * 1.7));
      B.tierMalen(x, Z.tier, look(), "steh", f > 0 ? t * 9 : t * 1.7, { schlag: f > 0 ? 1 + 3 * f : 1 });
      x.restore();
    });
  }

  // --- Los -----------------------------------------------------------------------------------
  // Eine laufende Runde lädt nicht wegen einer neuen Fassung neu (pwa.js).
  window.LernappBusy = () => ansicht === "flug";
  window.Himmelszauber = { Z, wahl, magie, stall, fliegen, flug: null, ansicht: () => ansicht };
  // Ohne Tipp darf kein Ton klingen – der erste holt Stimme und Musik nach.
  let geweckt = false;
  window.addEventListener("pointerdown", () => {
    if (geweckt) return; geweckt = true;
    kids()?.audioKontext?.();
    if (ansicht !== "flug") B.musikAn("musik-stall");
    B.lade("herz");
  }, { capture: true });
  wahl();
})();
