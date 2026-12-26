/*
 * Einhorninsel – Bilder, Stimme und Musik.
 *
 * Die Bilder liegen in bilder/einhorninsel/ (gemalt mit einem Bildmodell, eigens für
 * dieses Spiel). Die Mähne ist dort einfarbig magenta: Hier bekommt sie die
 * Farbe, die das Kind im Stall gewählt hat – Punkt für Punkt, mit allen
 * hellen und dunklen Strähnen –, und das Einhorn trägt, was die beiden schon
 * gewonnen haben (Kranz, Decke, Flügel, Krone).
 */
(() => {
  // Die Nummer der Mediendateien: erhöhen, wenn sich ein Bild oder ein Klang
  // ändert (service-worker-vorlage.js hält sie unter dieser Nummer).
  const STAND = "?v=1";
  const ORDNER = "bilder/einhorninsel/";
  const kids = () => window.LernappKids || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  function el(tag, klasse = "", text = "") {
    const e = document.createElement(tag);
    if (klasse) e.className = klasse;
    if (text) e.textContent = text;
    return e;
  }

  // --- Bilder -----------------------------------------------------------------
  const url = (name) => `${ORDNER}${name}.webp${STAND}`;
  const bilder = new Map();
  function bild(name) {
    if (!bilder.has(name)) {
      bilder.set(name, new Promise((ok) => {
        const b = new Image();
        b.decoding = "async";
        b.onload = () => ok(b);
        b.onerror = () => { bilder.delete(name); ok(null); };
        b.src = url(name);
      }));
    }
    return bilder.get(name);
  }
  const laden = (namen) => Promise.all(namen.map(bild));

  // Die Sammelbilder: Spalten und Zeilen.
  const BLATT = { wald: [4, 3], tal: [4, 4], tiere: [4, 2], zutaten: [4, 3], schloss: [4, 3], dinge: [4, 3], luft: [3, 2], schmuck: [3, 2] };
  // Ein Ding aus einem Sammelbild als Element.
  function ding(blatt, nr, klasse = "") {
    const [sp, ze] = BLATT[blatt];
    const e = el("span", `ei-ding ${klasse}`.trim());
    e.style.backgroundImage = `url("${url(blatt)}")`;
    e.style.backgroundSize = `${sp * 100}% ${ze * 100}%`;
    e.style.backgroundPosition = `${sp > 1 ? ((nr % sp) / (sp - 1)) * 100 : 0}% ${ze > 1 ? (Math.floor(nr / sp) / (ze - 1)) * 100 : 0}%`;
    e.setAttribute("aria-hidden", "true");
    return e;
  }
  // … und aufs Canvas.
  function dingMalen(ctx, blattBild, blatt, nr, x, y, b, h = b) {
    const [sp, ze] = BLATT[blatt];
    const w = blattBild.naturalWidth / sp;
    const g = blattBild.naturalHeight / ze;
    ctx.drawImage(blattBild, (nr % sp) * w, Math.floor(nr / sp) * g, w, g, x, y, b, h);
  }

  // --- Die Formen (Flecken, Schlösser, Fensterscheiben) ----------------------
  const FARBWERT = { rot: "#e5383b", blau: "#2f7fe0", gruen: "#2fa84f", gelb: "#f5b916", orange: "#f58a1f", violett: "#9a4fd8" };
  const FORMPFAD = {
    punkt: "M50 12a38 38 0 1 0 0 76a38 38 0 1 0 0-76z",
    stern: "M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z",
    herz: "M50 90C18 66 8 50 8 34 8 18 20 9 32 9c8 0 15 5 18 12C53 14 60 9 68 9c12 0 24 9 24 25 0 16-10 32-42 56z",
    streifen: "M12 12h76v18H12zM12 41h76v18H12zM12 70h76v18H12z",
    blitz: "M58 4L18 54h24L34 96l46-54H54z",
    ring: "M50 8a42 42 0 1 0 0 84a42 42 0 1 0 0-84zM50 30a20 20 0 1 1 0 40a20 20 0 1 1 0-40z",
    mond: "M64 8a43 43 0 1 0 25 62A36 36 0 1 1 64 8z",
    klee: "M50 50C30 52 8 46 10 28 12 14 28 12 36 22 34 8 46 2 56 8c12 6 6 20 2 26 10-8 26-10 32 2 6 14-12 24-28 20 14 6 22 20 12 30-10 8-22-2-26-12-1 10 2 16 8 22H42c6-8 8-20 8-46z",
  };
  function form(name, farbe = "#fff", klasse = "", rand = "") {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 100 100");
    s.setAttribute("class", `ei-form ${klasse}`.trim());
    s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", FORMPFAD[name]);
    p.setAttribute("fill", FARBWERT[farbe] || farbe);
    p.setAttribute("fill-rule", "evenodd");
    if (rand) { p.setAttribute("stroke", rand); p.setAttribute("stroke-width", "5"); p.setAttribute("stroke-linejoin", "round"); }
    s.append(p);
    return s;
  }

  // --- Das Einhorn --------------------------------------------------------------
  // Die Mähnen: 1 bis 7 zum Wählen, 8 die Regenbogenmähne.
  const MAEHNEN = [null, "#ec4fa3", "#8d5bea", "#3d9cf0", "#17b7ad", "#f3b32b", "#f0634a", "#4a4f9e", "regenbogen"];
  const REGENBOGEN = ["#ff5d6c", "#ff9d3c", "#ffd83d", "#4fd07a", "#38b6f2", "#8a6bf0", "#ee62c0"];
  const GROSS = 640;
  const zahlen = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const bogen = REGENBOGEN.map(zahlen);

  // Wo der Schmuck sitzt, je Pose: Kopf und Rücken als [x, y, Drehung] im
  // Bild (0 bis 1), dazu die Wurzel der Flügel.
  const SITZ = {
    steh: { kopf: [0.765, 0.262, 12], ruecken: [0.385, 0.5, 2], fluegel: [0.45, 0.6, 0] },
    trab1: { kopf: [0.785, 0.36, 12], ruecken: [0.44, 0.575, 3], fluegel: [0.5, 0.67, 0] },
    trab2: { kopf: [0.765, 0.295, 12], ruecken: [0.41, 0.535, 2], fluegel: [0.47, 0.63, 0] },
    flug: { kopf: [0.785, 0.352, 12], ruecken: [0.43, 0.58, -2], fluegel: [0.53, 0.68, 0] },
    zauber: { kopf: [0.785, 0.452, 50], ruecken: [0.35, 0.585, 2], fluegel: [0.42, 0.68, 0] },
    krank: { kopf: [0.8, 0.478, 42], ruecken: [0.31, 0.64, -4], fluegel: [0.4, 0.74, 0] },
    jubel: { kopf: [0.68, 0.212, 8], ruecken: [0.475, 0.545, -42], fluegel: [0.53, 0.63, -30] },
  };
  const fertigeEinhoerner = new Map();

  // Die Mähne umfärben: Wie sehr ein Punkt magenta ist, sagt min(Rot, Blau)
  // gegen Grün – am Fell und am goldenen Horn ist das null.
  function faerben(quelle, maehne) {
    const c = document.createElement("canvas");
    c.width = GROSS;
    c.height = GROSS;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(quelle, 0, 0, quelle.naturalWidth, quelle.naturalHeight, 0, 0, quelle.naturalWidth, quelle.naturalHeight);
    const farbe = MAEHNEN[maehne] || MAEHNEN[1];
    const daten = g.getImageData(0, 0, GROSS, GROSS);
    const d = daten.data;
    const bunt = farbe === "regenbogen";
    let [zr, zg, zb] = bunt ? [0, 0, 0] : zahlen(farbe);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const gr = d[i + 1];
      const b = d[i + 2];
      const m = Math.min(r, b) - gr;
      if (m < 14) continue;
      const hell = Math.max(r, b);
      const k = Math.min(1, m / (hell * 0.46));
      // Wie hell die Strähne ist (0 dunkel, 1 hell) – das bleibt.
      const licht = (0.3 * r + 0.59 * gr + 0.11 * b) / 255;
      if (bunt) {
        const p = i / 4;
        const lage = ((((p % GROSS) * 0.55 + Math.floor(p / GROSS)) / GROSS) * 2.1 * bogen.length) % bogen.length;
        const j = Math.floor(lage);
        const f = lage - j;
        const n = bogen[(j + 1) % bogen.length];
        const v = bogen[j];
        zr = v[0] + (n[0] - v[0]) * f;
        zg = v[1] + (n[1] - v[1]) * f;
        zb = v[2] + (n[2] - v[2]) * f;
      }
      const s = licht < 0.4 ? 0.52 + licht * 1.2 : 1;
      const w = licht > 0.4 ? Math.min(0.55, (licht - 0.4) * 1.5) : 0;
      const grau = hell;
      const nr = (zr * s) * (1 - w) + 255 * w;
      const ng = (zg * s) * (1 - w) + 255 * w;
      const nb = (zb * s) * (1 - w) + 255 * w;
      d[i] = grau + (nr - grau) * k;
      d[i + 1] = grau + (ng - grau) * k;
      d[i + 2] = grau + (nb - grau) * k;
    }
    g.putImageData(daten, 0, 0);
    return c;
  }

  // schmuck: { kranz, decke, fluegel, krone }
  async function einhornBild(pose, maehne, schmuck = {}) {
    const schluessel = `${pose}|${maehne}|${["kranz", "decke", "fluegel", "krone"].filter((x) => schmuck[x]).join("")}`;
    if (!fertigeEinhoerner.has(schluessel)) {
      fertigeEinhoerner.set(schluessel, (async () => {
        const [quelle, blatt] = await Promise.all([bild(pose), Object.values(schmuck).some(Boolean) ? bild("schmuck") : null]);
        if (!quelle) return null;
        const c = faerben(quelle, maehne);
        const g = c.getContext("2d");
        const an = (nr, [x, y, grad], breite, dx, dy) => {
          g.save();
          g.translate(x * GROSS, y * GROSS);
          g.rotate((grad * Math.PI) / 180);
          const b = breite * GROSS;
          dingMalen(g, blatt, "schmuck", nr, -b * dx, -b * dy, b);
          g.restore();
        };
        const s = SITZ[pose];
        if (blatt && s) {
          if (schmuck.decke) an(1, s.ruecken, 0.3, 0.5, 0.42);
          if (schmuck.fluegel) an(2, s.fluegel, 0.5, 0.9, 0.86);
          if (schmuck.krone) an(3, s.kopf, 0.19, 0.5, 0.86);
          else if (schmuck.kranz) an(0, s.kopf, 0.26, 0.5, 0.8);
        }
        return c;
      })());
    }
    return fertigeEinhoerner.get(schluessel);
  }

  // Ein Einhorn als Element: ein Canvas, das seine Pose wechseln kann. trab()
  // läuft auf der Stelle, solange bis eine andere Pose kommt.
  function einhorn({ maehne = 1, schmuck = {}, pose = "steh", klasse = "", gross = 420 } = {}) {
    const c = el("canvas", `ei-einhorn ${klasse}`.trim());
    c.width = gross;
    c.height = gross;
    c.setAttribute("aria-hidden", "true");
    let gewuenscht = "";
    let uhr = 0;
    let wie = { maehne, schmuck };
    async function setze(p) {
      gewuenscht = p;
      const b = await einhornBild(p, wie.maehne, wie.schmuck);
      if (!b || gewuenscht !== p) return;
      const g = c.getContext("2d");
      g.clearRect(0, 0, gross, gross);
      g.drawImage(b, 0, 0, gross, gross);
    }
    function halt() { window.clearInterval(uhr); uhr = 0; }
    const ich = {
      knoten: c,
      pose(p) { halt(); setze(p); },
      trab() {
        if (uhr) return;
        let i = 0;
        const schritt = () => { if (!c.isConnected && i > 3) { halt(); return; } setze(i % 2 ? "trab2" : "trab1"); i += 1; };
        schritt();
        if (!ruhig()) uhr = window.setInterval(schritt, 150);
      },
      aussehen(neu) { wie = { ...wie, ...neu }; const p = gewuenscht || pose; gewuenscht = ""; setze(p); },
    };
    setze(pose);
    return ich;
  }
  // Eine Figur aus einem Einzelbild (Fohlen, Funkel, Graumel).
  function figur(name, klasse = "") {
    const b = el("img", `ei-figur ${klasse}`.trim());
    b.src = url(name);
    b.alt = "";
    b.draggable = false;
    return b;
  }

  // --- Stimme und Musik ------------------------------------------------------------
  const puffer = new Map();
  function klangLaden(datei) {
    if (puffer.has(datei)) return puffer.get(datei);
    const c = kids()?.audioKontext?.();
    if (!c) return Promise.resolve(null);
    const p = fetch(`${ORDNER}${datei}.mp3${STAND}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => c.decodeAudioData(roh, ok, nein)))
      .catch(() => { puffer.delete(datei); return null; });
    puffer.set(datei, p);
    return p;
  }
  const saetzeLaden = (ids) => { ids.forEach((id) => { if (window.EinhornTexte.TEXTE[id]) klangLaden(`s-${id}`); }); };

  /*
   * sprich(ids): sagt einen oder mehrere Sätze nacheinander. Es spricht immer
   * nur eine Stimme: Was neu kommt, löst ab, was noch redet – ausser es soll
   * warten (hinten). Ohne Ton vergeht die Zeit, die das Lesen brauchte.
   * protokoll: für die Prüfung, was zuletzt gesagt wurde.
   */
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
    const text = window.EinhornTexte.satz(id);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    const b = c && aus && c.state !== "closed" ? await Promise.race([klangLaden(`s-${id}`), new Promise((ok) => window.setTimeout(() => ok(null), 4000))]) : null;
    if (meine !== nummer) return;
    await new Promise((ok) => {
      const eintrag = { quelle: null, uhr: 0, fertig: ok };
      laeuft = eintrag;
      const dauer = b ? b.duration : Math.min(9, 0.6 + text.length * 0.055);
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
      eintrag.uhr = window.setTimeout(ok, dauer * 1000 + 250);
    });
    window.clearTimeout(laeuft?.uhr);
  }
  async function sprich(ids, { hinten = false } = {}) {
    const liste = (Array.isArray(ids) ? ids : [ids]).filter((id) => window.EinhornTexte.TEXTE[id]);
    if (!liste.length) return false;
    if (hinten && laeuft) {
      const vor = laeuft;
      const damals = nummer;
      await new Promise((ok) => { const alt = vor.fertig; vor.fertig = () => { alt?.(); ok(); }; window.setTimeout(ok, 6000); if (vor.quelle) vor.quelle.addEventListener("ended", ok); });
      if (damals !== nummer) return false;
    }
    schweig();
    const meine = nummer;
    saetzeLaden(liste);
    for (const id of liste) {
      await einSatz(id, meine);
      if (meine !== nummer) return false;
    }
    laeuft = null;
    musikLeiser(false);
    return true;
  }
  const spricht = () => Boolean(laeuft);

  // Die Musik läuft als Kreis: Das Ende blendet in den Anfang über.
  let musik = null;
  const MUSIK_LAUT = 0.2;
  function musikLeiser(leise) {
    if (!musik?.regler) return;
    try { musik.regler.gain.setTargetAtTime(leise ? MUSIK_LAUT * 0.4 : MUSIK_LAUT, musik.regler.context.currentTime, 0.25); } catch { /* egal */ }
  }
  function musikAus() {
    if (!musik) return;
    const m = musik;
    musik = null;
    window.clearTimeout(m.uhr);
    if (!m.regler) return;
    try { m.regler.gain.setTargetAtTime(0.0001, m.regler.context.currentTime, 0.4); } catch { /* egal */ }
    window.setTimeout(() => { m.quellen.forEach((q) => { try { q.stop(); } catch { /* schon aus */ } }); try { m.regler.disconnect(); } catch { /* weg */ } }, 1800);
  }
  async function musikAn(datei) {
    if (musik?.datei === datei) return;
    musikAus();
    const m = { datei, regler: null, quellen: [], uhr: 0 };
    musik = m;
    const b = await klangLaden(datei);
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (musik !== m) return;
    if (!b || !c || !aus) { musik = null; return; }
    m.regler = c.createGain();
    m.regler.gain.value = 0.0001;
    m.regler.connect(aus);
    m.regler.gain.setTargetAtTime(spricht() ? MUSIK_LAUT * 0.4 : MUSIK_LAUT, c.currentTime, 0.8);
    const BLENDE = 1.6;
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
      m.uhr = window.setTimeout(() => runde(naechste), Math.max(100, (naechste - c.currentTime - 1) * 1000));
    };
    runde(c.currentTime + 0.05);
  }

  // --- Kleine Klänge -----------------------------------------------------------------
  // Aus einfachen Tönen gebaut: Glöckchen fürs Gelingen, ein weiches «Boing»
  // fürs Danebengehen – nie ein Tadel.
  const NOTEN = {
    glitzer: [[1318, 0, 0.18], [1568, 0.07, 0.18], [2093, 0.14, 0.3]],
    nimm: [[880, 0, 0.1], [1318, 0.06, 0.2]],
    tipp: [[740, 0, 0.07]],
    zauber: [[523, 0, 0.3], [659, 0.08, 0.3], [784, 0.16, 0.3], [1046, 0.24, 0.5]],
    eis: [[1760, 0, 0.12], [2217, 0.05, 0.12], [2637, 0.1, 0.25]],
    blumen: [[587, 0, 0.18], [740, 0.08, 0.18], [880, 0.16, 0.3]],
    richtig: [[659, 0, 0.14], [880, 0.12, 0.28]],
    fertig: [[523, 0, 0.16], [659, 0.11, 0.16], [784, 0.22, 0.16], [1046, 0.33, 0.55], [1318, 0.4, 0.5]],
  };
  function klang(art, { hoehe = 1 } = {}) {
    const c = kids()?.audioKontext?.();
    const aus = kids()?.ausgang?.();
    if (!c || !aus) return;
    const t0 = c.currentTime + 0.01;
    const ein = (f, start, dauer, { typ = "triangle", laut = 0.13, f2 = 0 } = {}) => {
      try {
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = typ;
        o.frequency.setValueAtTime(f, t0 + start);
        if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + start + dauer);
        g.gain.setValueAtTime(0.0001, t0 + start);
        g.gain.exponentialRampToValueAtTime(laut, t0 + start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dauer);
        o.connect(g).connect(aus);
        o.start(t0 + start);
        o.stop(t0 + start + dauer + 0.02);
      } catch { /* ohne Ton */ }
    };
    if (art === "boing") { ein(330, 0, 0.28, { typ: "sine", laut: 0.2, f2: 150 }); ein(190, 0.16, 0.22, { typ: "sine", laut: 0.12, f2: 260 }); return; }
    if (art === "huf") { ein(150, 0, 0.05, { typ: "sine", laut: 0.12, f2: 80 }); return; }
    if (art === "plopp") { ein(420, 0, 0.12, { typ: "sine", laut: 0.2, f2: 880 }); return; }
    if (art === "wusch") { ein(300, 0, 0.35, { typ: "sine", laut: 0.09, f2: 1200 }); return; }
    if (art === "donner") { ein(90, 0, 0.5, { typ: "triangle", laut: 0.2, f2: 45 }); return; }
    (NOTEN[art] || []).forEach(([f, start, dauer]) => ein(f * hoehe, start, dauer));
  }

  window.EinhornBild = {
    STAND, url, bild, laden, BLATT, ding, dingMalen, form, FARBWERT, FORMPFAD, MAEHNEN, einhorn, einhornBild, figur, el, ruhig,
    sprich, schweig, spricht, saetzeLaden, protokoll, musikAn, musikAus, klang,
  };
})();
