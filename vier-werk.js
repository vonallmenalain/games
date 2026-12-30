/*
 * vier-werk.js – Die Werkstatt der Spiele zu viert: Bilder, Leinwand, Finger,
 * Glitzer, Stimme, Musik und Klänge. Der Rahmen (vier.js) und alle fünf
 * Spiele nehmen von hier, damit sie gleich aussehen und gleich klingen.
 *
 * Bilder und Aufnahmen liegen in bilder/<ordner>/. Wer dort etwas ändert,
 * erhöht die Nummer dahinter (STAND) – hier für bilder/vier, in jedem Spiel
 * für seinen eigenen Ordner (scripts/seiten-bauen.mjs, grosseDateien).
 */
(() => {
  "use strict";

  const STAND = "?v=1";
  const K = window.LernappVierKern;
  const kids = () => window.LernappKids || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Die vier Farben der Kinder. Sie gehören zum Kind, nicht zum Platz: Wer
  // das Tablet wechselt, nimmt Tier und Farbe mit.
  const FARBEN = [
    { name: "Pink", farbe: "#f2639f", tief: "#b93372", hell: "#ffd3e5" },
    { name: "Orange", farbe: "#f58a28", tief: "#b95c0c", hell: "#ffe0bf" },
    { name: "Türkis", farbe: "#17a99b", tief: "#0b7268", hell: "#c3f1ea" },
    { name: "Violett", farbe: "#7d5cf0", tief: "#4f33b4", hell: "#ddd3ff" },
  ];

  function el(tag, klasse = "", text = "") {
    const n = document.createElement(tag);
    if (klasse) n.className = klasse;
    if (text) n.textContent = text;
    return n;
  }
  function leinwand(breite, hoehe) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(breite));
    c.height = Math.max(1, Math.round(hoehe));
    return c;
  }

  // ---------------------------------------------------------------------------
  // Bilder
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  // bild("schloss/helden", "?v=2") → Promise auf das Bild (oder null).
  function bild(name, stand = STAND) {
    if (!bilder.has(name)) {
      bilder.set(name, new Promise((ok) => {
        const i = new Image();
        i.decoding = "async";
        i.onload = () => ok(i);
        i.onerror = () => { bilder.delete(name); ok(null); };
        i.src = `/bilder/${name}.webp${stand}`;
      }));
    }
    return bilder.get(name);
  }

  // Die neun Figuren: acht Tiere und Robi (8), 3 × 3 zu je 360 Punkten, die
  // Füsse acht Punkte über dem unteren Rand. Das Halstuch liegt auf einem
  // zweiten Blatt, grau – hier bekommt es die Farbe des Kindes.
  const ZELLE = 360;
  const figuren = new Map();
  let blaetter = null;
  let geladen = false;
  function tiereLaden() {
    if (!blaetter) blaetter = Promise.all([bild("vier/tiere"), bild("vier/tuch")]).then((b) => { if (!b[0]) blaetter = null; geladen = Boolean(b[0]); return b; });
    return blaetter;
  }
  function figurFertig(tier, farbe, [blatt, tuch], gross) {
    const c = leinwand(gross, gross);
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    const sx = (tier % 3) * ZELLE;
    const sy = Math.floor(tier / 3) * ZELLE;
    if (tuch && FARBEN[farbe] && tier !== K.ROBI) {
      const t = leinwand(gross, gross);
      const h = t.getContext("2d");
      h.imageSmoothingQuality = "high";
      h.drawImage(tuch, sx, sy, ZELLE, ZELLE, 0, 0, gross, gross);
      h.globalCompositeOperation = "multiply";
      h.fillStyle = FARBEN[farbe].farbe;
      h.fillRect(0, 0, gross, gross);
      h.globalCompositeOperation = "destination-in";
      h.drawImage(tuch, sx, sy, ZELLE, ZELLE, 0, 0, gross, gross);
      g.drawImage(blatt, sx, sy, ZELLE, ZELLE, 0, 0, gross, gross);
      g.drawImage(t, 0, 0);
    } else g.drawImage(blatt, sx, sy, ZELLE, ZELLE, 0, 0, gross, gross);
    return c;
  }
  // Das fertige Tier als Leinwand (gross × gross) – oder null, solange die
  // Blätter noch laden. Fertige bleiben liegen.
  function figurJetzt(tier, farbe, gross = 256, daten = null) {
    const s = `${tier}|${farbe}|${gross}`;
    if (figuren.has(s)) return figuren.get(s);
    if (!daten && !geladen) { tiereLaden(); return null; }
    if (!daten) { tiereLaden().then((b) => { if (b[0]) figurJetzt(tier, farbe, gross, b); }); return null; }
    const f = figurFertig(tier, farbe, daten, gross);
    figuren.set(s, f);
    return f;
  }
  const figurLaden = (tier, farbe, gross = 256) => tiereLaden().then((b) => (b[0] ? figurJetzt(tier, farbe, gross, b) : null));
  // Auf eine Leinwand: x ist die Mitte, y der Boden unter den Füssen.
  function figurMalen(g, tier, farbe, x, y, hoehe, { spiegel = false, gross = 256, kipp = 0, quetsch = 0 } = {}) {
    const f = figurJetzt(tier, farbe, gross);
    if (!f) return false;
    g.save();
    g.translate(x, y);
    if (kipp) g.rotate(kipp);
    g.scale((spiegel ? -1 : 1) * (1 + quetsch * 0.6), 1 - quetsch);
    g.drawImage(f, -hoehe / 2, -hoehe * (1 - 8 / ZELLE), hoehe, hoehe);
    g.restore();
    return true;
  }
  // Als Element für Tafeln und Knöpfe: füllt sich, sobald das Bild da ist.
  function figurBild(tier, farbe, klasse = "") {
    // Klein gezeigt (46 Punkte) flimmert ein grosses Bild – darum gleich klein.
    const gross = /ist-klein/.test(klasse) ? 112 : 256;
    const c = leinwand(gross, gross);
    c.className = `v4-figur${klasse ? ` ${klasse}` : ""}`;
    c.setAttribute("aria-hidden", "true");
    figurLaden(tier, farbe, gross).then((f) => { if (f) c.getContext("2d").drawImage(f, 0, 0); });
    return c;
  }

  // ---------------------------------------------------------------------------
  // Die Leinwand einer Szene: füllt ihren Platz, scharf, aber nie grösser als
  // nötig (ein iPad rechnet sonst an Punkten, die niemand sieht).
  // ---------------------------------------------------------------------------
  function szene(wirt, { schaerfe = 2, klasse = "", beiGroesse = null } = {}) {
    const c = el("canvas", `v4-leinwand${klasse ? ` ${klasse}` : ""}`);
    c.setAttribute("aria-hidden", "true");
    wirt.append(c);
    const g = c.getContext("2d");
    const ich = { c, g, b: 1, h: 1, dpr: 1, halt: () => {} };
    const messen = () => {
      const r = wirt.getBoundingClientRect();
      const b = Math.max(1, Math.round(r.width));
      const h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(schaerfe, window.devicePixelRatio || 1, Math.sqrt(3400000 / (b * h)));
      if (b === ich.b && h === ich.h && Math.abs(dpr - ich.dpr) < 0.01) return;
      ich.b = b;
      ich.h = h;
      ich.dpr = dpr;
      c.width = Math.round(b * dpr);
      c.height = Math.round(h * dpr);
      beiGroesse?.(b, h, dpr);
    };
    const beob = window.ResizeObserver ? new ResizeObserver(messen) : null;
    beob?.observe(wirt);
    window.addEventListener("resize", messen);
    messen();
    ich.messen = messen;
    // Vor jedem Bild: alles in CSS-Punkten rechnen.
    ich.frisch = (leeren = true) => { g.setTransform(ich.dpr, 0, 0, ich.dpr, 0, 0); if (leeren) g.clearRect(0, 0, ich.b, ich.h); return g; };
    ich.halt = () => { beob?.disconnect(); window.removeEventListener("resize", messen); };
    return ich;
  }
  // Einen Hintergrund so vormalen, dass er den Platz ganz füllt («cover»).
  // Zurück kommt eine fertige Leinwand – je Bild nur noch ein drawImage.
  function fuellend(b, breite, hoehe, dpr = 1, { x = 0.5, y = 0.5 } = {}) {
    const c = leinwand(breite * dpr, hoehe * dpr);
    if (!b) return c;
    const bw = b.naturalWidth || b.width;
    const bh = b.naturalHeight || b.height;
    const s = Math.max(c.width / bw, c.height / bh);
    c.getContext("2d").drawImage(b, (c.width - bw * s) * x, (c.height - bh * s) * y, bw * s, bh * s);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Finger: beide Kinder tippen zugleich auf dasselbe Glas
  // ---------------------------------------------------------------------------
  /*
   * finger(knoten, { ab, zieh, auf }) – jeder Finger ist ein Objekt
   * { id, x, y, x0, y0, halb, t0 } und bleibt es, bis er weg ist. halb: 0 die
   * linke, 1 die rechte Hälfte – wo er aufgesetzt hat, nicht wo er gerade
   * ist. Darum stört kein Finger, der über die Mitte rutscht.
   */
  function finger(knoten, { ab, zieh, auf }) {
    const da = new Map();
    const ort = (e) => { const r = knoten.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };
    const hinein = (e) => {
      if (e.button) return;
      const [x, y, r] = ort(e);
      const f = { id: e.pointerId, x, y, x0: x, y0: y, halb: x < r.width / 2 ? 0 : 1, t0: performance.now(), ziel: e.target };
      da.set(e.pointerId, f);
      try { knoten.setPointerCapture(e.pointerId); } catch { /* geht auch so */ }
      ab?.(f, e);
    };
    const weiter = (e) => {
      const f = da.get(e.pointerId);
      if (!f) return;
      [f.x, f.y] = ort(e);
      zieh?.(f, e);
    };
    const hinaus = (e) => {
      const f = da.get(e.pointerId);
      if (!f) return;
      da.delete(e.pointerId);
      if (e.type === "pointerup") [f.x, f.y] = ort(e);
      auf?.(f, e);
    };
    const nichts = (e) => { if (e.cancelable) e.preventDefault(); };
    const alleWeg = () => { [...da.values()].forEach((f) => { da.delete(f.id); auf?.(f, null); }); };
    knoten.style.touchAction = "none";
    knoten.addEventListener("pointerdown", hinein);
    knoten.addEventListener("pointermove", weiter);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => knoten.addEventListener(t, hinaus));
    knoten.addEventListener("touchstart", nichts, { passive: false });
    knoten.addEventListener("contextmenu", nichts);
    window.addEventListener("blur", alleWeg);
    return {
      alle: () => [...da.values()],
      loslassen: alleWeg,
      halt: () => {
        alleWeg();
        window.removeEventListener("blur", alleWeg);
        knoten.removeEventListener("pointerdown", hinein);
        knoten.removeEventListener("pointermove", weiter);
        ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => knoten.removeEventListener(t, hinaus));
        knoten.removeEventListener("touchstart", nichts);
        knoten.removeEventListener("contextmenu", nichts);
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Glitzer und Spritzer
  // ---------------------------------------------------------------------------
  const FORMEN = {
    stern(g, r) { g.beginPath(); for (let i = 0; i < 10; i += 1) { const w = (i * Math.PI) / 5 - Math.PI / 2; const q = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(w) * q, Math.sin(w) * q); } g.closePath(); g.fill(); },
    herz(g, r) { g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.6, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.35); g.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.6, -r * 0.2, 0, r * 0.9); g.fill(); },
    kreis(g, r) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); },
    tropfen(g, r) { g.beginPath(); g.moveTo(0, -r * 1.5); g.quadraticCurveTo(r * 1.1, 0, 0, r); g.quadraticCurveTo(-r * 1.1, 0, 0, -r * 1.5); g.fill(); },
    funke(g, r) { g.beginPath(); g.moveTo(0, -r * 1.4); g.quadraticCurveTo(r * 0.18, -r * 0.18, r * 1.4, 0); g.quadraticCurveTo(r * 0.18, r * 0.18, 0, r * 1.4); g.quadraticCurveTo(-r * 0.18, r * 0.18, -r * 1.4, 0); g.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r * 1.4); g.fill(); },
    blase(g, r) { g.lineWidth = Math.max(1, r * 0.16); g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.globalAlpha *= 0.7; g.beginPath(); g.arc(-r * 0.35, -r * 0.35, r * 0.2, 0, 7); g.fill(); },
  };
  // streu({ x, y, zahl, farben, form, tempo, gross, schwer, dauer, breit })
  function glitzer() {
    let teile = [];
    return {
      streu({ x, y, zahl = 14, farben = ["#ffe27a", "#ffffff", "#ff9ccb"], form = "funke", tempo = 190, gross = 7, schwer = 260, dauer = 0.8, breit = 0, hoch = 0.5 }) {
        const n = Math.min(ruhig() ? Math.ceil(zahl / 4) : zahl, 260 - teile.length);
        for (let i = 0; i < n; i += 1) {
          const w = Math.random() * Math.PI * 2;
          const v = tempo * (0.35 + Math.random() * 0.75);
          teile.push({
            x: x + (Math.random() - 0.5) * breit, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v - tempo * hoch, r: gross * (0.6 + Math.random() * 0.7),
            f: farben[Math.floor(Math.random() * farben.length)], form: Array.isArray(form) ? form[i % form.length] : form, schwer, alt: 0, dauer: dauer * (0.7 + Math.random() * 0.6), dreh: (Math.random() - 0.5) * 7, w: Math.random() * 6,
          });
        }
      },
      male(g, dt) {
        if (!teile.length) return;
        teile = teile.filter((t) => {
          t.alt += dt;
          if (t.alt >= t.dauer) return false;
          t.vy += t.schwer * dt;
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.w += t.dreh * dt;
          const rest = 1 - t.alt / t.dauer;
          g.save();
          g.globalAlpha = Math.min(1, rest * 1.8);
          g.translate(t.x, t.y);
          g.rotate(t.form === "tropfen" ? 0 : t.w);
          g.fillStyle = t.f;
          (FORMEN[t.form] || FORMEN.kreis)(g, t.r * (0.5 + rest * 0.5));
          g.restore();
          return true;
        });
      },
      leer: () => { teile = []; },
      zahl: () => teile.length,
    };
  }
  function rund(g, x, y, b, h, r) {
    const q = Math.min(r, b / 2, h / 2);
    g.beginPath();
    g.moveTo(x + q, y);
    g.arcTo(x + b, y, x + b, y + h, q);
    g.arcTo(x + b, y + h, x, y + h, q);
    g.arcTo(x, y + h, x, y, q);
    g.arcTo(x, y, x + b, y, q);
    g.closePath();
  }

  // ---------------------------------------------------------------------------
  // Stimme, Klang und Musik
  // ---------------------------------------------------------------------------
  const puffer = new Map();
  // klangLaden("schloss/k-tor", "?v=2") → Promise auf die Aufnahme (oder null)
  function klangLaden(name, stand = STAND) {
    if (puffer.has(name)) return puffer.get(name);
    const c = kids()?.audioKontext?.();
    if (!c) return Promise.resolve(null);
    const p = fetch(`/bilder/${name}.mp3${stand}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => c.decodeAudioData(roh, ok, nein)))
      .catch(() => { puffer.delete(name); return null; });
    puffer.set(name, p);
    return p;
  }
  // Eine Aufnahme spielen (nicht die Stimme): aufnahme("schloss/k-tor").
  async function aufnahme(name, { stand = STAND, laut = 0.6, hoehe = 1 } = {}) {
    const b = await klangLaden(name, stand);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (!b || !c || !aus) return;
    const q = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = laut;
    q.buffer = b;
    q.playbackRate.value = hoehe;
    q.connect(g).connect(aus);
    q.start();
  }

  // Die Stimme: Es spricht immer nur ein Satz. saetze: id → { text, datei }.
  const saetze = new Map();
  function saetzeDazu(ordner, liste, stand = STAND) {
    for (const [id, s] of Object.entries(liste || {})) saetze.set(id, { text: Array.isArray(s) ? s[1] : s, name: `${ordner}/s-${id}`, stand });
  }
  const protokoll = [];
  let laeuft = null;
  let nummer = 0;
  function schweig() {
    nummer += 1;
    try { laeuft?.quelle?.stop(); } catch { /* schon still */ }
    window.clearTimeout(laeuft?.uhr);
    laeuft?.fertig?.();
    laeuft = null;
    musikLeiser(false);
  }
  async function einSatz(id, meine) {
    protokoll.push(id);
    if (protokoll.length > 200) protokoll.splice(0, 100);
    const s = saetze.get(id);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    const b = c && aus && c.state !== "closed" ? await Promise.race([klangLaden(s.name, s.stand), new Promise((ok) => { window.setTimeout(() => ok(null), 3000); })]) : null;
    if (meine !== nummer) return;
    await new Promise((ok) => {
      const eintrag = { quelle: null, uhr: 0, fertig: ok };
      laeuft = eintrag;
      if (b) {
        const q = c.createBufferSource();
        const g = c.createGain();
        g.gain.value = 1.15;
        q.buffer = b;
        q.connect(g).connect(aus);
        q.start();
        eintrag.quelle = q;
        q.onended = () => ok();
        musikLeiser(true);
      }
      // Schläft der Ton (noch kein Tipp auf der Seite), geht es trotzdem weiter.
      eintrag.uhr = window.setTimeout(ok, (b ? b.duration : 0.4) * 1000 + 250);
    });
    window.clearTimeout(laeuft?.uhr);
  }
  // sprich("id") oder sprich(["a", "b"]) – hinten: erst, wenn der jetzige
  // Satz fertig ist; sonst löst der neue den alten ab. Was schon redet und
  // nochmals käme, redet einfach weiter.
  async function sprich(ids, { hinten = false } = {}) {
    const liste = (Array.isArray(ids) ? ids : [ids]).filter((id) => saetze.has(id));
    if (!liste.length) return false;
    if (hinten && laeuft) {
      const damals = nummer;
      const bis = Date.now() + 7000;
      while (laeuft && damals === nummer && Date.now() < bis) await new Promise((ok) => { window.setTimeout(ok, 120); });
      if (damals !== nummer) return false;
    }
    schweig();
    const meine = nummer;
    liste.forEach((id) => { const s = saetze.get(id); klangLaden(s.name, s.stand); });
    for (const id of liste) {
      await einSatz(id, meine);
      if (meine !== nummer) return false;
    }
    laeuft = null;
    musikLeiser(false);
    return true;
  }
  const spricht = () => Boolean(laeuft);

  // Die Musik läuft im Kreis: Das Ende blendet in den Anfang über.
  let musik = null;
  function musikLeiser(leise) {
    if (!musik?.regler) return;
    try { musik.regler.gain.setTargetAtTime(leise ? musik.laut * 0.35 : musik.laut, musik.regler.context.currentTime, 0.25); } catch { /* egal */ }
  }
  function musikAus() {
    if (!musik) return;
    const m = musik;
    musik = null;
    window.clearTimeout(m.uhr);
    if (!m.regler) return;
    try { m.regler.gain.setTargetAtTime(0.0001, m.regler.context.currentTime, 0.35); } catch { /* egal */ }
    window.setTimeout(() => { m.quellen.forEach((q) => { try { q.stop(); } catch { /* schon aus */ } }); try { m.regler.disconnect(); } catch { /* weg */ } }, 1600);
  }
  // musikAn("einhorninsel/m-fest", { laut: 0.18 })
  async function musikAn(name, { laut = 0.18, stand = STAND } = {}) {
    if (!name) { musikAus(); return; }
    if (musik?.name === name) return;
    musikAus();
    const m = { name, laut, regler: null, quellen: [], uhr: 0 };
    musik = m;
    const b = await klangLaden(name, stand);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (musik !== m) return;
    if (!b || !c || !aus) { musik = null; return; }
    m.regler = c.createGain();
    m.regler.gain.value = 0.0001;
    m.regler.connect(aus);
    m.regler.gain.setTargetAtTime(spricht() ? laut * 0.35 : laut, c.currentTime, 0.8);
    const BLENDE = Math.min(1.6, b.duration / 4);
    const runde = (wann) => {
      if (musik !== m) return;
      const q = c.createBufferSource();
      const g = c.createGain();
      q.buffer = b;
      g.gain.setValueAtTime(0.0001, wann);
      g.gain.linearRampToValueAtTime(1, wann + BLENDE);
      g.gain.setValueAtTime(1, wann + b.duration - BLENDE);
      g.gain.linearRampToValueAtTime(0.0001, wann + b.duration);
      q.connect(g).connect(m.regler);
      q.start(wann);
      m.quellen = [...m.quellen.slice(-1), q];
      const naechste = wann + b.duration - BLENDE;
      m.uhr = window.setTimeout(() => runde(Math.max(naechste, c.currentTime + 0.05)), Math.max(100, (naechste - c.currentTime - 1) * 1000));
    };
    runde(c.currentTime + 0.05);
  }

  // Kleine Klänge aus einfachen Tönen. klang("glitzer"), klang("tipp", { hoehe: 1.2 })
  const NOTEN = {
    tipp: [[740, 0, 0.07]],
    nimm: [[880, 0, 0.1], [1318, 0.06, 0.2]],
    glitzer: [[1318, 0, 0.18], [1568, 0.07, 0.18], [2093, 0.14, 0.3]],
    richtig: [[659, 0, 0.14], [880, 0.12, 0.28]],
    zauber: [[523, 0, 0.3], [659, 0.08, 0.3], [784, 0.16, 0.3], [1046, 0.24, 0.5]],
    bereit: [[523, 0, 0.14], [784, 0.1, 0.24]],
    los: [[523, 0, 0.14], [659, 0.1, 0.14], [784, 0.2, 0.14], [1046, 0.3, 0.5]],
    fertig: [[523, 0, 0.16], [659, 0.11, 0.16], [784, 0.22, 0.16], [1046, 0.33, 0.55], [1318, 0.4, 0.5]],
    stern: [[1046, 0, 0.22], [1568, 0.08, 0.5]],
    tick: [[1100, 0, 0.04]],
    glocke: [[1174, 0, 0.8], [2349, 0, 0.5], [3520, 0.01, 0.2]],
    regenbogen: [[523, 0, 0.35], [659, 0.05, 0.35], [784, 0.1, 0.35], [988, 0.15, 0.35], [1175, 0.2, 0.5]],
    kicher: [[1046, 0, 0.07], [1318, 0.08, 0.07], [1046, 0.18, 0.07], [1318, 0.26, 0.12]],
  };
  // [Anfang, Ende (Hz), Beginn, Dauer, Form, Lautstärke]
  const GLEITER = {
    boing: [[330, 150, 0, 0.28, "sine", 0.2], [190, 260, 0.16, 0.22, "sine", 0.12]],
    huepf: [[220, 740, 0, 0.32, "sine", 0.2]],
    plopp: [[420, 880, 0, 0.12, "sine", 0.2]],
    platsch: [[520, 140, 0, 0.18, "sine", 0.16], [900, 320, 0.05, 0.14, "triangle", 0.08]],
    wusch: [[300, 1200, 0, 0.35, "sine", 0.09]],
    plumps: [[180, 60, 0, 0.35, "sine", 0.3], [320, 120, 0, 0.16, "triangle", 0.1]],
    huf: [[170, 80, 0, 0.06, "sine", 0.2], [420, 200, 0, 0.03, "square", 0.03]],
    klick: [[900, 500, 0, 0.05, "square", 0.04]],
    tuer: [[110, 90, 0, 0.5, "sawtooth", 0.05], [180, 70, 0.4, 0.2, "sine", 0.25]],
    runter: [[520, 260, 0, 0.3, "triangle", 0.12]],
    piep: [[1500, 2100, 0, 0.08, "sine", 0.1], [1700, 2300, 0.11, 0.08, "sine", 0.1]],
  };
  const zuletzt = new Map();
  function klang(art, { hoehe = 1, laut = 1 } = {}) {
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (!c || !aus) return;
    // Derselbe Klang nie zweimal im selben Augenblick.
    if (c.currentTime - (zuletzt.get(art) ?? -1) < 0.03) return;
    zuletzt.set(art, c.currentTime);
    const t0 = c.currentTime + 0.01;
    const ein = (f, f2, start, dauer, form, staerke) => {
      try {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = form;
        o.frequency.setValueAtTime(f * hoehe, t0 + start);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2 * hoehe, t0 + start + dauer);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, staerke * laut), t0 + start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
        o.connect(g).connect(aus);
        o.start(t0 + start);
        o.stop(t0 + start + dauer + 0.02);
      } catch { /* ohne Ton */ }
    };
    if (GLEITER[art]) GLEITER[art].forEach(([f, f2, s, d, form, st]) => ein(f, f2, s, d, form, st));
    else (NOTEN[art] || NOTEN.tipp).forEach(([f, s, d]) => ein(f, 0, s, d, "triangle", 0.13));
  }

  window.LernappVierWerk = {
    STAND, FARBEN, el, ruhig, leinwand, bild, fuellend, szene, finger, glitzer, rund, FORMEN,
    tiereLaden, figurLaden, figurJetzt, figurMalen, figurBild,
    klangLaden, aufnahme, klang, sprich, schweig, spricht, saetzeDazu, protokoll, musikAn, musikAus,
  };
})();
