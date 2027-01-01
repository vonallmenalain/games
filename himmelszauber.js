/*
 * himmelszauber.js – «Himmelmagie»: die Seiten rund um den Flug.
 * ---------------------------------------------------------------------------
 *   start    allein (ein Einhorn) oder zu zweit (zwei Einhörner)?
 *   wahl     Pegasus, Alihorn oder Einhorn?
 *   magie    zwei von fünf Magien, dazu die Stufe
 *   flug     der Flug selbst (himmelszauber-flug.js)
 *   stall    Mähne, Schweif, Sattel und Zaumzeug, Reiter, Namen, Himmel – der
 *            Zurück-Knopf führt von überall hierher, und nur von hier geht es
 *            ganz hinaus
 *
 * Gespeichert wird nur auf dem Gerät (localStorage): wie die Tiere aussehen
 * und heissen, die Rekorde je Stufe und was geschafft ist. Allein geht nichts
 * davon ins Netz.
 *
 * Zu zweit fliegt man an zwei Tablets: Das ist eine eigene Seite im Bereich
 * «Zu zweit» (himmelzweit.js). Sie nimmt von hier Tierwahl, Magien und Flug –
 * darum steht alles in HimmelSpiel(wurzel, netz). «netz» sagt dann, was die
 * beiden Tablets miteinander ausmachen: welche Stufe gilt, wann es losgeht
 * und wann es weitergeht. Den Stall gibt es dort nicht; die Tiere sehen aus
 * wie im Stall des eigenen Tablets.
 */
