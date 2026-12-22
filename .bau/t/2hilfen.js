
  // ---------------------------------------------------------------------------
  // Malen: kleine Helfer
  // ---------------------------------------------------------------------------
  // Der Fernseher malt in Bildeinheiten (100 × 90); bau.u ist die Zahl der
  // Bildpunkte je Einheit.
  const kern = kernBauen();
  const pilot = pilotBauen(kern);
  const { K, KANAL } = kern;
  const B = K.B, H = K.H;
  const TAU = Math.PI * 2;
  const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const weich = (k) => { const x = klemm(k, 0, 1); return x * x * (3 - 2 * x); };
  const aus3 = (k) => 1 - (1 - klemm(k, 0, 1)) ** 3;
  const federn = (k) => { const x = klemm(k, 0, 1); return 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
  const ruhig = () => Boolean(window.LernappKids?.prefersReducedMotion?.());

  const FETT = '"Arial Black", "Avenir Next", "Helvetica Neue", system-ui, sans-serif';
  const NORMAL = '"Avenir Next", "Helvetica Neue", system-ui, -apple-system, "Segoe UI", sans-serif';
  const SERIF = 'Georgia, "Times New Roman", serif';
  const TIPP = '"Courier New", Courier, monospace';

  const bau = { u: 4, b: 400, h: 360 };
  const flaeche = (w, h) => {
    const k = document.createElement("canvas");
    k.width = Math.max(1, Math.ceil(w)); k.height = Math.max(1, Math.ceil(h));
    return k;
  };

  // Formen. Farbe zuletzt; ohne Farbe bleibt der Pfad stehen.
  function re(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
  function kr(c, x, y, r, f) { c.beginPath(); c.arc(x, y, r, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } }
  function ell(c, x, y, rx, ry, f, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } }
  function rundPfad(c, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    c.moveTo(x + q, y);
    c.arcTo(x + w, y, x + w, y + h, q); c.arcTo(x + w, y + h, x, y + h, q);
    c.arcTo(x, y + h, x, y, q); c.arcTo(x, y, x + w, y, q); c.closePath();
  }
  function rd(c, x, y, w, h, r, f) { c.beginPath(); rundPfad(c, x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } }
  // Vieleck aus einer flachen Liste x, y, x, y …
  function vl(c, p, f) {
    c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath(); if (f) { c.fillStyle = f; c.fill(); }
  }
  function st(c, f, b, kappe = "round") { c.strokeStyle = f; c.lineWidth = b; c.lineCap = kappe; c.lineJoin = "round"; c.stroke(); }
  // Ein Strich von a nach b; mit Knick (Ellbogen, Knie), wenn mx, my angegeben sind.
  function str(c, x0, y0, x1, y1, f, b, mx, my) {
    c.beginPath(); c.moveTo(x0, y0);
    if (mx !== undefined) c.lineTo(mx, my);
    c.lineTo(x1, y1); st(c, f, b);
  }
  function grad(c, x0, y0, x1, y1, ...s) { const g = c.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function rgrad(c, x, y, r0, r1, ...s) { const g = c.createRadialGradient(x, y, r0, x, y, r1); for (let i = 0; i < s.length; i += 2) g.addColorStop(s[i], s[i + 1]); return g; }
  function text(c, t, x, y, gr, f, schrift = FETT, wo = "center", dick = 900) {
    c.font = `${dick} ${gr}px ${schrift}`; c.textAlign = wo; c.textBaseline = "middle"; c.fillStyle = f; c.fillText(t, x, y);
  }

  // Der Vorrat: einmal gemalte Teile, je Kanal unter «id:name». Was nicht mehr
  // läuft, wird beim Umschalten weggeräumt.
  const lager = new Map();
  function vorrat(name, w, h, mal, mass = 1) {
    let k = lager.get(name);
    if (!k || k.u !== bau.u) {
      k = flaeche(w * bau.u * mass, h * bau.u * mass);
      const c = k.getContext("2d");
      c.scale(bau.u * mass, bau.u * mass);
      mal(c, w, h);
      k.u = bau.u; k.w = w; k.h = h;
      lager.set(name, k);
    }
    return k;
  }
  function aufraeumen(a, b) {
    for (const [name, k] of lager) {
      const id = name.slice(0, name.indexOf(":"));
      if (id !== a && id !== b && id !== "alle") { k.width = 1; k.height = 1; lager.delete(name); }
    }
  }
  const leg = (c, k, x, y) => c.drawImage(k, x, y, k.w, k.h);
  function dreh(c, k, x, y, rot = 0, sx = 1, sy = sx) {
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    c.drawImage(k, -k.w / 2, -k.h / 2, k.w, k.h); c.restore();
  }
  // Ein weicher Lichtfleck, einmal je Farbe gemalt.
  const licht = (farbe) => vorrat(`alle:licht${farbe}`, 20, 20, (c) => {
    c.fillStyle = rgrad(c, 10, 10, 0, 10, 0, `rgba(${farbe},1)`, 0.25, `rgba(${farbe},.55)`, 0.6, `rgba(${farbe},.14)`, 1, `rgba(${farbe},0)`);
    c.fillRect(0, 0, 20, 20);
  }, 0.5);
  function schein(c, farbe, x, y, r, a = 1) { c.globalAlpha = a; c.drawImage(licht(farbe), x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
  // Farbe zwischen zwei Tönen [r, g, b].
  const misch = (a, b, k) => `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`;
  // Ein fester Würfel für alles Gemalte: Dieselbe Szene sieht immer gleich aus.
  const malWuerfel = (n) => kern.wuerfel(0x5a99 + n * 977);

  // Laufende Beine und Arme: Winkel je Takt, für alle Figuren gleich.
  function glied(c, x, y, l1, w1, l2, w2, f, b) {
    const mx = x + Math.sin(w1) * l1, my = y + Math.cos(w1) * l1;
    str(c, x, y, mx + Math.sin(w2) * l2, my + Math.cos(w2) * l2, f, b, mx, my);
  }

  // ---------------------------------------------------------------------------
  // Die Bilder der Kanäle
  // ---------------------------------------------------------------------------
  // licht: So färbt der Kanal die Stube. hg(c, Z, r): der ruhende Grund, einmal
  // beim Umschalten gemalt. mal(c, Z, V): alles Bewegte, in jedem Bild. V.z ist
  // die Zeit seit dem Umschalten (s), V.nach die Zeit seit dem Ergebnis (−1:
  // läuft noch), V.gut und V.weg sagen, wie es ausging.
  const BILD = {};