window.HimmelSpiel = (wurzel, netz = null) => {
  const B = window.HimmelBild;
  const F = window.HimmelFlug;
  const kids = () => window.LernappKids;
  const SCHLUESSEL = "himmelszauber-v1";

  // --- Was bleibt -----------------------------------------------------------------
  const NEU = {
    tier: "pegasus", magien: [], stufe: 1, geschafft: 0, rekorde: {}, gelernt: {},
    looks: {
      pegasus: { maehne: "blau", schweif: "blau", leder: "rot", sattel: false, zaum: false, reiter: 0 },
      alihorn: { maehne: "rosa", schweif: "rosa", leder: "braun", sattel: false, zaum: false, reiter: 0 },
      einhorn: { maehne: "lila", schweif: "lila", leder: "tuerkis", sattel: false, zaum: false, reiter: 0 },
    },
    namen: {}, // pegasus, alihorn, einhorn und r1 … r8 für die Reiter
    rekorde2: {}, // zu zweit
    himmel: 0, // 0: jede Stufe hat ihren eigenen; sonst der ausgesuchte
  };
  const Z = (() => {
    const alt = kids()?.readJSON?.(SCHLUESSEL, null) || {};
    // Früher gab es zwei Tiere, und das mit Flügeln und Horn hiess «einhorn».
    // Heute heisst es Alihorn: Es zieht mit seiner Mähne einmal um.
    if (alt.looks?.einhorn && !alt.looks.alihorn) { alt.looks.alihorn = alt.looks.einhorn; delete alt.looks.einhorn; if (alt.tier === "einhorn") alt.tier = "alihorn"; }
    const z = { ...structuredClone(NEU), ...alt };
    z.looks = Object.fromEntries(Object.entries(NEU.looks).map(([id, l]) => [id, { ...l, ...alt.looks?.[id] }]));
    z.namen = Object.fromEntries(Object.entries(alt.namen || {}).filter(([, n]) => typeof n === "string" && n).map(([id, n]) => [id, n.slice(0, 14)]));
    if (!F.HIMMEL[z.himmel - 1]) z.himmel = 0;
    if (!B.TIERE[z.tier]) z.tier = "pegasus";
    const echte = (liste) => (Array.isArray(liste) ? liste : []).filter((m) => F.MAGIEN.some((q) => q.id === m)).slice(0, 2);
    z.magien = echte(z.magien);
    delete z.paar; // bis Ende 2026 wählten hier zwei Kinder an einem Tablet
    z.stufe = Math.max(1, Math.min(F.STUFEN.length, z.geschafft + 1, Number(z.stufe) || 1));
    return z;
  })();
  const merken = () => { try { kids()?.writeJSON?.(SCHLUESSEL, Z); } catch { /* ohne Speicher spielt es sich auch */ } };
  const look = (tier = Z.tier) => Z.looks[tier];
  const bestes = () => Math.max(0, ...Object.values(Z.rekorde));
  const name = (wer) => Z.namen[wer] || "";
  const reiterName = () => (look().reiter ? name(`r${look().reiter}`) : "");
  const beide = () => [name(Z.tier), reiterName()].filter(Boolean).join(" und ");
  const himmelOffen = () => Z.geschafft >= 3;
  const himmelNr = (stufe) => netz?.himmel?.(stufe) || (himmelOffen() && Z.himmel) || stufe;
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
    geh(admin ? "/admin" : /^[a-z0-9-]{6,48}$/.test(turnier) ? `/turnier?t=${encodeURIComponent(turnier)}` : "/");
  }
  function geh(wohin) { if (window.LernappVollbild?.weiter) window.LernappVollbild.weiter(wohin); else window.location.href = wohin; }
  // Zu zweit geht es an zwei Tablets – auf der Seite dafür (himmelzweit), und von
  // dort zurück. Das Turnier, aus dem man kam, geht mit: So findet man einander.
  function zuSeite(seite) {
    const alt = new URLSearchParams(window.location.search); const p = new URLSearchParams();
    ["turnier", "von"].forEach((k) => { if (alt.get(k)) p.set(k, alt.get(k)); });
    geh(`/${seite}${p.toString() ? `?${p}` : ""}`);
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
    stift: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5L17.5 10",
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
  // Zu zweit schwebt die Kopfzeile von zwei.js über der Bühne: links der Weg
  // zurück, rechts das Vollbild. Hier bleibt dafür nur der Platz frei.
  const zurueckKnopf = () => (netz ? el("i", "hmz-kopf-platz") : el("button", "hmz-rund hmz-zurueck", zeichen(PFAD.zurueck), { "aria-label": "Zurück in den Stall", title: "In den Stall", tipp: () => { B.klang("tipp"); stall(); } }));
  const vollbild = () => (netz ? null : window.LernappVollbild?.knopf?.("hmz-rund hmz-vollbild") || null);

  // Ein Tier, das auf der Stelle fliegt.
  async function schwebeTier(c, tier, aussehen = look(tier), teil = 1) {
    await B.ladeAlle(B.namenFuer("flug", tier, aussehen));
    const [, w] = flaeche(c, 760);
    return B.flugBilder(tier, aussehen, (w * teil) / B.RAHMEN.w, 18);
  }
  // Ein Bild davon in die Fläche: teil sagt, wie breit, rechts und tief, wo.
  function schwebenMalen(x, w, h, frames, t, i, { teil = 1, rechts = 0, tief = 0 } = {}) {
    const n = frames.length; const p = (t * 1.05 + i * 0.4) % 1; const f = frames[Math.floor(p * n) % n];
    const b = w * teil; const hh = (b * f.height) / f.width;
    x.drawImage(f, (w - b) * rechts, (h - hh) * (0.5 + tief) + Math.sin(p * 6.283) * -h * 0.02, b, hh);
  }
  // Die zwei Einhörner der Startknöpfe; das zweite hat anderes Haar.
  const EINHOERNER = () => { const l = look("einhorn"); const i = B.HAARE.findIndex((h) => h.id === l.maehne); const n = B.HAARE[(i + 3) % B.HAARE.length].id; return [l, { ...l, maehne: n, schweif: n, reiter: 0 }]; };
  // Klein und still, für die Knöpfe im Stall.
  function einhornZeichen(viele) {
    const c = el("canvas", `hmz-einhorn-zeichen${viele > 1 ? " ist-zwei" : ""}`, null, { "aria-hidden": "true", width: viele > 1 ? 210 : 140, height: 120 });
    const looks = EINHOERNER().slice(0, viele);
    B.ladeAlle(looks.flatMap((l) => B.namenFuer("flug", "einhorn", l))).then(() => {
      const x = c.getContext("2d");
      looks.map((l, i) => [l, i]).reverse().forEach(([l, i]) => { x.save(); x.translate(viele > 1 ? (i ? 0 : 76) : 4, viele > 1 && i ? -14 : -6); x.scale(132, 132); B.tierMalen(x, "einhorn", l, "flug", 1.2); x.restore(); });
    });
    return c;
  }

  // --- 0. Allein oder zu zweit? --------------------------------------------------------
  function start() {
    const karte = (klasse, wort, dazu, tun) => {
      const c = el("canvas", "hmz-tier-bild");
      const k = el("button", `hmz-tier ${klasse}`, [c, el("span", "hmz-tier-name", [el("span", "", wort), el("small", "", dazu)])], { "aria-label": `${wort}, ${dazu}`, tipp: () => { B.klang("auf"); k.classList.add("ist-gewaehlt"); window.setTimeout(() => { if (ansicht === "start") tun(); }, 380); } });
      return { c, k, frames: [] };
    };
    const allein = karte("ist-allein", "Allein", "an diesem Tablet", wahl); const zweit = karte("ist-zweit", "Zu zweit", "an zwei Tablets", () => zuSeite("himmelzweit"));
    zeige("start", [
      el("header", "hmz-kopf", [zurueckKnopf(), el("div", "hmz-titel", [el("h1", "hmz-spielname", wurzel.dataset.titel), el("p", "", "Fliegst du allein oder zu zweit?")]), vollbild()]),
      el("div", "hmz-tiere hmz-startwahl", [allein.k, zweit.k]),
    ], { himmel: `himmel-${himmelNr(1)}` });
    B.musikAn("musik-stall"); B.sprich("start");
    const [eins, zwei] = EINHOERNER();
    schwebeTier(allein.c, "einhorn", eins).then((f) => { allein.frames = [f]; });
    Promise.all([schwebeTier(zweit.c, "einhorn", eins, 0.72), schwebeTier(zweit.c, "einhorn", zwei, 0.66)]).then((f) => { zweit.frames = f; });
    lebendig((t) => {
      if (allein.frames[0]) { const [x, w, h] = flaeche(allein.c, 760); x.clearRect(0, 0, w, h); schwebenMalen(x, w, h, allein.frames[0], t, 0); }
      if (zweit.frames[1]) { const [x, w, h] = flaeche(zweit.c, 760); x.clearRect(0, 0, w, h); schwebenMalen(x, w, h, zweit.frames[1], t, 1, { teil: 0.66, tief: -0.42 }); schwebenMalen(x, w, h, zweit.frames[0], t, 0, { teil: 0.72, rechts: 1, tief: 0.34 }); }
    });
  }

  // --- 1. Pegasus, Alihorn oder Einhorn? ----------------------------------------------
  function wahl() {
    const karten = Object.entries(B.TIERE).map(([id, art], i) => {
      const c = el("canvas", "hmz-tier-bild");
      const k = el("button", `hmz-tier ist-${id}`, [c, el("span", "hmz-tier-name", [el("span", "", art), name(id) && el("small", "", name(id))])], { "aria-label": art, tipp: () => { Z.tier = id; merken(); B.klang("auf"); B.sprich(id, ...(Z.magien.length < 2 ? ["magie"] : [])); k.classList.add("ist-gewaehlt"); window.setTimeout(() => { if (ansicht === "wahl") magie(true); }, 620); } });
      return { id, c, k, i, frames: null };
    });
    zeige("wahl", [
      el("header", "hmz-kopf", [zurueckKnopf(), el("h1", "hmz-titel", "Wer möchtest du sein?"), netz?.chip, vollbild()]),
      el("div", "hmz-tiere", karten.map((k) => k.k)),
    ], { himmel: `himmel-${himmelNr(1)}` });
    B.musikAn("musik-stall"); B.sprich("wer");
    karten.forEach(async (k) => { k.frames = await schwebeTier(k.c, k.id); });
    lebendig((t) => karten.forEach((k) => {
      if (!k.frames) return;
      const [x, w, h] = flaeche(k.c, 760);
      x.clearRect(0, 0, w, h); schwebenMalen(x, w, h, k.frames, t, k.i);
    }));
  }

  // Die fünf Stufen als kleine Himmel; wer eine antippt, stellt sie ein.
  // Zu zweit gilt die Stufe für beide: Wer zuletzt tippt, hat sie ausgesucht.
  function stufenWahl(danach) {
    const rekorde = netz ? Z.rekorde2 : Z.rekorde; const stufe = () => (netz ? netz.stufe() : Z.stufe); const hoechste = () => (netz ? netz.offen() : Z.geschafft + 1);
    const wort = el("p", "hmz-stufen-name");
    const knoepfe = F.STUFEN.map((_, i) => {
      const n = i + 1;
      const k = el("button", "hmz-stufe", [bildEl(`himmel-klein-${n}`), el("b", "", String(n)), el("small", "", rekorde[n] ? `★ ${rekorde[n]}` : "neu"), zeichen(PFAD.schloss, true)], {
        tipp: () => {
          if (n > hoechste()) { B.klang("nein"); B.sprich("zu-stufe"); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); return; }
          B.klang("tipp");
          if (netz) { netz.stufeWaehlen(n); return; }
          Z.stufe = n; merken(); danach();
        },
      });
      return k;
    });
    return { name: wort, reihe: el("div", "hmz-stufen", knoepfe), zeigen() {
      const jetzt = stufe();
      knoepfe.forEach((k, i) => { const zu = i + 1 > hoechste(); k.classList.toggle("ist-an", i + 1 === jetzt); k.classList.toggle("ist-zu", zu); k.setAttribute("aria-label", `Stufe ${i + 1}: ${F.HIMMEL[i].name}${zu ? " (noch zu)" : ""}`); });
      wort.textContent = `Stufe ${jetzt}: ${F.HIMMEL[jetzt - 1].name}`;
      wurzel.style.setProperty("--himmel", `url("${B.url(`himmel-${himmelNr(jetzt)}`)}")`);
    } };
  }

  // --- 2. Zwei Magien und die Stufe -----------------------------------------------------
  // «gesagt»: Der Satz dazu läuft schon und soll nicht abgeschnitten werden.
  function magie(gesagt = false) {
    let gewaehlt = [...Z.magien];
    let zuletzt = gewaehlt[1] || gewaehlt[0] || null;
    const los = knopf("hmz-los", "Fliegen!", "los", () => { if (gewaehlt.length < 2) { B.klang("nein"); B.sprich("magie"); return; } Z.magien = gewaehlt; merken(); if (netz) { B.klang("auf"); netz.fertig(); } else fliegen(); }, true);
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
    // Zu zweit ist die Schutz-Magie bei beiden immer dabei.
    const schutz = netz && el("button", "hmz-kugel ist-an ist-immer", [el("span", "hmz-kugel-bild", bildEl("magie-schutz")), el("i", "hmz-kugel-haken", zeichen(PFAD.haken)), el("span", "hmz-kugel-name", "Schutz")], { "aria-label": "Schutz, immer dabei", style: "--farbe:#f08ab8", tipp: () => { B.klang("schutz"); B.sprich(450, "m-schutz"); } });
    const stufen = stufenWahl(() => frisch());
    let gezeigt = "";
    function frisch() {
      kugeln.forEach(({ m, k }) => { const an = gewaehlt.includes(m.id); k.classList.toggle("ist-an", an); k.setAttribute("aria-pressed", String(an)); });
      stufen.zeigen();
      los.classList.toggle("ist-bereit", gewaehlt.length === 2);
      if (netz) netz.frisch = frisch;
      if (gezeigt === (zuletzt || "-")) return;
      gezeigt = zuletzt || "-";
      const m = F.MAGIEN.find((q) => q.id === zuletzt);
      vorschau.replaceChildren(...(m ? m.zauber.map((z, i) => el("button", "hmz-zauberbild", [bildEl(`zauber-${m.id}-${i + 1}`), el("span", "", z.name)], { style: `--farbe:${m.farbe}`, tipp: () => { B.klang("tipp"); B.sprich(`z-${m.id}-${i + 1}`); } })) : [el("p", "hmz-vorschau-leer", "Tipp auf eine Magie: Dann siehst du, was du damit zaubern kannst.")]));
    }
    zeige("magie", [
      el("header", "hmz-kopf", [zurueckKnopf(), el("h1", "hmz-titel", "Wähle zwei Magien"), netz?.chip, vollbild()]),
      el("div", `hmz-kugeln${netz ? " sind-sechs" : ""}`, [...kugeln.map((k) => k.k), schutz]),
      el("div", "hmz-magie-unten", [vorschau, el("div", "hmz-start", [stufen.name, stufen.reihe, los])]),
    ]);
    frisch();
    B.musikAn("musik-stall");
    if (gewaehlt.length < 2 && !gesagt) B.sprich("magie");
    // Klänge und Sätze der Magien gleich holen: Der erste Tipp soll klingen.
    [...B.PROBEN, ...F.MAGIEN.map((m) => `s-m-${m.id}`), ...(netz ? ["s-m-schutz"] : [])].forEach((n) => B.klangLaden(n));
    // Den Flug schon holen, während gewählt wird.
    B.ladeAlle([...F.alleBilder, ...(netz ? ["magie-schutz"] : []), ...B.namenFuer("flug", Z.tier, look())]);
  }

  // --- 3. Der Flug -----------------------------------------------------------------------
  let flug = null;
  // Zu zweit kommt «paar» dazu: { spieler (beide, mit ihrem Namen), ich, stufe,
  // himmel, gefeiert } – ausgemacht zwischen den zwei Tablets (himmelzweit.js).
  async function fliegen(paar = null) {
    const zweit = Boolean(paar); const ICH = paar?.ich || 0;
    const stufe = paar?.stufe || Z.stufe;
    const himmel = paar?.himmel || himmelNr(stufe);
    const hoechste = stufe >= F.STUFEN.length;
    const spieler = paar?.spieler || [{ tier: Z.tier, look: { ...look() }, magien: [...Z.magien] }];
    const ich = spieler[ICH]; const dort = spieler[1 - ICH];
    const rekorde = zweit ? Z.rekorde2 : Z.rekorde;
    const ziel = zweit ? F.PAAR.ziel : F.ZIEL;
    const rufnamen = zweit ? spieler.map((s) => s.name).filter(Boolean).join(" und ") : beide();
    const c = el("canvas", "hmz-himmel");
    const punkte = el("b", "hmz-punkte-zahl", "0");
    const rekord = el("small", "hmz-rekord", "");
    const balken = el("i", "hmz-balken-voll");
    const hinweis = el("p", "hmz-hinweis", "", { "aria-live": "polite" });
    const eineHoeher = () => { B.klang("auf"); if (zweit) { netz.nochmal(stufe + 1); return; } Z.stufe = stufe + 1; merken(); fliegen(); };
    // Wer nach dem Ziel hier weiterfliegt, kann trotzdem jederzeit hinauf.
    const hinauf = el("button", "hmz-hinauf", [el("span", "", `Stufe ${stufe + 1}`), zeichen(PFAD.los, true)], { hidden: "", tipp: eineHoeher });
    const alterRekord = rekorde[stufe] || 0;
    let rekordGesagt = false;

    // Magieknöpfe, Zauberbilder und die zeigende Hand gehören dem eigenen Tier.
    // Zu zweit sitzt aussen in der Ecke noch die Schutz-Magie, und die Herzen des
    // anderen Tiers stehen rechts, mit dem Namen und in seiner Farbe.
    const knoepfe = ich.magien.map((id, i) => {
      const m = F.MAGIEN.find((q) => q.id === id);
      return el("button", "hmz-magieknopf", [bildEl(`magie-${id}`), el("i", "hmz-laden")], { "aria-label": `Magie ${m.name}`, style: `--farbe:${m.farbe}`, sofort: () => tafel(i) });
    });
    const schutz = zweit ? el("button", "hmz-magieknopf ist-schutz", bildEl("magie-schutz"), { "aria-label": "Schutz-Magie", style: "--farbe:#ff9ccd", sofort: () => schuetzen() }) : null;
    const bilder = el("div", "hmz-zaubertafel");
    const platz = el("div", `hmz-magieplatz${zweit ? " mit-schutz" : ""}`, [bilder, el("div", "hmz-magieknoepfe", [schutz, ...knoepfe])]);
    const herzen = spieler.map((s, nr) => el("div", `hmz-herzen${zweit ? ` ist-zwei ${nr === ICH ? "ist-meins" : "ist-dort"}` : ""}`, [zweit && nr !== ICH && el("b", "", s.name), ...[1, 2, 3].map(() => bildEl("herz"))], { "aria-label": nr === ICH ? "Deine Herzen" : `Herzen von ${s.name}`, style: `--seite:${F.FARBEN[nr]}` }));
    const hand = el("div", `hmz-hand${zweit ? " mit-schutz" : ""}`, zeichen("M9 11V4.8a1.6 1.6 0 0 1 3.2 0V10m0 .4V9a1.5 1.5 0 0 1 3 0v1.8m0 0a1.4 1.4 0 0 1 2.8 0V15a6 6 0 0 1-6 6h-1.2a5 5 0 0 1-4-2L3.6 14.600a1.500 1.500 0 0 1 2.300-1.900L9 15.500V11"));
    let offen = -1; let offenUhr = 0;
    const zeigen = (art, wielange) => { ["ist-da", "ist-zieh", "ist-tipp"].forEach((k) => hand.classList.remove(k)); if (!art) return; hand.classList.add("ist-da", art); window.setTimeout(() => { if (hand.classList.contains(art)) hand.classList.remove("ist-da", art); }, wielange); };
    const rufen = (k) => { k.classList.remove("ist-ruf"); void k.offsetWidth; k.classList.add("ist-ruf"); };
    const verneinen = (k) => { B.klang("nein"); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); };

    const laedt = el("div", "hmz-laedt", [bildEl("stern"), el("span", "", "Gleich geht's los…")]);
    zeige("flug", [c,
      el("div", "hmz-oben", [zurueckKnopf(), herzen[ICH], el("div", "hmz-punkte", [bildEl("stern"), punkte, el("div", "hmz-balken", balken), rekord, hinauf]), herzen[1 - ICH], vollbild()]),
      hinweis, hand, platz, laedt,
    ], { himmel: `himmel-${himmel}`, aufraeumen: () => { sichern(); flug?.stop(); flug = null; window.clearTimeout(uhr); window.clearTimeout(offenUhr); document.removeEventListener("visibilitychange", weg); window.removeEventListener("keydown", tasten); } });

    API.flug = null;
    let uhr = 0;
    const sage = (wort, wielange = 3600) => { hinweis.textContent = wort; hinweis.classList.remove("ist-da"); void hinweis.offsetWidth; hinweis.classList.add("ist-da"); window.clearTimeout(uhr); uhr = window.setTimeout(() => hinweis.classList.remove("ist-da"), wielange); };
    function sichern() { const p = flug?.R.punkte || 0; if (p > (rekorde[stufe] || 0)) { rekorde[stufe] = p; merken(); } }
    const rekordZeigen = (p) => { rekord.textContent = `Rekord ${Math.max(alterRekord, p)}`; };
    rekordZeigen(0);

    // Die Zauberbilder einer Magie. Solange sie offen sind, steht die Zeit fast still.
    function tafel(i) {
      if (!flug || flug.R.ende) return;
      if (offen === i || i < 0) { zu(); return; }
      const p = flug.R.P[ICH];
      if (p.laden[i] > 0 || p.blase) { verneinen(knoepfe[i]); return; }
      offen = i; B.klang("menue"); flug.menue(true); hand.classList.remove("ist-da");
      const m = F.MAGIEN.find((q) => q.id === ich.magien[i]); const hilft = flug.hilft();
      bilder.replaceChildren(...m.zauber.map((z, n) => el("button", `hmz-zauberbild${hilft && (z.hilft === hilft || z.hilft === "alles") ? " hilft" : ""}`, [bildEl(`zauber-${m.id}-${n + 1}`), el("span", "", z.name)], {
        style: `--farbe:${m.farbe}; --n:${n}`, sofort: () => { if (flug?.zaubern(i, n + 1)) { zu(); hinweis.classList.remove("ist-da"); } },
      })));
      bilder.classList.add("ist-offen");
      knoepfe.forEach((k, q) => k.classList.toggle("ist-offen", q === i));
      // Zu zweit wartet das andere Kind: Offene Bilder gehen von selbst zu.
      window.clearTimeout(offenUhr); if (zweit) offenUhr = window.setTimeout(zu, 9000);
    }
    function zu() { offen = -1; window.clearTimeout(offenUhr); bilder.classList.remove("ist-offen"); knoepfe.forEach((k) => k.classList.remove("ist-offen")); flug?.menue(false); }
    // Die Schutz-Magie braucht keine Bilder: Ein Tipp, und sie geht auf.
    function schuetzen() {
      if (!flug) return;
      if (offen >= 0) zu();
      if (!flug.schuetzen()) verneinen(schutz);
    }
    const tasten = (e) => {
      if (e.repeat) return;
      if (e.key === "Escape") { zu(); return; }
      const n = ["1", "2", "3"].indexOf(e.key) + 1; if (!n) return;
      if (offen >= 0) { if (flug?.zaubern(offen, n)) zu(); } else if (n <= 2) tafel(n - 1); else if (zweit) schuetzen();
    };
    // Der Flug steht, solange eine Tafel offen, die Seite verdeckt – oder das
    // andere Tablet nicht da ist (himmelzweit.js).
    let tafelDa = false; let gehalten = zweit;
    const stehtOderGeht = () => { if (tafelDa || gehalten || document.hidden) flug?.halt(); else flug?.weiter(); };
    const weg = () => stehtOderGeht();

    B.musikAn("musik-flug");
    await B.ladeAlle([...F.alleBilder, `himmel-${himmel}`, ...(zweit ? ["magie-schutz"] : []), ...spieler.flatMap((s) => B.namenFuer("flug", s.tier, s.look)), ...ich.magien.flatMap((m) => [1, 2, 3].map((n) => `zauber-${m}-${n}`))]);
    if (ansicht !== "flug" || !c.isConnected) return;
    laedt.remove();
    document.addEventListener("visibilitychange", weg); window.addEventListener("keydown", tasten);

    const bei = {
      punkte(p) {
        punkte.textContent = String(p); balken.style.width = `${Math.min(100, (p / ziel) * 100)}%`;
        punkte.parentElement.classList.remove("ist-plus"); void punkte.offsetWidth; punkte.parentElement.classList.add("ist-plus");
        rekordZeigen(p);
        if (alterRekord > 0 && p > alterRekord && !rekordGesagt) { rekordGesagt = true; sage("Neuer Rekord!", 2400); rekord.classList.add("ist-neu"); konfetti(26); B.klang("kristall"); }
      },
      herzen(n, nr) { herzen[nr].querySelectorAll("img").forEach((h, i) => h.classList.toggle("ist-weg", i >= n)); },
      laden(anteile) { knoepfe.forEach((k, i) => { const a = Math.round(anteile[i] * 100); if (k.dataset.a === String(a)) return; k.dataset.a = String(a); k.style.setProperty("--a", `${a}%`); k.classList.toggle("ist-leer", a < 100); }); },
      lernen(id) {
        if (!lernen(id)) return false;
        const wort = { zauber: "Tipp auf eine Magie!", fels: "Vorsicht, fliegende Felsen!", schuetze: "Der Felsen schiesst! Weich aus!", knall: "Die Wolke explodiert! Flieg weg oder schütz dich!", abgeprallt: "Am Schutz prallt alles ab, auch Sterne!" }[id];
        sage(wort, id === "zauber" ? 7000 : ["knall", "schuetze"].includes(id) ? 5000 : 3600); B.sprich(id);
        if (id === "zauber") zeigen("ist-tipp", 7000);
        if (id === "knall" || id === "schuetze") (schutz ? [schutz] : knoepfe).forEach(rufen);
        return true;
      },
      wand() { sage(`Eine Wolkenwand! ${zweit ? "Zaubert" : "Zaubere"} sie weg!`, 4200); if (lernen("wand") || Math.random() < 0.25) B.sprich("wand"); knoepfe.forEach(rufen); },
      // Zu zweit: Ein Tier hat keine Herzen mehr und schwebt in der Blase.
      blase(nr) {
        const meine = nr === ICH;
        if (meine) { zu(); platz.classList.add("ist-blase"); }
        sage(meine ? `Du schwebst in einer Blase! ${dort.name} kann dich befreien.` : `${dort.name} schwebt in einer Blase! Flieg hin!`, 4200);
        const satz = meine ? "blase-ich" : "blase";
        if (lernen(satz) || Math.random() < 0.35) B.sprich(satz);
      },
      befreit(nr) { if (nr === ICH) platz.classList.remove("ist-blase"); hinweis.classList.remove("ist-da"); },
      beruehrt() { if (offen >= 0) zu(); },
      gezogen() { if (hand.classList.contains("ist-zieh")) hand.classList.remove("ist-da", "ist-zieh"); if (Z.gelernt.steuern !== 1) { Z.gelernt.steuern = 1; merken(); } },
      // Zu zweit sagen es die Tablets einander, und dann feiern beide.
      hundert() { if (zweit) netz.ziel(); else zielTafel(); },
      beide(p) { netz.ende(p); },
      vorbei() { zu(); zeigen(null); hinweis.classList.remove("ist-da"); },
      ende(p) {
        const neu = p > alterRekord; sichern();
        if (neu && p >= 5) { B.klang("freude"); konfetti(70); }
        B.sprich(`${neu && alterRekord > 0 ? "rekord" : "ende"}${zweit ? "2" : ""}`);
        tafelDa = true; hinauf.hidden = true;
        const weiter = !hoechste && (zweit ? netz.offen() : Z.geschafft + 1) > stufe;
        wurzel.append(el("div", "hmz-tafel", [
          el("p", "hmz-tafel-klein", `${neu && alterRekord > 0 ? "Neuer Rekord" : "Schöner Flug"}${rufnamen ? `, ${rufnamen}` : ""}!`), el("p", "hmz-tafel-gross", [bildEl("stern"), String(p)]),
          el("p", "hmz-tafel-rekord", neu && alterRekord > 0 ? `Vorher waren es ${alterRekord}.` : `${zweit ? "Euer" : "Dein"} Rekord: ${Math.max(alterRekord, p)}`),
          weiter ? knopf("ist-gold", `Hoch zu Stufe ${stufe + 1}`, "los", eineHoeher, true) : null,
          knopf(weiter ? "" : "ist-gold", "Nochmal!", "nochmal", () => { B.klang("auf"); if (zweit) netz.nochmal(stufe); else fliegen(); }),
          zweit ? knopf("", "Neu aussuchen", "stall", () => { B.klang("tipp"); netz.zurueck(); }) : knopf("", "In den Stall", "stall", () => { B.klang("tipp"); stall(); }),
        ]));
      },
    };
    // Das Ziel ist erreicht: Tafel, Konfetti – und was neu im Stall wartet.
    let zielDa = null;
    function zielTafel() {
      if (zielDa) return;
      const vorher = Z.geschafft; if (vorher < stufe) Z.geschafft = stufe; sichern(); merken();
      const reiterNeu = vorher < 1; const himmelNeu = vorher < 3 && stufe >= 3;
      zu(); tafelDa = true;
      zielDa = el("div", "hmz-tafel", [
        el("p", "hmz-tafel-klein", `Stufe ${stufe} ${zweit ? "zusammen " : ""}geschafft!`), el("p", "hmz-tafel-gross", [bildEl("stern"), String(ziel)]),
        reiterNeu ? el("p", "hmz-tafel-neu", [bildEl("reiterin-1"), bildEl("ritter-1"), el("span", "", "Neu im Stall: Reiterinnen, Ritter und eine Ritterin!")]) : null,
        himmelNeu ? el("p", "hmz-tafel-neu ist-himmel", [bildEl("himmel-klein-7"), bildEl("himmel-klein-8"), el("span", "", "Neu im Stall: Such dir deinen Himmel aus!")]) : null,
        !hoechste ? knopf("ist-gold", `Hoch zu Stufe ${stufe + 1}`, "los", eineHoeher, true) : null,
        knopf(hoechste ? "ist-gold" : "", "Hier weiterfliegen", null, () => { B.klang("tipp"); if (zweit) netz.weiterfliegen(); else weiterfliegen(); }),
      ]);
      const t = zielDa;
      window.setTimeout(() => {
        if (ansicht !== "flug" || zielDa !== t) return;
        flug?.halt(); B.klang("freude"); konfetti(90);
        B.sprich(`${hoechste ? "alle" : "hundert"}${zweit ? "2" : ""}`, ...(reiterNeu ? ["reiterinnen"] : himmelNeu ? ["himmel-neu"] : []));
        wurzel.append(t);
      }, 500);
    }
    function weiterfliegen() {
      if (!zielDa) return;
      B.schweig(); zielDa.remove(); zielDa = null; tafelDa = false; hinauf.hidden = hoechste; platz.classList.remove("ist-blase"); flug?.heilen(); stehtOderGeht();
    }
    flug = F.starten(c, { spieler, ich: ICH, stufe, himmel, gefeiert: Boolean(paar?.gefeiert), bei });
    API.flug = flug;
    if (paar?.gefeiert) hinauf.hidden = hoechste;
    if (zweit) {
      flug.halt();
      netz.fliegt({ flug, zielTafel, weiterfliegen, halten(ja) { if (ja === gehalten) return; gehalten = ja; if (ja) zu(); else flug?.schonen(); stehtOderGeht(); } });
    }
    if (Z.gelernt.steuern !== 1) { sage("Zieh mit dem Finger!", 5200); B.sprich("steuern", ...(zweit && lernen("schutz2") ? [300, "schutz2"] : [])); zeigen("ist-zieh", 6500); }
    else if (zweit && lernen("schutz2")) { sage(`Los geht's, ${rufnamen}!`, 2400); B.sprich("los", 300, "schutz2"); window.setTimeout(() => { if (schutz.isConnected) rufen(schutz); }, 2600); }
    else { sage(rufnamen ? `Los geht's, ${rufnamen}!` : F.HIMMEL[himmel - 1].name, 2400); B.sprich("los"); }
  }

  // --- 4. Der Stall ------------------------------------------------------------------------
  // Namen zum Antippen; zu jedem liegt ein Satz da (himmelszauber-stimme.mjs).
  const NAMEN = {
    tier: ["Luna", "Stella", "Aurora", "Sternchen", "Mondlicht", "Wölkchen", "Saphir", "Rubina", "Goldi", "Blitz", "Sturmwind"],
    sie: ["Mia", "Lena", "Ronja", "Emma", "Sofia", "Zoe", "Lilly", "Nora", "Amira", "Johanna", "Valentina"],
    er: ["Leo", "Finn", "Noah", "Max", "Emil", "Arthur", "Ben", "Kilian", "Robin", "Siegfried", "Lancelot"],
  };
  const satzZu = (n) => `n-${n.toLowerCase().replace("ö", "oe")}`;

  // Selber schreiben: Die Tafel sitzt oben, unten braucht es Platz für die Tastatur.
  function schreiben(frage, alt, fertig) {
    const feld = el("input", "hmz-schreibfeld", null, { type: "text", maxlength: "14", autocomplete: "off", autocapitalize: "words", autocorrect: "off", spellcheck: "false", enterkeyhint: "done", placeholder: "Name", "aria-label": frage });
    feld.value = alt;
    const zu = () => { feld.blur(); tafel.remove(); window.scrollTo(0, 0); };
    const ok = () => { const n = feld.value.replace(/\s+/g, " ").trim().slice(0, 14); if (!n) { B.klang("nein"); feld.focus(); return; } zu(); fertig(n); };
    const tafel = el("form", "hmz-tafel hmz-schreiben", [el("p", "hmz-tafel-klein", frage), feld,
      el("div", "hmz-schreib-knoepfe", [knopf("", "Zurück", null, () => { B.klang("tipp"); zu(); }), knopf("ist-gold", "Fertig!", "haken", ok)])]);
    tafel.addEventListener("submit", (e) => { e.preventDefault(); ok(); });
    wurzel.append(tafel); feld.focus();
  }

  let offenesFach = "maehne";
  let werHeisst = "tier"; // im Fach «Name»: das Tier oder wer darauf sitzt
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
    const geschlossen = (k, satz) => { B.klang("nein"); B.sprich(satz); k.classList.remove("ist-nein"); void k.offsetWidth; k.classList.add("ist-nein"); };
    const FAECHER = {
      maehne: ["Mähne", () => [farbtupfer(B.HAARE, "maehne", (h) => B.verlauf(h.farben))]],
      schweif: ["Schweif", () => [farbtupfer(B.HAARE, "schweif", (h) => B.verlauf(h.farben))]],
      sattel: ["Sattel", () => [el("div", "hmz-schalter-reihe", [schalter("sattel", "Sattel"), schalter("zaum", "Zaumzeug")]), farbtupfer(B.LEDER, "leder", (l) => l.farbe)]],
      reiter: ["Reiter", () => {
        const offen = Z.geschafft >= 1;
        const wahlen = [0, ...B.REIHE].map((n) => {
          const r = B.REITER[n];
          const k = el("button", `hmz-reiterin${look().reiter === n ? " ist-an" : ""}${n && !offen ? " ist-zu" : ""}`, [r ? bildEl(r.bild) : zeichen(PFAD.nein), el("span", "", (r && name(`r${n}`)) || r?.wort || "Ohne"), n && !offen ? zeichen(PFAD.schloss, true) : null], { "aria-label": r?.wort || "Ohne", tipp: () => {
            if (n && !offen) { geschlossen(k, "zu-reiterin"); return; }
            look().reiter = n; if (n) { look().sattel = true; look().zaum = true; werHeisst = "reiter"; } B.klang(n ? "auf" : "tipp"); freude.t = performance.now(); frisch(); fach();
          } });
          return k;
        });
        return [offen ? null : el("p", "hmz-fach-hinweis", "Hol 100 Punkte in Stufe 1, dann kommen sie!"), el("div", "hmz-reiterinnen", wahlen)];
      }],
      name: ["Name", () => {
        const r = B.REITER[look().reiter];
        if (!r) werHeisst = "tier";
        const wer = werHeisst === "tier" ? Z.tier : `r${look().reiter}`;
        const liste = werHeisst === "tier" ? NAMEN.tier : r.sie ? NAMEN.sie : NAMEN.er;
        const wort = werHeisst === "tier" ? B.TIERE[Z.tier] : r.wort;
        const frage = `Wie heisst ${werHeisst !== "tier" && r.sie ? "deine" : "dein"} ${wort}?`;
        const jetzt = name(wer);
        const taufen = (n, satz) => { if (n) Z.namen[wer] = n; else delete Z.namen[wer]; B.klang(n ? "gutgemacht" : "tipp"); if (satz) B.sprich(250, satz); freude.t = performance.now(); frisch(); fach(); };
        const eigen = jetzt && !liste.includes(jetzt);
        return [
          el("div", "hmz-wer", [["tier", B.TIERE[Z.tier]], ...(r ? [["reiter", r.wort]] : [])].map(([w, art]) => el("button", `hmz-wer-knopf${werHeisst === w ? " ist-an" : ""}`, [el("small", "", art), el("b", "", name(w === "tier" ? Z.tier : `r${look().reiter}`) || "?")], { tipp: () => { werHeisst = w; B.klang("tipp"); fach(); } }))),
          el("p", "hmz-fach-hinweis", frage),
          el("div", "hmz-namen", [
            ...liste.map((n) => el("button", `hmz-name${jetzt === n ? " ist-an" : ""}`, n, { "aria-pressed": String(jetzt === n), tipp: () => (jetzt === n ? taufen("") : taufen(n, satzZu(n))) })),
            el("button", `hmz-name ist-eigen${eigen ? " ist-an" : ""}`, [zeichen(PFAD.stift), el("span", "", eigen ? jetzt : "Selber schreiben")], { tipp: () => { B.klang("tipp"); schreiben(frage, eigen ? jetzt : "", (n) => taufen(n, liste.includes(n) ? satzZu(n) : "name-schoen")); } }),
          ]),
        ];
      }],
      himmel: ["Himmel", () => {
        const offen = himmelOffen();
        const wahlen = [0, ...F.HIMMEL.map((_, i) => i + 1)].map((n) => {
          const wort = n ? F.HIMMEL[n - 1].name : "Jede Stufe anders";
          const k = el("button", `hmz-himmelswahl${offen && Z.himmel === n ? " ist-an" : ""}${offen ? "" : " ist-zu"}`, [n ? bildEl(`himmel-klein-${n}`) : el("i", "hmz-himmel-gemischt", [1, 2, 4, 5].map((q) => bildEl(`himmel-klein-${q}`))), el("span", "", wort), offen ? null : zeichen(PFAD.schloss, true)], { "aria-label": wort, tipp: () => {
            if (!offen) { geschlossen(k, "zu-himmel"); return; }
            Z.himmel = n; B.klang("stern"); B.sprich(250, `h-${n}`); frisch(); fach();
          } });
          return k;
        });
        return [offen ? null : el("p", "hmz-fach-hinweis", "Schaff zuerst Stufe 3, dann suchst du dir den Himmel aus!"), el("div", "hmz-himmelwahlen", wahlen)];
      }],
    };
    const laschen = Object.entries(FAECHER).map(([id, [wort]]) => el("button", "hmz-lasche", wort, { "data-fach": id, tipp: (e) => { offenesFach = id; e.currentTarget.classList.remove("ist-neu"); B.klang("tipp"); fach(); } }));
    const schild = el("button", "hmz-schild", null, { "aria-label": "Namen aussuchen", tipp: () => { offenesFach = "name"; B.klang("tipp"); fach(); } });
    function fach() {
      laschen.forEach((l) => { l.classList.toggle("ist-an", l.dataset.fach === offenesFach); });
      inhalt.dataset.fach = offenesFach;
      inhalt.replaceChildren(...FAECHER[offenesFach][1]().filter(Boolean));
      schild.replaceChildren(el("b", "", name(Z.tier) || "Wie heisse ich?"), ...(reiterName() ? [el("small", "", `mit ${reiterName()}`)] : []));
      tiere.forEach((t) => t.classList.toggle("ist-an", t.dataset.tier === Z.tier));
    }
    const tiere = Object.entries(B.TIERE).map(([id, art]) => el("button", "hmz-tierwahl", art, { "data-tier": id, tipp: () => { if (Z.tier === id) return; Z.tier = id; B.klang("auf"); B.sprich(id); freude.t = performance.now(); frisch(); fach(); } }));
    zeige("stall", [
      el("header", "hmz-kopf", [
        el("button", "hmz-rund hmz-raus", zeichen(PFAD.raus), { "aria-label": "Fertig gespielt: zu den anderen Spielen", title: "Fertig", tipp: hinaus }),
        el("h1", "hmz-titel", "Stall"), bestes() ? el("p", "hmz-stall-rekord", [bildEl("stern"), `Rekord ${bestes()}`]) : null, vollbild()]),
      el("div", "hmz-stall-platz", [c, schild, el("div", "hmz-tierwahlen", tiere)]),
      el("aside", "hmz-schrank", [el("nav", "hmz-laschen", laschen), inhalt,
        el("div", "hmz-abflug", [
          el("button", "hmz-knopf ist-gold", [einhornZeichen(1), el("span", "", "Fliegen!")], { "aria-label": "Allein fliegen", tipp: () => { B.klang("auf"); magie(); } }),
          el("button", "hmz-knopf ist-zweit", [einhornZeichen(2), el("span", "", "Zu zweit!")], { "aria-label": "Zu zweit fliegen, an zwei Tablets", tipp: () => { B.klang("auf"); zuSeite("himmelzweit"); } }),
        ])]),
    ], { himmel: "stall" });
    fach(); frisch();
    // Wer Stufe 3 geschafft hat, hört hier einmal vom neuen Himmelsfach.
    const neuerHimmel = himmelOffen() && lernen("himmel");
    if (neuerHimmel) laschen.find((l) => l.dataset.fach === "himmel").classList.add("ist-neu");
    B.musikAn("musik-stall"); B.sprich("stall", ...(neuerHimmel ? ["himmel-neu"] : []));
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
  const API = { Z, B, F, el, knopf, zeige, lebendig, flaeche, schwebeTier, schwebenMalen, konfetti, look, name, himmelOffen, zuSeite, start, wahl, magie, stall, fliegen, flug: null, ansicht: () => ansicht, fort: () => { raeumen?.(); raeumen = null; window.cancelAnimationFrame(bildLauf); } };
  // Ohne Tipp darf kein Ton klingen – der erste holt Stimme und Musik nach.
  let geweckt = false;
  window.addEventListener("pointerdown", () => {
    if (geweckt) return; geweckt = true;
    kids()?.audioKontext?.();
    if (wurzel.isConnected && ansicht && ansicht !== "flug") B.musikAn("musik-stall");
    B.lade("herz");
  }, { capture: true });
  return API;
};

// Die eigene Seite (/himmelszauber): Es geht gleich los.
(() => {
  const wurzel = document.querySelector("[data-himmelszauber]");
  if (!wurzel) return;
  window.Himmelszauber = window.HimmelSpiel(wurzel);
  // Eine laufende Runde lädt nicht wegen einer neuen Fassung neu (pwa.js).
  window.LernappBusy = () => window.Himmelszauber.ansicht() === "flug";
  window.Himmelszauber.start();
})();
