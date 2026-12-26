/*
 * ohne-bremsen.js – «Ohne Bremsen».
 * ---------------------------------------------------------------------------
 * Ein alter roter Käselaster, die Bremsen sind hin. Gelenkt wird mit zwei
 * Hälften: links halten, rechts halten. Alles andere passiert von selbst –
 * Kurven, Schanzen, eine Lawine, Explosionen – und die Welt wechselt während
 * der Fahrt: Bergpass → Vulkanstadt → Bergdorf in der Polarnacht → Käsemond →
 * auf der Milchstrasse durchs All → zurück auf den Pass, nur schneller.
 * Die Hindernisse zwischen den grossen Szenen wechseln von Fahrt zu Fahrt.
 * Wer über eine Kante gerät, stürzt ab, und die Runde ist vorbei.
 *
 * Gerechnet wird in festen Schritten (DT, 16.5 ms). Welche Hindernisse kommen,
 * hängt an der Saat (zufall.js): Im Turnier fährt jeder dieselbe Strecke, und
 * dieselbe Saat mit derselben Hand gibt überall dieselbe Fahrt. Was nur schön
 * aussieht – Funken, Trümmer, Wolken –, würfelt für sich.
 *
 * Die Aufzeichnung (geist.js) fasst je zwei Schritte in eine Probe: c trägt,
 * wohin in beiden gelenkt wurde, ob und wie die Fahrt zu Ende war und wie viele
 * Laibe noch drauf sind (probeZahl); a und b sagen, wie weit der Laster ist und
 * wo auf der Strasse. Beim Zuschauen fährt der Laster mit dieser Hand neu;
 * weicht er ab, holen a und b ihn zurück (richten) – das braucht es im
 * Multiplayer, wo nur alle 90 ms eine Lage kommt.
 *
 * Aufbau der Datei:
 *   0  Die Bühne: die Leinwand und was darüber steht
 *   1  Rechnen (Zufall, Rauschen, Matrizen)
 *   2  Die Strecke: eine Linie, Meter für Meter, mit Kurven und Gefälle
 *   3  Grafik (WebGL2 ohne Bibliothek): Programme, Texturen, Netze
 *   4  Die Welt bauen: Gelände, Strasse, Häuser, Tunnel aus Scherben
 *   5  Hindernisse und Ereignisse
 *   6  Fahren, Zusammenstösse, Trümmer, Funken
 *   7  Kamera und Bild
 *   8  Klang
 *   9  Bedienung, Ablauf, Aufzeichnung, Zuschauen
 *
 * Grafiken, Modelle, Effektfilme, Geräusche und Musik liegen in
 * ohne-bremsen/ (mit Higgsfield erzeugt, hier klein gerechnet).
 */
(() => {
  "use strict";

  const ORT = "ohne-bremsen/", STAND = "?v=4"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  if (document.body.dataset.page !== "ohne-bremsen") return;
  const host = document.querySelector("#ohb-stage"), shellApi = window.LernappGameShell, cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;
  const kids = () => window.LernappKids || null;
  const adresse = new URLSearchParams(location.search), pruefen = adresse.has("pruefen");
  const frage = pruefen ? adresse : new URLSearchParams(); // ?pruefen: Griffe für die Prüfskripte (saat, auto, q, gross)

  // ---------------------------------------------------------------------------
  // 0  Die Bühne
  // ---------------------------------------------------------------------------
  const finger0 = Boolean(matchMedia?.("(pointer: coarse)")?.matches);
  const platz = document.createElement("div"); platz.className = "ohb-platz";
  platz.innerHTML = `<div class="ohb-feld" data-zustand="laden" data-welt="0">
    <canvas class="ohb-bild" aria-label="Ein Käselaster rast ohne Bremsen bergab"></canvas>
    <div class="ohb-hud">
      <div class="ohb-mal">×1</div>
      <div class="ohb-schweben"></div>
      <div class="ohb-unten"><div class="ohb-vorrat"><div class="ohb-verlust" aria-hidden="true"></div><div class="ohb-kaese" role="img" aria-label="Käselaibe auf der Ladefläche">${"<i></i>".repeat(12)}</div></div><div class="ohb-fahrt"><div class="ohb-tempo">0</div><span>km/h</span></div></div>
    </div>
    <div class="ohb-ansage" aria-live="polite"></div>
    <div class="ohb-start">
      <div class="ohb-titel" aria-hidden="true">Ohne Bremsen</div>
      <p class="ohb-laden">Käse aufladen …</p>
      <div class="ohb-lade"><div class="ohb-balken"></div></div>
      <p class="cm-prompt ohb-prompt">${finger0 ? "Links oder rechts halten zum Lenken. Tippen, um loszufahren." : "Mit ← und → lenken, oder links und rechts ins Bild drücken und halten. Klicken, um loszufahren."}</p>
      <p class="ohb-regel">Was aus Holz ist, darfst du rammen. Ein Auto kostet dich 4 Käse, ein Fels 2. Und fall nicht über die Kante.</p>
    </div>
    <div class="ohb-pause"><div>${finger0 ? "Tippen" : "Klicken"} zum Weiterfahren</div></div>
  </div>`;
  const teilVon = {}; const $ = (n) => (teilVon[n] = teilVon[n] || platz.querySelector(".ohb-" + n));
  const buehne = $("feld"), zeigen = (z) => { buehne.dataset.zustand = z; };

  // ---------------------------------------------------------------------------
  // 1  Rechnen
  // ---------------------------------------------------------------------------
  const TAU = Math.PI * 2;
  const kl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const mi = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = kl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const zu = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

  function wuerfel(saat) {
    let a = saat >>> 0;
    const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.von = (x, y) => x + f() * (y - x);
    f.aus = (liste) => liste[Math.floor(f() * liste.length)];
    return f;
  }

  function streu(x, y) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rausch(x, y) {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return mi(mi(streu(i, j), streu(i + 1, j), u), mi(streu(i, j + 1), streu(i + 1, j + 1), u), v) * 2 - 1;
  }
  const berge = (x, y) => rausch(x, y) * 0.55 + rausch(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + rausch(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  // Matrizen spaltenweise, wie WebGL sie will
  const M4 = () => new Float32Array(16);
  function mul(o, a, b) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function perspektive(o, fov, seite, nah, fern) { const f = 1 / Math.tan(fov / 2); o.fill(0); o[0] = f / seite; o[5] = f; o[10] = (fern + nah) / (nah - fern); o[11] = -1; o[14] = (2 * fern * nah) / (nah - fern); return o; }
  function parallel(o, b, h, nah, fern) { o.fill(0); o[0] = 1 / b; o[5] = 1 / h; o[10] = -2 / (fern - nah); o[14] = -(fern + nah) / (fern - nah); o[15] = 1; return o; }
  function sicht(o, e, r, u, v) { // r rechts, u oben, v vorwärts
    o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[12] = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]);
    o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[13] = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]);
    o[2] = -v[0]; o[6] = -v[1]; o[10] = -v[2]; o[14] = v[0] * e[0] + v[1] * e[1] + v[2] * e[2];
    o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
  }
  const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // Drehungen als Quaternionen [x, y, z, w]
  const qMul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qAchse = (x, y, z, w) => { const s = Math.sin(w / 2); return [x * s, y * s, z * s, Math.cos(w / 2)]; };
  // Gieren (Blickrichtung), Nicken (positiv = Nase runter), Rollen
  const qLage = (gier, nick = 0, roll = 0) => { let q = qAchse(0, 1, 0, gier); if (nick) q = qMul(q, qAchse(1, 0, 0, nick)); if (roll) q = qMul(q, qAchse(0, 0, 1, roll)); return q; };
  const qDreh = (q, v) => { const [x, y, z, w] = q; const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };

  // ---------------------------------------------------------------------------
  // 2  Die Strecke
  // ---------------------------------------------------------------------------
  // Meter 0 bis RUNDE; danach beginnt sie von vorn (nächste Runde, schneller).
  // Rechts ist +x auf der Strasse, links −x.
  // Welten: 0 Pass, 1 Vulkan, 2 Dorf in der Polarnacht, 3 Käsemond, 4 Milchstrasse.
  const LAWINE = { von: 452, bis: 548 }; // hier stürzt sie quer über die Strasse
  const TUNNEL = { von: 930, bis: 1170, bruch: 996 };
  const STADT = { von: 1196, bis: 1614 };
  const DORF = { von: 2249, bis: 2724 };
  const STADEL = 2700; // steht mitten auf der Strasse
  const RUNDE = 4768;
  const LANG = RUNDE + 420;
  // Die grossen Sprünge. rampe–kante: Schanze (h hoch), luecke–ende: hier fehlt
  // die Strasse, land: dort setzt der Laster bei jedem Tempo auf. steig: wie steil
  // er abhebt, lupe: Zeitlupe [Sekunden, Tempo], tief: Grund der Schlucht je Welt.
  const BRUECKE = { w: 0, rampe: 660, kante: 671, luecke: 672, ende: 702, land: 713, h: 2.2, steig: 0.2, lupe: [1.0, 0.5], tief: { 0: -34 }, weit: [644, 744], wort: "Brückensprung" };
  const SPALTE = { w: 1, rampe: 1785, kante: 1797, luecke: 1798, ende: 1830, land: 1841, h: 2.3, steig: 0.22, lupe: [0.9, 0.55], tief: { 1: -7 }, wort: "Lavaspalte" };
  const SPRUNG = { w: 1, w2: 2, rampe: 2070, kante: 2084, luecke: 2086, wechsel: 2130, ende: 2176, land: 2185, h: 3.2, steig: 0.31, lupe: [2.0, 0.55], tief: { 1: -7, 2: -24 }, wort: "Lavasprung", spannung: true };
  const ZUG = { w: 2, rampe: 2760, kante: 2774, gleis: 2808, luecke: 0, ende: 0, land: 2838, h: 2.9, steig: 0.3, lupe: [1.3, 0.5], wort: "Über den Zug" };
  const MOND = { w: 2, w2: 3, rampe: 3128, kante: 3150, luecke: 3152, wechsel: 3208, ende: 3388, land: 3402, h: 6, steig: 0.5, lupe: [1.5, 0.6], tief: { 2: -46 }, wort: "Sprung zum Mond", spannung: true, blick: 0.8 };
  const KRATER = { w: 3, rampe: 3600, kante: 3612, luecke: 3613, ende: 3686, land: 3700, h: 2.6, steig: 0.34, lupe: [1.9, 0.55], tief: { 3: -20 }, wort: "Kratersprung" };
  const ALL = { w: 3, w2: 4, rampe: 3930, kante: 3950, luecke: 3952, wechsel: 3992, ende: 4040, land: 4054, h: 5, steig: 0.36, lupe: [1.9, 0.55], tief: { 3: -70, 4: -400 }, wort: "Sprung ins All", spannung: true, blick: 0.5 };
  const STATION = { w: 4, rampe: 4300, kante: 4316, luecke: 4317, ende: 4408, land: 4421, mitte: 4366, h: 3, steig: 0.3, lupe: [2.5, 0.42], tief: { 4: -400 }, wort: "Durch die Raumstation" };
  const HEIM = { w: 4, rampe: 4648, kante: 4670, luecke: 4672, ende: LANG, land: RUNDE + 62, h: 6, steig: 0.36, lupe: [1.9, 0.6], tief: { 4: -400 }, wort: "Zurück zur Erde", spannung: true, blick: 0.5 };
  const SPRUENGE = [BRUECKE, SPALTE, SPRUNG, ZUG, MOND, KRATER, ALL, STATION, HEIM];
  // Hier bricht die Strasse halbseitig in die Lava: [von, bis, Seite]
  const LOECHER = [[1880, 1895, -1], [1931, 1946, 1], [1983, 1998, -1], [2036, 2051, 1]], LOCHZONE = [1872, 2059];
  const lochBei = (s, x, rand = 0) => { for (const l of LOECHER) if (s > l[0] && s < l[1] && x * l[2] > -0.25 - rand) return l; return null; };
  const WELTEN = [[0, TUNNEL.von], [TUNNEL.von, SPRUNG.wechsel], [SPRUNG.wechsel, MOND.wechsel], [MOND.wechsel, ALL.wechsel], [ALL.wechsel, LANG - 2]];
  const weltBei = (s) => (s < TUNNEL.von ? 0 : s < SPRUNG.wechsel ? 1 : s < MOND.wechsel ? 2 : s < ALL.wechsel ? 3 : 4);

  const BAHN = { x: new Float32Array(LANG), y: new Float32Array(LANG), z: new Float32Array(LANG), h: new Float32Array(LANG), k: new Float32Array(LANG), g: new Float32Array(LANG) };
  {
    // [Länge, Krümmung 1/m (rechts positiv), Gefälle]
    const teile = [
      [120, 0, -0.05], [70, 0.007, -0.08], [40, 0, -0.09], [85, -0.0095, -0.1], [40, 0, -0.08], [75, 0.0105, -0.09],
      // hier geht die Lawine nieder, dann die Brücke
      [110, 0, -0.08], [70, -0.008, -0.09], [30, 0, -0.05], [120, 0, -0.02], [60, 0.0085, -0.07], [70, -0.005, -0.05], [40, 0, -0.03],
      // Tunnel, Lavafeld, Stadt
      [70, 0, -0.02], [90, 0.004, -0.02], [90, -0.004, -0.01], [60, 0, -0.02], [90, 0, -0.05], [70, 0.006, -0.06], [60, -0.007, -0.06], [90, 0, -0.05], [90, 0.0045, -0.04],
      // Heli, Lavaspalte, grosser Sprung
      [70, 0, -0.04], [60, -0.007, -0.03], [100, 0, -0.02], [70, 0.009, -0.03], [60, -0.007, -0.02], [90, 0, -0.01], [160, 0, -0.03],
      // Dorf, Wald, Sprung zum Mond
      [60, 0, -0.04], [80, -0.006, -0.05], [70, 0.007, -0.06], [80, -0.0055, -0.06], [90, 0.004, -0.04], [130, 0, -0.03], [120, 0, -0.05],
      [80, 0.008, -0.08], [80, -0.0095, -0.09], [400, 0, -0.03],
      // Käsemond
      [80, 0.0075, -0.02], [70, -0.008, -0.03], [140, 0, -0.02], [80, 0.0085, -0.03], [90, -0.008, -0.04], [150, 0, -0.02],
      // Milchstrasse: links und rechts herum gleich viel, damit die Erde vorn bleibt
      [60, 0, -0.06], [80, 0.0095, -0.1], [80, -0.0095, -0.03], [170, 0, -0.04], [80, 0.0105, -0.08], [80, -0.0105, -0.05], [2000, 0, -0.1]];
    const k0 = new Float32Array(LANG), g0 = new Float32Array(LANG); let i = 0;
    for (const [l, k, g] of teile) for (let n = 0; n < l && i < LANG; n++, i++) { k0[i] = k; g0[i] = g; }
    const weich = (a, o, r) => { let s = 0, z = 0; for (let j = -r; j < LANG; j++) { if (j + r < LANG) { s += a[Math.max(0, j + r)]; z++; } if (j - r - 1 >= 0) { s -= a[j - r - 1]; z--; } if (j >= 0) o[j] = s / z; } };
    const t = new Float32Array(LANG); weich(k0, t, 14); weich(t, BAHN.k, 12); weich(g0, t, 16); weich(t, BAHN.g, 14);
    for (let j = 1; j < LANG; j++) {
      const h = BAHN.h[j - 1] - BAHN.k[j - 1]; BAHN.h[j] = h;
      BAHN.x[j] = BAHN.x[j - 1] + Math.sin(h); BAHN.z[j] = BAHN.z[j - 1] + Math.cos(h); BAHN.y[j] = BAHN.y[j - 1] + BAHN.g[j];
    }
  }
  const feld = (a, s) => { s = kl(s, 0, LANG - 2); const i = s | 0; return a[i] + (a[i + 1] - a[i]) * (s - i); };
  function rahmen(s, o = {}) {
    const vor = s; s = kl(s, 0, LANG - 2); const i = s | 0, f = s - i, b = BAHN;
    o.h = b.h[i] + (b.h[i + 1] - b.h[i]) * f; o.fx = Math.sin(o.h); o.fz = Math.cos(o.h); o.rx = -o.fz; o.rz = o.fx; o.g = b.g[i]; o.k = b.k[i];
    o.x = b.x[i] + (b.x[i + 1] - b.x[i]) * f; o.y = b.y[i] + (b.y[i + 1] - b.y[i]) * f; o.z = b.z[i] + (b.z[i + 1] - b.z[i]) * f;
    if (vor < 0) { o.x += o.fx * vor; o.z += o.fz * vor; o.y -= vor * 0.05; }
    return o;
  }
  const _r = {};
  // Ort auf der Bahn: s Meter weit, x Meter rechts der Mitte, h Meter über der Strasse
  function ort(s, x, h, o = [0, 0, 0]) { const r = rahmen(s, _r); o[0] = r.x + r.rx * x; o[1] = r.y + h; o[2] = r.z + r.rz * x; return o; }

  // ---------------------------------------------------------------------------
  // 3  Grafik
  // ---------------------------------------------------------------------------
  const flaeche = $("bild"); let bereit = false, shell = null;
  const gl = flaeche.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) { // ohne WebGL 2 gibt es nichts zu sehen: sagen, warum, und keine Runde beginnen
    $("laden").textContent = "Dieses Gerät kann die Grafik nicht zeigen (WebGL 2 fehlt)."; buehne.dataset.fehler = "";
    shell = shellApi.mount({ host, title: "Ohne Bremsen", accent: "#C4452F", accentDark: "#7c2417", clock: false, onRestart() {}, live: { los() { shell.showResult({ points: 0, detail: "Dieses Gerät kann die Grafik nicht zeigen" }); }, stopp() {}, zuschauen() {} } }); shell.play.append(platz); return;
  }

  // Schichten der Kachel-Textur (ohne-bremsen/t-*.webp)
  const SCHICHTEN = ["asphalt", "schnee", "fels", "mauer", "holz", "tunnel", "pflaster", "basalt", "lava", "haus1", "haus2", "haus3", "haus4", "kaese", "ziegel", "zug", "turm", "bus", "dreirad", "auto", "stand", "traktor", "tanne", "mond", "emmentaler", "rinde", "stadel", "heli", "rover", "faehre", "kuh", "vollmond", "erde", "brocken", "glutstein", "asteroid", "satellit", "station", "milch", "schau1", "schau2", "maus", "wal", "trinkkuh", "schlange"];
  const L = Object.fromEntries(SCHICHTEN.map((n, i) => [n, i]));
  // Was die Fläche ist (viertes Byte): der Shader entscheidet danach
  const ART = { NORMAL: 0, STRASSE: 1, TUNNEL: 2, LAVA: 3, HAUS: 4, LEUCHTE: 5, LOCH: 6, METER: 7, MILCH: 8, KUGEL: 9 };

  const KOPF = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n";

  const HIMMEL_GLSL = `
uniform sampler2D uH; uniform vec4 uHim; /* Blickrichtung der Bildmitte, Breite (rad), Horizont im Bild, Abdunkeln */
uniform vec3 uZenit; uniform float uRund; /* im All gibt es kein Unten: das Bild spiegelt sich weiter */
vec2 himmelOrt(vec3 d){ float az=atan(d.x,d.z)-uHim.x; az=mod(az+3.14159265,6.2831853)-3.14159265; float el=atan(d.y,length(d.xz)); return vec2(.5-az/uHim.y, uHim.z+el/(uHim.y*.25)); }
vec3 himmel(vec3 d,float lod){ vec2 u=himmelOrt(d); if(uRund>.5){ float y=1.-abs(1.-mod(u.y,2.)); return textureLod(uH,vec2(u.x,clamp(y,.004,.996)),lod).rgb; } vec3 c=textureLod(uH,vec2(u.x,clamp(u.y,.02,.985)),lod).rgb; if(u.y<.16) c=mix(textureLod(uH,vec2(u.x,.1),6.5).rgb,c,smoothstep(.0,.16,u.y)); return mix(c,uZenit,smoothstep(.72,1.12,u.y)); }`;

  const LICHT_GLSL = `
uniform vec3 uAuge,uSonne,uSonneF,uObenF,uUntenF;
uniform vec4 uNebel; /* Dichte, Sonnenschein im Nebel, Bodennebel, Mindestnebel */
uniform vec3 uNebelT; uniform vec4 uDicht; /* Farbe, Anteil: in der Lawine ist rundum Schnee */
uniform float uNacht,uNass,uZeit,uInnen,uHell; uniform vec2 uLampe; uniform vec3 uLampeF;
uniform vec4 uLP[4]; uniform vec3 uLF[4];
uniform vec4 uSW; uniform vec3 uSR; uniform vec4 uAO; uniform float uAOs;
uniform sampler2DShadow uS; uniform float uSchatten;
float schatten(vec3 p,float ndl){
  if(uSchatten<.5) return 1.;
  vec3 q=p; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.) return 1.;
  q.z-=.0012+.002*(1.-ndl); float s=0.; float e=1./float(textureSize(uS,0).x);
  s+=texture(uS,q+vec3(-.6*e,-.9*e,0)); s+=texture(uS,q+vec3(.9*e,-.5*e,0)); s+=texture(uS,q+vec3(-.8*e,.7*e,0)); s+=texture(uS,q+vec3(.6*e,.9*e,0)); s*=.25;
  vec2 r=smoothstep(vec2(.5),vec2(.42),abs(q.xy-.5)); return mix(1.,s,r.x*r.y);
}
vec3 ton(vec3 x){ x*=uHell; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return sqrt(clamp(x,0.,1.)); }`;

  const VS_WELT = `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aL; layout(location=4) in vec4 aT;
#ifdef INST
layout(location=7) in vec4 iP; layout(location=8) in vec4 iQ; layout(location=9) in vec4 iS; layout(location=10) in vec4 iT;
#endif
#ifdef SCHERBE
layout(location=5) in vec4 aM; uniform vec3 uAuge; uniform mat4 uM; uniform vec4 uBruch; uniform vec4 uFront; /* Bruch: Ort, Kraft · Front: Ort s, Tempo, Zeit, Art */
#endif
#ifdef HELD
uniform mat4 uM; uniform float uRad,uLenk;
#endif
#ifdef INST
uniform vec4 uGelenk; /* Drehpunkt y, z, Breite, Winkel: hebt den Kopf, schlägt mit der Flosse */
#endif
uniform mat4 uVP,uSVP; uniform float uZeitV; uniform vec4 uBiege; uniform float uHub; /* Mitte, 1/Radius · angehoben: die Ebene wird zum kleinen Mond */
out vec3 vW,vN,vS; out vec2 vU; flat out vec3 vL; out float vMix; out vec4 vT; out float vGlut;
vec3 dreh(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void biege(inout vec3 p,inout vec3 n){ if(uBiege.w>1e-6){ vec3 q=p-uBiege.xyz; float d=length(q.xz); if(d>.01){ vec2 e=q.xz/d; float a=min(d*uBiege.w,2.6),R=1./uBiege.w,sa=sin(a),ca=cos(a); p=uBiege.xyz+vec3(e.x*(R+q.y)*sa,(R+q.y)*ca-R,e.y*(R+q.y)*sa); float h=dot(n.xz,e),ny=n.y; n.xz+=e*(h*ca+ny*sa-h); n.y=ny*ca-h*sa; } } p.y+=uHub; }
vec3 zufall(float n){ return fract(sin(vec3(n,n+17.3,n+41.7)*vec3(43758.5,22578.1,19642.3)))*2.-1.; }
void main(){
  vec3 p=aP,n=aN.xyz; vU=aU; vL=vec3(aL.x,aL.y,aL.w); vMix=aL.z/255.; vT=aT; vGlut=0.;
#ifdef INST
  if(uGelenk.w!=0.){ float a=uGelenk.w*smoothstep(0.,1.,(p.z-uGelenk.y)/uGelenk.z),c=cos(a),s=sin(a); vec2 d=p.yz-uGelenk.xy; p.yz=uGelenk.xy+vec2(c*d.x+s*d.y,c*d.y-s*d.x); n.yz=vec2(c*n.y+s*n.z,c*n.z-s*n.y); }
  p*=iS.xyz; n=normalize(n/max(iS.xyz,vec3(1e-3)));
  if(aL.w==7.){ vec3 a=abs(aN.xyz); vec2 m=a.x>.5?p.zy:a.y>.5?p.xz:p.xy; vU=m/2.6+fract(iP.xz*.37); }
  if(iS.w>=0.) vL.x=iS.w;
  p=dreh(iQ,p*iP.w)+iP.xyz; n=dreh(iQ,n); vT.rgb*=iT.rgb; vGlut=iT.a;
#endif
#ifdef HELD
  vec3 rm=vec3(0,.43,p.z>0.?1.95:-1.33); vec3 d=p-rm;
  if(abs(p.x)>.6 && dot(d.yz,d.yz)<.2025){ float c=cos(uRad),s=sin(uRad); d.yz=vec2(c*d.y-s*d.z,s*d.y+c*d.z); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);
    if(p.z>0.){ float cx=sign(p.x)*.9; float c2=cos(uLenk),s2=sin(uLenk); vec2 q=vec2(p.x-cx,d.z); q=vec2(c2*q.x+s2*q.y,-s2*q.x+c2*q.y); p.x=cx+q.x; d.z=q.y; n.xz=vec2(c2*n.x+s2*n.z,-s2*n.x+c2*n.z); } p.yz=rm.yz+d.yz; }
  p=(uM*vec4(p,1)).xyz; n=mat3(uM)*n;
#endif
#ifdef SCHERBE
  float t; if(uFront.w<.5) t=0.; else if(uFront.w<1.5) t=max(0.,(uFront.x-aM.w)/uFront.y); else if(uFront.w<2.5) t=max(0.,uFront.z-fract(aM.w)*.16); else t=max(0.,uFront.z-aM.w);
  vec3 m=(uM*vec4(aM.xyz,1)).xyz; p=(uM*vec4(p,1)).xyz; n=mat3(uM)*n;
  if(t>0.){
    vec3 z=zufall(aM.w*1.37+aM.x*.11+aM.y*.77); vec3 weg=m-uBruch.xyz; float w=max(length(weg),.5); weg/=w;
    vec3 ax=normalize(z+vec3(.01)); float dr=t*(3.+5.*abs(z.y))*(uFront.w>2.5?.3:1.);
    vec3 v=p-m; float c=cos(dr),s=sin(dr); v=v*c+cross(ax,v)*s+ax*dot(ax,v)*(1.-c); n=n*c+cross(ax,n)*s+ax*dot(ax,n)*(1.-c);
    if(uFront.w<1.5){ float e=t*t; m+=normalize(-aN.xyz+z*.55+vec3(0,.3,0))*uBruch.w*(t*.45+e*1.5); v*=max(0.,1.-t*.42); vGlut=exp(-t*4.5)*.42; }
    else if(uFront.w>2.5){ m+=z*vec3(1.6,.3,1.6)*t; m.y-=8.5*t*t; }
    else { m+=(weg*(.7+.6*abs(z.x))+z*.35+vec3(0,.45,0))*uBruch.w*t/(1.+t*.5); m.y-=9.*t*t; vGlut=exp(-t*2.4)*.9*uFront.y; v*=smoothstep(2.5,13.,distance(m,uAuge)); } // dicht vor der Kamera kleiner, damit die Strasse sichtbar bleibt
    p=m+v;
  }
#endif
#ifndef HELD
#ifdef INST
  if(iS.w>-1.5) // die Ladung fliegt mit dem Laster und biegt sich nicht mit dem Boden
#endif
  if(aL.w!=9.) biege(p,n);
#endif
  vW=p; vN=n; vec4 s4=uSVP*vec4(p,1); vS=s4.xyz*.5+.5; gl_Position=uVP*vec4(p,1);
}`;

  const FS_WELT = LICHT_GLSL + HIMMEL_GLSL + `
in vec3 vW,vN,vS; in vec2 vU; flat in vec3 vL; in float vMix; in vec4 vT; in float vGlut;
uniform sampler2DArray uT; uniform float uRelief,uFein; uniform float uSchneeD;
#ifdef HELD
uniform sampler2D uHeld; uniform float uRuss;
#endif
out vec4 aus;
float rn(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 ux=dFdx(vU),uy=dFdy(vU); vec3 dx=dFdx(vW),dy=dFdy(vW); // vor jeder Verzweigung, sonst sind sie dort auf manchen Karten null
  vec3 zumAuge=uAuge-vW; float dist=length(zumAuge); vec3 V=zumAuge/dist; vec3 N=normalize(vN); float art=vL.z;
#ifdef SCHERBE
  if(!gl_FrontFacing) N=-N;
#endif
  vec4 t; vec2 u=vU,uq=vU; float glut=0.; vec3 leucht=vec3(0);
  if(art==8.){ uq=vec2(u.x+sin(u.y*1.7+uZeit*.5)*.07,u.y+uZeit*.3); }
#ifdef HELD
  t=texture(uHeld,u);
#else
  if(art==3.){ vec2 w=vW.xz*.09; w+=vec2(uZeit*.02,-uZeit*.045); vec2 q=vec2(w.x*.31-w.y*.24,w.x*.24+w.y*.31); vec4 g=texture(uT,vec3(q*.37+uZeit*.004,vL.x)); w+=(g.rg-.5)*.35; q+=(g.gr-.5)*.12; vec4 a=texture(uT,vec3(w,vL.x)),b=texture(uT,vec3(q+.37,vL.x)); t=max(a*.72,b); t.rgb*=mix(.32,1.08,smoothstep(.16,.62,g.r)); }
  else if(art==8.){ t=textureGrad(uT,vec3(uq,vL.x),ux,uy); vec4 b=textureGrad(uT,vec3(u.yx*.47+vec2(uZeit*.11,.3),vL.x),ux,uy); t=mix(t,b,.4); }
  else t=textureGrad(uT,vec3(u,vL.x),ux,uy);
  if(vMix>.004){ vec4 b=textureGrad(uT,vec3(u,vL.y),ux,uy); float hu=dot(t.rgb,vec3(.333)); t=mix(t,b,smoothstep(.0,.3,vMix*1.3-.14-hu*.34*(1.-vMix))); }
  if(uFein>0. && art!=3. && art!=5. && (vL.x<8.5 || (vL.x>22.5 && vL.x<25.5))){ float k=smoothstep(22.,3.,dist)*uFein; if(k>.01){ float la=vMix>.5?vL.y:vL.x; float q=dot(textureGrad(uT,vec3(u*4.7+.31,la),ux*4.7,uy*4.7).rgb,vec3(.333)),m=dot(textureLod(uT,vec3(u,la),9.).rgb,vec3(.333)); t.rgb*=mix(1.,clamp(q/max(m,.05),.55,1.5),k*.55); } }
#endif
#ifdef LOCH
  if(t.a<.42) discard;
#endif
  vec3 alb=t.rgb*t.rgb*vT.rgb; float hh=dot(t.rgb,vec3(.333));
#ifdef HELD
  alb*=1.-uRuss*.9;
  if(uSchneeD>0.) alb=mix(alb,vec3(.86,.9,.97),smoothstep(.35,.75,N.y+rn(floor(vW.xz*18.))*.16-.08-(1.-uSchneeD)*.8)*min(1.,uSchneeD*1.6));
#endif
  if(art==1. && (vL.x==0.||vL.x==25.)){ float x=vU.x*6.,s=vU.y*6.; float ab=smoothstep(.30,.42,hh+.08)*(1.-vMix*.9);
    float r=smoothstep(.10,.07,abs(abs(x)-4.75))+smoothstep(.09,.06,abs(x))*step(fract(s/9.),.5); alb=mix(alb,vec3(.62,.6,.55),clamp(r,0.,1.)*ab*.8); }
  // Relief aus der Helligkeit der Textur
  float nah=smoothstep(70.,8.,dist)*uRelief;
  if(nah>.001 && art!=5. && art!=3.){
#ifdef HELD
    float h0=dot(textureGrad(uHeld,vU,ux,uy).rgb,vec3(.333)),hx=dot(textureGrad(uHeld,vU+ux,ux,uy).rgb,vec3(.333))-h0,hy=dot(textureGrad(uHeld,vU+uy,ux,uy).rgb,vec3(.333))-h0; hx*=.35; hy*=.35;
#else
    float la=vMix>.5?vL.y:vL.x; float h0=dot(textureGrad(uT,vec3(uq,la),ux,uy).rgb,vec3(.333)),hx=dot(textureGrad(uT,vec3(uq+ux,la),ux,uy).rgb,vec3(.333))-h0,hy=dot(textureGrad(uT,vec3(uq+uy,la),ux,uy).rgb,vec3(.333))-h0;
#endif
     hx=clamp(hx,-.12,.12); hy=clamp(hy,-.12,.12); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(hx*r1+hy*r2),m=abs(det)*N-nah*g; float ml=dot(m,m); if(ml>1e-18) N=m*inversesqrt(ml); } // ohne diese Probe wird aus einer Null ein schwarzer Punkt
  float ndl=max(dot(N,uSonne),0.); float sch=ndl>0.?schatten(vS,ndl):0.;
  vec3 licht=mix(uUntenF,uObenF,N.y*.5+.5)*(1.-uInnen*.86)+uSonneF*ndl*sch*(1.-uInnen)
#ifdef HELD
    *.62
#endif
    ;
  float schn=(vL.x==1.?1.:0.)*(1.-vMix)+(vL.y==1.?vMix:0.); licht+=uSonneF*schn*.10*(1.-uInnen);
  if(uInnen>0.){ float w; if(art==1.||art==2.) w=pow(.5+.5*cos(vU.x*0.+(art==1.?vU.y:vU.x)*6.*.7854),3.); else w=uLampe.x; licht+=uLampeF*uInnen*(.22+1.15*w)*(.45+.55*max(N.y*.5+.5,.3)); }
  if(vL.x==13.) licht+=vec3(.95,.8,.5)*mix(.75,.4,uNacht)*(1.-uInnen*.6); /* Käse leuchtet auch im Schatten goldgelb */
  vec3 pl=vec3(0); for(int i=0;i<4;i++){ if(uLP[i].w>0.){ vec3 l=uLP[i].xyz-vW; float d2=dot(l,l),r=uLP[i].w; float a=max(0.,1.-d2/(r*r)); pl+=uLF[i]*a*a*(.35+.65*max(dot(N,l/sqrt(d2+.01)),0.)); } } licht+=pl/(1.+.42*pl.r);
  if(uSW.w>0.){ vec3 l=vW-uSW.xyz; float d=length(l); l/=d; float k=smoothstep(.80,.97,dot(l,uSR)); licht+=vec3(1.,.82,.55)*uSW.w*k*(.25+.75*max(dot(N,-l),0.))*22./(12.+d*d*.06)*smoothstep(95.,30.,d); }
#ifndef HELD
  { vec2 d=vW.xz-uAO.xy; vec2 q=abs(vec2(d.x*uAO.w-d.y*uAO.z,d.x*uAO.z+d.y*uAO.w)); licht*=1.-.72*uAOs*smoothstep(1.45,.55,q.x)*smoothstep(3.4,2.3,q.y)*step(.5,N.y); }
#endif
  vec3 c=alb*licht;
  // Nässe: der Himmel spiegelt sich, die tiefe Sonne zieht einen Streifen
  float nass=uNass*(art==1.?1.:.28)*(1.-schn*.85);
#ifdef HELD
  nass=.5;
#endif
  if(nass>.02 && art!=3. && art!=5.){ vec3 Ng=normalize(mix(normalize(vN),N,.55)); vec3 R=reflect(-V,Ng); R.y=abs(R.y)+.02; float f=pow(1.-max(dot(Ng,V),0.),4.); float glatt=mix(.35,1.,smoothstep(.62,.28,hh));
    vec3 h=himmel(R,3.5); h=h*h*1.6; c+=h*(.05+f*.95)*nass*glatt*(1.-uInnen*.9); c+=uSonneF*pow(max(dot(R,uSonne),0.),28.)*nass*glatt*sch*.9*(1.-uInnen);
    if(uInnen>0.&&art==1.) c+=uLampeF*uInnen*f*glatt*pow(.5+.5*cos(vU.y*6.*.7854+dist*.2),2.)*.5; }
  if(art==3.){ float g=smoothstep(.16,.95,t.r); leucht=vec3(2.7,.42,.035)*g*g*(1.1+.3*sin(uZeit*1.7+vW.x*.12+vW.z*.09))+vec3(1.9,1.0,.22)*smoothstep(.52,.95,t.g); }
  if(art==4.){ float g=smoothstep(.70,.92,t.r)*smoothstep(.42,.6,t.g)*smoothstep(.08,.3,t.r-t.b); leucht=t.rgb*t.rgb*vec3(1.9,1.25,.6)*g*uNacht*1.6; }
  if(vL.x==15.){ float g=smoothstep(.72,.9,t.r)*smoothstep(.5,.7,t.g)*smoothstep(.1,.3,t.r-t.b); leucht=t.rgb*vec3(2.,1.4,.7)*g*uNacht; }
  if(vL.x==7.){ leucht+=vec3(1.6,.2,.03)*smoothstep(.10,.32,t.r-t.b)*uNacht; }
  if(vL.x==34.){ leucht+=vec3(2.6,.5,.05)*smoothstep(.12,.45,t.r-t.b)*(1.1+.4*sin(uZeit*3.+vW.x)); }
  if(art==8.){ float r=abs(vU.x*6.),k=smoothstep(3.6,6.1,r); vec2 z=floor(vU*vec2(26.,26.)+vec2(0.,uZeit*3.)); float f=rn(z); leucht=vec3(.10,.17,.42)*(.35+2.4*k*k)+vec3(1.,1.05,1.3)*step(.988,f)*(.5+.5*sin(uZeit*5.+f*900.))*smoothstep(90.,20.,dist); }
  if(art==10.){ float hi=max(t.r,max(t.g,t.b)),lo=min(t.r,min(t.g,t.b)); leucht=t.rgb*t.rgb*smoothstep(.12,.34,hi-lo)*smoothstep(.55,.85,hi)*(2.2+1.4*sin(uZeit*11.+vU.x*70.)); } // Lampen am Ufo
  if(art==11.) leucht=vec3(2.8,.62,.07)*smoothstep(.13,.5,t.r-t.b)*(1.15+.35*sin(uZeit*4.+vW.y)); // Glut in den Ritzen der Lavaschlange
  if(art==5.) leucht=vT.rgb*vT.a*9.;
  c+=leucht+vec3(2.6,.62,.1)*vGlut*(.1+1.5*hh*hh);
  vec3 aus3=ton(c);
  // Nebel in der Farbe des Himmels hinter dem Gelände
  float d=max(dist-4.,0.)*(vL.x==39.||vL.x==40.?.38:1.); /* Schaustücke bleiben klar */ float f=1.-exp(-pow(d*uNebel.x,1.35)); vec3 nd=normalize(vec3(-V.x,max(-V.y,.015)*.35+.02,-V.z)); vec3 nf=himmel(nd,5.)*uNebelT; nf+=vec3(1.,.72,.4)*uNebel.y*pow(max(dot(-V,uSonne),0.),6.); nf=mix(nf,uDicht.rgb,uDicht.a);
  f=clamp(f,0.,1.)*(1.-uInnen*.97); aus3=mix(aus3,nf,f);
  float bl=clamp(dot(leucht,vec3(.35))+vGlut*.5,0.,1.)*(1.-f*.6); aus=vec4(aus3,bl*.9+.04);
}`;

  const FS_SCHATTEN = "in vec2 vU; flat in vec3 vL; uniform sampler2DArray uT;\n#ifdef LOCH\nvoid main(){ if(texture(uT,vec3(vU,vL.x)).a<.42) discard; }\n#else\nvoid main(){}\n#endif\n";

  const VS_VOLL = "out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,.99999,1); }";
  const FS_HIMMEL = HIMMEL_GLSL + `
in vec2 vU; uniform vec3 uR,uO,uV; uniform vec2 uFeld; uniform float uInnen,uBlitz; uniform vec4 uDicht; out vec4 aus;
uniform sampler2D uH2; uniform vec4 uHim2; uniform float uHMix; /* voriger Himmel, der noch ausblendet */
uniform sampler2DArray uT; uniform vec4 uKugel; /* Richtung, halber Winkel */ uniform vec3 uKr,uKo,uKf; uniform vec2 uKl; /* Schicht, Helligkeit */
void main(){ vec2 p=(vU*2.-1.)*uFeld; vec3 d=normalize(uV+uR*p.x+uO*p.y); vec3 c=himmel(d,0.); c*=uHim.w;
  if(uHMix>0.){ float az=atan(d.x,d.z)-uHim2.x; az=mod(az+3.14159265,6.2831853)-3.14159265; float y=uHim2.z+atan(d.y,length(d.xz))/(uHim2.y*.25); vec3 e=textureLod(uH2,vec2(.5-az/uHim2.y,clamp(y,.02,.985)),0.).rgb; if(y<.16) e=mix(textureLod(uH2,vec2(.5-az/uHim2.y,.1),6.5).rgb,e,smoothstep(.0,.16,y)); c=mix(c,e*uHim2.w*(1.-smoothstep(.72,1.12,y)),uHMix); } c+=vec3(.75,.7,1.)*uBlitz*smoothstep(-.1,.5,d.y); float l=dot(c,vec3(.3,.55,.15)); float hell=smoothstep(.72,1.,l)*.75+smoothstep(.45,.9,c.r-c.b)*.35;
  if(uKugel.w>0.){ float z=dot(d,uKugel.xyz); vec2 q=vec2(dot(d,uKr),dot(d,uKo))/(max(z,.02)*tan(uKugel.w)); float r=length(q),kante=max(fwidth(r)*1.5,.004); vec3 m=texture(uT,vec3(q.x*.485+.5,.5-q.y*.485,uKl.x)).rgb*uKl.y; float k=z>.02?smoothstep(1.,1.-kante,r):0.; float hof=z>.02?exp(-max(r-1.,0.)*3.2):0.; c=mix(c+uKf*hof*(1.-k),m,k); hell=mix(hell,smoothstep(.35,1.,dot(m,vec3(.33)))*.5,k); }
  c=mix(c,uDicht.rgb,uDicht.a); aus=vec4(c*(1.-uInnen*.96),hell*(1.-uDicht.a)); }`;

  // Weiche Teilchen: Staub, Rauch, Schnee, Funken, Glut
  const VS_TEIL = `layout(location=0) in vec4 aO; layout(location=1) in vec4 aF; layout(location=2) in vec4 aX; /* Ort Grösse · Farbe Deckung · Zug x,y,z Art */
uniform mat4 uVP; uniform vec3 uRe,uOb,uAuge; out vec2 vU; out vec4 vF; flat out float vA; out float vN;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e; vF=aF; vA=aX.w; if(aX.w<.5) vF.a*=smoothstep(1.2,7.,distance(uAuge,aO.xyz)); if(aX.w<.5) vF.a*=mix(1.,.55,smoothstep(1.5,4.,aO.w)); vec3 p=aO.xyz; vN=fract(aO.x*3.7+aO.z*1.9);
  if(aX.w>.5){ vec3 z=aX.xyz; float l=length(z); vec3 ri=l>.001?z/l:uOb; vec3 q=normalize(cross(ri,uAuge-p)); p+=ri*e.y*(aO.w+l)+q*e.x*aO.w; }
  else p+=(uRe*e.x+uOb*e.y)*aO.w; gl_Position=uVP*vec4(p,1); }`;
  const FS_TEIL = `in vec2 vU; in vec4 vF; flat in float vA; in float vN; out vec4 aus; uniform vec3 uTon;
void main(){ float r=dot(vU,vU); if(r>1.) discard; if(vA>.5){ float a=(1.-r)*(1.-r)*vF.a; aus=vec4(vF.rgb*a*1.6,a*.6); }
  else { float a=1.-r; a*=a; float w=.75+.25*sin(vU.x*5.+vN*20.)*sin(vU.y*6.+vN*31.); a*=vF.a*w; aus=vec4(vF.rgb*uTon*a,a); } }`;

  // Effektfilme: 0 Feuerball, 1 Schneestoss, 2 Lavafontäne, 3 Lawine, 4 Feuerpilz,
  // 5 Funkenstern, 6 Rauchsäule (läuft im Kreis), 7 Druckwelle (flach am Boden), 8 Lichtblitz
  // 9 Druckwelle am Himmel, 10 Vulkanausbruch, 11 Planetenknall, 12–14 Feuerwerk (drei Arten
  // in den drei Farbkanälen, die Farbe kommt dazu), 15 Lichtkegel des Ufos
  const VS_FILM = `layout(location=0) in vec4 aO; layout(location=1) in vec4 aB; layout(location=2) in vec4 aF; /* Ort Grösse · Bild, Drehung, Art, Deckung · Farbe */
uniform mat4 uVP; uniform vec3 uRe,uOb; out vec2 vU; flat out vec4 vB; flat out vec4 vF;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e*.5+.5; vB=aB; vF=aF; float c=cos(aB.y),s=sin(aB.y); vec2 q=vec2(c*e.x-s*e.y,s*e.x+c*e.y); vec3 p=aO.xyz+(aB.z==7.?vec3(q.x,0.,q.y):aB.z==15.?normalize(vec3(uRe.x,0.,uRe.z))*e.x*.42+vec3(0.,e.y,0.):uRe*q.x+uOb*q.y)*aO.w; gl_Position=uVP*vec4(p,1); }`;
  const FS_FILM = `in vec2 vU; flat in vec4 vB; flat in vec4 vF; uniform sampler2D uA,uB,uC,uD,uE,uF,uG,uI,uJ; uniform float uZeit; out vec4 aus;
vec2 zelle(float i,float n){ float x=mod(i,n),y=floor(i/n); vec2 u=clamp(vec2(vU.x,1.-vU.y),.004,.996); return (vec2(x,y)+u)/n; }
vec3 feuer(vec3 a,float k){ float l=dot(a,vec3(.35,.52,.13)); a=mix(vec3(l),a,.9)*k; a=vec3(1.)-exp(-a*vec3(1.5,1.32,1.3)); float w=smoothstep(.62,.98,l); return mix(a,vec3(1.,.93,.74),w*.45); }
float rand2(){ vec2 e=smoothstep(vec2(0.),vec2(.1),vU)*smoothstep(vec2(1.),vec2(.9),vU); return e.x*e.y; }
vec3 zwei(sampler2D s,float b,float f){ return mix(texture(s,zelle(min(b,24.),5.)).rgb,texture(s,zelle(min(b+1.,24.),5.)).rgb,f); }
void main(){ float b=floor(vB.x),f=vB.x-b; vec4 c;
  if(vB.z<.5){ vec3 a=zwei(uA,b,f); float m=max(a.r,max(a.g,a.b)); float d=smoothstep(.03,.24,m); c=vec4(feuer(a,1.1+m*.35),d)*rand2(); }
  else if(vB.z<2.5){ vec2 o=vec2(vB.z<1.5?0.:.5,0.); vec3 a=mix(texture(uB,zelle(min(b,15.),4.)*vec2(.5,1)+o).rgb,texture(uB,zelle(min(b+1.,15.),4.)*vec2(.5,1)+o).rgb,f); float m=max(a.r,max(a.g,a.b)); if(vB.z<1.5) c=vec4(vec3(1.)*smoothstep(0.,.7,m),smoothstep(0.,.62,m)); else { float r=smoothstep(0.,.13,vU.y); c=vec4(feuer(a,1.25+m*.3),smoothstep(.05,.5,m)*.75)*r; } }
  else if(vB.z<3.5){ float g=mod(vB.x,26.); g=g<13.?g:26.-g; b=floor(g); vec4 a=mix(texture(uC,zelle(b,4.)),texture(uC,zelle(min(b+1.,13.),4.)),g-b); a.rgb=mix(vec3(dot(a.rgb,vec3(.33))),a.rgb,.42); a.rgb=mix(a.rgb,vec3(1.),.2); a.a*=smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x)*smoothstep(1.,.9,vU.y); c=vec4(a.rgb*a.a,a.a); }
  else if(vB.z<4.5){ vec3 a=zwei(uD,b,f); float m=max(a.r,max(a.g,a.b)); float d=smoothstep(.05,.34,m); float o=smoothstep(0.,.1,vU.x)*smoothstep(1.,.9,vU.x)*smoothstep(1.,.84,vU.y);
    /* im hinteren Teil wächst der Pilz oben aus dem Filmbild: dort rund auslaufen und in Fetzen zergehen lassen */
    float s=smoothstep(9.,14.,vB.x),t=smoothstep(14.,24.,vB.x),k=smoothstep(.6,1.,length(vec2((vU.x*2.-1.)*.85,max(0.,vU.y-.35)/.62)));
    c=vec4(feuer(a,1.1+m*.35),d*.96)*o*mix(1.,smoothstep(t*.22+k*.45,.25+t*.35+k*.6,m)*(1.-k*k),s); }
  else if(vB.z<5.5){ vec3 a=zwei(uE,b,f); float m=max(a.r,max(a.g,a.b)); c=vec4(feuer(a,1.4+m*.5),smoothstep(.12,.7,m)*.7); }
  else if(vB.z<6.5){ float g=mod(vB.x,16.); b=floor(g); vec3 a=mix(texture(uF,zelle(b,4.)).rgb,texture(uF,zelle(mod(b+1.,16.),4.)).rgb,g-b); float m=max(a.r,max(a.g,a.b)); float w=smoothstep(.02,.4,a.r-a.b); c=vec4(a*mix(.85,2.4,w),smoothstep(.04,.26,m)*.9); }
  else if(vB.z>14.5){ float h=1.-vU.y,x=(vU.x*2.-1.)/mix(.2,1.,h),r=abs(x); float a=smoothstep(1.,.72,r)*(.34+.5*smoothstep(.55,1.,r)+.4*exp(-r*r*7.)); a*=.72+.28*sin(h*34.-uZeit*13.); a*=smoothstep(0.,.05,vU.y)*smoothstep(1.,.96,vU.y)*mix(1.25,.5,h); c=vec4(vec3(1.)*a,a*.35); }
  else if(vB.z>11.5){ vec3 a=zwei(uJ,b,f); float m=vB.z<12.5?a.r:vB.z<13.5?a.g:a.b; c=vec4(vF.rgb*m*1.9+vec3(1.,.96,.85)*smoothstep(.5,1.,m)*.9,m*.35)*vB.w; c.rgb*=c.rgb*.35+.75; aus=c; return; }
  else if(vB.z>10.5){ vec3 a=zwei(uI,b,f); float m=max(a.r,max(a.g,a.b)); c=vec4(a*a*1.5+a*.55,smoothstep(.04,.5,m)*.7); }
  else if(vB.z>9.5){ vec3 a=zwei(uG,b,f); float m=max(a.r,max(a.g,a.b)),l=dot(a,vec3(.35,.5,.15)),w=smoothstep(.14,.5,a.r-a.b),x=abs(vU.x-.5); float rand=max(smoothstep(.2,.3,x),w*smoothstep(.1,.2,x)); float d=mix(smoothstep(.03,.14,m),smoothstep(.03,.6,m)*.8,rand)*smoothstep(0.,.05,vU.x)*smoothstep(1.,.95,vU.x);
    // der Fuss läuft in den Krater zusammen; der erste Blitz deckt nicht, sondern leuchtet
    d*=smoothstep(0.,.05,vU.y-max(x-.075,0.)*.62); float j=1.-smoothstep(1.,5.,vB.x); vec3 g=mix(a,vec3(l)*vec3(1.08,.9,.78),.8)*1.05; g=mix(g,vec3(1.5*a.r,.3*a.r+1.1*a.g*a.g,.05+.6*a.b*a.b),w*.95)*mix(mix(d,smoothstep(.02,.1,m)*smoothstep(0.,.05,vU.y-max(x-.075,0.)*.62),rand),1.,j); g=mix(g,a*vec3(1.35,1.05,.7),j*.8); float h=mix(1.,smoothstep(1.,.35,length(vec2(x*2.,vU.y*.8))),j); c=vec4(g*h,d*h*(1.-.85*j)); }
  else { vec2 q=vU*2.-1.; float r=length(q); if(vB.z<7.5||vB.z>8.5){ float a=smoothstep(.70,.93,r)*smoothstep(1.,.955,r); float i=smoothstep(.2,.9,r)*smoothstep(1.,.9,r)*.22; c=vec4(vec3(a+i),(a*.35+i*.5)); } else { float a=max(0.,1.-r); a=a*a*a; float st=max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x)); c=vec4(vec3(a*2.2+st*st*1.1),a*.5); } }
  c*=vB.w; c.rgb*=vF.rgb; aus=c; }`;

  const FS_HELLES = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; void main(){ vec3 s=vec3(0); for(int i=0;i<4;i++){ vec4 c=texture(uQ,vU+uE*(vec2(i&1,i>>1)*2.-1.)); s+=c.rgb*c.rgb*(c.a+smoothstep(.93,1.,min(c.r,min(c.g,c.b)))*.15); } aus=vec4(s*.25,1); }";
  const FS_WEICH = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; void main(){ vec3 s=texture(uQ,vU).rgb*.227; s+=(texture(uQ,vU+uE*1.385).rgb+texture(uQ,vU-uE*1.385).rgb)*.316; s+=(texture(uQ,vU+uE*3.231).rgb+texture(uQ,vU-uE*3.231).rgb)*.0703; aus=vec4(s,1); }";
  const FS_ENDE = `in vec2 vU; uniform sampler2D uQ,uB1,uB2; uniform vec4 uSog; /* Stärke, Mitte x, y, Farbsaum */ uniform vec4 uBlende; uniform vec3 uFarbe,uTief; uniform vec4 uGrad; /* Kontrast, Sättigung, Vignette, Körnung */ uniform float uZeit,uScharf; out vec4 aus;
void main(){ vec2 z=vU-uSog.yz; float r=length(z); vec2 st=z*uSog.x*smoothstep(.12,.85,r); vec3 c=vec3(0); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  int zahl=uScharf>0.?11:6; float zn=float(zahl); for(int i=0;i<zahl;i++){ float f=(float(i)+j)/zn; c+=texture(uQ,vU-st*f).rgb; } c/=zn;
  if(uScharf>0.){ vec2 e=1./vec2(textureSize(uQ,0)); vec3 a1=texture(uQ,vU+vec2(e.x,0)).rgb,a2=texture(uQ,vU-vec2(e.x,0)).rgb,a3=texture(uQ,vU+vec2(0,e.y)).rgb,a4=texture(uQ,vU-vec2(0,e.y)).rgb; vec3 lo=min(min(a1,a2),min(a3,a4)),hi=max(max(a1,a2),max(a3,a4)); float k=uScharf*smoothstep(.012,.0,length(st)); c=mix(c,clamp(c+(c-(a1+a2+a3+a4)*.25)*2.2,min(lo,c)-.02,max(hi,c)+.02),k); }
  if(uSog.w>.0002){ vec2 e=z*uSog.w; c.r=mix(c.r,texture(uQ,vU-st*.4+e).r,.8); c.b=mix(c.b,texture(uQ,vU-st*.4-e).b,.8); }
  vec3 b=texture(uB1,vU).rgb*.9+texture(uB2,vU).rgb*1.15; c=1.-(1.-c)*(1.-clamp(b*vec3(1.05,.95,.85),0.,1.));
  float l=dot(c,vec3(.3,.58,.12)); float bunt=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); c=mix(vec3(l),c,uGrad.y-.34*smoothstep(.5,1.,bunt)); c=mix(c,c*c*(3.-2.*c),uGrad.x); c=mix(uTief,uFarbe,c);
  c*=1.-uGrad.z*smoothstep(.35,1.05,r*1.15); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uZeit)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*uGrad.w; c=mix(c,uBlende.rgb,uBlende.a); aus=vec4(c,1); }`;

  function programm(vs, fs, defs = "") {
    const teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, KOPF + defs.split(" ").filter(Boolean).map((d) => `#define ${d}\n`).join("") + q); gl.compileShader(s); return s; };
    const p = gl.createProgram(), v = teil(gl.VERTEX_SHADER, vs), f = teil(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
    return { p, v, f, u: null, defs };
  }
  function fertig(P) { // erst beim ersten Gebrauch prüfen – so rechnet der Treiber die Programme nebeneinander
    aktuell = P; if (P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) throw new Error("Shader " + P.defs + ": " + (gl.getShaderInfoLog(P.v) || "") + (gl.getShaderInfoLog(P.f) || "") + gl.getProgramInfoLog(P.p));
    P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), name = a.name.replace("[0]", ""); P.u[name] = gl.getUniformLocation(P.p, a.name); }
    return P;
  }
  const PROG = {
    fest: programm(VS_WELT, FS_WELT), inst: programm(VS_WELT, FS_WELT, "INST"), loch: programm(VS_WELT, FS_WELT, "INST LOCH"), scherbe: programm(VS_WELT, FS_WELT, "SCHERBE"), held: programm(VS_WELT, FS_WELT, "HELD"),
    sInst: programm(VS_WELT, FS_SCHATTEN, "INST"), sLoch: programm(VS_WELT, FS_SCHATTEN, "INST LOCH"), sHeld: programm(VS_WELT, FS_SCHATTEN, "HELD"),
    himmel: programm(VS_VOLL, FS_HIMMEL), teil: programm(VS_TEIL, FS_TEIL), film: programm(VS_FILM, FS_FILM),
    helles: programm(VS_VOLL, FS_HELLES), weich: programm(VS_VOLL, FS_WEICH), ende: programm(VS_VOLL, FS_ENDE),
  };

  // --- Netze -----------------------------------------------------------------
  // Ein Punkt sind 32 Byte: Ort, Textur, Normale, Schichten (A, B, Mischung, Art), Farbe
  class Netz {
    constructor(scherben) { this.f = []; this.b = []; this.i = []; this.m = scherben ? [] : null; this.n = 0; }
    punkt(x, y, z, u, v, nx, ny, nz, la, lb = 0, mix = 0, art = 0, r = 1, g = 1, b = 1, a = 0) {
      this.f.push(x, y, z, u, v); this.b.push(Math.round(nx * 127) & 255, Math.round(ny * 127) & 255, Math.round(nz * 127) & 255, 0, la, lb, Math.round(kl(mix) * 255), art, Math.round(kl(r) * 255), Math.round(kl(g) * 255), Math.round(kl(b) * 255), Math.round(kl(a) * 255));
      return this.n++;
    }
    mitte(x, y, z, w) { for (let k = 0; k < 4; k++) this.m.push(x, y, z, w); }
    fertig() {
      const roh = new ArrayBuffer(this.n * 32), F = new Float32Array(roh), B = new Uint8Array(roh);
      for (let k = 0; k < this.n; k++) { for (let j = 0; j < 5; j++) F[k * 8 + j] = this.f[k * 5 + j]; for (let j = 0; j < 12; j++) B[k * 32 + 20 + j] = this.b[k * 12 + j]; }
      return netzAusRoh(roh, this.i, this.m);
    }
  }
  function netzAusRoh(roh, idx, mitten) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, roh, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 32, 20); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, false, 32, 24); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 32, 28);
    for (let k = 0; k < 5; k++) gl.enableVertexAttribArray(k);
    if (mitten) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mitten), gl.STATIC_DRAW); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(5); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); const I = idx instanceof Uint32Array ? idx : new Uint32Array(idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, zahl: I.length };
  }

  // --- Mehrfach gezeichnete Dinge (Instanzen) --------------------------------
  // Je Ding 16 Zahlen: Ort + Grösse, Drehung, Streckung + Schicht, Farbe + Glut
  let aktuell = null; // zuletzt benutztes Programm
  const DINGE = {}; const instPuffer = gl.createBuffer(); let instGross = 0, instDaten = new Float32Array(0);
  function ding(name, netz, { loch = false, schatten = true, max = 256 } = {}) { DINGE[name] = { ...netz, loch, schatten, max, n: 0, d: new Float32Array(max * 16), ab: 0 }; }
  // Dieselbe Form noch einmal für das, was Käse kostet: bekommt Randlicht und scheint durch Feuer und Rauch
  const gefahrDing = (name, wagen) => { DINGE[name + "!"] = { ...DINGE[name], gefahr: true, wagen, max: 24, n: 0, d: new Float32Array(24 * 16) }; };
  function stell(name, x, y, z, w, q, sx, sy, sz, lag, r, g, b, a) {
    const t = DINGE[name]; if (t.n >= t.max) return; const d = t.d, o = t.n++ * 16;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; d[o + 4] = q[0]; d[o + 5] = q[1]; d[o + 6] = q[2]; d[o + 7] = q[3]; d[o + 8] = sx; d[o + 9] = sy; d[o + 10] = sz; d[o + 11] = lag; d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = a;
  }
  function dingeHochladen() {
    let sum = 0; for (const k in DINGE) sum += DINGE[k].n; if (!sum) return;
    if (instDaten.length < sum * 16) instDaten = new Float32Array(Math.ceil(sum * 1.4) * 16);
    let o = 0; for (const k in DINGE) { const t = DINGE[k]; t.ab = o * 4; instDaten.set(t.d.subarray(0, t.n * 16), o); o += t.n * 16; }
    gl.bindBuffer(gl.ARRAY_BUFFER, instPuffer); if (instGross < instDaten.byteLength) { instGross = instDaten.byteLength; } gl.bufferData(gl.ARRAY_BUFFER, instGross, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, instDaten, 0, o);
  }
  function dingeZeichnen(nurSchatten, loch, gefahr = false, nurFels = false) {
    for (const k in DINGE) {
      const t = DINGE[k]; if (!t.n || t.loch !== loch || (nurSchatten ? !t.schatten : !!t.gefahr !== gefahr) || (nurFels && t.wagen)) continue;
      gl.bindVertexArray(t.vao); gl.bindBuffer(gl.ARRAY_BUFFER, instPuffer);
      for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(7 + a); gl.vertexAttribPointer(7 + a, 4, gl.FLOAT, false, 64, t.ab + a * 16); gl.vertexAttribDivisor(7 + a, 1); }
      const ge = t.gelenk && t.gelenk[3] && aktuell.u.uGelenk; if (ge) gl.uniform4fv(ge, t.gelenk);
      gl.drawElementsInstanced(gl.TRIANGLES, t.zahl, gl.UNSIGNED_INT, 0, t.n); if (ge) gl.uniform4f(ge, 0, 0, 1, 0); bild.ruf++; bild.dreiecke += (t.zahl / 3) * t.n;
    }
  }

  // --- Bildflächen -----------------------------------------------------------
  const bild = { b: 0, h: 0, stufe: 1, ruf: 0, dreiecke: 0, klein: false, gross: false };
  const ziel = {};
  function textur(b, h, form = gl.RGBA8) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, form, b, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
  function rahmenMit(t) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; }
  function ziele(b, h) {
    for (const k in ziel) { const z = ziel[k]; if (z.t) gl.deleteTexture(z.t); if (z.f) gl.deleteFramebuffer(z.f); if (z.r) z.r.forEach((r) => gl.deleteRenderbuffer(r)); delete ziel[k]; }
    const glatt = Math.min(bild.stufe < 0.62 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES));
    const rb = (form) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, glatt, form, b, h); return r; };
    const f = gl.createFramebuffer(), c = rb(gl.RGBA8), d = rb(gl.DEPTH_COMPONENT24); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); ziel.szene = { f, r: [c, d], b, h };
    const dazu = (n, x, y) => { x = Math.max(8, x | 0); y = Math.max(8, y | 0); const t = textur(x, y); ziel[n] = { t, f: rahmenMit(t), b: x, h: y }; };
    dazu("flach", b, h); dazu("h1", b / 4, h / 4); dazu("h1b", b / 4, h / 4); dazu("h2", b / 12, h / 12); dazu("h2b", b / 12, h / 12);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); bild.b = b; bild.h = h;
  }
  bild.klein = Math.max(screen.width, screen.height) < 1100; // Handy: kleinere Texturen, gleiches Bild
  // Grosser, scharfer Bildschirm am Rechner: die feinen Fassungen laden
  bild.gross = !bild.klein && matchMedia("(pointer: fine)").matches && Math.max(screen.width, screen.height) * (devicePixelRatio || 1) >= 2400 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 || frage.has("gross");
  const SG = bild.klein ? 1024 : 2048; const schattenT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, schattenT); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SG, SG);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const schattenF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, schattenF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, schattenT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  // --- Laden -----------------------------------------------------------------
  const TEX = {};
  let geladen = 0; const zuLaden = SCHICHTEN.length + 17;
  function schritt() { geladen++; $("balken").style.transform = `scaleX(${kl(geladen / zuLaden)})`; }
  async function holeBild(name) { const a = await fetch(ORT + name + ".webp" + STAND); if (!a.ok) throw new Error(name + ": " + a.status); const b = await createImageBitmap(await a.blob(), { premultiplyAlpha: "none" }); return b; }
  async function ladeSchichten() {
    const g = bild.klein ? 768 : 1024; const t = (TEX.schichten = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); const st = Math.floor(Math.log2(g)) + 1; gl.texStorage3D(gl.TEXTURE_2D_ARRAY, st, gl.RGBA8, g, g, SCHICHTEN.length);
    const lw = document.createElement("canvas"); lw.width = lw.height = g; const c = lw.getContext("2d", { willReadFrequently: false });
    await Promise.all(SCHICHTEN.map(async (n, i) => {
      const b = await holeBild("t-" + n); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      let q = b; if (b.width !== g) { c.clearRect(0, 0, g, g); c.imageSmoothingQuality = "high"; c.drawImage(b, 0, 0, g, g); q = lw; }
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, g, g, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); b.close(); schritt();
    }));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const an = gl.getExtension("EXT_texture_filter_anisotropic"); if (an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(bild.klein ? 4 : 16, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  async function ladeTextur(schluessel, name, { stufen = true, spiegel = false, um = false, klein = 1, fein = false } = {}) {
    let b = fein && bild.gross ? await holeBild(name + "-g").catch(() => holeBild(name)) : await holeBild(name); let q = b; const f = bild.klein ? klein : 1; const lw = Math.round(b.width * f), lh = Math.round(b.height * f);
    if (f !== 1 || um) { const c = document.createElement("canvas"); c.width = lw; c.height = lh; const x = c.getContext("2d"); if (um) { x.translate(0, lh); x.scale(1, -1); } x.drawImage(b, 0, 0, lw, lh); q = c; }
    const t = (TEX[schluessel] = gl.createTexture()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, q); if (stufen) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, spiegel ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    b.close(); schritt();
  }
  const MODELLE = {};
  async function ladeModelle() {
    const roh = await (await fetch(ORT + "modelle.bin" + STAND)).arrayBuffer(); const n = new DataView(roh).getUint32(0, true); const k = JSON.parse(new TextDecoder().decode(new Uint8Array(roh, 4, n))); const D = 4 + n;
    for (const name in k) {
      const m = k[name], P = new Int16Array(roh, D + m.p, m.v * 3), U = new Uint16Array(roh, D + m.u, m.v * 2), N = new Int8Array(roh, D + m.n, m.v * 4), I = new Uint16Array(roh, D + m.d, m.i);
      const a = new ArrayBuffer(m.v * 32), F = new Float32Array(a), B = new Uint8Array(a), g = m.gr / 32767, lag = L[m.lag ?? name] ?? 0, art = m.art || 0;
      for (let i = 0; i < m.v; i++) { F[i * 8] = P[i * 3] * g; F[i * 8 + 1] = P[i * 3 + 1] * g; F[i * 8 + 2] = P[i * 3 + 2] * g; F[i * 8 + 3] = U[i * 2] / 65535; F[i * 8 + 4] = U[i * 2 + 1] / 65535; const o = i * 32 + 20; B[o] = N[i * 4]; B[o + 1] = N[i * 4 + 1]; B[o + 2] = N[i * 4 + 2]; B[o + 4] = lag; B[o + 7] = art; B[o + 8] = B[o + 9] = B[o + 10] = 255; }
      MODELLE[name] = { ...netzAusRoh(a, Uint32Array.from(I)), mass: m.mass };
    }
    schritt();
  }

  // ---------------------------------------------------------------------------
  // 4  Die Welt bauen
  // ---------------------------------------------------------------------------
  // Quer zur Strasse liegt ein Profil aus Punkten [x, Höhe, Mischung, Helligkeit];
  // von Reihe zu Reihe (alle 4 m) werden daraus Streifen Gelände.
  const rs = (s, f, i) => berge(s * f, i * 9.7 + 0.3);
  const ab = (s, von, bis, rand = 6) => sm(von - rand, von + rand, s) * (1 - sm(bis - rand, bis + rand, s));
  const kanal = (s) => ab(s, 1336, 1524, 2);      // Lavafluss mitten in der Stadt
  const stadt = (s) => ab(s, STADT.von, STADT.bis, 4);
  const dorf = (s) => ab(s, DORF.von, DORF.bis, 10);
  const rinne = (s) => ab(s, LAWINE.von - 4, LAWINE.bis - 4, 14); // hier kommt die Lawine herunter
  const steil = (s) => 2.2 * (1 - rinne(s) * 0.7) + (1 - rinne(s)) * 14 * sm(0.42, 0.72, rausch(s * 0.017, 3.3) * 0.5 + 0.5) + 30 * sm(TUNNEL.von - 60, TUNNEL.von, s);

  function profil0(s) {
    const w = steil(s), n = (i, f) => rs(s, f, i);
    return [
      [-128, w + 68 + n(1, 0.02) * 30, 0.75, 1], [-92, w + 47 + n(2, 0.026) * 20, 0.62, 1], [-62, w + 28 + n(3, 0.03) * 13, 0.72, 1], [-40, w + 13 + n(4, 0.045) * 8, 0.85, 1], [-26, w + 4.5 + n(5, 0.07) * 4, 0.95, 1],
      [-16.5 + n(6, 0.1) * 2, w + n(6, 0.13) * 2.4, 0.3, 0.96], [-12.4 + n(7, 0.17) * 1.8, w * 0.52 + n(8, 0.19) * 1.6 + 0.4, 0.0, 0.78], [-9.3 + n(9, 0.21) * 0.8, 0.75 + n(9, 0.2) * 0.5, 0.3, 0.8], [-7.3, 0.2, 0.97, 0.95], [-5.6, 0.0, 0.7, 0.95],
      [5.6, 0.0, 0.7, 1], [6.9 + n(11, 0.3) * 0.25, 0.04, 0.95, 1], [7.7 + n(11, 0.2) * 0.4, -2.4 + n(11, 0.2) * 0.6, 0.5, 0.92], [10 + n(12, 0.17) * 1.2, -10.5 + n(12, 0.15) * 2.4, 0.2, 0.82], [19, -20 + n(13, 0.09) * 5, 0.45, 0.92], [36, -31 + n(14, 0.05) * 7, 0.7, 1], [62, -46 + n(15, 0.035) * 9, 0.8, 1], [104, -62 + n(16, 0.02) * 12, 0.85, 1], [170, -76, 0.9, 1],
    ];
  }
  const band0 = () => [L.fels, L.schnee, 0];

  function profil1(s) {
    const t = stadt(s), k = kanal(s), n = (i, f) => rs(s, f, i);
    return [
      [-150, mi(40 + n(1, 0.02) * 30, 30, t), 0, 0.8], [-96, mi(20 + n(2, 0.03) * 18, 17, t), 0, 0.8], [-60, mi(6 + n(3, 0.05) * 8, 9, t), 0, 0.9], [-36, mi(0.8 + n(4, 0.07) * 3, 4.5, t), 0, 0.9], [-28 + n(5, 0.09) * 3 * (1 - t), mi(-2.6, 1.4, t), 0, 0.9], [mi(-9.8 + n(6, 0.11) * 1.6, -12, t), mi(-2.6, 0.18, t), 0, 0.8], [mi(-6.9 + n(7, 0.3) * 0.4, -8.4, t), mi(-0.12, 0.17, t), 0, 0.95], [-5.6, 0.17 * t, 0, 1],
      [5.6, 0.17 * t, 0, 1], [mi(6.9 + n(8, 0.3) * 0.4, mi(7.4, 6.2, k), t), mi(-0.12, 0.17, t), 0, 0.95], [mi(8.9 + n(8, 0.13) * 1.4, mi(7.8, 6.5, k), t), mi(-4.8, mi(0.17, -3.2, k), t), 0, 0.8], [mi(54 + n(9, 0.04) * 8, 15.4, t), mi(-4.8, mi(0.17, -3.2, k), t), 0, 0.9], [mi(60, 15.9, t), mi(-2.5, 0.2, t), 0, 0.9], [mi(78, 31, t), mi(5 + n(10, 0.05) * 8, 1.4, t), 0, 0.85], [112, mi(18 + n(11, 0.03) * 16, 10, t), 0, 0.8], [165, mi(34 + n(12, 0.02) * 20, 26, t), 0, 0.8],
    ];
  }
  function band1(i, s) {
    const t = stadt(s) > 0.5, k = kanal(s) > 0.5;
    if (i === 4) return t ? [L.basalt, L.pflaster, 0] : [L.lava, L.lava, ART.LAVA];
    if (i === 10) return !t || k ? [L.lava, L.lava, ART.LAVA] : [L.pflaster, L.basalt, 0];
    if ((i === 9 || i === 11) && k) return [L.mauer, L.basalt, 0];
    if (i >= 5 && i <= 9 && t) return [L.pflaster, L.basalt, 0];
    return [L.basalt, L.basalt, 0];
  }

  const hang = (s) => ab(s, 2884, MOND.rampe - 6, 9); // im Wald geht es rechts den Hang hinunter
  function profil2(s) {
    const t = dorf(s), n = (i, f) => rs(s, f, i + 40), c = sm(5, 26, Math.abs(s - ZUG.gleis)), wald = 1 - t, hg = hang(s);
    return [
      [-150, (48 + n(1, 0.02) * 26) * c, 0.8, 0.95], [-104, (31 + n(2, 0.03) * 16) * c, 0.75, 0.95], [-66, (16 + n(3, 0.045) * 9) * c, 0.85, 0.95], [-38, (6.5 + n(4, 0.07) * 4) * c, 0.95, 1], [-24, mi(2.8 + n(5, 0.09) * 1.8, 1.4, t) * c, 1, 1], [-14, mi(1.3 + n(6, 0.12), 0.2, t) * c, 1, 1], [-8.4, mi(0.75 + n(7, 0.2) * 0.4, 0.17, t) * c, mi(1, 0.62, t), 0.95], [-5.6, mi(0.12, 0.17, t) * c, mi(1, 0.25, t), 0.9],
      [5.6, mi(mi(0.12, 0.17, t) * c, 0.02, hg), mi(1, 0.25, t), 0.9], [mi(8.4, 7 + n(8, 0.3) * 0.3, hg), mi(mi(0.7 + n(8, 0.2) * 0.4, 0.17, t) * c, -0.2, hg), mi(1, 0.62, t), 0.95], [mi(14, 9.2 + n(9, 0.2), hg), mi(mi(1 + n(9, 0.12), 0.2, t) * c, -7 + n(9, 0.12) * 1.6, hg), mi(1, 0.45, hg), 1], [mi(24, 18, hg), mi(mi(0.6 + n(10, 0.09) * 2, 1, t) * c, -14 + n(10, 0.09) * 3, hg), 1, 1], [38, mi((-1 * wald + n(11, 0.07) * 4) * c, -21 + n(11, 0.07) * 4, hg), 0.95, 1], [66, mi((4 * t - 6 * wald + n(12, 0.045) * 8) * c, -28 + n(12, 0.045) * 8, hg), 0.85, 0.95], [104, mi((14 + n(13, 0.03) * 14) * c, -22 + n(13, 0.03) * 14, hg), 0.75, 0.95], [150, mi((30 + n(14, 0.02) * 22) * c, -4, hg), 0.8, 0.95],
    ];
  }
  function band2(i, s) { const t = dorf(s) > 0.5; if (t && i >= 5 && i <= 9) return [L.pflaster, L.schnee, 0]; return [L.fels, L.schnee, 0]; }

  // Käsemond: flache Hügel mit Kratern, dazwischen Schluchten aus Emmentaler und
  // ein Grat, auf dem es links und rechts hinuntergeht
  const MONDVON = 3084, grat = (s) => ab(s, 3782, 3890, 9);
  const KRATERLOCH = (() => { const w = wuerfel(41), l = []; for (let s = MONDVON; s < ALL.luecke; s += 17) { const x = (w() < 0.5 ? -1 : 1) * w.von(17, 95), r = Math.min(w.von(6, 22), Math.abs(x) - 9); l.push({ s: s + w() * 12, x, r, t: r * w.von(0.22, 0.34) }); } return l; })();
  const wandL = (s) => ab(s, 3505, 3578, 10) + ab(s, 3714, 3764, 8), wandR = (s) => ab(s, 3446, 3500, 10) + ab(s, 3536, 3592, 8) + ab(s, 3712, 3764, 8);
  function profil3(s) {
    const n = (i, f) => rs(s, f, i + 80), l = wandL(s), r = wandR(s);
    const p = [
      [-150, 20 + n(1, 0.02) * 18, 0, 1], [-112, 11 + n(2, 0.03) * 10, 0, 1], [-84, 6 + n(3, 0.04) * 7 + 12 * l, 0, 1], [-62, 4 + n(4, 0.05) * 5 + 13 * l, 0, 1], [-44, 2.4 + n(5, 0.06) * 3.6 + 13 * l, 0, 1], [-31, 1.6 + n(6, 0.07) * 2.6 + 12.5 * l, 0, 1], [-21 + n(7, 0.13) * 2 * l, 1 + n(7, 0.09) * 1.6 + (11 + n(8, 0.15) * 3) * l, 0, 1], [-14.5 + n(9, 0.2) * 1.6 * l, 0.5 + n(9, 0.12) * 0.8 + (7 + n(8, 0.2) * 2.4) * l, l * 0.6, 1], [-9.8 - n(10, 0.25) * 0.7 * l, 0.12 + n(10, 0.2) * 0.25 + 0.5 * l, l, 0.96], [-7.4, 0.02, 0, 0.97], [-5.6, 0, 0, 0.95],
      [5.6, 0, 0, 0.95], [7.4, 0.02, 0, 0.97], [9.8 + n(11, 0.25) * 0.7 * r, 0.12 + n(11, 0.2) * 0.25 + 0.5 * r, r, 0.96], [14.5 + n(12, 0.2) * 1.6 * r, 0.5 + n(12, 0.12) * 0.8 + (7 + n(13, 0.2) * 2.4) * r, r * 0.6, 1], [21 + n(14, 0.13) * 2 * r, 0.6 + n(14, 0.09) * 1.6 + (11 + n(13, 0.15) * 3) * r, 0, 1], [31, 0.6 + n(15, 0.07) * 2.6 + 12.5 * r, 0, 1], [44, 0.8 + n(16, 0.06) * 3.6 + 13 * r, 0, 1], [62, 2 + n(17, 0.05) * 5 + 13 * r, 0, 1], [84, 4 + n(18, 0.04) * 7 + 12 * r, 0, 1], [112, 9 + n(19, 0.03) * 10, 0, 1], [150, 18 + n(20, 0.02) * 18, 0, 1],
    ];
    const g = grat(s); if (g > 0) for (const q of p) { const a = Math.abs(q[0]); if (a > 7) q[1] = mi(q[1], hoeheIn(GRATFORM, a) + n(Math.round(q[0]) % 9, 0.11) * kl(a * 0.12, 0, 2.4), g); }
    for (const k of KRATERLOCH) { if (Math.abs(k.s - s) > k.r * 1.5) continue; for (const q of p) { const e = Math.hypot(k.s - s, k.x - q[0]) / k.r; if (e < 1.5 && Math.abs(q[0]) > 8) { q[1] += (e < 1 ? -k.t * (1 - e * e) : 0) + k.t * 0.3 * Math.exp(-Math.pow((e - 1.02) / 0.2, 2)); q[3] = Math.min(q[3], e < 0.95 ? 0.86 : 1); } } }
    return p;
  }
  const GRATFORM = [[7, -0.1], [7.4, -0.3], [9.8, -6.5], [14.5, -12], [21, -16], [31, -19], [44, -21], [62, -21], [84, -19], [112, -15], [150, -6]];
  const band3 = (i, s) => (grat(s) > 0.4 && (i === 7 || i === 8 || i === 12 || i === 13) ? [L.emmentaler, L.mond, 0] : [L.mond, L.emmentaler, 0]);

  const kluft = (p, tief) => (s) => p(s).map(([x, h, m, d], i) => [x, Math.min(h, tief + rs(s, 0.12, i + 60) * 2.5 + Math.abs(x) * 0.05), m, d]);
  const GEL = [
    { p: profil0, b: band0, li: 9, re: 10, von: 0, bis: TUNNEL.von, wand: "fels", wandSchnee: 0.35, teile: [] },
    { p: profil1, b: band1, li: 7, re: 8, von: 954, bis: 2344, wand: "basalt", wandSchnee: 0, teile: [] },
    { p: profil2, b: band2, li: 7, re: 8, von: SPRUNG.luecke, bis: 3400, wand: "fels", wandSchnee: 0.35, teile: [] },
    { p: profil3, b: band3, li: 10, re: 11, von: MONDVON, bis: ALL.luecke + 36, wand: "emmentaler", wandSchnee: 0, teile: [] },
    { p: () => [[-6.2, 0, 0, 1], [6.2, 0, 0, 1]], b: null, li: 0, re: 1, von: ALL.ende, bis: HEIM.luecke, teile: [] },
  ];
  // Gelände einer Welt: Stücke mit Strasse, dazwischen die Schluchten der Sprünge
  function abschnitte(w) {
    const G = GEL[w], r = []; let a = G.von; if (w === 3) r.push([a, (a = MOND.ende), G.p, false, true]); // Mondboden ohne Strasse: hier fliegt der Laster darüber
    for (const j of SPRUENGE) { if (!j.tief || j.tief[w] === undefined) continue; const [von, bis] = j.weit || [j.luecke, j.ende]; if (von > a) r.push([a, von, G.p, true]); const e = Math.min(bis, G.bis); r.push([Math.max(a, von), e, kluft(G.p, j.tief[w]), false]); a = e; }
    if (a < G.bis - 1) r.push([a, G.bis, G.p, true]);
    if (w === 1) for (let i = r.length - 1; i >= 0; i--) { const [von, bis, p, str] = r[i]; if (str && von < LOCHZONE[0] && bis > LOCHZONE[1]) r.splice(i, 1, [von, LOCHZONE[0], p, true], [...LOCHZONE, p, true], [LOCHZONE[1], bis, p, true]); } // damit die Löcher genau auf eine Reihe fallen
    return r;
  }
  // Querlage innen in engen Kurven nicht über den Mittelpunkt hinausziehen
  const quer = (r, x) => { const q = r.k * x; return q > 0.45 ? (0.45 + 0.32 * (1 - Math.exp(-(q - 0.45) / 0.32))) / r.k : x; };
  const hoeheIn = (p, x) => { for (let i = 0; i < p.length - 1; i++) if (x <= p[i + 1][0]) return mi(p[i][1], p[i + 1][1], kl((x - p[i][0]) / (p[i + 1][0] - p[i][0] || 1))); return p[p.length - 1][1]; };
  const LAVA_TIEF = -3.4; // Lava unter der weggebrochenen Strasse
  // Höhe des Bodens neben der Strasse, über der Strassenhöhe gerechnet
  function boden(w, s, x) {
    if (w === 4) return Math.abs(x) <= 6.2 && !lueckeBei(4, s) ? 0 : -400;
    if (w === 1 && Math.abs(x) < 9 && lochBei(s, x)) return LAVA_TIEF;
    if (Math.abs(x) <= 5.6) { const j = lueckeBei(w, s); return j ? j.tief[w] : 0; }
    let p = GEL[w].p(s); if (w === 0 && s > BRUECKE.weit[0] && s < BRUECKE.weit[1]) p = kluft(profil0, BRUECKE.tief[0])(s); for (let i = 0; i < p.length - 1; i++) if (x >= p[i][0] && x <= p[i + 1][0]) return mi(p[i][1], p[i + 1][1], (x - p[i][0]) / (p[i + 1][0] - p[i][0] || 1));
    return p[x < 0 ? 0 : p.length - 1][1];
  }
  const lueckeBei = (w, s) => { for (const j of SPRUENGE) if (j.tief && j.tief[w] !== undefined && s > j.luecke && s < j.ende) return j; return null; };
  const inLuecke = (w, s) => lueckeBei(w, s) !== null;

  function eck(N, a, b, c, d, ua, ub, uc, ud, la, lb = 0, art = 0, farbe = [1, 1, 1], leucht = 0, mix = 0) {
    const n = norm(kreuz([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]])), o = N.n;
    for (const [p, u] of [[a, ua], [b, ub], [c, uc], [d, ud]]) N.punkt(p[0], p[1], p[2], u[0], u[1], n[0], n[1], n[2], la, lb, mix, art, farbe[0], farbe[1], farbe[2], leucht);
    N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return o;
  }

  function gelaendeStueck(N, w, s0, s1, profil, strasse) {
    const G = GEL[w], st = 4, reihen = []; const zahl = Math.round((s1 - s0) / st);
    for (let r = -1; r <= zahl + 1; r++) {
      const s = s0 + ((s1 - s0) * r) / zahl, f = rahmen(s, {}), p = profil(kl(s, s0, s1)); let l = 0; const z = [];
      for (let i = 0; i < p.length; i++) { const x = quer(f, p[i][0]); if (i) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); z.push([f.x + f.rx * x, f.y + (x === p[i][0] ? p[i][1] : hoeheIn(p, x)), f.z + f.rz * x, l / 7, s / 7, p[i][2], p[i][3]]); }
      reihen.push(z);
    }
    const nor = (r, i) => { const a = reihen[r][Math.max(0, i - 1)], b = reihen[r][Math.min(reihen[r].length - 1, i + 1)], c = reihen[r - 1][i], d = reihen[r + 1][i]; const n = norm(kreuz([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])); return n[1] < 0 ? [-n[0], -n[1], -n[2]] : n; };
    for (let r = 1; r <= zahl; r++) {
      const sm2 = s0 + ((s1 - s0) * (r - 0.5)) / zahl;
      for (let i = 0; i < reihen[r].length - 1; i++) {
        if (i === G.li && strasse) continue; if (w === 1 && strasse && Math.abs(i - G.li) === 1 && lochBei(sm2, (i - G.li) * 6)) continue;
        const [la, lb, art] = G.b(i, sm2), o = N.n;
        for (const [rr, ii] of [[r, i], [r, i + 1], [r + 1, i + 1], [r + 1, i]]) {
          const q = reihen[rr][ii], n = nor(rr, ii); const fl = streu(Math.round(q[0] * 3), Math.round(q[2] * 3)) * 0.24 - 0.12;
          N.punkt(q[0], q[1], q[2], q[3], q[4], n[0], n[1], n[2], la, lb, q[5] ? kl(q[5] + fl) : 0, art, q[6], q[6], q[6]);
        }
        N.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
  }
  // Fahrbahn: eigene Spalten, damit Schneereste und Nässe sich verteilen
  function fahrbahn(N, w, s0, s1) {
    const X = w === 1 ? [-5.6, -4.2, -1.8, -0.25, 0.25, 1.8, 4.2, 5.6] : [-5.6, -4.2, -1.8, 0, 1.8, 4.2, 5.6], st = 4, zahl = Math.max(1, Math.round((s1 - s0) / st)); let vor = null;
    for (let r = 0; r <= zahl; r++) {
      const s = s0 + ((s1 - s0) * r) / zahl, f = rahmen(s, {}); const t = w === 1 ? stadt(s) : 0; const reihe = [];
      for (const x of X) {
        let mix; const rand = sm(3.6, 5.6, Math.abs(x));
        if (w === 0) mix = Math.max(rand * 0.62 + sm(0.2, 0.75, rausch(s * 0.05, x * 0.3)) * 0.34, ab(s, LAWINE.von + 4, LAWINE.bis + 4, 14) * (0.9 + rausch(s * 0.2, x) * 0.1));
        else if (w === 1) mix = t;
        else if (w === 3) mix = rand * 0.55 + sm(0.35, 0.9, rausch(s * 0.07, x * 0.4 + 5)) * 0.35;
        else mix = rand * (0.8 - dorf(s) * 0.45) + sm(0.1, 0.8, rausch(s * 0.06, x * 0.35 + 9)) * (0.42 - dorf(s) * 0.2);
        const ny = norm([-f.fx * f.g, 1, -f.fz * f.g]);
        reihe.push(N.punkt(f.x + f.rx * x, f.y, f.z + f.rz * x, x / 6, s / 6, ny[0], ny[1], ny[2], w === 3 ? L.rinde : L.asphalt, w === 1 ? L.pflaster : w === 3 ? L.mond : L.schnee, mix, ART.STRASSE, 0.8, 0.8, 0.85));
      }
      if (w > 0 && w < 3 && r < zahl) for (const x of [-5.6, 5.6]) { const s2 = s0 + ((s1 - s0) * (r + 1)) / zahl; if ((w === 1 && lochBei((s + s2) / 2, x)) || (w === 2 && x > 0 && hang(s) > 0.3)) continue; eck(N, ort(s, x, -0.05), ort(s2, x, -0.05), ort(s2, x, 0.2), ort(s, x, 0.2), [s / 3, 0], [s2 / 3, 0], [s2 / 3, 0.08], [s / 3, 0.08], w === 1 ? L.mauer : dorf(s) > 0.5 ? L.mauer : L.schnee, 0, 0, w === 1 ? [0.55, 0.5, 0.5] : [0.8, 0.85, 0.9]); }
      if (vor) for (let i = 0; i < X.length - 1; i++) if (!(w === 1 && lochBei(s - 2, (X[i] + X[i + 1]) / 2))) N.i.push(vor[i], vor[i + 1], reihe[i + 1], vor[i], reihe[i + 1], reihe[i]);
      vor = reihe;
    }
  }
  // Zerklüftete Felswand quer zur Strasse, vom Rand bis auf den Grund der Schlucht.
  // dir: Richtung, in die sie schaut (+1 = weiter vorn auf der Strecke)
  function klippe(N, s, pa, pb, lag, schnee, dir) {
    const f = rahmen(s, {}), a = pa(s), b = pb(s), nx = 72, ny = 9, X0 = a[0][0], X1 = a[a.length - 1][0], P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const u = (i / nx) * 2 - 1, x = kl(u * 40 + Math.sign(u) * Math.pow(Math.abs(u), 3) * 130, X0, X1), oben = hoeheIn(a, x), unten = Math.min(oben, hoeheIn(b, x)) - 2, v = j / ny, h = mi(oben, unten, v), tief = oben - unten, w = kl(tief / 9) * sm(0, 0.16, v);
      const vor = w * (1.2 + berge(x * 0.07 + s, h * 0.08) * 5.5 + berge(x * 0.21 + 3, h * 0.23 + s) * 2.6 + v * v * 4); P.push([f.x + f.rx * x + f.fx * dir * vor, f.y + h, f.z + f.rz * x + f.fz * dir * vor, x, h, kl(schnee * (0.9 - v * 0.5) + berge(x * 0.13 + 9, h * 0.16) * schnee * 1.4)]);
    }
    const g = (i, j) => P[kl(j, 0, ny) * (nx + 1) + kl(i, 0, nx)], n = (i, j) => { const p = g(i - 1, j), q = g(i + 1, j), r = g(i, j - 1), t = g(i, j + 1), m = norm(kreuz([t[0] - r[0], t[1] - r[1], t[2] - r[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]])); return (m[0] * f.fx + m[2] * f.fz) * dir < 0 ? m.map((v) => -v) : m; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; if (Math.abs(g(i, 0)[1] - g(i, ny)[1]) < 2.2 && Math.abs(g(i + 1, 0)[1] - g(i + 1, ny)[1]) < 2.2) continue; const o = N.n; for (const [q, r] of e) { const p = g(q, r), m = n(q, r); N.punkt(p[0], p[1], p[2], p[3] / 7, -p[4] / 7, m[0], m[1], m[2], lag, L.schnee, p[5], 0, 0.9, 0.9, 0.9); } N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  }
  // Schanze aus Holzbohlen über die ganze Breite
  const schanzenHoehe = (t, h) => h * Math.pow(kl(t), 1.45);
  function schanze(N, s0, s1, b, h, milch = false) {
    const lag = milch ? L.milch : L.holz, art = milch ? ART.MILCH : 0;
    const n = 8, g = (s, x, y) => ort(s, x, y, [0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const a = i / n, e = (i + 1) / n, sa = mi(s0, s1, a), se = mi(s0, s1, e), ha = schanzenHoehe(a, h) + 0.03, he = schanzenHoehe(e, h) + 0.03, hell = 0.72 + streu(i, 5) * 0.28;
      eck(N, g(sa, -b, ha), g(sa, b, ha), g(se, b, he), g(se, -b, he), [0, a * 3], [b / 1.5, a * 3], [b / 1.5, e * 3], [0, e * 3], lag, 0, art, milch ? [0.95, 0.97, 1] : [hell, hell * 0.95, hell * 0.9]);
      for (const x of [-b, b]) eck(N, g(sa, x, 0), g(se, x, 0), g(se, x, he), g(sa, x, ha), [a * 4, 0], [e * 4, 0], [e * 4, he / 2.5], [a * 4, ha / 2.5], lag, 0, art, milch ? [0.8, 0.86, 1] : [0.5, 0.45, 0.4]);
    }
    eck(N, g(s1, -b, 0), g(s1, b, 0), g(s1, b, h), g(s1, -b, h), [0, 0], [b, 0], [b, 1], [0, 1], lag, 0, art, milch ? [0.7, 0.78, 1] : [0.45, 0.4, 0.36]);
    // rot-weisse Kante: von weitem als Absprung zu sehen
    for (let i = 0; i < 12; i++) { const x0 = -b + (2 * b * i) / 12, x1 = x0 + (2 * b) / 12, r = i % 2; eck(N, g(s1 - 0.7, x0, schanzenHoehe(1 - 0.7 / (s1 - s0), h) + 0.06), g(s1 - 0.7, x1, schanzenHoehe(1 - 0.7 / (s1 - s0), h) + 0.06), g(s1, x1, h + 0.07), g(s1, x0, h + 0.07), [0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3], L.schnee, 0, ART.LEUCHTE, r ? [0.9, 0.05, 0.03] : [0.9, 0.85, 0.75], r ? 0.22 : 0.1); }
  }

  // --- Einzelne Dinge --------------------------------------------------------
  function drehkoerper(profil, seg, uv, lag, art = 0, farbe) {
    const N = new Netz(), k = [];
    for (let j = 0; j < profil.length; j++) {
      const [r, y] = profil[j], a = profil[Math.max(0, j - 1)], b = profil[Math.min(profil.length - 1, j + 1)]; const nr = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nr, ny) || 1, ring = [];
      for (let i = 0; i <= seg; i++) { const w = (i / seg) * TAU, c = Math.cos(w), s = Math.sin(w), u = uv(i / seg, j / (profil.length - 1), c, s, r, y), f = farbe ? farbe(j) : [1, 1, 1]; ring.push(N.punkt(c * r, y, s * r, u[0], u[1], (c * nr) / l, ny / l, (s * nr) / l, lag, 0, 0, art, f[0], f[1], f[2], 0)); }
      k.push(ring);
    }
    for (let j = 0; j < k.length - 1; j++) for (let i = 0; i < seg; i++) N.i.push(k[j][i], k[j + 1][i], k[j + 1][i + 1], k[j][i], k[j + 1][i + 1], k[j][i + 1]);
    return N;
  }
  function kasten(N, x0, x1, y0, y1, z0, z1, lag, art = ART.METER, f = [1, 1, 1], leucht = 0) {
    const u = [[0, 1], [1, 1], [1, 0], [0, 0]]; const s = (a, b, c, d) => eck(N, a, b, c, d, u[0], u[1], u[2], u[3], lag, 0, art, f, leucht);
    s([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); s([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    s([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); s([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    s([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); s([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  function dingeBauen() {
    let N = new Netz(); kasten(N, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, L.holz); ding("quader", N.fertig(), { max: 700 });
    // Stein: verbeulte Kugel
    {
      N = new Netz(); const t = (1 + Math.sqrt(5)) / 2; let P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
      let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      for (let k = 0; k < 2; k++) { const M = new Map(), mitte = (a, b) => { const s = a < b ? a + "," + b : b + "," + a; if (!M.has(s)) { P.push(norm([P[a][0] + P[b][0], P[a][1] + P[b][1], P[a][2] + P[b][2]])); M.set(s, P.length - 1); } return M.get(s); }; F = F.flatMap(([a, b, c]) => { const x = mitte(a, b), y = mitte(b, c), z = mitte(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
      const Q = P.map((p) => { let r = 0.5 * (0.86 + 0.3 * berge(p[0] * 1.7 + 4, p[1] * 1.7 + p[2] * 2.3)); const c = 0.42; return p.map((v) => { const w = v * r; return Math.abs(w) > c ? Math.sign(w) * (c + (Math.abs(w) - c) * 0.35) : w; }); });
      for (const [a, b, c] of F) { const n = norm(kreuz([Q[b][0] - Q[a][0], Q[b][1] - Q[a][1], Q[b][2] - Q[a][2]], [Q[c][0] - Q[a][0], Q[c][1] - Q[a][1], Q[c][2] - Q[a][2]])), m = n.map(Math.abs), o = N.n; for (const i of [a, b, c]) { const p = Q[i], g = norm([p[0] * 2 + n[0], p[1] * 2 + n[1], p[2] * 2 + n[2]]), u = m[0] > m[1] && m[0] > m[2] ? [p[2], p[1]] : m[1] > m[2] ? [p[0], p[2]] : [p[0], p[1]]; N.punkt(p[0], p[1], p[2], u[0] * 0.8 + 0.4, u[1] * 0.8 + 0.4, g[0], g[1], g[2], L.fels, 0, 0, 0); } N.i.push(o, o + 1, o + 2); }
      ding("stein", N.fertig(), { max: 420 });
    }
    const kr = (r, c, s) => [0.5 + c * r, 0.5 + s * r];
    N = drehkoerper([[0.001, 0.5], [0.4, 0.5], [0.47, 0.44], [0.5, 0.3], [0.5, -0.3], [0.47, -0.44], [0.4, -0.5], [0.001, -0.5]], 22, (a, j, c, s, r, y) => (j > 0.29 && j < 0.71 ? [0.3 + 0.4 * Math.abs(((a * 6) % 2) - 1), 0.42 + y * 0.16] : kr(Math.min(0.445, r * 0.87), c, s)), L.kaese); ding("kaese", N.fertig(), { max: 60 });
    N = drehkoerper([[0.001, 1], [0.27, 1], [0.29, 0.98], [0.29, 0.68], [0.31, 0.66], [0.29, 0.64], [0.29, 0.36], [0.31, 0.34], [0.29, 0.32], [0.29, 0], [0.001, 0]], 16, (a, j, c, s, r, y) => [a * 2, y], L.schnee, 0, (j) => (j >= 4 && j <= 5) || (j >= 7 && j <= 8) ? [0.35, 0.02, 0.01] : j < 2 ? [0.5, 0.06, 0.03] : [0.72, 0.05, 0.02]); ding("fass", N.fertig(), { max: 60 });
    N = drehkoerper([[0.5, 0], [0.5, 1], [0.001, 1]], 8, (a, j, c, s, r, y) => [a, y], L.holz); ding("pfahl", N.fertig(), { max: 160 });
    N = new Netz(); for (let k = 0; k < 3; k++) { const w = (k * Math.PI) / 3, c = Math.cos(w) * 0.5, s = Math.sin(w) * 0.5, o = N.n; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) N.punkt(x * c, y, x * s, x * 0.5 + 0.5, 1 - y * 0.985 - 0.006, 0, 0.75, 0.66 * (k - 1) || 0.4, L.tanne, 0, 0, 0); N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } ding("tanne", N.fertig(), { loch: true, max: 420 });
    // kleine Schanze: 3.4 m breit, 7 m lang, 1.5 m hoch
    N = new Netz(); for (let i = 0; i < 6; i++) { const a = i / 6, e = (i + 1) / 6, ya = schanzenHoehe(a, 1.5) + 0.03, ye = schanzenHoehe(e, 1.5) + 0.03, za = a * 7 - 7, ze = e * 7 - 7, h = 0.75 + streu(i, 2) * 0.25; eck(N, [1.7, ya, za], [-1.7, ya, za], [-1.7, ye, ze], [1.7, ye, ze], [0, a * 2], [1.3, a * 2], [1.3, e * 2], [0, e * 2], L.holz, 0, 0, [h, h * 0.92, h * 0.85]); for (const x of [-1.7, 1.7]) eck(N, [x, 0, za], [x, 0, ze], [x, ye, ze], [x, ya, za], [a, 0], [e, 0], [e, 0.4], [a, 0.4], L.holz, 0, 0, [0.4, 0.36, 0.32]); }
    kasten(N, -1.7, 1.7, 0, 1.5, -0.15, 0, L.holz, ART.METER, [0.4, 0.36, 0.32]); for (let i = 0; i < 6; i++) { const x = -1.7 + (i * 3.4) / 6; eck(N, [x + 0.567, 1.4, -0.55], [x, 1.4, -0.55], [x, 1.56, 0], [x + 0.567, 1.56, 0], [0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2], L.schnee, 0, ART.LEUCHTE, i % 2 ? [0.9, 0.05, 0.03] : [0.9, 0.85, 0.75], i % 2 ? 0.2 : 0.1); } ding("rampe", N.fertig(), { max: 12 });
    // Bahnwagen: Seiten aus dem Bild, darunter Gestell und Räder
    N = new Netz(); { const l = 8, b = 1.45, h0 = 0.95, h1 = 4.1; for (const z of [1, -1]) eck(N, [-l * z, h0, b * z], [l * z, h0, b * z], [l * z, h1, b * z], [-l * z, h1, b * z], [0.03, 0.775], [0.97, 0.775], [0.97, 0.07], [0.03, 0.07], L.zug); for (const x of [1, -1]) eck(N, [l * x, h0, b * x], [l * x, h0, -b * x], [l * x, h1, -b * x], [l * x, h1, b * x], [0.36, 0.7], [0.46, 0.7], [0.46, 0.57], [0.36, 0.57], L.zug); eck(N, [-l, h1, b], [l, h1, b], [l, h1, -b], [-l, h1, -b], [0.2, 0.1], [0.8, 0.1], [0.8, 0.12], [0.2, 0.12], L.zug); kasten(N, -l + 0.6, l - 0.6, 0.35, 0.95, -1.05, 1.05, L.basalt, ART.METER, [0.5, 0.5, 0.5]); } ding("wagen", N.fertig(), { max: 14 });
    // Zielring auf dem Boden: hier schlägt gleich etwas ein
    N = new Netz(); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU, e = ((i + 0.72) / 28) * TAU, p = (w, r) => [Math.cos(w) * r, 0, Math.sin(w) * r]; eck(N, p(a, 0.82), p(a, 1), p(e, 1), p(e, 0.82), [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, [1, 0.24, 0.04], 0.5); } ding("ring", N.fertig(), { max: 10, schatten: false });
    N = new Netz(); kasten(N, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, L.schnee, ART.LEUCHTE, [1, 1, 1], 0.5); ding("licht", N.fertig(), { max: 120, schatten: false });
    for (const n of ["bus", "dreirad", "auto", "stand", "traktor", "heli", "rover", "faehre", "satellit", "station"]) ding(n, MODELLE[n], { max: n === "stand" ? 30 : 12 });
    for (const n of ["brocken", "glutstein", "asteroid"]) ding(n, MODELLE[n], { max: 150 });
    for (const n of ["bus", "dreirad", "auto", "traktor", "heli", "rover", "faehre", "satellit"]) gefahrDing(n, true); for (const n of ["brocken", "glutstein", "asteroid"]) gefahrDing(n, false);
    // Kern des kleinen Monds, solange die Landschaft noch zur Kugel gebogen ist
    N = drehkoerper(Array.from({ length: 25 }, (_, i) => [Math.max(0.0005, Math.sin((i / 24) * Math.PI)), Math.cos((i / 24) * Math.PI)]), 48, (a, j) => [a * 28, j * 14], L.mond, ART.KUGEL); ding("mondkern", N.fertig(), { max: 1, schatten: false });
    // Die Kuh im Weltall: ein Bild mit ausgeschnittenem Rand
    N = new Netz(); eck(N, [0.5, -0.5, 0], [-0.5, -0.5, 0], [-0.5, 0.5, 0], [0.5, 0.5, 0], [0, 1], [1, 1], [1, 0], [0, 0], L.kuh); ding("kuh", N.fertig(), { loch: true, max: 4, schatten: false });
    schauDinge();
  }

  // --- Häuser und Turm: aus Scherben, damit sie zerspringen können -----------
  function scherbenWand(N, a, b, c, d, u0, v0, u1, v1, raster, lag, art, w, farbe = [1, 1, 1]) { // a unten links, b unten rechts, c oben rechts, d oben links
    const lx = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), ly = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), nx = Math.max(1, Math.round(lx / raster)), ny = Math.max(1, Math.round(ly / raster));
    const g = (x, y) => [0, 1, 2].map((k) => mi(mi(a[k], b[k], x), mi(d[k], c[k], x), y));
    // Gitterpunkte leicht verrückt: die Stücke sehen gebrochen aus, passen aber zusammen
    const v = (i, j) => [i === 0 || i === nx ? i / nx : (i + (w() - 0.5) * 0.55) / nx, j === 0 || j === ny ? j / ny : (j + (w() - 0.5) * 0.55) / ny]; const G = []; for (let j = 0; j <= ny; j++) { G.push([]); for (let i = 0; i <= nx; i++) G[j].push(v(i, j)); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const e = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], p = e.map(([x, y]) => g(x, y)), u = e.map(([x, y]) => [mi(u0, u1, x), mi(v0, v1, y)]);
      eck(N, p[0], p[1], p[2], p[3], u[0], u[1], u[2], u[3], lag, 0, art, farbe); N.mitte((p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4, (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4, w() * 60 + 1);
    }
  }
  function hausNetz({ b, h, t, lag, quer: q, dach, saat, first }) {
    const N = new Netz(true), w = wuerfel(saat), r = 1.5, x = b / 2, z = t / 2, A = ART.HAUS;
    scherbenWand(N, [-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z], 0, 1, 1, 0.0, r, lag, A, w);
    const s = Math.min(1, t / b); scherbenWand(N, [x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z], 0, 1, s, 0, r, lag, A, w, [0.85, 0.85, 0.85]); scherbenWand(N, [-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z], 1 - s, 1, 1, 0, r, lag, A, w, [0.85, 0.85, 0.85]);
    scherbenWand(N, [x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z], 0, 1, 1, 0, r * 1.6, lag, A, w, [0.7, 0.7, 0.7]);
    const u = 1.1, d = first, schnee = dach === L.schnee, f = schnee ? [1, 1, 1] : [0.85, 0.8, 0.78];
    const platte = (a, e, c, g2, n1, n2) => { scherbenWand(N, a, e, c, g2, 0, 0, n1, n2, r, dach, 0, w, f); };
    if (q) { // Giebel zur Strasse
      const zz = z + u, xx = x + u, hh = h - (u * d) / x, dick = schnee ? 0.42 : 0.18; const lh = Math.hypot(xx, h + d - hh);
      platte([-xx, hh + dick, zz], [0, h + d + dick, zz], [0, h + d + dick, -zz], [-xx, hh + dick, -zz], lh / 5, (2 * zz) / 5); platte([0, h + d + dick, zz], [xx, hh + dick, zz], [xx, hh + dick, -zz], [0, h + d + dick, -zz], lh / 5, (2 * zz) / 5);
      scherbenWand(N, [0, h + d, zz], [-xx, hh, zz], [-xx, hh, -zz], [0, h + d, -zz], 0, 0, 2, 2, r * 1.5, L.holz, 0, w, [0.35, 0.3, 0.26]); scherbenWand(N, [xx, hh, zz], [0, h + d, zz], [0, h + d, -zz], [xx, hh, -zz], 0, 0, 2, 2, r * 1.5, L.holz, 0, w, [0.35, 0.3, 0.26]);
      for (const m of [-1, 1]) { scherbenWand(N, [m * xx, hh, zz], [0, h + d, zz], [0, h + d + dick, zz], [m * xx, hh + dick, zz], 0, 0, 2, 0.1, r, dach, 0, w, f); scherbenWand(N, [m * xx, hh, zz], [m * xx, hh, -zz], [m * xx, hh + dick, -zz], [m * xx, hh + dick, zz], 0, 0, 3, 0.1, r, dach, 0, w, f); }
      for (const m of [1, -1]) scherbenWand(N, [-x * m, h, z * m], [x * m, h, z * m], [0.01 * m, h + d, z * m], [-0.01 * m, h + d, z * m], 0, 1, 2.2, 0, r, L.holz, 0, w, [0.55, 0.42, 0.33]);
    } else { // First längs zur Strasse, Ziegel
      const zz = z + 0.7, xx = x + 0.25, hh = h - (0.7 * d) / z, lh = Math.hypot(zz, h + d - hh);
      platte([-xx, hh, zz], [xx, hh, zz], [xx, h + d, 0], [-xx, h + d, 0], b / 3.2, -lh / 3.2); platte([xx, hh, -zz], [-xx, hh, -zz], [-xx, h + d, 0], [xx, h + d, 0], b / 3.2, -lh / 3.2);
      for (const m of [1, -1]) scherbenWand(N, [x * m, h, z * m], [x * m, h, -z * m], [x * m, h + d, -0.01 * m], [x * m, h + d, 0.01 * m], 0.02, 0.4, 0.3, 0.2, r, lag, 0, w, [0.8, 0.8, 0.8]);
    }
    return N.fertig();
  }
  function turmNetz() {
    const N = new Netz(true), w = wuerfel(77), x = 3.1, h = 21, r = 2.1;
    for (const [a, b] of [[[-x, x], [x, x]], [[x, x], [x, -x]], [[x, -x], [-x, -x]], [[-x, -x], [-x, x]]]) { scherbenWand(N, [a[0], 9, a[1]], [b[0], 9, b[1]], [b[0], h, b[1]], [a[0], h, a[1]], 0.12, 1, 0.88, 0.0, r, L.turm, 0, w); scherbenWand(N, [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 9, b[1]], [a[0], 9, a[1]], 0.12, 1, 0.88, 0.45, r, L.turm, 0, w); }
    const y = x + 0.5; for (const [a, b] of [[[-y, y], [y, y]], [[y, y], [y, -y]], [[y, -y], [-y, -y]], [[-y, -y], [-y, y]]]) scherbenWand(N, [a[0], h, a[1]], [b[0], h, b[1]], [0.02, h + 4.5, 0], [-0.02, h + 4.5, 0], 0, 0, 2, -1.8, r, L.ziegel, 0, w, [0.8, 0.75, 0.72]);
    return N.fertig();
  }
  function matQ(p, q, w = 1) { const X = qDreh(q, [w, 0, 0]), Y = qDreh(q, [0, w, 0]), Z = qDreh(q, [0, 0, w]); return new Float32Array([X[0], X[1], X[2], 0, Y[0], Y[1], Y[2], 0, Z[0], Z[1], Z[2], 0, p[0], p[1], p[2], 1]); }

  const HAEUSER = []; // { w, s, x, netz, M, art, h, zeit (seit dem Bersten), kraft }
  function haus(w, s, x, netz, mass, gier = 0) { const r = rahmen(s, {}), q = qLage(r.h + (x < 0 ? -1 : 1) * Math.PI / 2 + gier), g = Math.abs(x) - mass.t / 2; const p = ort(s, x, Math.min(boden(w, s, Math.sign(x) * g), 0.2) - 0.1); HAEUSER.push({ w, s, x, netz, M: matQ(p, q), p, q, mass, zeit: -1, kraft: 9 }); return HAEUSER[HAEUSER.length - 1]; }

  // --- Der Tunnel: Bogen aus Betonplatten, jede einzeln beweglich ------------
  const BOGEN = (() => { const p = [[-6.7, 0], [-6.75, 1.5], [-6.7, 3]]; for (let i = 1; i < 8; i++) { const w = Math.PI - (i / 8) * Math.PI; p.push([Math.cos(w) * 6.7, 3 + Math.sin(w) * 4.3]); } p.push([6.7, 3], [6.75, 1.5], [6.7, 0]); return p; })();
  let tunnelNetz, turmN;
  function tunnelBauen() {
    const N = new Netz(true), w = wuerfel(5); let l = [0]; for (let i = 1; i < BOGEN.length; i++) l.push(l[i - 1] + Math.hypot(BOGEN[i][0] - BOGEN[i - 1][0], BOGEN[i][1] - BOGEN[i - 1][1]));
    for (let s = TUNNEL.von; s < TUNNEL.bis; s += 2.5) for (let i = 0; i < BOGEN.length - 1; i++) {
      const a = BOGEN[i], b = BOGEN[i + 1], p = [ort(s, a[0], a[1]), ort(s + 2.5, a[0], a[1]), ort(s + 2.5, b[0], b[1]), ort(s, b[0], b[1])], u = s / 6, e = (s + 2.5) / 6, d = 0.85 + w() * 0.15;
      eck(N, p[0], p[1], p[2], p[3], [u, l[i] / 6], [e, l[i] / 6], [e, l[i + 1] / 6], [u, l[i + 1] / 6], L.tunnel, 0, ART.TUNNEL, [d, d, d]); N.mitte((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, (p[0][2] + p[2][2]) / 2, s + w() * 3);
    }
    for (let s = Math.ceil(TUNNEL.von / 8) * 8; s < TUNNEL.bis; s += 8) for (const x of [-2.6, 2.6]) { const h = 6.55, p = [ort(s - 0.8, x - 0.18, h), ort(s + 0.8, x - 0.18, h), ort(s + 0.8, x + 0.18, h), ort(s - 0.8, x + 0.18, h)]; eck(N, p[0], p[1], p[2], p[3], [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, [1, 0.72, 0.36], 0.8); N.mitte((p[0][0] + p[2][0]) / 2, p[0][1], (p[0][2] + p[2][2]) / 2, s + 1); }
    tunnelNetz = N.fertig();
  }
  function portal(N) { // Felswand mit gemauertem Bogen vor dem Tunnel
    const s = TUNNEL.von, X0 = -66, nx = 48, ny = 20, dx = 3.4, innen = (x, h) => Math.abs(x) < 7.6 && (h < 3 || Math.hypot(x / 7.6, (h - 3) / 5.1) < 1), P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + i * dx, fuss = Math.abs(x) < 9 ? 0 : boden(0, s - 1, x) - 3, kamm = 46 - Math.abs(x - 4) * 0.34 - Math.max(0, x - 26) * 1.35 + berge(x * 0.06, 21) * 20, v = j / ny, h = fuss + (kamm - fuss) * v, weg = sm(7, 15, Math.max(Math.abs(x), h));
      const vor = weg * (berge(x * 0.09 + 3, h * 0.1) * 7 + berge(x * 0.27, h * 0.25 + 5) * 2.4) + Math.pow(v, 1.6) * 30; P.push([...ort(s + 0.4 + vor, x, h), x, h, berge(x * 0.12 + 9, h * 0.14) * 0.5 + 0.24 + v * 0.35]);
    }
    const g = (i, j) => P[kl(j, 0, ny) * (nx + 1) + kl(i, 0, nx)], n = (i, j) => { const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), m = norm(kreuz([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), f = rahmen(s, _r); return m[0] * f.fx + m[2] * f.fz > 0 ? m.map((v) => -v) : m; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [g(a, b), n(a, b)]); if (innen((e[0][0][3] + e[1][0][3]) / 2, (e[0][0][4] + e[2][0][4]) / 2) || e.every(([q]) => innen(q[3], q[4]))) continue; const o = N.n; for (const [q, m] of e) N.punkt(q[0], q[1], q[2], q[3] / 7, -q[4] / 7, m[0], m[1], m[2], L.fels, L.schnee, kl(q[5]), 0, 0.92, 0.92, 0.92); N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    // Bogen: vorstehender Kranz aus Mauersteinen
    const B = (f, v, i) => ort(s - v, BOGEN[i][0] * f, BOGEN[i][1] <= 0 ? -0.3 : 3 + (BOGEN[i][1] - 3) * f), stufen = [[1, 0], [1, 0.9], [1.2, 0.9], [1.24, 0.5], [1.62, -0.6]];
    for (let k = 0; k < stufen.length - 1; k++) for (let i = 0; i < BOGEN.length - 1; i++) { const [f, v] = stufen[k], [f2, v2] = stufen[k + 1], d = k === 0 ? 0.5 : 0.95; eck(N, B(f, v, i), B(f, v, i + 1), B(f2, v2, i + 1), B(f2, v2, i), [i * 0.45, k * 0.3], [(i + 1) * 0.45, k * 0.3], [(i + 1) * 0.45, k * 0.3 + 0.3], [i * 0.45, k * 0.3 + 0.3], k > 2 ? L.fels : L.mauer, L.schnee, 0, [d, d, d], 0, k > 2 ? 0.25 : 0); }
  }

  // --- Die Steinbrücke: Enden stehen fest, das Mittelstück fällt vor dem Laster ab
  let brueckeN;
  function brueckeTeil(s0, s1, tu) { // Fahrbahnplatte mit Brüstungen, als Vierecke
    const g = (s, x, h) => ort(s, x, h, [0, 0, 0]), f = 6.1, m = [0.92, 0.9, 0.88];
    for (const x of [-1, 1]) {
      tu([g(s0, x * f, -2.6), g(s1, x * f, -2.6), g(s1, x * f, 0.95), g(s0, x * f, 0.95)], [s0 / 5, 0.7], [s1 / 5, 0], L.mauer, m);
      tu([g(s0, x * 5.55, 0), g(s1, x * 5.55, 0), g(s1, x * 5.55, 0.95), g(s0, x * 5.55, 0.95)], [s0 / 5, 0.19], [s1 / 5, 0], L.mauer, m);
      tu([g(s0, x * 5.5, 0.96), g(s1, x * 5.5, 0.96), g(s1, x * 6.2, 0.96), g(s0, x * 6.2, 0.96)], [s0 / 5, 0], [s1 / 5, 0.14], L.schnee, [1, 1, 1]);
    }
    tu([g(s0, -f, -2.6), g(s1, -f, -2.6), g(s1, f, -2.6), g(s0, f, -2.6)], [s0 / 5, 0], [s1 / 5, 2.4], L.mauer, [0.5, 0.5, 0.55]);
  }
  function brueckeBauen(N) {
    const B = BRUECKE, tu = (p, u, v, lag, f) => eck(N, p[0], p[1], p[2], p[3], [u[0], u[1]], [v[0], u[1]], [v[0], v[1]], [u[0], v[1]], lag, 0, 0, f);
    for (const [a, b] of [[B.weit[0], B.luecke], [B.ende, B.weit[1]]]) { fahrbahn(N, 0, a, b); for (let s = a; s < b - 0.1; s += 4) brueckeTeil(s, Math.min(b, s + 4), tu); }
    // Pfeiler und Bogenansätze
    const klotz = (s0, s1, x, h0, h1) => { const g = (s, y, h) => ort(s, y, h, [0, 0, 0]), l = (s1 - s0) / 5, b = (2 * x) / 5, h = (h1 - h0) / 5, F = [0.8, 0.78, 0.76]; eck(N, g(s0, -x, h0), g(s0, x, h0), g(s0, x, h1), g(s0, -x, h1), [0, h], [b, h], [b, 0], [0, 0], L.mauer, 0, 0, F); eck(N, g(s1, x, h0), g(s1, -x, h0), g(s1, -x, h1), g(s1, x, h1), [0, h], [b, h], [b, 0], [0, 0], L.mauer, 0, 0, F); for (const y of [-x, x]) eck(N, g(s0, y, h0), g(s1, y, h0), g(s1, y, h1), g(s0, y, h1), [0, h], [l, h], [l, 0], [0, 0], L.mauer, 0, 0, F); };
    for (const s of [B.luecke - 4, B.ende + 4]) { klotz(s - 2.2, s + 2.2, 6.1, B.tief[0] - 4, -2.4); for (let k = 1; k < 4; k++) klotz(s - 2.2 - k * 1.5, s + 2.2 + k * 1.5, 6, -2.6 - (4 - k) * 1.3, -2.4); }
    // gebrochene Kanten
    for (const [s, d] of [[B.luecke, 1], [B.ende, -1]]) { eck(N, ort(s, -6.1, -2.6), ort(s, 6.1, -2.6), ort(s, 6.1, 0), ort(s, -6.1, 0), [0, 0.6], [2.4, 0.6], [2.4, 0], [0, 0], L.mauer, 0, 0, [0.62, 0.58, 0.55]); void d; }
  }
  function brueckeMitte() {
    const N = new Netz(true), w = wuerfel(8), B = BRUECKE, n = 10, l = (B.ende - B.luecke) / n;
    for (let i = 0; i < n; i++) {
      const s0 = B.luecke + i * l, s1 = s0 + l, mitte = Math.abs(i + 0.5 - n / 2) / (n / 2); // zuerst bricht die Mitte
      const tu = (p, u, v, lag, f, z = 0) => { eck(N, p[0], p[1], p[2], p[3], [u[0], u[1]], [v[0], u[1]], [v[0], v[1]], [u[0], v[1]], lag, z ? L.schnee : 0, z, f, 0, z ? 0.3 : 0); N.mitte((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2, (p[0][2] + p[2][2]) / 2, 0.02 + mitte * 0.85 + w() * 0.22); };
      brueckeTeil(s0, s1, tu); for (let k = 0; k < 4; k++) { const x0 = -5.6 + k * 2.8, x1 = x0 + 2.8; tu([ort(s0, x0, 0), ort(s0, x1, 0), ort(s1, x1, 0), ort(s1, x0, 0)], [x0 / 6, s0 / 6], [x1 / 6, s1 / 6], L.asphalt, [0.8, 0.8, 0.85], ART.STRASSE); }
    }
    brueckeN = N.fertig();
  }
  // Bogen aus Emmentaler über der Mondstrasse
  function kaeseBogen(N, s, r, dick) {
    const n = 14, w = wuerfel(s), wo2 = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, c = Math.cos(a), si = Math.sin(a), d = dick * (0.75 + w() * 0.5), v = w.von(-0.7, 0.7); wo2.push([[c * (r + w() * 0.5), si * (r + 0.4) - 1.2], [c * (r + d), si * (r + d) - 1.2], v]); }
    const t = dick * 0.75, P = (i, k, z) => ort(s + z * t + wo2[i][2], -wo2[i][k][0], wo2[i][k][1], [0, 0, 0]);
    for (let i = 0; i < n; i++) { const u = i * 0.42, e = u + 0.42, h = dick / 7, b = (2 * t) / 7, F = [1, 1, 1];
      eck(N, P(i, 0, -1), P(i, 1, -1), P(i + 1, 1, -1), P(i + 1, 0, -1), [u, 0], [u, h], [e, h], [e, 0], L.emmentaler, 0, 0, F); eck(N, P(i, 1, 1), P(i, 0, 1), P(i + 1, 0, 1), P(i + 1, 1, 1), [u, h], [u, 0], [e, 0], [e, h], L.emmentaler, 0, 0, F);
      eck(N, P(i, 0, 1), P(i, 0, -1), P(i + 1, 0, -1), P(i + 1, 0, 1), [u, b], [u, 0], [e, 0], [e, b], L.emmentaler, 0, 0, [0.85, 0.82, 0.75]); eck(N, P(i, 1, -1), P(i, 1, 1), P(i + 1, 1, 1), P(i + 1, 1, -1), [u, 0], [u, b], [e, b], [e, 0], L.mond, 0, 0, F); }
  }
  // Der Stadel mitten auf der Strasse: der Laster fährt vorne hinein, hinten hinaus
  let stadel;
  function stadelBauen() {
    const N = new Netz(true), w = wuerfel(31), x = 6.9, z = 7, h = 7, d = 3.8, r = 1.15, holz = [0.62, 0.5, 0.4];
    for (const m of [1, -1]) { // vorn und hinten: Wand mit Tor, darüber der Giebel
      scherbenWand(N, [-x * m, 0, z * m], [x * m, 0, z * m], [x * m, h, z * m], [-x * m, h, z * m], 0, 1, 1, 0, r, L.stadel, 0, w); scherbenWand(N, [-x * m, h, z * m], [x * m, h, z * m], [0.02 * m, h + d, z * m], [-0.02 * m, h + d, z * m], 0, 0, 2.6, 1, r, L.holz, 0, w, holz);
      scherbenWand(N, [x * m, 0, z * m], [x * m, 0, -z * m], [x * m, h, -z * m], [x * m, h, z * m], 0, 0, 3, 1.5, r * 1.4, L.holz, 0, w, holz);
    }
    const u = 1.2, hh = h - (u * d) / x, zz = z + 0.9, xx = x + u, dick = 0.45; for (const m of [-1, 1]) {
      scherbenWand(N, m < 0 ? [-xx, hh + dick, zz] : [0, h + d + dick, zz], m < 0 ? [0, h + d + dick, zz] : [xx, hh + dick, zz], m < 0 ? [0, h + d + dick, -zz] : [xx, hh + dick, -zz], m < 0 ? [-xx, hh + dick, -zz] : [0, h + d + dick, -zz], 0, 0, 1.8, 3, r * 1.5, L.schnee, 0, w);
      scherbenWand(N, [m * xx, hh, zz], [0, h + d, zz], [0, h + d + dick, zz], [m * xx, hh + dick, zz], 0, 0, 2, 0.1, r, L.schnee, 0, w);
    }
    const lage = rahmen(STADEL, {}), q = qLage(lage.h + Math.PI), p = ort(STADEL, 0, -0.1); stadel = { w: 2, s: STADEL, x: 0, netz: N.fertig(), M: matQ(p, q), p, q, mass: { b: 2 * x, h, t: 2 * z }, zeit: -1, kraft: 13, stadel: true }; HAEUSER.push(stadel);
  }

  // --- Was herumsteht: Bäume, Mauerblöcke, Pfosten … nach Abschnitten sortiert
  const FACH = 20; const SACHEN = [new Map(), new Map(), new Map(), new Map(), new Map()];
  function sache(w, s, x, h, typ, o = {}) {
    const r = rahmen(s, {}), xq = quer(r, x); if (xq !== x) h += boden(w, s, xq) - boden(w, s, x); const p = ort(s, xq, h), q = o.q ? qMul(qLage(r.h, Math.atan(-r.g)), o.q) : qLage(r.h + (o.gier || 0), o.flach ? Math.atan(-r.g) : 0), g = o.w ?? 1, m = o.m || [1, 1, 1], f = o.f || [1, 1, 1];
    const e = { s, x, h, typ, weg: false, w: g, m, f, lag: o.lag ?? -1, hart: o.hart, d: new Float32Array([p[0], p[1], p[2], g, q[0], q[1], q[2], q[3], m[0], m[1], m[2], o.lag ?? -1, f[0], f[1], f[2], o.glut || 0]) };
    if (Math.abs(xq - x) > 9) return e; // in der Innenkurve wäre alles auf einem Haufen
    const k = Math.floor(s / FACH); if (!SACHEN[w].has(k)) SACHEN[w].set(k, []); SACHEN[w].get(k).push(e); return e;
  }
  function imUmkreis(w, s0, s1, tu) { for (let k = Math.floor(s0 / FACH); k <= Math.floor(s1 / FACH); k++) { const f = SACHEN[w].get(k); if (f) for (const e of f) if (!e.weg && e.s >= s0 && e.s <= s1) tu(e); } }

  // Wo steht am Strassenrand eine Mauer? Überall sonst ist die Kante offen.
  const mauer0 = (s) => s < TUNNEL.von - 4 && !(s > BRUECKE.weit[0] - 3 && s < BRUECKE.weit[1] + 3) && !(s > LAWINE.von - 12 && s < LAWINE.bis + 6) && !(s > 246 && s < 346) && (s < 236 || rausch(s * 0.045, 8) < 0.06);
  const mauer1 = (s) => s > 1030 && s < SPRUNG.rampe - 6 && !inLuecke(1, s) && stadt(s) < 0.2 && !(s > LOCHZONE[0] && s < LOCHZONE[1]) && rausch(s * 0.05, 4) <= 0.06;
  function kantenPfahl(w, s, x, z) { sache(w, s, x, 0, "pfahl", { m: [0.1, 1.5, 0.1], lag: L.schnee, f: [0.95, 0.3, 0.03], gier: z() }); sache(w, s, x, 1.42, "licht", { m: [0.13, 0.26, 0.13], f: [1, 0.42, 0.08] }); }

  // --- Die Strasse bricht weg: Wände und Lava in den Löchern, darüber lose Platten
  function lochWaende(N, s0, s1) {
    for (const [a, b, sg] of LOECHER) {
      if (a < s0 - 1 || a >= s1) continue; const i = sg * -0.25, e = sg * 9.5, t = LAVA_TIEF, F = [0.55, 0.45, 0.42], w = wuerfel(a);
      for (let s = a; s < b; s += 4) eck(N, ort(s, i, t), ort(s + 4, i, t), ort(s + 4, i, 0), ort(s, i, 0), [s / 4, 1], [s / 4 + 1, 1], [s / 4 + 1, 0], [s / 4, 0], L.basalt, 0, 0, F);
      for (const s of [a, b]) eck(N, ort(s, i, t), ort(s, sg * 7, t), ort(s, sg * 7, 0), ort(s, i, 0), [0, 1], [1.8, 1], [1.8, 0], [0, 0], L.basalt, 0, 0, F);
      for (let s = a - 2; s < b + 2; s += 4) eck(N, ort(s, -9.5, t + 0.02), ort(s + 4, -9.5, t + 0.02), ort(s + 4, 9.5, t + 0.02), ort(s, 9.5, t + 0.02), [0, 0], [1, 0], [1, 1], [0, 1], L.lava, 0, ART.LAVA);
      for (let k = 0; k < 26; k++) { const laengs = w() < 0.6, s = laengs ? w.von(a, b) : w() < 0.5 ? a : b, x = laengs ? i : w.von(Math.min(i, sg * 6.5), Math.max(i, sg * 6.5)), g = w.von(0.5, 1.3); sache(1, s, x, -w.von(0.35, 0.9), "stein", { w: g, m: [1.2, 0.8, 1], gier: w() * 6, lag: L.basalt, glut: 0.12 }); }
      void e;
    }
  }
  const DECKEL = []; // je Loch ein Netz aus Platten mit glühenden Fugen
  function lochDeckel() {
    for (const [a, b, sg] of LOECHER) {
      const N = new Netz(true), w = wuerfel(a + 5), nx = 4, ns = 7, X = (i) => sg * mi(-0.25, 7, i / nx), P = [];
      for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) P.push([mi(a, b, j / ns) + (j && j < ns ? (w() - 0.5) * 1.6 : 0), X(i) + (i && i < nx ? (w() - 0.5) * 0.8 : 0)]);
      for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
        const e = [P[j * (nx + 1) + i], P[j * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i]], cs = (e[0][0] + e[2][0]) / 2, cx = (e[0][1] + e[2][1]) / 2, m = ort(cs, cx, 0), zeit = 0.02 + (j / ns) * 0.42 + w() * 0.3, fuge = (q, f) => [mi(cs, q[0], f), mi(cx, q[1], f)];
        const flaeche2 = (p, h, lag, art, f, leucht = 0) => { eck(N, ...p.map((q) => ort(q[0], q[1], h)), ...p.map((q) => [q[1] / 6, q[0] / 6]), lag, L.pflaster, art, f, leucht); N.mitte(m[0], m[1], m[2], zeit); };
        flaeche2(e, 0.005, L.lava, ART.LEUCHTE, [1, 0.2, 0.02], 0.34); flaeche2(e.map((q) => fuge(q, 0.955)), 0.03, L.asphalt, ART.STRASSE, [0.62, 0.55, 0.55]);
        for (let k = 0; k < 4; k++) { const p = fuge(e[k], 0.955), q = fuge(e[(k + 1) % 4], 0.955); eck(N, ort(p[0], p[1], -0.7), ort(q[0], q[1], -0.7), ort(q[0], q[1], 0.03), ort(p[0], p[1], 0.03), [0, 0.2], [0.6, 0.2], [0.6, 0], [0, 0], L.basalt, 0, 0, [0.8, 0.6, 0.5]); N.mitte(m[0], m[1], m[2], zeit); }
      }
      DECKEL.push({ a, b, sg, zeit: -1, netz: N.fertig() });
    }
  }

  // --- Milchstrasse: ein Strom aus Milch, der frei im All liegt --------------
  function milchBauen() {
    const G = GEL[4], z = wuerfel(404);
    for (const [von, bis] of [[ALL.ende, STATION.luecke], [STATION.ende, HEIM.luecke]]) {
      const n = Math.round((bis - von) / 60); for (let i = 0; i < n; i++) {
        const s0 = mi(von, bis, i / n), s1 = mi(von, bis, (i + 1) / n), N = new Netz(), st = 2.5, zahl = Math.round((s1 - s0) / st), R = [];
        for (let r = -1; r <= zahl + 1; r++) {
          const s = s0 + ((s1 - s0) * r) / zahl, zipfel = sm(0, 9, s - von) * sm(0, 7, bis - s), b = [-1, 1].map((q) => (6.15 + rausch(s * 0.11, q * 5 + 3) * 0.55 + rausch(s * 0.34, q * 3 + 9) * 0.22) * mi(0.62, 1, zipfel)), f = rahmen(s, {}), d = 1.5 * mi(0.4, 1, zipfel) * (0.8 + 0.35 * rausch(s * 0.13, 2));
          R.push([[-b[0], -0.42], [-b[0] + 0.55, -0.05], [-3.4 * mi(0.7, 1, zipfel), 0], [0, 0.0], [3.4 * mi(0.7, 1, zipfel), 0], [b[1] - 0.55, -0.05], [b[1], -0.42], [b[1] * 0.72, -d], [0, -d * 1.35], [-b[0] * 0.72, -d], [-b[0], -0.42]].map(([x, h]) => [f.x + f.rx * x, f.y + h, f.z + f.rz * x, x, s, h]));
        }
        const nor = (r, k) => { const m = R[r].length - 1, a = R[r][k === 0 ? m - 1 : k - 1], b = R[r][k === m ? 1 : k + 1], c = R[r - 1][k], e = R[r + 1][k]; return norm(kreuz([e[0] - c[0], e[1] - c[1], e[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])); };
        const reihe = []; for (let r = 1; r <= zahl + 1; r++) reihe.push(R[r].map((q, k) => { const m = nor(r, k); return N.punkt(q[0], q[1], q[2], q[3] / 6, q[4] / 6, m[0], m[1], m[2], L.milch, 0, 0, ART.MILCH, 0.92, 0.95, 1); }));
        for (let r = 0; r < zahl; r++) for (let k = 0; k < R[0].length - 1; k++) N.i.push(reihe[r][k], reihe[r][k + 1], reihe[r + 1][k + 1], reihe[r][k], reihe[r + 1][k + 1], reihe[r + 1][k]);
        for (const j of SPRUENGE) if (j.w === 4 && j.rampe >= s0 && j.rampe < s1) schanze(N, j.rampe, j.kante, 5.2, j.h, true);
        G.teile.push({ s0, s1, ...N.fertig() });
      }
    }
    // Tropfen, Asteroiden und Käselaibe, die daneben schweben
    for (let s = ALL.wechsel - 20; s < RUNDE + 60; s += 2.2) {
      const seite = z() < 0.5 ? -1 : 1, q = qLage(z() * 6, z() * 6, z() * 6);
      if (z() < 0.55 && !inLuecke(4, s)) { const g = z.von(0.15, 0.8); sache(4, s, seite * z.von(6.8, 11), z.von(-2.4, 2.6), "stein", { w: g, q, lag: L.milch, f: [0.95, 0.97, 1], glut: 0.02 }); }
      if (z() < 0.3) { const g = z.von(1.2, 7), x = seite * z.von(18, 90), h = z.von(-34, 36); if (Math.hypot(x, h - 5) > 19) sache(4, s, x, h, "asteroid", { w: g, q, m: [1, z.von(0.8, 1.2), z.von(0.8, 1.2)], f: z() < 0.3 ? [0.8, 0.72, 0.9] : [0.85, 0.85, 0.9] }); }
      if (z() < 0.07) sache(4, s, seite * z.von(9, 26), z.von(-6, 14), "kaese", { w: z.von(1.4, 3), q, m: [1, 0.33, 1] });
      if (z() < 0.02) sache(4, s, seite * z.von(20, 50), z.von(-10, 20), "satellit", { w: z.von(1, 1.8), q });
    }
  }

  function weltBauen() {
    const z = wuerfel(2026), holzF = [0.8, 0.7, 0.6];
    // Gelände und Strasse in Stücken zu 60 m
    GEL.forEach((G, w) => {
      if (w === 4) return milchBauen();
      for (const [a, b, p, str, glatt] of abschnitte(w)) {
        const n = Math.max(1, Math.round((b - a) / 60));
        for (let i = 0; i < n; i++) {
          const s0 = a + ((b - a) * i) / n, s1 = a + ((b - a) * (i + 1)) / n, N = new Netz(); const alt = G.b;
          if (!str && w === 1) G.b = () => [L.lava, L.lava, ART.LAVA];
          gelaendeStueck(N, w, s0, s1, p, str); G.b = alt; if (str) fahrbahn(N, w, s0, s1);
          if (w === 1 && a === LOCHZONE[0]) lochWaende(N, s0, s1);
          if (!str && !glatt && i === 0 && a > G.von + 1) klippe(N, a, G.p, p, L[G.wand], G.wandSchnee, 1);
          if (!str && !glatt && i === n - 1 && b < G.bis - 1) klippe(N, b, G.p, p, L[G.wand], G.wandSchnee, -1);
          for (const j of SPRUENGE) if (j.w === w && j.rampe >= s0 && j.rampe < s1) schanze(N, j.rampe, j.kante, 5.2, j.h);
          let bis = s1; if (w === 0 && !str && i === 0) { brueckeBauen(N); bis = BRUECKE.weit[1]; } // sonst verschwindet drüben der Boden
          if (w === 3) for (const [s, r, d] of [[3474, 8.4, 4.5], [3548, 9.2, 5.5], [3726, 8.6, 4], [3758, 9.6, 6], [3914, 8.8, 4.5]]) if (s >= s0 && s < s1) kaeseBogen(N, s, r, d);
          if (w === 0 && s1 >= G.bis - 1) portal(N);
          if (w === 2) {
            // Lichterketten quer über die Dorfstrasse
            for (let s = Math.ceil(s0 / 34) * 34; s < s1; s += 34) if (s > DORF.von + 10 && s < STADEL - 12) { const h = 6.6 + z() * 0.8; let vor = null; for (let k = 0; k <= 16; k++) { const t = k / 16, x = mi(-9.4, 9.4, t), y = h - 1.7 * (1 - Math.pow(2 * t - 1, 2)), q = ort(s + (t - 0.5) * 7, x, y); if (vor) eck(N, vor, q, [q[0], q[1] + 0.03, q[2]], [vor[0], vor[1] + 0.03, vor[2]], [0, 0], [0, 0], [0, 0], [0, 0], L.basalt, 0, 0, [0.1, 0.1, 0.1]); vor = q; if (k && k < 16) { const e = 0.085, f = k % 4 === 2 ? [1, 0.42, 0.2] : [1, 0.76, 0.4]; const r = rahmen(s, {}); eck(N, [q[0] - r.rx * e, q[1] - 2 * e, q[2] - r.rz * e], [q[0] + r.rx * e, q[1] - 2 * e, q[2] + r.rz * e], [q[0] + r.rx * e, q[1], q[2] + r.rz * e], [q[0] - r.rx * e, q[1], q[2] - r.rz * e], [0, 0], [0, 0], [0, 0], [0, 0], L.schnee, 0, ART.LEUCHTE, f, 0.3); } } }
            // Geleise
            if (ZUG.gleis >= s0 && ZUG.gleis < s1) { for (const d of [-0.72, 0.72]) for (let x = -140; x < 140; x += 14) { const q = [ort(ZUG.gleis + d - 0.05, x, 0.17), ort(ZUG.gleis + d + 0.05, x, 0.17), ort(ZUG.gleis + d + 0.05, x + 14, 0.17), ort(ZUG.gleis + d - 0.05, x + 14, 0.17)]; eck(N, q[0], q[1], q[2], q[3], [0, 0], [0.1, 0], [0.1, 2], [0, 2], L.tunnel, 0, 0, [1, 1, 1]); } for (let x = -120; x < 120; x += 0.85) { if (Math.abs(x) < 5.8) continue; const q = [ort(ZUG.gleis - 1.25, x, 0.07), ort(ZUG.gleis + 1.25, x, 0.07), ort(ZUG.gleis + 1.25, x + 0.3, 0.07), ort(ZUG.gleis - 1.25, x + 0.3, 0.07)]; eck(N, q[0], q[1], q[2], q[3], [0, 0], [1, 0], [1, 0.2], [0, 0.2], L.holz, 0, 0, [0.5, 0.42, 0.35]); } }
          }
          G.teile.push({ s0, s1: bis, ...N.fertig() });
        }
      }
    });
    tunnelBauen(); turmN = turmNetz(); brueckeMitte(); stadelBauen(); lochDeckel();

    // Pass: Mauer rechts (Blöcke, die wegfliegen können), Tannen, Schneestangen, Felsbrocken
    const aufBruecke = (s) => s > BRUECKE.weit[0] - 3 && s < BRUECKE.weit[1] + 3, inRinne = (s) => s > LAWINE.von - 12 && s < LAWINE.bis + 6;
    for (let s = 6; s < TUNNEL.von - 4; s += 2.05) { if (!mauer0(s)) continue; const h = 0.78 + z() * 0.2; sache(0, s, 6.75, h / 2, "quader", { lag: L.mauer, m: [0.62 + z() * 0.1, h, 1.98], gier: (z() - 0.5) * 0.06, flach: true, hart: true, f: [0.95, 0.93, 0.9] }); if (z() < 0.8) sache(0, s, 6.75, h + 0.05, "quader", { lag: L.schnee, m: [0.7, 0.13, 2], flach: true, gier: 0 }); }
    for (let s = 2; s < TUNNEL.von; s += 3.1) {
      if (aufBruecke(s)) continue;
      if (z() < 0.75) { const x = z.von(15, 90), h = boden(0, s, x); sache(0, s, x, h - 0.4, "tanne", { w: z.von(5, 11), m: [0.5, 1, 0.5], gier: z() * 6, f: [0.95, 0.95, 1] }); }
      if (z() < 0.55 && s < TUNNEL.von - 40 && !(inRinne(s) && z() < 0.85)) { const x = -z.von(22, 85), h = boden(0, s, x); sache(0, s, x, h - 0.4, "tanne", { w: z.von(5, 10), m: [0.5, 1, 0.5], gier: z() * 6 }); }
      if (z() < 0.5) { const x = -z.von(7.8, 10), g = z.von(0.4, 1.7); sache(0, s, x, boden(0, s, x) + g * 0.2, "stein", { w: g, m: [1.2, 0.8, 1], gier: z() * 6 }); }
    }
    for (let s = 24; s < TUNNEL.von - 10; s += 26) if (!aufBruecke(s)) sache(0, s, -6.6, 0, "pfahl", { w: 1, m: [0.09, 2.2, 0.09], lag: L.schnee, f: [0.95, 0.35, 0.05] });
    // offene Kante: dicht stehende Stangen mit hellem Kopf, dazu die Reste der Mauer
    for (let s = 24; s < TUNNEL.von - 10; s += 7.5) if (!aufBruecke(s) && !mauer0(s) && !inRinne(s)) kantenPfahl(0, s, 6.35, z);

    // Lavafeld und Stadt am Vulkan
    for (let s = 984; s < 2334; s += 2.6) {
      if (inLuecke(1, s) || (s > LOCHZONE[0] && s < LOCHZONE[1])) continue; const t = stadt(s) > 0.3;
      if (!t && z() < 0.8) { const li = z() < 0.5, x = li ? -z.von(7, 12) : z.von(6.8, 9.5), g = z.von(0.5, 2.1); sache(1, s, x, boden(1, s, x) + g * 0.18, "stein", { w: g, m: [1.1, 0.9, 1], gier: z() * 6, lag: L.basalt }); }
      if (!t && z() < 0.35) { const x = z() < 0.5 ? -z.von(30, 70) : z.von(16, 50), g = z.von(1.5, 6); sache(1, s, x, boden(1, s, x) + g * 0.2, "stein", { w: g, m: [1, 1.1, 1], gier: z() * 6, lag: L.basalt }); }
    }
    for (let s = 1034; s < SPRUNG.rampe - 6; s += 2.4) { if (!mauer1(s)) continue; const h = 0.6 + z() * 0.3; for (const x of [-6.5, 6.5]) if (z() < 0.75) sache(1, s, x, h / 2, "quader", { lag: L.mauer, m: [0.55, h, 2.1 * z.von(0.6, 1)], gier: (z() - 0.5) * 0.2, flach: true, hart: true, f: [0.5, 0.42, 0.4] }); }
    const it = [{ b: 10, h: 9.5, t: 9, lag: L.haus3, dach: L.ziegel, first: 2.4, saat: 1 }, { b: 11, h: 11, t: 9, lag: L.haus4, dach: L.ziegel, first: 2.2, saat: 2 }, { b: 8.4, h: 8, t: 8, lag: L.haus3, dach: L.ziegel, first: 2, saat: 3 }, { b: 9, h: 8.6, t: 8, lag: L.haus4, dach: L.ziegel, first: 2, saat: 4 }].map((m) => ({ ...m, netz: hausNetz(m) }));
    for (const seite of [-1, 1]) {
      let s = STADT.von + 8, n = 0; while (s < STADT.bis - 4) {
        const m = it[(n * 3 + (seite > 0 ? 1 : 0) + Math.floor(z() * 2)) % 4], v = seite > 0 && kanal(s + m.b / 2) > 0.02 ? 16.6 : 8.7 + z() * 1.0, mitte = s + m.b / 2; n++;
        if (seite > 0 && mitte > 1542 && mitte < 1570) { s = 1571; continue; } // hier steht der Kirchturm
        haus(1, mitte, seite * (v + m.t / 2), m.netz, m, (z() - 0.5) * 0.05); s += m.b + z.von(0.3, 1.6);
      }
    }
    for (let s = STADT.von + 14; s < STADT.bis; s += 23) { const x = kanal(s) > 0.02 ? -7.3 : z() < 0.5 ? -7.3 : 7.3; if (kanal(s) > 0.5) for (const e of [0, 5.7, 11.5, 17.2]) kantenPfahl(1, s + e, 6.05, z); sache(1, s, x, 0.1, "pfahl", { m: [0.11, 4.2, 0.11], lag: L.basalt, f: [0.4, 0.4, 0.4] }); sache(1, s, x, 4.4, "licht", { m: [0.32, 0.5, 0.32], f: [1, 0.6, 0.24] }); }

    // Bergdorf in der Polarnacht
    const ch = [{ b: 10.5, h: 8.2, t: 11, lag: L.haus1, quer: true, dach: L.schnee, first: 3.6, saat: 11 }, { b: 11.5, h: 9, t: 11, lag: L.haus2, quer: true, dach: L.schnee, first: 3.8, saat: 12 }, { b: 9, h: 7.2, t: 9, lag: L.haus1, quer: true, dach: L.schnee, first: 3.1, saat: 13 }, { b: 9.4, h: 7.6, t: 9.5, lag: L.haus2, quer: true, dach: L.schnee, first: 3.2, saat: 14 }].map((m) => ({ ...m, netz: hausNetz(m) }));
    for (const seite of [-1, 1]) { let s = DORF.von + 6 + (seite > 0 ? 6 : 0), n = 0; while (s < DORF.bis - 8) { const m = ch[(n * 3 + (seite > 0 ? 2 : 0) + Math.floor(z() * 2)) % 4]; n++; haus(2, s + m.b / 2, seite * (9.4 + z() * 2 + m.t / 2), m.netz, m, (z() - 0.5) * 0.12); s += m.b + z.von(3.2, 8); } }
    for (const [s, x, k] of [[2314, -44, 0], [2359, 40, 1], [2404, -52, 2], [2474, -46, 1], [2494, 46, 3], [2584, -50, 0], [2614, 44, 2], [2674, -45, 3]]) { const m = ch[k]; const h = haus(2, s, x, m.netz, m, z() - 0.5); h.p[1] += boden(2, s, x) - 0.8; h.M[13] = h.p[1]; }
    for (let s = SPRUNG.ende + 4; s < MOND.luecke - 2; s += 1.7) {
      const t = dorf(s) > 0.2, gl2 = Math.abs(s - ZUG.gleis) < 9;
      for (const seite of [-1, 1]) if (z() < (t ? 0.35 : 0.8)) { const nah = !t && z() < 0.55, x = seite * (nah ? z.von(8.6, 20) : z.von(t ? 27 : 14, 95)); if ((gl2 && Math.abs(x) > 6) || (x > 0 && x < 13 && hang(s) > 0.1)) continue; sache(2, s, x, boden(2, s, x) - 0.3, "tanne", { w: z.von(5.5, 12), m: [0.5, 1, 0.5], gier: z() * 6, f: [0.7, 0.8, 0.95] }); }
      if (!t && z() < 0.25) { const x = (z() < 0.5 || hang(s) > 0.1 ? -1 : 1) * z.von(6.8, 9), g = z.von(0.4, 1.3); sache(2, s, x, boden(2, s, x), "stein", { w: g, gier: z() * 6 }); }
    }
    for (let s = SPRUNG.ende + 20; s < MOND.rampe; s += 26) if (dorf(s) < 0.2 && Math.abs(s - ZUG.gleis) > 30) for (const x of [-6.3, 6.3]) if (x < 0 || hang(s) < 0.2) sache(2, s, x, 0, "pfahl", { m: [0.09, 2.2, 0.09], lag: L.schnee, f: [0.95, 0.35, 0.05] });
    for (let s = 2884; s < MOND.rampe - 4; s += 7.5) kantenPfahl(2, s, 6.3, z);
    for (let s = DORF.von + 20; s < DORF.bis; s += 30) { const x = z() < 0.5 ? -7 : 7; sache(2, s, x, 0.1, "pfahl", { m: [0.11, 4.4, 0.11], lag: L.basalt, f: [0.3, 0.3, 0.3] }); sache(2, s, x, 4.55, "licht", { m: [0.34, 0.44, 0.34], f: [1, 0.72, 0.4] }); }
    // Käsemond: Brocken, schwebende Stücke, Lampen am Strassenrand, Fahnen
    for (let s = MONDVON; s < ALL.luecke - 2; s += 2.3) {
      if (inLuecke(3, s)) continue; const seite = z() < 0.5 ? -1 : 1, lag = () => (z() < 0.6 ? L.emmentaler : L.mond);
      if (z() < 0.4 && s > MOND.ende && grat(s) < 0.1) { const x = seite * z.von(7.6, 11), g = z.von(0.4, 1.5); if (boden(3, s, x) < 2) sache(3, s, x, boden(3, s, x) + g * 0.15, "stein", { w: g, m: [1.2, 0.8, 1], gier: z() * 6, lag: lag() }); }
      if (z() < 0.45) { const x = seite * z.von(18, 80), g = z.von(1.5, 7); sache(3, s, x, boden(3, s, x) + g * 0.12, "stein", { w: g, m: [1.1, z.von(0.7, 1.5), 1], gier: z() * 6, lag: lag() }); }
      if (z() < 0.16) { const x = seite * z.von(12, 60), g = z.von(0.8, 4.5); sache(3, s, x, z.von(9, 32), "stein", { w: g, m: [1.2, 0.8, 1], q: qLage(z() * 6, z() * 6), lag: L.emmentaler }); }
    }
    for (let s = MOND.ende + 8; s < ALL.rampe; s += grat(s) > 0.3 ? 9 : 21) if (!inLuecke(3, s)) for (const x of [-6.2, 6.2]) { sache(3, s, x, 0, "pfahl", { m: [0.1, 1.5, 0.1], lag: L.schnee, f: [0.5, 0.5, 0.55] }); sache(3, s, x, 1.6, "licht", { m: [0.17, 0.17, 0.17], f: [0.3, 0.62, 1] }); }
    for (const [s, x] of [[3420, -9], [3706, 9.5], [3921, -8.6]]) { const h = boden(3, s, x); sache(3, s, x, h - 0.2, "pfahl", { m: [0.08, 5.4, 0.08], lag: L.schnee, f: [0.8, 0.8, 0.85] }); const r = Math.sign(-x); sache(3, s, x + r * 1.05, h + 4.2, "quader", { m: [2, 2, 0.06], lag: L.schnee, f: [0.85, 0.02, 0.03], hart: false }); sache(3, s - 0.05, x + r * 1.05, h + 4.2, "quader", { m: [1.3, 0.4, 0.08], lag: L.schnee, f: [1, 1, 1] }); sache(3, s - 0.05, x + r * 1.05, h + 4.2, "quader", { m: [0.4, 1.3, 0.08], lag: L.schnee, f: [1, 1, 1] }); }
    for (const [s, x, g] of [[3436, 34, 0.6], [3652, 42, 2.4], [3745, 30, 4]]) sache(3, s, x, boden(3, s, x) - 0.2, "faehre", { w: 1.25, gier: g });
    // Abrisskanten: Brocken am Rand der Schluchten
    for (const j of SPRUENGE) for (const w of Object.keys(j.tief || {}).map(Number)) if (w < 4) for (const [s, dir] of [[j.luecke, -1], [j.ende, 1]]) {
      if ((w !== j.w && dir < 0) || (w !== (j.w2 ?? j.w) && dir > 0) || s >= GEL[w].bis) continue; if (j === BRUECKE) continue;
      for (let k = 0; k < 16; k++) { const x = z.von(-7, 7), g = z.von(0.6, 1.9); sache(w, s - dir * z.von(0, 0.9), x, -z.von(0.3, 1.4), "stein", { w: g, m: [1.3, 0.7, 1], gier: z() * 6, lag: w === 1 ? L.basalt : w === 3 ? L.emmentaler : L.mauer }); }
    }
  }

  // ---------------------------------------------------------------------------
  // 5  Hindernisse und Ereignisse
  // ---------------------------------------------------------------------------
  // Alles, was sich bewegt, hängt am Abstand zum Laster und nicht an der Uhr:
  // Ein Bus, der bei Meter 500 im Weg steht, steht dort bei jedem Tempo.
  // So bleibt jede Stelle fair, und es gibt immer eine freie Spur.
  //   hart: kostet Käse (Fahrzeug 4, Fels 2) · weich, aus Holz oder Schnee: zerspringt
  const SP = 3.4;
  // So viele Meter vor dem Laster steht jede Gefahr erkennbar in ihrer Spur: je Welt
  // rund zweieinhalb Sekunden Fahrt. Meteoriten schlagen später ein, dort warnt
  // vorher der Ring am Boden.
  const WEITE = [88, 100, 106, 106, 104], EINSCHLAG = 62, AUFSETZEN = 66;
  const ARTEN = {
    stein: { hart: 2, hw: 0.95, hl: 0.9, h: 1.7 }, roll: { hart: 2, hw: 1.1, hl: 1.0, h: 2.1 }, meteor: { hart: 2, hw: 1.1, hl: 1.1, h: 1.7 },
    bus: { hart: 4, hw: 1.35, hl: 3.7, h: 3, v: 0.5, punkte: 20 }, auto: { hart: 4, hw: 1.0, hl: 1.8, h: 1.7, v: 0.62, punkte: 12 }, dreirad: { hart: 4, hw: 0.9, hl: 1.7, h: 1.9, v: 0.42, punkte: 12 }, traktor: { hart: 4, hw: 1.2, hl: 2.7, h: 3, v: 0.25, punkte: 15 }, rover: { hart: 4, hw: 1.3, hl: 1.8, h: 1.9, v: 0.45, punkte: 15 }, satellit: { hart: 4, hw: 1.35, hl: 1.5, h: 3.2, v: 0.3, punkte: 15 },
    heli: { hart: 4, hw: 2.2, hl: 3, h: 3, wrack: true, punkte: 20 }, faehre: { hart: 4, hw: 2.1, hl: 2.1, h: 4.6, wrack: true, punkte: 20 },
    schranke: { hw: 5.4, hl: 0.2, h: 1.6, punkte: 5 }, zaun: { hw: 1.7, hl: 0.2, h: 1.3, punkte: 2.5 }, kisten: { hw: 1.2, hl: 0.8, h: 1.8, punkte: 3 }, stand: { hw: 1.7, hl: 1.5, h: 3, punkte: 6 }, schneemann: { hw: 0.8, hl: 0.7, h: 2.2, punkte: 4 },
    kaese: { hw: 1.0, hl: 0.9, h: 1.6 }, rampe: { hw: 1.75, hl: 0, h: 0 },
  };
  // Die Strecke als Text. Jede Reihe: Meter, dann links, Mitte, rechts (Punkt = frei).
  // Hinter einem Wagen steht, aus welcher Spur er kommt: < links, | Mitte, > rechts.
  // Ein Abschnitt hat eine oder mehrere Fassungen; für jede Fahrt und jede Runde wird
  // neu gewählt (streckeWaehlen). Kurven, Sprünge und grosse Szenen bleiben, wo sie sind.
  // In der ersten Runde sind die ersten drei Welten luftiger (runde1); wer es ins zweite
  // Mal schafft, bekommt die engen Fassungen (danach).
  const ZEICHEN = { s: "stein", r: "roll", m: "meteor", z: "zaun", k: "kisten", n: "schneemann", g: "stand", q: "schranke", a: "auto", d: "dreirad", t: "traktor", o: "rover", l: "satellit", b: "bus", h: "heli", f: "faehre", c: "kaese", u: "rampe" };
  const SPUREN = [-SP, 0, SP], VERSETZT = { stand: [-4, 0, 4], bus: [-0.6, 0, 0.7], heli: [-2.8, 0, 2.8], faehre: [-2.9, 0, 2.9] };
  const STRECKE = [
    // Pass – sanft anfangen, dann kommt der Berg herunter
    ["96.q. 140z.k 172.s. 204s.u"],
    {
      runde1: [
        "236.cs 272s.z 308..s 344as.| 382.zk 418s.s",
        "234s.. 270.zs 306ss. 342..a| 380s.. 416zs.",
        "236..r 272s.k 310zs. 346s.a| 386ks. 420s.z",
        "235s.. 272z.s 308a.c| 346.sk 384r.s 420ks.",
      ],
      danach: [
        "232.cs 258s.. 284.zs 312as.| 340.rk 366rs. 394.zr 420.sr",
        "232r.. 256sks 283szr 314ssk 338zr. 368k.r 395zac> 420s.z",
        "233..s 259k.a| 283ss. 313zkr 338z.s 367r.z 395ssz 421scs",
        "232s.z 257ss. 283as.> 311.zs 342r.z 368csz 396ss. 419kzs",
      ],
    },
    // mitten in der Lawine: nur Holz, man sieht kaum etwas
    ["478.z. 502..k 526zz."],
    { runde1: ["588.s. 622b..>"], danach: ["588.ss 622b..>"] },
    ["644z.z"],
    {
      runde1: [
        "766s.z 806.ks 846sa.< 890s..",
        "768.sk 808ak.> 848.ss 890r.z",
        "766..s 806ss. 848k.r 888.za|",
        "767zr. 806s.. 846.ss 888s.k",
      ],
      danach: [
        "764as.> 790r.z 816s.r 842.ss 868.za| 892s.k",
        "765s.z 785ssu 820s.. 845z.s 867.ak< 891s.s",
        "763ks. 788.sz 817.ar 843s.s 868ks. 892zrr",
        "763.zs 788ak.> 815.ss 840.zt| 868rr. 892zr.",
      ],
    },
    ["914zzz 958.q."],
    // Lavafeld
    {
      runde1: [
        "1066m.. 1102.zs 1140d..> 1190.u.",
        "1065.m. 1102k.s 1140..a< 1190su.",
        "1065m.k 1102.s. 1140a..| 1190.zu",
        "1066k.m 1102d..| 1140.zs 1190.mu",
      ],
      danach: [
        "1064ms. 1090.zm 1116sm. 1142ds.> 1168.sz 1190su.",
        "1064.mm 1092kmm 1118.sk 1142m.k 1166a.s 1190.su",
        "1064m.k 1092dk.| 1117.sm 1141m.m 1170m.k 1189mmu",
        "1063k.m 1089dz.> 1114.sz 1142.ss 1166zkm 1191mum",
      ],
    },
    // Stadt am Vulkan
    ["1218g.g"],
    {
      runde1: [
        "1240s.z 1278..d| 1316sk. 1354.m. 1394..u 1434m.z",
        "1240s.z 1278.ks 1316a..> 1354.m. 1394.zs 1432m.k",
        "1241k.g 1278.s. 1316m.k 1354s.d| 1394ug. 1434m.s",
        "1240s.z 1278.s. 1316k.s 1354.d.> 1394s.u 1434m.z",
      ],
      danach: [
        "1240s.z 1266s.d| 1292.sm 1318sk. 1346sku 1382az.| 1404.zm 1430mz.",
        "1240s.z 1265s.s 1291a.s> 1315.mk 1340.ss 1378mkk 1399ugm 1429m.s",
        "1241ksg 1267gzs 1290m.k 1317.md 1341sg. 1376d.m| 1400.us 1430m.s",
        "1240s.z 1265ss. 1293s.k 1318d.m> 1346.uz 1383sm. 1406s.k 1430m.m",
      ],
    },
    {
      runde1: [
        "1460.gs 1496d..> 1534.ks 1580s.k",
        "1460rg. 1496k.r 1534z.a< 1580s..",
        "1460sd. 1498u.g 1540.k. 1582zs.",
        "1460.m. 1496r.k 1534d..| 1580.z.",
      ],
      danach: [
        "1456.gs 1482ds.> 1508.ks 1534ss. 1562.ks 1590.ss",
        "1455rgm 1484k.r 1507m.s 1535ds.| 1563.ks 1591ssz",
        "1457sd. 1478u.g 1513s.m 1534.kr 1562zs. 1590s.s",
        "1456mm. 1484r.k 1506d.s| 1536.rz 1563rk. 1591rgk",
      ],
    },
    ["1612g.g"],
    // Heli, Lavaspalte, dann bricht die Strasse weg
    { runde1: ["1636.rk 1668s.. 1704h.. 1738..m 1766s.k"], danach: ["1636.rs 1666sz. 1704h.. 1738.km 1764ss."] },
    ["1862s.."],
    // Bergdorf
    {
      runde1: [
        "2222.ns 2254ts. 2286..s 2318n.a| 2352ss. 2386.cs 2418s.k",
        "2222a.s 2256cns 2288s.k 2320.us 2356s.s 2388ns. 2418..r",
        "2222.ks 2254ss. 2286..c 2318n.a| 2350sk. 2384s.z 2416r.s",
        "2223s.z 2255ruz 2290..s 2322car< 2356..n 2388.sk 2418s.r",
      ],
      danach: [
        "2222.ns 2250ts. 2278.ns 2304n.a| 2330ssu 2366ca.> 2392sz. 2418.ss",
        "2222a.s 2246cns 2276za. 2299rus 2334.rs 2371ns. 2395s.z 2418.nr",
        "2222.ks 2251ss. 2273ssc 2300n.a| 2326ss. 2360sku 2395.rz 2418r.s",
        "2223s.z 2248ruz 2283z.s 2307car< 2331r.n 2366.ar< 2394s.n 2419.sr",
      ],
    },
    ["2442gng"],
    {
      runde1: [
        "2468.sa< 2500sk. 2532..b< 2564.z. 2596s.z 2626.na| 2656ss.",
        "2468s.s 2500.na| 2532sr. 2564.n. 2596.ss 2628sk. 2656..s",
        "2467k.s 2500a.g| 2532.s. 2564..b< 2598r.. 2630.sk 2656s.s",
        "2469s.. 2500s.a< 2532.sn 2564g.s 2596b..> 2630.ks 2656sz.",
      ],
      danach: [
        "2468.sa< 2494sk. 2524..b< 2552.zs 2578t.z 2604.ns 2630.sa| 2656sz.",
        "2468sns 2492.na| 2524sr. 2550ss. 2577ssn 2602.ks 2628sa. 2655r.s",
        "2467k.s 2495a.g| 2522.sk 2551..b< 2578r.r 2606.st< 2632sg. 2656s.s",
        "2469sg. 2492s.a< 2523ss. 2552g.s 2579ssn 2604b..> 2630s.s 2656sz.",
      ],
    },
    ["2680.q."],
    // Waldkurven am Hang, dann der Sprung zum Mond
    {
      runde1: [
        "2868r.z 2902z.r 2936s.. 2970.zs 3004s.. 3038ra.> 3074k.s",
        "2868a.z| 2903.s. 2936z.r 2970rk. 3004..s 3038.ss 3076s.k",
        "2868.zr 2902s.. 2936r.t< 2970ns. 3004..s 3040s.r 3077zs.",
        "2868s.n 2902.ar 2938..r 2970s.z 3004.sr 3042r.k 3077.sz",
      ],
      danach: [
        "2868r.z 2896r.z 2919s.n 2944r.s 2974zs. 3000s.s 3022ra.> 3051k.s 3077.ns",
        "2868a.z| 2895.sn 2918z.r 2943r.. 2967rus 3002.rz 3027ss. 3053krk 3076rr.",
        "2868.zr 2896s.z 2922r.t< 2944ns. 2971.zr 2998r.r 3025.sr 3048zrn 3077zs.",
        "2868s.n 2892.ar 2922r.r 2948s.r 2974.sr 2999..r 3025rrn 3050sz. 3077zrz",
      ],
    },
    ["3104zzz"],
    // Käsemond
    [
      "3440.ks 3465s.z 3491rks 3519.om> 3542s.m 3571kr. 3590z.r",
      "3439sks 3464mk. 3494.sm 3516.os> 3542s.m 3570mkm 3590ksk",
      "3440r.r 3468.rr 3491.kr 3517.os> 3542m.k 3570m.k 3589s.m",
      "3441k.m 3464s.s 3494mk. 3516.mo 3542mk. 3571mm. 3590mz.",
    ],
    [
      "3722.so< 3748sk. 3782..f 3812mz. 3838.zs 3864so.< 3890.mk",
      "3722mzs 3748k.s 3782f.. 3812.om< 3838k.m 3864os. 3890.ks",
      "3722zs. 3748m.o 3782f.. 3812mks 3838.ms 3864.mo| 3890zm.",
      "3722.km 3748.mo< 3782..f 3812o.m| 3838.sm 3864ks. 3890m.k",
    ],
    ["3912zz."],
    // Milchstrasse
    [
      "4087k.s 4114krs 4144.ls< 4173s.m 4200s.k 4230l.m> 4255.mk",
      "4088z.m 4116.ks 4144lm.| 4172.km 4200m.s 4229.sz 4255m.l",
      "4087mk. 4116.lk< 4144s.m 4173rm. 4201zks 4228.sl< 4255ks.",
      "4088m.s 4115zr. 4145.lk 4172s.r 4198lz. 4229.km 4257rm.",
    ],
    ["4280.g."],
    [
      "4452mk. 4481l.m| 4509.rk 4541kmk 4560l.m> 4594.ss 4618.mr",
      "4453m.s 4480zmk 4512.lr 4538r.s 4566sr. 4593ls.| 4618.rk",
      "4451k.m 4483.ls> 4511s.k 4542.rs 4564kzs 4591r.l< 4618z.s",
      "4451.s. 4480.lz> 4510r.m 4540.ks 4563kl.< 4590r.r 4618.ss",
    ],
  ];
  let wahlWurf = Math.random, kaeseWurf = wuerfel(1); const wahl = []; // welche Fassung je Abschnitt gerade steht
  function streckeWaehlen() {
    const plan = []; STRECKE.forEach((abschnitt, i) => {
      const fassungen = Array.isArray(abschnitt) ? abschnitt : spiel.runde ? abschnitt.danach : abschnitt.runde1, n = fassungen.length, neu = n > 1 && wahl[i] !== undefined; let k = Math.floor(wahlWurf() * (neu ? n - 1 : n)); if (neu && k >= wahl[i]) k++; wahl[i] = k; // nie zweimal hintereinander dieselbe
      for (const reihe of fassungen[k].split(" ")) { const [, m, spuren, her] = /^(\d+)(...)([<|>]?)$/.exec(reihe), s = +m; for (let x = 0; x < 3; x++) { const typ = ZEICHEN[spuren[x]]; if (typ) plan.push([s, (VERSETZT[typ] || SPUREN)[x], typ, her && ARTEN[typ].v ? SPUREN["<|>".indexOf(her)] : undefined]); } }
    }); return plan;
  }
  // Häuser, die in die Luft gehen, wenn der Laster noch ein Stück davor ist
  const KNALL = [[1256, -1], [1302, 1], [1354, -1], [1406, 1], [1454, -1], [1496, 1], [1534, -1], [2340, 1], [2396, -1], [2434, 1], [2490, -1], [2546, 1], [2602, -1], [2636, 1], [2668, -1]];
  // Lavafontänen neben der Strasse und in den Spalten
  const FONTAENEN = [[1029, 17], [1054, -19], [1109, 16], [1146, -18], [1360, 11.5], [1400, 11.5], [1450, 11.5], [1490, 11.5], [1662, 17], [1736, -18], [1806, -8], [1813, 7], [1820, -4], [1826, 9], [1888, -9], [1939, 9], [1991, -10], [2043, 9], [2096, -9], [2106, 8], [2122, -5], [2134, 6]];

  const T = { s: 0, x: 0, h: 0, v: 0, vx: 0, vh: 0, luft: false, g: 17, rad: 0, lenk: 0, gier: 0, roll: 0, nick: 0, fed: 0, fedV: 0, schub: 0, schutz: 0, kratzt: 0, luftZeit: 0, tot: 0, dreh: 0, mauer: 0, prall: 0, rand: 0, sturz: null, ruht: 0, russ: 0, kipp: 0, kippV: 0, kopf: 0, schweb: 0 };
  const spiel = { zustand: "laden", welt: 0, runde: 0, zeit: 0, echt: 0, start: 0, punkte: 0, mal: 1, kette: 0, ketteZeit: 0, kaese: 12, kaputt: 0, tempo: 1, lupe: 0, lupeT: 1, bruch: -1, blitz: 0, blitzF: [1, 1, 1], beben: 0, sog: 0, innen: 0, rot: 0, best: 0, auto: false, meter: 0, wechsel: 0, weiss: 0, quer: 0, schnee: 0, lawine: 0, bricht: -1, glut: 0, nach: 0, ausUhr: 0, dunst: 0, dunstF: [1, 1, 1], misch: 1, vorher: 0, station: -1 };
  let HI = [], ladung = [], knalle = [], turm = null;
  const lawine = { an: 0, vor: -40, wolken: [] };
  const zug = { u: 999 };

  function rundeStellen() {
    spiel.muh = spiel.glutTon = spiel.wolkenTon = false; SX = {}; for (const l of DECKEL) l.platsch = false;
    HI = streckeWaehlen().map(([s, x, typ, x0]) => {
      return { s, x, x0, typ, a: ARTEN[typ], weg: false, F: WEITE[weltBei(s)], hupf: -1, vorbei: false, nah: 9, saat: streu(s, x * 10 + 7), dreh: streu(s, 3) * 6, laut: false };
    });
    // Ein Wagen schert erst ein, wenn er am nächsten Hindernis seiner neuen Spur vorbei ist
    for (const o of HI) if (o.a.v && o.x0 !== undefined) { let d = 1e9; for (const p of HI) if (p.a.hart && !p.a.v && p.s > o.s + 1 && Math.abs(p.x - o.x) < p.a.hw + o.a.hw) d = Math.min(d, p.s - o.s - 5); o.quer = kl(d / o.a.v, 62, o.F - 4); }
    knalle = KNALL.map(([s, seite]) => { let b = null, d = 99; for (const h of HAEUSER) { if (h.w !== weltBei(s) || h.stadel || Math.sign(h.x) !== seite || Math.abs(h.x) > 26) continue; const e = Math.abs(h.s - s); if (e < d) { d = e; b = h; } } return { s: b.s, x: b.x, haus: b, weg: false, meteor: false }; });
    for (const h of HAEUSER) h.zeit = -1;
    for (const w of SACHEN) for (const f of w.values()) for (const e of f) e.weg = e.gez = false;
    Object.assign(spiel, { lawine: 0, bricht: -1, weiss: 0, quer: 0, nach: 0, station: -1, stTon: false, stDurch: false }); for (const l of DECKEL) l.zeit = -1;
    turm = { s: 1557, x: 13.2, zeit: -1, um: 0, kaputt: -1 }; spiel.bruch = -1; zug.u = 999; zug.laut = zug.laut2 = zug.bum = false;
  }

  // ---------------------------------------------------------------------------
  // 6  Trümmer, Funken, Explosionen
  // ---------------------------------------------------------------------------
  // Trümmer fliegen in Streckenkoordinaten (s, x, h) und prallen am Boden ab.
  const TR = [], KL = []; const TRMAX = () => (bild.klein ? 150 : 260);
  function truemmer(s, x, h, vs, vx, vh, typ, o = {}) {
    if (TR.length > TRMAX()) TR.shift();
    // Was herumfliegt, soll keine Gefahr verdecken: zur Seite und nach hinten weg
    if (spiel.zustand === "faehrt" && !o.kaese && Math.abs(x) < 7 && s > T.s - 3) { const sg = Math.abs(x) > 1.4 ? Math.sign(x) : Math.sign(vx) || 1; vx = sg * Math.max(Math.abs(vx), zu(6.5, 12)); vs = Math.min(vs, T.v * zu(0.35, 0.8)); if (vh > 2) vh *= 1.15; }
    const w = [zu(-1, 1), zu(-1, 1), zu(-1, 1)], l = Math.hypot(...w) || 1;
    TR.push({ s, x, h, vs, vx, vh, typ, w: o.w ?? 1, m: o.m || [1, 1, 1], lag: o.lag ?? -1, f: o.f || [1, 1, 1], glut: o.glut || 0, q: o.q || qLage(zu(6), zu(6)), a: w.map((v) => v / l), dw: o.dw ?? zu(4, 14), alter: 0, leben: o.leben || zu(2.2, 3.6), r: o.r ?? 0.3, sprung: o.sprung ?? 0.42, kaese: o.kaese || false, rauch: o.rauch || 0, roll: o.roll || false });
    return TR[TR.length - 1];
  }
  const FI = []; // Effektfilme
  function film(p, w, art, o = {}) { if (FI.length > (bild.klein ? 44 : 90)) { const i = FI.findIndex((f) => f.art !== 6 && f.art !== 10 && f.art !== 11); FI.splice(Math.max(0, i), 1); } const stehend = art === 2 || art === 4 || art === 6, neu = {}; FI.push(Object.assign(neu,{ p: [...p], w, art, b: o.b || 0, fps: o.fps || 24, ende: o.ende ?? (art === 0 || art === 4 || art === 5 || (art > 9 && art < 15) ? 24 : 15), d: o.d ?? (stehend || art > 8 ? 0 : zu(TAU)), deck: o.deck ?? 1, f: o.f || [1, 1, 1], v: o.v || [0, 0, 0], wachs: o.wachs || 0, warte: o.warte || 0, bis: o.bis || 0, bis0: o.bis || 0 })); return neu; }
  // Teilchen: feste Zahl Plätze im Kreis
  const PN = bild.klein ? 700 : 1300, PB = 18, PA = new Float32Array(PN * PB); let pNaechst = 0;
  function teil(p, vx, vy, vz, w0, w1, leben, r, g, b, a, art = 0, fall = 0, brems = 1.2) { const o = pNaechst * PB; pNaechst = (pNaechst + 1) % PN; PA[o] = p[0]; PA[o + 1] = p[1]; PA[o + 2] = p[2]; PA[o + 3] = vx; PA[o + 4] = vy; PA[o + 5] = vz; PA[o + 6] = 0; PA[o + 7] = leben; PA[o + 8] = w0; PA[o + 9] = w1; PA[o + 10] = r; PA[o + 11] = g; PA[o + 12] = b; PA[o + 13] = a; PA[o + 14] = art; PA[o + 15] = fall; PA[o + 16] = brems; }
  function funken(p, n, kraft, o = {}) { const f = o.f || [1, 0.62, 0.2]; for (let i = 0; i < n; i++) { const w = zu(TAU), e = zu(-0.2, 1), c = Math.sqrt(Math.max(0, 1 - e * e)), k = kraft * zu(0.35, 1); teil(p, Math.cos(w) * c * k + (o.v?.[0] || 0), e * k + (o.v?.[1] || 0), Math.sin(w) * c * k + (o.v?.[2] || 0), o.w || zu(0.03, 0.08), 0.01, zu(0.5, 1.3), f[0], f[1] * zu(0.7, 1), f[2], 1, 1, 16, 0.9); } }
  function wolke(p, n, kraft, w, farbe, deck = 0.4, leben = 1.6) { for (let i = 0; i < n; i++) { const a = zu(TAU), k = kraft * zu(0.3, 1); teil([p[0] + zu(-1, 1) * w * 0.4, p[1] + zu(0, 0.6) * w * 0.4, p[2] + zu(-1, 1) * w * 0.4], Math.cos(a) * k, zu(0.1, 0.8) * k * 0.6, Math.sin(a) * k, w * zu(0.35, 0.6), w * zu(1, 1.7), leben * zu(0.6, 1.2), farbe[0], farbe[1], farbe[2], deck * zu(0.6, 1), 0, -0.6, 2.2); } }
  const LICHTER = []; function licht(p, r, f, dauer) { if (LICHTER.length >= 4) LICHTER.shift(); LICHTER.push({ p: [...p], r, f, t: 0, dauer }); }

  const STAUB = [[0.95, 0.96, 1], [0.34, 0.27, 0.25], [0.86, 0.92, 1], [0.98, 0.86, 0.56], [0.9, 0.95, 1]];
  const STEINART = ["brocken", "glutstein", "brocken", "asteroid", "asteroid"], STEINFARBE = [[1, 1, 1], [1.15, 1.1, 1.1], [0.85, 0.92, 1.05], [0.62, 0.58, 0.62], [1.05, 1, 1]]; // je Welt der passende Brocken
  function stoss(st, abstand = 0) { const k = st / (1 + Math.max(0, abstand) * 0.035); spiel.beben = Math.min(1.6, Math.max(spiel.beben, k)); return k; }

  // Rauchsäule mit Feuer am Fuss: bleibt stehen, bis der Laster vorbei ist
  function saeule(s, x, h, w, warte = 0, bis = 11) { const p = ort(s, x, h + w * 0.93); film(p, w, 6, { ende: 1e9, b: zu(16), fps: 13, warte, deck: 0.95, bis }); }
  // Explosion, von innen nach aussen: Lichtblitz, Funkenstern, Feuerpilz mit
  // Nebenbällen, Druckwelle am Boden, Rauch, Trümmer
  function knall(s, x, h, g, o = {}) {
    const p = ort(s, x, h), fern = s - T.s, w = spiel.welt, feuer = o.feuer !== false, gross = g >= 4.2 && fern > 13 && !o.luft, lang = 1 / (0.72 + g * 0.05);
    if (feuer) {
      const k = w === 0 ? 0.34 : w === 2 ? 0.55 : w >= 3 ? 0.45 : 0.6;
      film([p[0], p[1] + g * 0.5, p[2]], g * 3.6, 8, { fps: 15 / 0.2, d: 0, f: [1.5, 1.05, 0.6] });
      film([p[0], p[1] + g * 0.6, p[2]], g * 2.5, 5, { fps: 34 * lang });
      if (gross) {
        const W = g * 1.75; film(ort(s, x, h + W * 0.89), W, 4, { fps: 20 * lang, b: 0, wachs: 0.06 });
        const n = bild.klein ? 1 : 2 + (g > 6 ? 1 : 0); for (let i = 0; i < n; i++) film([p[0] + zu(-1, 1) * g * 0.9, p[1] + zu(0.4, 1.3) * g * 0.6, p[2] + zu(-1, 1) * g * 0.9], g * zu(0.6, 1), 0, { fps: zu(17, 26) * lang, warte: zu(0.08, 0.42), wachs: 0.4, v: [0, 3, 0] });
      } else {
        film([p[0], p[1] + g * 0.55, p[2]], g * 1.5, 0, { fps: 20 * lang, wachs: 0.35, v: [0, 2, 0] });
        const n = Math.min(3, 1 + Math.round(g / 3)); for (let i = 0; i < n; i++) film([p[0] + zu(-1, 1) * g * 0.7, p[1] + zu(0.2, 1) * g * 0.7, p[2] + zu(-1, 1) * g * 0.7], g * zu(0.7, 1.15), 0, { fps: zu(17, 26) * lang, warte: zu(0.02, 0.22), wachs: 0.4, v: [0, 3, 0] });
      }
      licht([p[0], p[1] + g * 0.6, p[2]], g * 8.5, [10 * k, 4.6 * k, 1.4 * k], 0.85); funken([p[0], p[1] + 0.6, p[2]], Math.min(bild.klein ? 30 : 60, 12 + g * 7), 10 + g * 2.4);
    }
    if (!o.luft) film([p[0], p[1] - h + 0.25, p[2]], g * (feuer ? 4.6 : 3), 7, { fps: 15 / 0.6, d: 0, f: feuer ? [1.3, 0.72, 0.36] : STAUB[w].map((v) => v * 0.6), deck: feuer ? 0.9 : 0.5 });
    wolke([p[0], p[1] + g * 0.3, p[2]], 5 + g, 4 + g, g * 1.0, feuer && w === 1 ? [0.2, 0.17, 0.17] : STAUB[w], 0.42, 2);
    // Staub, den die Druckwelle vor sich her treibt
    if (!o.luft) { const ring = 14; for (let i = 0; i < ring; i++) { const a = (i / ring) * TAU, k = 11 + g * 3; teil([p[0], p[1] + 0.3, p[2]], Math.cos(a) * k, 0.8, Math.sin(a) * k, g * 0.3, g * 0.9, 0.8, STAUB[w][0], STAUB[w][1], STAUB[w][2], 0.32, 0, 0, 2.4); } }
    const m = Math.min(bild.klein ? 18 : 30, 6 + g * 3); for (let i = 0; i < m; i++) { const a = zu(TAU), k = zu(3, 7 + g * 1.4), holz = o.stoff === "holz" ? 1 : o.stoff === "stein" ? 0 : Math.random() < 0.5; truemmer(s + zu(-1, 1), x + zu(-1, 1), h + zu(0.3, 1.4), Math.cos(a) * k + (o.mit || 0), Math.sin(a) * k, zu(5, 9 + g * 1.3), holz ? "quader" : "stein", holz ? { m: [zu(0.08, 0.2), zu(0.06, 0.12), zu(0.7, 2.2)], lag: L.holz, f: feuer ? [0.5, 0.38, 0.3] : [0.85, 0.75, 0.65], glut: feuer && Math.random() < 0.35 ? 0.9 : 0, rauch: feuer && Math.random() < 0.25 ? 1 : 0 } : { w: zu(0.15, 0.55), lag: w === 1 ? L.basalt : w === 3 ? L.emmentaler : w === 4 ? L.milch : w === 2 && Math.random() < 0.5 ? L.schnee : L.fels, glut: feuer && w === 1 ? 0.5 : 0, rauch: feuer && Math.random() < 0.2 ? 1 : 0 }); }
    // Was in der Nähe steht, fliegt mit
    imUmkreis(w, s - g * 1.3, s + g * 1.3, (e) => { const dx = e.x - x, ds = e.s - s, d = Math.hypot(dx, ds); if (d < g * 1.35 && Math.abs(e.h) < 7) wegsprengen(e, ds * 1.5 + zu(-2, 2), dx * 1.6 + zu(-2, 2), zu(5, 10)); });
    const k = stoss(kl(0.35 + g * 0.11, 0, 1.25), fern); if (feuer && fern < 40) spiel.blitz = Math.max(spiel.blitz, k * (w > 2 ? 0.08 : 0.2)), (spiel.blitzF = [1, 0.8, 0.5]);
    ton.explosion(g, fern, x, feuer); if (fern < 25) schuetteln(kl(g * 0.4, 0.5, 2.4));
  }
  function wegsprengen(e, vs, vx, vh) { e.weg = true; truemmer(e.s, e.x, e.h + (e.typ === "tanne" ? 0.2 : 0), vs, vx, vh, e.typ, { w: e.w, m: e.m, lag: e.lag, f: e.f, q: [e.d[4], e.d[5], e.d[6], e.d[7]], dw: e.typ === "tanne" ? zu(1.5, 3) : zu(4, 10), leben: 3.2 }); }
  function hausKnall(h, kraft = 10) {
    if (h.zeit >= 0) return; h.zeit = 0; h.kraft = kraft; const r = h.mass.t / 2; const vorn = h.x - Math.sign(h.x) * r;
    knall(h.s, vorn, 1.2, 6.8, { stoff: "holz" }); const p = ort(h.s, h.x, h.mass.h * 0.8); film(p, 8, 0, { warte: 0.16, fps: 17, wachs: 0.3 }); film([p[0], p[1] + 3, p[2]], 6, 5, { warte: 0.3, fps: 26 });
    saeule(h.s, vorn + Math.sign(h.x) * 3, 0, 8.5, 0.7);
    for (let i = 0; i < 12; i++) truemmer(h.s + zu(-4, 4), vorn, zu(1, h.mass.h), zu(-9, 5), -Math.sign(h.x) * zu(1, 8), zu(5, 14), "quader", { m: Math.random() < 0.5 ? [zu(0.15, 0.3), zu(0.12, 0.2), zu(1.4, 3.4)] : [zu(0.4, 1.1), zu(0.12, 0.3), zu(0.5, 1.2)], lag: Math.random() < 0.6 ? L.holz : L.mauer, f: [0.55, 0.45, 0.4], glut: Math.random() < 0.4 ? 0.8 : 0, rauch: Math.random() < 0.3 ? 1 : 0, leben: 3.6 });
    imUmkreis(spiel.welt, h.s - 7, h.s + 7, (e) => { if (Math.sign(e.x) === Math.sign(h.x) && Math.abs(e.x) < 9) wegsprengen(e, zu(-4, 6), -Math.sign(h.x) * zu(3, 8), zu(4, 9)); });
    ton.spiel("k-stein", 0.7, 0.9, h.x); ton.spiel("k-holz", 0.7, 0.85, h.x);
  }

  // --- Ladung: zwölf Laibe auf der Brücke ------------------------------------
  function laden() { ladung = []; for (let i = 0; i < 12; i++) { const oben = i >= 6, r = i % 2, z = Math.floor((i % 6) / 2); ladung.push({ x: (r ? 0.46 : -0.46) + (oben ? zu(-0.06, 0.06) : 0), y: oben ? 1.67 : 1.34, z: -0.6 - z * 0.84 + (oben ? zu(-0.04, 0.12) : 0), n: oben ? zu(-0.12, 0.12) : 0, r: oben ? zu(-0.12, 0.12) : 0, w: 0.9, dreh: zu(6), hoch: 0, v: 0 }); } }
  function kaeseWeg(n) {
    for (let i = 0; i < n && spiel.kaese > 0; i++) {
      spiel.kaese--; const k = ladung.pop(); if (!k) break;
      // Der erste Laib rollt vor dem Laster her und lässt sich wieder einfangen. Er
      // zählt: Wo er startet und wie er springt, kommt aus der Saat der Fahrt.
      if (i === 0) {
        const n = spiel.kaese, w = kaeseWurf, e = truemmer(T.s - 0.6 - Math.floor((n % 6) / 2) * 0.84, T.x + (n % 2 ? 0.46 : -0.46), T.h + (n >= 6 ? 1.67 : 1.34), 0, 0, 0, "kaese", { w: k.w, m: [1, 0.32, 1], dw: zu(6, 12), leben: 7, r: 0.4, sprung: 0.55, kaese: true, roll: true, glut: 0.25 });
        TR.pop(); e.vs = T.v * w.von(1.05, 1.2); e.vx = (w() < 0.5 ? -1 : 1) * w.von(1, 4); e.vh = w.von(5, 9); e.frei = 0.7; KL.push(e);
      } else truemmer(T.s + k.z, T.x + k.x, T.h + k.y, T.v * zu(0.5, 0.8), (Math.random() < 0.5 ? -1 : 1) * zu(1, 4), zu(5, 9), "kaese", { w: k.w, m: [1, 0.32, 1], dw: zu(6, 12), leben: 7, r: 0.4, sprung: 0.55, roll: true });
    }
    if (spiel.zustand === "faehrt") verlust(n);
    hud();
  }
  function kaeseDazu() { ton.spiel("k-kaese", 0.7, 1.25); if (spiel.kaese >= 12) { punkte(5); return; } laibDazu(); punkte(3); hud(); }
  function laibDazu() { spiel.kaese++; const i = ladung.length, alt = ladung; laden(); const voll = ladung; ladung = alt; const k = voll[i]; k.hoch = 1.2; ladung.push(k); }

  // --- Punkte ----------------------------------------------------------------
  // Punkte laufen nebenher; ein Wort dazu gibt es nur bei den grossen Szenen. Gezählt wird
  // auch in Bruchteilen (ein Zaun 2,5, 20 Meter 1 Punkt), gezeigt die ganze Zahl.
  function punkte(n, wort) { spiel.kette++; spiel.ketteZeit = 3.6; spiel.mal = Math.min(9, 1 + Math.floor(spiel.kette / 3)); const p = n * spiel.mal; spiel.punkte += p; if (wort && spiel.zustand === "faehrt") schwebe(wort, p); hud(); }
  const schuetteln = (st) => { if (phase === "spiel" && spiel.zustand === "faehrt") kids()?.vibrate?.(Math.round(18 * st)); };
  const lupe = (dauer, f) => { spiel.lupe = dauer; spiel.lupeT = f; };

  // --- Zusammenstoss ---------------------------------------------------------
  function bretter(o, n, mit) { for (let i = 0; i < n; i++) truemmer(o.s + zu(-0.3, 0.3), o.x + zu(-1, 1) * o.a.hw * 0.9, zu(0.3, 1.5), mit * zu(0.7, 1.35), zu(-6, 6), zu(2.5, 9), "quader", { m: [zu(0.1, 0.18), zu(0.05, 0.09), zu(0.5, 1.7)], lag: L.holz, f: [0.95, 0.85, 0.75] }); }
  function treffer(o) {
    o.weg = true; const v = T.v, p = ort(o.s, o.x, 0.9); const g = o.typ;
    if (g === "kaese") { kaeseDazu(); funken(p, 8, 5, { f: [1, 0.85, 0.3] }); return; }
    if (!o.a.hart) {
      spiel.kaputt++;
      if (g === "schranke" || g === "zaun") { bretter(o, g === "zaun" ? 9 : 22, v); ton.spiel("k-holz", 0.95, zu(0.9, 1.15), o.x); stoss(0.5); wolke(p, 4, 5, 1.2, STAUB[spiel.welt], 0.3, 1); }
      if (g === "kisten") { for (let i = 0; i < 7; i++) truemmer(o.s + zu(-0.5, 0.5), o.x + zu(-0.8, 0.8), zu(0.3, 1.6), v * zu(0.6, 1.3), zu(-6, 6), zu(3, 9), "quader", { m: [zu(0.4, 0.75), zu(0.4, 0.7), zu(0.4, 0.75)], lag: L.holz, r: 0.35 }); bretter(o, 8, v); ton.spiel("k-holz", 0.9, 1.1, o.x); stoss(0.42); }
      if (g === "stand") { bretter(o, 18, v); for (let i = 0; i < 8; i++) truemmer(o.s + zu(-1, 1), o.x + zu(-1.2, 1.2), zu(0.8, 2.6), v * zu(0.5, 1.2), zu(-7, 7), zu(3, 11), Math.random() < 0.4 ? "kaese" : "quader", { w: zu(0.35, 0.6), m: Math.random() < 0.5 ? [1, 0.35, 1] : [0.8, 0.8, 0.8], lag: -1, f: [1, 0.8, 0.5] }); for (let i = 0; i < 6; i++) truemmer(o.s + zu(-0.5, 0.5), o.x - 1.4 + i * 0.55, 2.6, v * zu(0.4, 0.9), zu(-6, 6), zu(6, 11), "quader", { m: [0.45, 0.03, zu(1.1, 1.9)], lag: L.schnee, f: i % 2 ? [0.62, 0.12, 0.09] : [0.85, 0.8, 0.72], dw: zu(4, 9) }); ton.spiel("k-holz", 1, 0.85, o.x); ton.spiel("k-blech", 0.35, 1.2, o.x); stoss(0.6); wolke(p, 5, 6, 1.6, STAUB[spiel.welt], 0.35, 1.2); }
      if (g === "schneemann") { film([p[0], p[1] + 0.6, p[2]], 3, 1, { fps: 24 }); for (let i = 0; i < 9; i++) truemmer(o.s, o.x + zu(-0.4, 0.4), zu(0.4, 1.9), v * zu(0.6, 1.3), zu(-6, 6), zu(3, 9), "stein", { w: zu(0.2, 0.6), lag: L.schnee }); ton.spiel("k-schnee", 0.9, 1.1, o.x); stoss(0.35); }
      T.v *= g === "stand" ? 0.95 : 0.975; T.fedV -= 1.5; punkte(o.a.punkte); return;
    }
    // hart: kostet Käse, und was im Weg war, fliegt
    if (T.schutz > 0) { o.weg = false; o.frei = true; return; }
    const seite = Math.sign(T.x - o.x) || 1, wagen = !!(o.a.v || o.a.wrack); T.vx = seite * 7; T.v *= wagen ? 0.58 : 0.7; T.schutz = 1.25; T.fedV -= wagen ? 7 : 5; T.dreh = -seite * (wagen ? 0.5 : 0.35); spiel.rot = 1; lupe(wagen ? 0.6 : 0.35, wagen ? 0.28 : 0.35); spiel.kette = 0; spiel.mal = 1; spiel.kaputt++;
    funken(p, wagen ? 44 : 30, 14); ton.spiel("k-blech", 1, g === "bus" || o.a.wrack ? 0.8 : 1, o.x); schuetteln(wagen ? 6 : 4); stoss(wagen ? 1.35 : 1.05); ton.bass(wagen ? 0.9 : 0.6); kaeseWeg(o.a.hart);
    if (wagen) { truemmer(o.s, o.x, 0.4, v * 0.85, -seite * zu(5, 8), zu(8, 11), g, { q: qLage(Math.PI + rahmen(o.s, {}).h), dw: zu(3, 5), leben: 3.2, r: 0.9, rauch: 2 }); knall(o.s, o.x, 0.8, g === "bus" ? 6 : 4.4, { mit: v * 0.5 }); spiel.punkte += o.a.punkte; }
    else { const art = g === "meteor" ? "glutstein" : STEINART[spiel.welt], f = STEINFARBE[spiel.welt]; for (let i = 0; i < 14; i++) truemmer(o.s, o.x + zu(-0.6, 0.6), zu(0.4, 1.4), v * zu(0.5, 1.3), -seite * zu(-2, 8), zu(3, 11), art, { w: zu(0.12, 0.42), f, m: [1, zu(0.7, 1.2), zu(0.7, 1.2)], glut: g === "meteor" ? 0.8 : 0 }); if (g === "meteor") knall(o.s, o.x, 0.4, 3.4, { mit: v * 0.4 }); else { wolke(p, 8, 7, 1.6, STAUB[spiel.welt], 0.5, 1.4); ton.spiel("k-stein", 1, 1, o.x); } }
    if (spiel.kaese <= 0) ende();
  }

  // --- Ende der Fahrt --------------------------------------------------------
  // "kipp": kein Käse mehr – der Laster überschlägt sich, kracht aufs Dach, explodiert
  // und bleibt liegen. "sturz": über die Kante. "loch": durch die Strasse in die Lava.
  const NACH = { meteor: 20, faehre: 20, stein: 20, heli: 40, roll: 3 }, BEWEGT = { meteor: 160, faehre: 170, stein: 185, heli: 230, roll: 170 };
  function ende(art = "kipp", sg = Math.sign(T.x) || 1) {
    if (spiel.zustand !== "faehrt" || (phase === "zuschauen" && !damals.aus)) return; const w = spiel.welt, v = T.v; // beim Zuschauen nur, wenn die Fahrt damals hier zu Ende war
    spiel.zustand = "aus"; T.tot = 0.001; T.ruht = 0; T.sturz = art; T.schlag = 0; T.sg = sg; T.boden0 = null; T.luft = true; T.kipp = T.kopf = 0; T.sprung = null; Object.assign(spiel, { nach: 0, ausUhr: 0, ruhUhr: 0, kette: 0, mal: 1 }); kam.tot = null; ton.aus(); ton.dumpf(false);
    for (const o of HI) o.halt = !(o.typ in NACH) || o.s - T.s > BEWEGT[o.typ]; // was schon fällt, kommt noch herunter, sonst steht alles still
    for (const k of knalle) if (k.p && !k.weg) { k.weg = true; hausKnall(k.haus, 11); }
    if (art === "kipp") { T.vh = 7.6; T.g = 17; T.kippV = -T.sg * 3.3; T.kopfV = 0.5; T.vx *= 0.4; T.v = Math.min(v, 26); lupe(0.85, 0.42); stoss(1.3); }
    else {
      T.g = w === 4 ? 0.6 : 19; T.vh = art === "loch" ? -1 : w === 4 ? 0.4 : 2.6; T.kippV = sg * (w === 4 ? 1.5 : 2.5); T.kopfV = w === 4 ? 0.5 : art === "loch" ? 0.9 : 0.35; T.v = v * (art === "loch" ? 0.6 : w === 4 ? 0.7 : 0.62); T.vx = sg * (art === "loch" ? 1 : Math.max(7.8, Math.abs(T.vx))); lupe(0.7, 0.5); stoss(0.9);
      ton.spiel("k-klippe", 1, 1, T.x); ansage("Absturz!"); const p = ort(T.s, sg * 5.8, 0.2); wolke(p, 8, 6, 1.6, STAUB[w], 0.5, 1.4); for (let i = 0; i < 8; i++) truemmer(T.s + zu(-2, 2), sg * zu(5, 6.4), 0.2, zu(4, 14), sg * zu(1, 5), zu(1, 5), STEINART[w], { w: zu(0.08, 0.24), f: STEINFARBE[w] }); if (spiel.kaese > 3) kaeseWeg(3);
    }
  }
  // Die grosse Explosion des Lasters; danach brennt er aus
  function platzt(h) {
    if (T.russ > 0) return; T.russ = 0.01; const w = spiel.welt; knall(T.s, T.x, h + 0.4, 7.4, { mit: 3, luft: w === 4 }); const p = ort(T.s, T.x, h + 1.5); film(p, 7.5, 0, { fps: 21, wachs: 0.3 }); film([p[0], p[1] + 2.2, p[2]], 6, 5, { warte: 0.12, fps: 26 }); if (spiel.kaese) kaeseWeg(spiel.kaese); schuetteln(8); stoss(1.6); lupe(0.45, 0.45);
    for (let i = 0; i < 4; i++) truemmer(T.s + zu(-1, 1), T.x + zu(-1, 1), h + 1, zu(-6, 9), zu(-9, 9), zu(8, 14), "pfahl", { m: [0.86, 0.34, 0.86], lag: L.basalt, f: [0.35, 0.35, 0.36], dw: zu(8, 15), leben: 5, r: 0.4, sprung: 0.55, rauch: 1 }); // Räder
    for (let i = 0; i < 9; i++) truemmer(T.s + zu(-1.6, 1.6), T.x + zu(-1, 1), h + 1, zu(-9, 11), zu(-10, 10), zu(6, 14), "quader", { m: [zu(0.3, 0.9), 0.05, zu(0.3, 0.9)], lag: L.basalt, f: i % 3 ? [1.5, 0.16, 0.1] : [0.9, 0.85, 0.8], glut: 0.12, rauch: i % 2, leben: 4 });
    if (w !== 4 && !T.lava) saeule(T.s + 0.6, T.x, h - 0.4, 6.4, 0.55, 1e6);
  }
  function wrack(dt) {
    const w = spiel.welt, sg = T.sg, art = T.sturz; T.tot += dt; spiel.nach = Math.min(200, spiel.nach + dt * 34); spiel.weiss *= Math.exp(-dt); spiel.quer *= Math.exp(-dt); lawine.an *= Math.exp(-dt * 0.7); T.rand = 0;
    if (spiel.bruch >= 0) spiel.bruch += dt; if (spiel.bricht >= 0) spiel.bricht += dt; if (spiel.station >= 0) spiel.station += dt; for (const l of DECKEL) if (l.zeit >= 0) l.zeit += dt;
    if (turm.zeit >= 0 && turm.kaputt < 0) { turm.um += dt * (0.4 + turm.um * 1.6); if (turm.um > 1.45) turmBruch(); } else if (turm.kaputt >= 0) turm.kaputt += dt;
    if (T.ruht) {
      T.ruht += dt; T.v = T.vx = 0; if (T.lava) T.h = Math.max(T.boden0 - 1.3, T.h - dt * 0.7); if (w === 4) { T.kipp += T.kippV * dt; T.kopf += T.kopfV * dt; T.kippV *= Math.exp(-dt * 0.4); T.kopfV *= Math.exp(-dt * 0.4); }
    } else {
      T.s = Math.min(LANG - 6, T.s + T.v * dt); T.x += T.vx * dt; T.vh -= T.g * dt; T.h += T.vh * dt; T.kipp += T.kippV * dt; T.kopf += T.kopfV * dt; const b = w === 4 && (art !== "kipp" || inLuecke(4, T.s)) ? -999 : boden(w, kl(T.s, 0, LANG - 4), kl(T.x, -110, 110)), lava = w === 1 && b < -2.2; T.boden0 = b;
      if (art === "kipp" && !T.schlag) T.v *= Math.exp(-dt * 0.35);
      if (T.h <= b && T.vh < 0) {
        const wucht = -T.vh; T.h = b; T.schlag++; const p = ort(T.s, T.x, b + 0.3); wolke(p, 8, 8, 2, STAUB[w], 0.5, 1.5); stoss(kl(wucht * 0.09, 0.4, 1.3)); ton.spiel(T.schlag === 1 ? "k-landung" : "k-stein", 0.9, 0.85, T.x); schuetteln(4);
        if (lava) { T.lava = true; film(ort(T.s, T.x, b + 4.6), 11, 2, { fps: 15, d: 0 }); film(ort(T.s + 2, T.x + 2, b + 3), 8, 2, { fps: 13, d: 0, warte: 0.15 }); platzt(b); T.ruht = 0.001; }
        else if (art === "kipp" || T.schlag > 1 || wucht > 15) { platzt(b); T.vh = T.schlag > 2 || T.liegt ? 0 : Math.min(3.6, wucht * 0.4); T.v *= 0.3; T.vx *= art === "kipp" ? 0.3 : 0.45; T.liegt = true; if (T.vh === 0) T.ruht = 0.001; }
        else { T.vh = Math.min(6.5, wucht * 0.38); T.v *= 0.72; T.vx = sg * Math.max(5, Math.abs(T.vx) * 0.85); T.kippV *= 1.35; funken(p, 26, 12); ton.spiel("k-blech", 0.9, 0.85, T.x); if (spiel.kaese > 2) kaeseWeg(2); }
      }
      if (T.liegt && T.schlag) { T.v *= Math.exp(-dt * 7); T.vx *= Math.exp(-dt * 7); const ziel = (Math.round((T.kipp / Math.PI - 1) / 2) * 2 + 1) * Math.PI, kz = Math.round(T.kopf / TAU) * TAU; T.kippV = (ziel - T.kipp) * 9; T.kopfV = (kz - T.kopf) * 9; } // bleibt auf dem Dach liegen
      if (w === 4 && T.tot > 1.05 && T.h < -0.4 - (art === "kipp" ? 3 : 0) || (T.tot > 2.1 && !T.russ)) { platzt(T.h); if (w === 4) { T.v = T.vx = T.vh = 0; T.ruht = 0.001; } }
    }
    if (T.russ > 0) { // Feuer und Rauch aus dem Wrack
      T.russ = Math.min(1, T.russ + dt * 3.5); const f = (T.lava ? 1.3 : 1) * (w === 4 ? 0.4 : 1); if (Math.random() < dt * 11 * f) film(ort(T.s + zu(-1.7, 1.7), T.x + zu(-0.9, 0.9), T.h + zu(0.8, 1.7)), zu(1.3, 2.7), 0, { b: 3, ende: 19, fps: 21, v: [0, 2.6, 0], wachs: 0.3, deck: 0.9 }); if (Math.random() < dt * 14 * f) teil(ort(T.s + zu(-1.5, 1.5), T.x + zu(-0.8, 0.8), T.h + 1.6), zu(-0.6, 0.6), zu(3, 5), zu(-0.6, 0.6), 0.9, 4.2, zu(1.6, 2.8), 0.14, 0.13, 0.13, 0.5, 0, -0.6, 0.5); if (Math.random() < dt * 16) funken(ort(T.s + zu(-1, 1), T.x, T.h + 1.4), 1, 6); licht(ort(T.s, T.x, T.h + 2), 15, [2.6 + zu(0.9), 1.1, 0.3], 0.1);
    }
  }

  // --- Hindernisse: wo stehen sie gerade? ------------------------------------
  function wo(o) { // Ort relativ zum Laster-Abstand u
    let u = o.s - T.s; o.os = o.s; o.ox = o.x; o.oh = 0; if (spiel.nach && !o.halt) { const n = NACH[o.typ]; u = Math.max(Math.min(u, n), u - spiel.nach); } // nach dem Ende kommt noch herunter, was in der Luft ist
    if (o.typ === "stein") { steinLage(o, u); return u; }
    if (o.a.v && o.x0 !== undefined) o.ox = mi(o.x, o.x0, sm(o.quer, o.quer + 56, u));
    if (o.typ === "satellit") o.oh = 0.35 + Math.sin(spiel.zeit * 1.3 + o.saat * 9) * 0.25;
    if (o.a.v) o.os = o.s + Math.max(0, Math.min(u, 260)) * o.a.v + Math.min(0, u) * o.a.v;
    else if (o.typ === "roll" && spiel.welt === 4) { const seite = o.saat < 0.5 ? 1 : -1; o.ox = o.x + seite * (Math.max(0, u - o.F) * 0.5 - Math.min(0, u + 5) * 0.3); o.oh = 0.25 + Math.sin(u * 0.07 + o.saat * 6) * 0.25 + sm(o.F, o.F + 80, u) * 9 * (o.saat - 0.35); if (u > 0) o.os = o.s - Math.min(u, 90) * 0.1; }
    else if (o.typ === "roll") { const seite = o.saat < 0.5 && spiel.welt !== 0 ? 1 : -1; const e = Math.max(0, u - o.F) * 0.55 + Math.min(0, u + 5) * 0.3; o.ox = o.x + seite * e; if (u > 0) o.os = o.s - Math.min(u, 90) * 0.22; // kommt früh in seine Spur und rollt dem Laster dann voraus
      if (u > 0) { const ax = Math.abs(o.ox); const b = ax > 7 ? Math.max(0, boden(spiel.welt, kl(o.s, 0, LANG - 3), quer(rahmen(o.s, _r2), o.ox))) : 0; o.oh = b + Math.abs(Math.sin(u * 0.16)) * (0.4 + 1.6 * sm(o.F - 12, o.F + 30, u)) * kl(u / 30); } else o.oh = Math.abs(Math.sin(u * 0.16)) * 0.5; }
    else if (o.typ === "heli") { // fliegt von hinten über den Laster, wird bei HELI.treffer erwischt und stürzt bis HELI.ende ab
      const sg = Math.sign(o.x) || 1; if (u > HELI.treffer) { const k = sm(246, 176, u), r = sm(HELI.treffer, HELI.treffer + 25, u); o.os = T.s + mi(-26, HELI.vor, k); o.ox = sg * mi(-7, 2.4, k) + Math.sin(u * 0.05) * 2.4 * r; o.oh = mi(14, 6.6, k) + Math.sin(u * 0.09) * r; o.um = 0; }
      else { const k = kl((HELI.treffer - u) / (HELI.treffer - HELI.ende)); o.um = k; o.os = mi(o.s - HELI.treffer + HELI.vor, o.s, k); o.ox = mi(sg * 2.4, o.x, sm(0, 1, k)); o.oh = 6.6 * (1 - Math.pow(k, 2.3)) + Math.sin(k * Math.PI) * 3; }
    }
    else if (o.typ === "faehre") o.oh = u > AUFSETZEN ? Math.pow((u - AUFSETZEN) / 90, 1.3) * 42 : 0;
    else if (o.typ === "meteor") { const d = u - EINSCHLAG; o.oh = d > 0 ? d * 1.15 : 0; o.os = o.s + Math.max(0, d) * 0.8; o.ox = o.x + Math.max(0, d) * (o.x > 0 ? 0.5 : -0.5); }
    return u;
  }
  const _r2 = {};
  // Ein Fels auf der Strasse liegt nicht einfach da: Er springt den Hang herunter
  // (in Stadt und Dorf vom Dach), kommt früh in seiner Spur an und wippt aus.
  const SPRUNGZEIT = [0, 0.36, 0.6, 0.78, 0.91, 1];
  function steinLage(o, u) {
    const w = spiel.welt, dorf2 = (w === 1 && stadt(o.s) > 0.3) || (w === 2 && dorf(o.s) > 0.3), hs = w === 0 ? -1 : w === 2 && !dorf2 ? -1 : o.saat < 0.5 ? -1 : 1, u0 = o.F + 64 + o.saat * 24, p = kl((u0 - u) / (u0 - o.F)); o.p = p;
    if (w === 4) { o.ox = o.x + hs * (1 - p) * (1 - p) * 34; o.oh = 0.5 + Math.sin(spiel.zeit * 1.1 + o.saat * 20) * 0.3 + (1 - p) * (o.saat - 0.4) * 46; o.wurf = 0; return; }
    let k = 0; while (k < 4 && p >= SPRUNGZEIT[k + 1]) k++; const q = kl((p - SPRUNGZEIT[k]) / (SPRUNGZEIT[k + 1] - SPRUNGZEIT[k])), weit = dorf2 ? 4.6 : w === 3 ? 26 : 30, x = o.x + hs * weit * Math.pow(1 - p, 1.3);
    const hoch = (dorf2 ? [0, 3.4, 1.7, 0.8, 0.3] : w === 1 ? [17, 6, 3, 1.2, 0.4] : w === 3 ? [12, 7.5, 4, 1.8, 0.6] : [6.5, 4.2, 2.3, 1.1, 0.35])[k], ax = Math.abs(x), grund = dorf2 || ax < 5.6 ? 0 : Math.max(0, boden(w, kl(o.s, 0, LANG - 3), quer(rahmen(o.s, _r2), x)));
    o.ox = x; o.oh = p >= 1 ? 0 : grund * sm(5.6, 9, ax) + hoch * 4 * q * (1 - q) + (dorf2 && k === 0 ? 13 * (1 - q * q) : 0);
    const nach = Math.max(0, o.F - u); o.wurf = hs * (Math.pow(1 - p, 1.05) * (dorf2 ? 5 : 15) + (p >= 1 ? 0.2 * Math.exp(-nach * 0.11) * Math.sin(nach * 0.5) : 0)); o.k = p <= 0 ? -1 : p >= 1 ? 5 : k;
  }
  // Aufschläge des Steins: Staub, Splitter, dumpfer Schlag
  function steinSprung(o, u) {
    if (o.k === undefined || o.k <= o.hupf) return; const erst = o.hupf < 0; o.hupf = o.k; if (erst && u > o.F + 38) { ton.spiel("k-steinfall", 0.6, zu(0.9, 1.1), o.ox); } if (o.k < 1 || o.p <= 0) return;
    const w = spiel.welt, st = 1.2 - o.k * 0.16, p = ort(o.os, o.ox, o.oh + 0.2); wolke(p, 3, 5 * st, 1.7 * st, STAUB[w], 0.5, 1.3); if (w !== 1) film([p[0], p[1] + 0.3, p[2]], 2.6 * st, 1, { fps: 24, f: STAUB[w], deck: 0.8 }); else funken(p, 8, 7);
    for (let i = 0; i < (bild.klein ? 2 : 4); i++) truemmer(o.os, o.ox + zu(-0.7, 0.7), o.oh + 0.4, zu(-6, 6), zu(-6, 6), zu(2, 7), STEINART[w], { w: zu(0.08, 0.2), f: STEINFARBE[w], leben: 2 }); ton.spiel("k-stein", kl(0.5 * st * (1.55 - u / 150), 0.05, 0.6), zu(0.75, 0.95), o.ox, 0, true); if (u < 90) spiel.beben = Math.max(spiel.beben, 0.22 * st);
  }

  function rampenHoehe(s, x) {
    for (const j of SPRUENGE) if (j.w === spiel.welt && s >= j.rampe && s <= j.kante) return [schanzenHoehe((s - j.rampe) / (j.kante - j.rampe), j.h), j];
    for (const o of HI) if (o.typ === "rampe" && s >= o.s - 7 && s <= o.s && Math.abs(x - o.x) < 2.2) return [schanzenHoehe((s - o.s + 7) / 7, 1.5), "klein"];
    return [0, ""];
  }

  // Selbstfahrer für das Titelbild (und zum Prüfen): sucht vom nächsten Hindernis an
  // rückwärts den bequemsten Weg durch die Reihen, die er schon sieht.
  const ZUGKRAFT = 6.2, kurvenzug = (s, v) => ZUGKRAFT * Math.tanh((rahmen(s, _r2).k * v * v * 0.5) / ZUGKRAFT); // so stark zieht es in der Kurve nach aussen [m/s, positiv = nach links]
  const BOTX = Array.from({ length: 15 }, (_, i) => (i - 7) * 0.6);
  function zielspur() {
    const v = Math.max(15, T.v), w = spiel.welt, R = []; const dazu = (u, d, tu) => { let r = R.find((q) => Math.abs(q.u - u) < 5); if (!r) R.push((r = { u, d, k: BOTX.map((x) => Math.abs(x) * 0.25 + (Math.abs(x) > 3.9 ? 3 : 0)) })); r.d = Math.max(r.d, d); BOTX.forEach((x, i) => (r.k[i] += tu(x))); };
    for (const o of HI) { const u = o.s - T.s; if (o.weg || u < -4 || u > 118 || (T.luft && u < 12)) continue; if (o.a.hart) dazu(u, o.a.hl + 2.6, (x) => { const d = Math.abs(x - o.x) - o.a.hw - 0.9; return d < 0.1 ? 900 : d < 0.45 ? 9 : d < 0.8 ? 3 : 0; }); else if (o.typ === "rampe") dazu(u, 1, (x) => (Math.abs(x - o.x) < 1.1 ? -2 : 0)); else dazu(u, 1, (x) => (Math.abs(x - o.x) < o.a.hw ? (o.typ === "kaese" ? -6 : -1) : 0)); }
    if (w === 1) for (const l of LOECHER) for (let s = l[0]; s <= l[1]; s += 8) { const u = s - T.s; if (u > -8 && u < 118) dazu(u, 1, (x) => (x * l[2] > -0.7 ? 900 : x * l[2] > -1.5 ? 9 : x * l[2] > -2.1 ? 3 : 0)); }
    R.sort((a, b) => a.u - b.u); let z = BOTX[7], best = null;
    if (R.length) {
      for (let r = R.length - 2; r >= 0; r--) { const a = R[r], b = R[r + 1], t = Math.max(0, b.u - a.u - a.d - b.d) / v, zg = kurvenzug(T.s + (a.u + b.u) / 2, v), tt = Math.max(0.03, t - (w === 4 ? 0.17 : 0.1)); a.k = a.k.map((k, i) => { let m = 1e9; for (let j = 0; j < 15; j++) { const e = BOTX[j] - BOTX[i], d = Math.abs(e), weit = tt * (10 - Math.sign(e) * zg); m = Math.min(m, b.k[j] + d * 0.7 + (d > weit ? 300 + (d - weit) * 60 : 0)); } return k + m; }); }
      const a = R[0], t = Math.max(0, a.u - a.d) / v, weit = Math.max(0.25, t * 9.4); BOTX.forEach((x, i) => { const d = Math.abs(x - T.x), k = a.k[i] + d * 0.9 + (d > weit ? 300 + (d - weit) * 60 : 0); if (best === null || k < best) { best = k; z = x; } });
    }
    return z;
  }
  function selbst(z = zielspur()) { const d = z - T.x - T.vx * 0.1 - (T.luft ? T.vx * 0.12 : 0); return Math.abs(d) < 0.22 ? 0 : Math.sign(d); }

  // ---------------------------------------------------------------------------
  //    Fahren
  // ---------------------------------------------------------------------------
  function fahren(dt, lenk) {
    const w = spiel.welt; if (T.tot) { wrack(dt); hindernisse(dt, true); return; }
    // Tempo: von selbst, immer schneller
    const weg = T.s + (spiel.runde ? 900 : 0), basis = mi(21, 33, sm(0, 230, weg)) + 5 * sm(260, TUNNEL.von, weg) + (w > 0 ? 2.5 : 0) + (w > 1 ? 2.6 : 0) - (w === 4 ? 1 : 0) + spiel.runde * 5 - spiel.weiss * 3; T.schub = Math.max(0, T.schub - dt * 0.65);
    if (!T.luft) { const soll = basis + T.schub * 9; T.v += kl(soll - T.v, -7 * dt, (9 + T.schub * 16) * dt); }
    const sAlt = T.s; T.s += T.v * dt; spiel.meter += T.v * dt; T.rad += (T.v * dt) / 0.43;
    // Seitwärts: direkt, mit etwas Gewicht; in Kurven zieht es kräftig nach aussen –
    // wer nicht gegenlenkt, landet im Fels oder fällt über die Kante. Im All
    // antwortet der Laster träger, er schwebt ja.
    const halt = T.luft ? 0.55 : 1, zug2 = kurvenzug(T.s, T.v); const ziel2 = lenk * (8.6 + T.v * 0.06) * halt - (T.luft ? 0 : zug2) + spiel.weiss * 5.2; // die Lawine drückt nach rechts
    T.vx += (ziel2 - T.vx) * (1 - Math.exp(-dt * (T.luft ? 3.5 : w === 4 ? 5 : 8.5))); T.x += T.vx * dt; T.prall = Math.max(0, T.prall - dt);
    if (T.luft) { if (Math.abs(T.x) > 4.62) { T.x = Math.sign(T.x) * 4.62; T.vx *= 0.2; } T.rand = 0; } else if (amRand(dt)) return;
    if (w === 1 && !T.luft) { const l = lochBei(T.s, T.x, 0.25); if (l) { ende("loch", l[2]); return; } }
    // Auf und ab
    const [ho, art] = rampenHoehe(T.s, T.x), vorher = rampenHoehe(sAlt, T.x);
    if (!T.luft) {
      if (vorher[0] > 0.7 && ho < vorher[0] - 0.4) abheben(vorher[1]);
      else { const alt = T.h; T.h = ho; T.nick += (-Math.atan((ho - alt) / Math.max(0.01, T.v * dt)) * 0.9 - T.nick) * (1 - Math.exp(-dt * 16)); if (ho > alt + 0.02 && ho < 0.4) T.fedV -= 1; }
    } else {
      T.luftZeit += dt; T.h += T.vh * dt - 0.5 * T.g * dt * dt; T.vh -= T.g * dt; T.nick += (-Math.atan(T.vh / Math.max(12, T.v)) * 0.75 - T.nick) * (1 - Math.exp(-dt * 5));
      if (T.h <= ho && T.vh < 0 && !inLuecke(w, T.s)) landen(ho);
    }
    T.lenk += (lenk * 0.42 - T.lenk) * (1 - Math.exp(-dt * 12)); T.dreh *= Math.exp(-dt * 3.2);
    const gz = kl(-T.vx / Math.max(14, T.v), -0.4, 0.4) * 1.15 + T.dreh; T.gier += (gz * (w === 4 ? 1.5 : 1) - T.gier) * (1 - Math.exp(-dt * (w === 4 ? 5 : 11)));
    const rz = kl((ziel2 - T.vx) * 0.018 + T.vx * (w === 4 ? -0.02 : 0.006), -0.24, 0.24) + T.rand * 0.13; T.roll += (rz - T.roll) * (1 - Math.exp(-dt * 8));
    T.fedV += (-T.fed * 190 - T.fedV * 11) * dt; T.fed += T.fedV * dt; T.fed = kl(T.fed, -0.28, 0.3); if (!T.luft && Math.random() < dt * 14) T.fedV += zu(-0.5, 0.5);
    T.schutz = Math.max(0, T.schutz - dt);
    for (const l of ladung) { l.v += (-l.hoch * 60 - l.v * 5) * dt + (T.luft ? Math.max(0, -T.fedV) * dt : 0); if (T.luft && T.vh < 3) l.v += (w >= 3 ? 26 : 9) * dt * (0.6 + l.w * 0.5); l.hoch = Math.max(0, l.hoch + l.v * dt); if (l.hoch > 0.75) { l.hoch = 0.75; l.v = Math.min(0, l.v); } if (l.hoch === 0 && l.v < 0) l.v = -l.v * 0.3; }

    hindernisse(dt, false); if (T.tot) return; ereignisse(dt); if (T.s >= RUNDE) neueRunde();
  }
  function hindernisse(dt, tot) {
    const w = spiel.welt; for (const o of HI) {
      if (o.weg || o.typ === "rampe") continue; const u = wo(o); if (u > 190 || u < -14) continue; if (o.typ === "stein") steinSprung(o, u);
      if (o.a.v && !o.laut && u < o.F + 6) { o.laut = true; ton.spiel("k-horn", o.typ === "bus" ? 0.8 : 0.5, o.typ === "bus" ? 1 : o.typ === "dreirad" ? 1.45 : 1.2, o.x); }
      if (o.typ === "meteor") {
        if (!o.pfeif && u < 122) { o.pfeif = true; ton.spiel("k-meteor", 0.65, zu(0.95, 1.1), o.x); }
        if (u > EINSCHLAG) { const p = ort(o.os, o.ox, o.oh); if (u < 160 && Math.random() < 0.9) { teil(p, zu(-1, 1), zu(0, 2), zu(-1, 1), 1.1, 3.4, 1.0, 0.25, 0.2, 0.2, 0.5, 0, -0.5, 1); teil(p, zu(-2, 2), zu(0, 3), zu(-2, 2), 1.4, 0.3, 0.35, 1, 0.5, 0.12, 0.9, 1, 0, 1); } }
        else if (!o.da) { o.da = true; knall(o.s, o.x, 0.3, 4.2, { stoff: "stein" }); }
        if (u > EINSCHLAG) continue;
      }
      if (o.typ === "heli") { heliZug(o, u, dt); if (u > HELI.ende) continue; }
      if (o.typ === "faehre" && u > AUFSETZEN - 6 && u < 170) { const p = ort(o.os, o.ox, o.oh + 0.3); if (Math.random() < dt * 60) { teil(p, zu(-2, 2), -zu(9, 16), zu(-2, 2), 0.7, 0.2, 0.4, 0.6, 0.75, 1, 1, 1, 0, 0.5); teil(p, zu(-2, 2), -zu(6, 12), zu(-2, 2), 1, 0.3, 0.3, 1, 0.6, 0.25, 1, 1, 0, 0.5); } if (o.oh < 16 && Math.random() < dt * 26) { const a = zu(TAU), g = ort(o.s, o.x, 0.3); teil(g, Math.cos(a) * 11, 1, Math.sin(a) * 11, 0.8, 3, 1, ...STAUB[w], 0.5, 0, 0, 2); } if (!o.laut) { o.laut = true; ton.spiel("k-rakete", 0.7, 0.9, o.x); } if (o.oh <= 0 && !o.da) { o.da = true; stoss(0.4); ton.spiel("k-landung", 0.5, 0.8, o.x); } }
      if (o.typ === "roll" && w < 4 && u > 0 && u < 90 && o.oh < 1.2 && Math.random() < 0.35) { if (Math.random() < 0.3) truemmer(o.os, o.ox + zu(-0.8, 0.8), 0.4, zu(-4, 4), zu(-5, 5), zu(2, 5), STEINART[w], { w: zu(0.07, 0.16), f: STEINFARBE[w], leben: 1.6 }); wolke(ort(o.os, o.ox, o.oh), 1, 2, 1.4, STAUB[w], 0.4, 1.1); }
      const ds = Math.abs(o.os - T.s), dx = Math.abs(o.ox - T.x);
      if (ds < o.a.hl + 2.5 && dx < o.a.hw + 0.9 && T.h < o.a.h + o.oh && T.h + 2 > o.oh && !o.frei) { if (tot) { if (!T.ruht) zerlegen(o); } else { treffer(o); if (T.tot) return; } }
      else if (o.a.hart && ds < o.a.hl + 2.4) o.nah = Math.min(o.nah, dx - o.a.hw - 0.9);
      if (!tot && !o.vorbei && o.os < T.s - o.a.hl - 2.5) { o.vorbei = true; if (o.a.hart && !o.frei && o.nah < 1.15) { punkte(o.a.v ? 8 : 5); spiel.beben = Math.max(spiel.beben, 0.3); } if (o.a.v) ton.spiel("k-vorbei", 0.7, zu(0.9, 1.15), Math.sign(o.x - T.x) * 5, 0, true); }
    }
  }
  function zerlegen(o) { o.weg = true; if (o.a.hart) { for (let i = 0; i < 7; i++) truemmer(o.s, o.x, zu(0.4, 1.4), T.v * zu(0.4, 1.1), zu(-6, 6), zu(3, 9), o.a.v || o.a.wrack ? "quader" : STEINART[spiel.welt], o.a.v || o.a.wrack ? { m: [zu(0.5, 1.2), 0.06, zu(0.5, 1.2)], lag: L.basalt, rauch: 1 } : { w: zu(0.14, 0.4), f: STEINFARBE[spiel.welt] }); if (o.a.v || o.a.wrack) knall(o.s, o.x, 0.6, 4); else ton.spiel("k-stein", 0.8, 1, o.x, 0, true); } else { bretter(o, 10, T.v); ton.spiel("k-holz", 0.8, 1, o.x); } }
  // Was steht am Strassenrand? "fest": Fels, Häuser, Brüstung – der Laster prallt ab.
  // "mauer": hält kurz, dann bricht er durch. "frei": Dahinter geht es hinunter.
  function kante(w, s, sg) {
    for (const j of SPRUENGE) if (j.w === w && s > j.rampe - 3 && s < Math.max(j.kante, j.ende) + 2) return "fest";
    if (w === 4) return "frei"; if (w === 3) return grat(s) > 0.5 ? "frei" : "fest"; if (w === 2) return sg > 0 && hang(s) > 0.5 ? "frei" : "fest";
    if (w === 1) return s < 1034 || (s > LOCHZONE[0] && s < LOCHZONE[1]) ? "fest" : stadt(s) > 0.2 ? (sg > 0 && kanal(s) > 0.5 ? "frei" : "fest") : mauer1(s) ? "mauer" : "frei";
    if (sg < 0 || s < 20 || s > TUNNEL.von - 14 || (s > BRUECKE.weit[0] - 4 && s < BRUECKE.weit[1] + 4) || (s > LAWINE.von - 14 && s < LAWINE.bis + 8)) return "fest"; return mauer0(s) ? "mauer" : "frei";
  }
  // Jeder Pfosten und jede Leitplanke, die er am Rand mitnimmt, zählt einmal – auch
  // wenn eine Explosion sie eben schon weggesprengt hat (das ist nicht bei allen gleich)
  function streifPunkte(sg) { const s0 = T.s - 1, s1 = T.s + 3.4; for (let k = Math.floor(s0 / FACH); k <= Math.floor(s1 / FACH); k++) { const f = SACHEN[spiel.welt].get(k); if (f) for (const e of f) if (e.hart && !e.gez && e.s >= s0 && e.s <= s1 && e.x * sg > 0) { e.gez = true; spiel.punkte += 0.5; } } }
  function randStreift(dt, sg) { // Funken, Staub, und was am Rand steht, fliegt weg
    T.v -= 9 * dt; const p = ort(T.s + zu(-2, 2), T.x + sg * 1.05, 0.5), r = rahmen(T.s, _r2); if (Math.random() < dt * 60) funken(p, 5, 7, { v: [r.fx * T.v * 0.6, 1, r.fz * T.v * 0.6] }); if (Math.random() < dt * 24) wolke(p, 1, 3, 1, STAUB[spiel.welt], 0.4, 1); spiel.beben = Math.max(spiel.beben, 0.34);
    imUmkreis(spiel.welt, T.s - 1, T.s + 3.4, (e) => { if (e.x * sg > 0 && (e.hart || Math.abs(e.x) < 7.4)) { wegsprengen(e, T.v * zu(0.5, 0.95), sg * zu(3, 8), zu(3, 8)); if (e.hart) { if (Math.random() < 0.5) ton.spiel("k-stein", 0.55, zu(0.9, 1.3), e.x, 0, true); } } });
    streifPunkte(sg);
  }
  function rempler(sg, st = 1) { // ein Laib weniger, aber höchstens alle 0.8 Sekunden
    if (T.prall > 0) return false; T.prall = 0.8; const p = ort(T.s + 1, T.x + sg * 1.05, 0.7); funken(p, 22, 11); wolke(p, 4, 5, 1.3, STAUB[spiel.welt], 0.45, 1.1); for (let i = 0; i < 5; i++) truemmer(T.s + zu(0, 2), T.x + sg * 1.4, zu(0.4, 1.4), T.v * zu(0.6, 1.1), -sg * zu(-2, 5), zu(3, 8), STEINART[spiel.welt], { w: zu(0.08, 0.22), f: STEINFARBE[spiel.welt] });
    ton.spiel("k-blech", 0.6, 1.2, T.x); stoss(0.75 * st); schuetteln(3); spiel.rot = Math.max(spiel.rot, 0.5); T.dreh = -sg * 0.16; kaeseWeg(1); if (spiel.kaese <= 0) { ende(); return true; } return false;
  }
  function amRand(dt) {
    const sg = Math.sign(T.x) || 1, ax = Math.abs(T.x), art = ax > 4.5 ? kante(spiel.welt, T.s, sg) : ""; T.rand *= Math.exp(-dt * 9); T.kratzt = Math.max(0, T.kratzt - dt);
    if (art !== "mauer" || ax < 5) T.mauer = Math.max(0, T.mauer - dt * 0.8);
    if (art === "fest" && ax > 4.62) { T.x = sg * 4.62; randStreift(dt, sg); const w2 = T.vx * sg; if (T.prall <= 0) { if (rempler(sg)) return true; T.vx = -sg * (4 + Math.max(0, w2) * 0.4); T.v *= 0.94; } else if (w2 > 0) T.vx *= 0.2; }
    else if (art === "mauer" && ax > 5.2) { T.x = sg * Math.min(ax, 5.3); if (T.vx * sg > 0) T.vx *= 0.25; randStreift(dt, sg); if (rempler(sg, 0.8)) return true; T.mauer += dt * 1.8; T.rand = sg * sm(0, 0.6, T.mauer); if (T.mauer > 0.62) { for (let i = 0; i < 12; i++) truemmer(T.s + zu(-2, 3), sg * 6.4, zu(0.2, 1), zu(5, 20), sg * zu(4, 12), zu(3, 9), STEINART[spiel.welt], { w: zu(0.14, 0.4), f: STEINFARBE[spiel.welt] }); T.x = sg * 5.6; ende("sturz", sg); return true; } }
    else if (art === "frei" && ax > 4.7) { // ein Rad hängt schon über dem Abgrund
      T.rand = sg * sm(4.6, 5.6, ax); if (Math.random() < dt * 40 * Math.abs(T.rand)) truemmer(T.s + zu(-2, 2), sg * zu(5.6, 6.4), 0.1, T.v * zu(0.3, 0.7), sg * zu(1, 4), zu(0, 3), STEINART[spiel.welt], { w: zu(0.06, 0.18), f: STEINFARBE[spiel.welt] }); if (T.kratzt <= 0) { T.kratzt = 0.5; ton.spiel("k-reifen", 0.7, 1.1, T.x); } spiel.beben = Math.max(spiel.beben, 0.3 * Math.abs(T.rand)); T.fedV -= 6 * dt;
      if (ax > 5.6) { ende("sturz", sg); return true; }
    }
    return false;
  }
  function abheben(j) {
    T.luft = true; T.luftZeit = 0; const v = T.v;
    if (j === "klein") { T.vh = 0.2 * v + 1.2; T.g = spiel.welt >= 3 ? 10.5 : 16; }
    else { const z = (j.land - T.s) / v; T.vh = j.steig * v; T.g = (2 * (j.h + T.vh * z)) / (z * z); lupe(...j.lupe); if (j.spannung) ton.spiel("k-spannung", 0.8, 1.6); if (j.blick) { ton.spiel("k-rakete", 0.9); ton.dumpf(true); } }
    T.sprung = j; T.fedV += 2; ton.spiel("k-turm", 0.25, 1.6); const p = ort(T.s, T.x, 0.4); wolke(p, 6, 6, 1.4, STAUB[spiel.welt], 0.4, 1);
  }
  function landen(h) {
    const st = kl(-T.vh / 14, 0.3, 1.3), j = T.sprung, gross = j && j !== "klein"; T.luft = false; T.h = h; T.vh = 0; T.fedV = -4.5 * st; const p = ort(T.s, T.x, 0.2); ton.spiel("k-landung", 0.6 + st * 0.4, zu(0.9, 1.05)); if (gross) ton.bass(0.5 + st * 0.4); stoss(0.45 + st * 0.6); schuetteln(2.5);
    wolke(p, 10, 9, 1.8, STAUB[spiel.welt], 0.5, 1.3); film([p[0], p[1] + 0.4, p[2]], 3.4 + st * 2.4, 1, { fps: 26, f: spiel.welt === 1 ? [0.35, 0.28, 0.26] : STAUB[spiel.welt], deck: 0.75 }); const r = rahmen(T.s, _r2); funken(p, 16, 8, { v: [r.fx * T.v * 0.5, 1, r.fz * T.v * 0.5] }); for (const l of ladung) l.v += st * zu(2, 4.5);
    if (gross) { film([p[0], p[1] + 0.05, p[2]], 13, 7, { fps: 15 / 0.5, d: 0, f: STAUB[spiel.welt].map((v) => v * 0.7), deck: 0.6 }); spiel.blitz = Math.max(spiel.blitz, 0.35); punkte(30, j.wort); } else punkte(6);
    if (spiel.welt === 4) { ton.spiel("k-milch", 0.9, 1); for (let i = 0; i < 26; i++) { const a = zu(TAU), k = zu(3, 9); teil([p[0], p[1] + 0.1, p[2]], Math.cos(a) * k + r.fx * T.v * 0.5, zu(3, 9), Math.sin(a) * k + r.fz * T.v * 0.5, zu(0.1, 0.3), zu(0.1, 0.5), zu(0.7, 1.4), 0.95, 0.97, 1, 0.95, 0, 7, 0.6); } }
    if (j === HEIM) { knall(T.s + 7, -4, 0.2, 5, { mit: T.v }); for (let i = 0; i < 10; i++) truemmer(T.s + zu(-2, 3), T.x + zu(-1, 1), 0.4, T.v * zu(0.3, 1), zu(-9, 9), zu(4, 10), "stein", { w: zu(0.2, 0.6), lag: L.fels, glut: 0.7, rauch: 1 }); }
    imUmkreis(spiel.welt, T.s - 6, T.s + 6, (e) => { if (Math.abs(e.x) < 7.2) wegsprengen(e, zu(-2, 6), Math.sign(e.x) * zu(3, 7), zu(3, 7)); });
  }

  function weltSetzen(w, laut = true) {
    spiel.vorher = spiel.welt; spiel.misch = 0; spiel.welt = w; buehne.dataset.welt = String(w); if (w !== 4) { FI.length = 0; TR.length = KL.length = 0; PA.fill(0); LICHTER.length = 0; } if (laut) { spiel.wechsel = 1; ansage(["Runde " + (spiel.runde + 1), "Vulkanstadt", "Polarnacht", "Käsemond", "Milchstrasse"][w]); ton.musik(w); }
  }
  // Im Sturz auf die Erde geht es ohne Halt in die nächste Runde
  // Der Wechsel geschieht mitten in den Wolken, man sieht nur den glühenden Laster
  function neueRunde() { spiel.runde++; T.s -= RUNDE; if (T.sprung === HEIM) kam.h = T.h; rundeStellen(); weltSetzen(0); stoss(0.8); ton.dumpf(false); ton.spiel("k-lawine", 0.7, 1.2, 0, 2.5); punkte(50, "Runde geschafft"); }

  const HELI = { treffer: 134, ende: 72, vor: 25 };
  // --- Heli: Lavabombe, Trudeln, Aufschlag -----------------------------------
  function heliZug(o, u, dt) {
    if (u < 250 && !o.laut) { o.laut = true; ton.spiel("k-heli", 0.9, 1, 2); }
    if (u > HELI.treffer && u < HELI.treffer + 40) { const k = (u - HELI.treffer) / 40, q = ort(o.os + k * 46, o.ox + k * 26, o.oh + 2 + k * 34); o.bombe = q; teil(q, zu(-1, 1), zu(0, 2), zu(-1, 1), 1.1, 3.6, 1.1, 0.22, 0.18, 0.18, 0.5, 0, -0.5, 1); teil(q, zu(-2, 2), zu(0, 3), zu(-2, 2), 1.5, 0.3, 0.35, 1, 0.5, 0.12, 0.9, 1, 0, 1); } else o.bombe = null;
    if (u <= HELI.treffer && !o.getroffen) { o.getroffen = true; knall(o.os, o.ox, o.oh + 1.5, 4, { luft: true }); ton.spiel("k-absturz", 1, 1, o.ox); lupe(0.5, 0.5); }
    if (o.getroffen && u > HELI.ende) { const p = ort(o.os, o.ox, o.oh + 2); teil(p, zu(-1, 1), 2, zu(-1, 1), 1, 4.2, 1.3, 0.16, 0.14, 0.14, 0.6, 0, -1, 1); if (Math.random() < 0.6) teil(p, zu(-3, 3), zu(0, 3), zu(-3, 3), 1.1, 0.2, 0.35, 1, 0.5, 0.14, 1, 1, 0, 1); }
    if (u <= HELI.ende && !o.da) { o.da = true; knall(o.s, o.x, 0.2, 7, { stoff: "stein" }); saeule(o.s + 1, o.x, 0, 7, 0.5); ton.bass(1); for (let i = 0; i < 4; i++) truemmer(o.s, o.x, 3, zu(-16, 4), zu(-14, 14), zu(8, 16), "quader", { m: [0.3, 0.06, zu(2.5, 4.5)], lag: L.basalt, f: [0.4, 0.4, 0.42], dw: zu(12, 20), leben: 3 }); }
  }

  // --- Raumstation: Ein Asteroid schlägt die Kupplung entzwei, die Hälften treiben
  // auseinander, und der Laster fliegt mitten durch das Feuer
  const STH = 10.4; // so hoch fliegt der Laster dort
  function raumstation(dt) {
    const s = T.s, u = STATION.mitte - s; if (u > 190 || u < -60) return;
    if (spiel.station < 0) { const k = kl((152 - u) / 62); if (u < 152 && !spiel.stTon) { spiel.stTon = true; ton.spiel("k-meteor", 0.9, 0.7, 6); } if (k > 0) { const p = brockenOrt(k); for (let i = 0; i < 2; i++) { teil(p, zu(-2, 2), zu(-1, 3), zu(-2, 2), 2.2, 7, 1.3, 0.35, 0.33, 0.4, 0.5, 0, 0, 1); teil(p, zu(-4, 4), zu(-2, 4), zu(-4, 4), 2.6, 0.5, 0.45, 1, 0.6, 0.25, 1, 1, 0, 1); } }
      if (k >= 1) { spiel.station = 0; spiel.stKnall = 0; const m = STATION.mitte; ton.spiel("k-station", 1); ton.bass(1.2); knall(m, 0, STH, 8.4, { luft: true }); knall(m + 2, 5, STH + 1, 5, { luft: true }); film(ort(m, 0, STH), 30, 7, { fps: 15 / 0.9, d: 0, f: [0.6, 0.75, 1.1], deck: 0.7 }); stoss(1.3); spiel.blitz = 0.3; spiel.blitzF = [1, 0.9, 0.75]; for (let i = 0; i < 26; i++) stationTeil(zu(-6, 6), 14); } }
    else {
      const z = (spiel.station += dt); while (spiel.stKnall < 7 && z > 0.35 + spiel.stKnall * 0.3) { const i = spiel.stKnall++, sg = i % 2 ? 1 : -1; if (u > -8) { knall(STATION.mitte + zu(-5, 5), sg * (9.5 + z * 4 + zu(0, 9)), STH + zu(-2, 3), zu(3.4, 5), { luft: true }); for (let q = 0; q < 6; q++) stationTeil(sg * (9 + z * 4), 8); } }
      if (u > 0 && Math.random() < dt * 30) { const sg = Math.random() < 0.5 ? -1 : 1; teil(ort(STATION.mitte + zu(-4, 4), sg * (7 + z * 4), STH + zu(-3, 3)), -sg * zu(0, 5), zu(-1, 3), zu(-3, 3), 2, 6, 1.4, 0.2, 0.19, 0.22, 0.5, 0, 0, 1); }
      if (Math.abs(u) < 4 && !spiel.stDurch) { spiel.stDurch = true; stoss(1); schuetteln(5); for (const x of [-5, 5]) film(ort(s + 10, T.x + x, T.h + 1), 6.5, 0, { fps: 19, wachs: 0.3 }); funken(ort(s + 6, T.x, T.h + 1), 40, 16); }
    }
  }
  const brockenOrt = (k) => ort(STATION.mitte + (1 - k) * 60, (1 - k) * 105, STH + (1 - k) * 74);
  function stationTeil(x, kraft) { truemmer(STATION.mitte + zu(-4, 4), x + zu(-3, 3), STH + zu(-3, 3), zu(-kraft, kraft), zu(-kraft, kraft), zu(-kraft, kraft) * 0.7, "quader", { m: Math.random() < 0.5 ? [zu(0.8, 2.6), 0.06, zu(0.8, 2)] : [0.12, 0.12, zu(1, 4)], lag: L.schnee, f: Math.random() < 0.4 ? [0.12, 0.2, 0.5] : [0.75, 0.75, 0.8], glut: Math.random() < 0.3 ? 0.5 : 0, rauch: Math.random() < 0.2 ? 1 : 0, leben: zu(3, 5) }); }
  function turmBruch() { turm.kaputt = 0; stoss(1.4); ton.spiel("k-stein", 1, 0.7); ton.spiel("k-explosion2", 0.9, 0.8); ton.bass(1); for (let i = 0; i < 7; i++) { const x = 10 - i * 3.2; knall(turm.s, x, 0.3, i % 3 ? 2.6 : 4.4, { stoff: "stein", feuer: i % 3 === 0 }); } }

  // --- Ereignisse auf der Strecke --------------------------------------------
  // ---------------------------------------------------------------------------
  // 6b  Schaustücke: je Welt drei Szenen neben und über der Strasse. Sie kosten nie
  //     Käse. Ihr Lauf hängt am Weg des Lasters (u = Meter bis zur Stelle), nicht an der
  //     Uhr – so passt der Zeitpunkt bei jedem Tempo. SX merkt sich, was in dieser Runde
  //     schon geschehen ist.
  // ---------------------------------------------------------------------------
  let SX = {};
  const einmal = (n) => !SX[n] && (SX[n] = true);
  const JETS = 176, BALL = 606, SKI = 842, AUSBRUCH = 1072, BALLON = 1446, SCHLANGE = 2121, FEUERWERK = 2424, BAUM = 2612, SCHLITTEN = 3052, MAUS = 3664, START = 3842, UFO = 3908, RIESIN = 4200, PLANETEN = 4424, WAL = 4594;
  // Lage eines Dings, das von a nach b fliegt (Bug zeigt nach +z)
  function qFlug(a, b, roll = 0) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1; return qLage(Math.atan2(x, z), -Math.asin(y / l), roll); }
  // dreht +y in eine Richtung: so steckt etwas im Schneeball
  function qHoch(n) { const a = kreuz([0, 1, 0], n), l = Math.hypot(...a) || 1; return qAchse(a[0] / l, a[1] / l, a[2] / l, Math.acos(kl(n[1], -1, 1))); }
  const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const modell = (n, p, w, q, f = 1, glut = 0) => stell(n, p[0], p[1], p[2], w, q, 1, 1, 1, -1, f, f, f, glut);
  const himmelsort = (az, el, weit) => [kam.p[0] + Math.sin(az) * Math.cos(el) * weit, kam.p[1] + Math.sin(el) * weit, kam.p[2] + Math.cos(az) * Math.cos(el) * weit];

  // Welt 1 – Jetstaffel: von hinten über den Laster hinweg, steigt und fächert auf
  const STAFFEL = [[0, 0, 0], [-1, -9, -1.2], [1, -9, -1.2], [-2, -18, -2.2], [2, -18, -2.2]];
  function jetOrt(i, d) { const [k, h, y] = STAFFEL[i], j = SX.jet, e = d + h, f = Math.max(0, e - 120) / 100; const x = k * 8.2 + Math.sign(k) * f * f * (13 + 5 * Math.abs(k)), hoch = 11 + y + Math.max(0, e + 10) * 0.035 + f * f * (k ? 5 : 11); return [j.p[0] + j.v[0] * e + j.r[0] * x, j.p[1] + hoch, j.p[2] + j.v[2] * e + j.r[2] * x]; }
  const jetWeg = (t) => -112 + 122 * t + 5 * t * t;

  // Welt 1 – der Riesenschneeball: rollt den Hang herunter, springt über die Strasse
  const BALLR = 4.7, ballX = (u) => -0.5 * (u - 10);
  function ballHoehe(x) { const hang = (q) => boden(0, BALL, q) + BALLR * 0.9; if (x < -13) return hang(x); const h0 = hang(-13), oben = 10.4; return x < -2 ? oben - (oben - h0) * Math.pow((-2 - x) / 11, 2) : oben - 0.017 * (x + 2) * (x + 2); }
  const BALLDRAN = [["schwebkuh", [0.2, 0.55, 0.8], 0.86, 1.05], ["tanne", [-0.75, 0.5, -0.3], 0.8, 6.5], ["tanne", [0.45, -0.6, 0.66], 0.8, 5.4], ["tanne", [-0.2, 0.2, 0.96], 0.82, 4.6], ["tanne", [0.6, 0.6, -0.55], 0.8, 5.8], ["ski", [-0.55, -0.35, 0.75], 0.85, 2.6], ["ski", [-0.62, -0.28, 0.72], 0.85, 2.6], ["ski", [0.9, 0.35, 0.2], 0.85, 2.4], ["pfosten", [-0.4, 0.86, 0.3], 0.85, 3]].map(([t, n, tief, w]) => [t, norm(n), tief, w]);

  // Welt 1 – die Kuh auf Ski
  const skiX = (u) => (27 - u) * 0.62;
  function skiHoehe(x) { if (x < -17) return boden(0, SKI, x) + 0.1; const h0 = boden(0, SKI, -17) + 0.1, oben = Math.max(9, h0 + 2.5); return x < 0 ? oben - (oben - h0) * Math.pow(-x / 17, 2) : oben - 0.021 * x * x; }

  // Welt 2 – Lavaschlange: ein Bogen aus dem linken Lavasee in den rechten
  const schlangeOrt = (q) => ort(SCHLANGE + Math.sin(q * 5.5) * 2.4, mi(-30, 30, q), -9 + Math.sin(Math.PI * kl(q)) * 27.5 - (q < 0 ? -q * 60 : q > 1 ? (q - 1) * 60 : 0));

  // Welt 5 – Wal: im hohen Bogen über den Laster
  const walX = (u) => (15 - u) * 0.58, walHoehe = (x) => 18.6 - 0.0135 * x * x;

  // Welt 4 – wo schwebt das Ufo?
  function ufoOrt() { const t = SX.ufo, p = ort(UFO, -16, 17); if (t === undefined) { p[1] += Math.sin(spiel.zeit * 1.7) * 0.6; return p; } const r = rahmen(UFO, _r2), k = Math.max(0, t - 0.55), d = 34 * k * k * k + 22 * k * k, z = t < 0.55 ? Math.sin(t * 26) * 0.7 : 0; return [p[0] + r.rx * (d * 0.42 + z) + r.fx * d, p[1] + d * 0.17, p[2] + r.rz * (d * 0.42 + z) + r.fz * d]; }

  // Welt 5 – Planeten: fester Ort weit draussen
  function planetOrt() { const p = SX.pl, t = SX.plt, a = Math.max(0, 1.6 - t); return [plus(p.m, p.q, -(24 + a * a * 18 + a * 34)), plus(p.m, p.q, 15 + a * a * 14 + a * 28)]; }

  const FARBEN = [[1.7, 0.3, 0.22], [1.7, 1.15, 0.4], [0.4, 1.6, 0.5], [0.45, 0.75, 2], [1.4, 0.45, 1.75], [1.6, 1.5, 1.4], [0.3, 1.5, 1.6]];
  function rakete(s, x, h, w, art, warte, farbe) { (SX.rak ??= []).push({ s, x, h, w, art, t: -warte, farbe: farbe || FARBEN[(Math.random() * FARBEN.length) | 0], von: x + zu(-5, 5) }); }
  function raketePlatzt(r) { const p = ort(r.s, r.x, r.h); film(p, r.w, r.art, { fps: zu(13, 17), f: r.farbe, wachs: 0.05 }); if (r.w > 9) licht(p, 75, r.farbe.map((v) => v * 1.7), 0.7); film(p, r.w * 0.3, 8, { fps: 40, f: r.farbe, deck: 0.8 }); }

  function schauEreignisse(dt) {
    const s = T.s, w = spiel.welt, viel = bild.klein ? 0.6 : 1; if (spiel.zustand === "titel") return;
    if (w === 0) {
      // Jets
      if (s > JETS && s < JETS + 90 && !SX.jet) { const a = ort(s, 0, 0), b = ort(s + 150, 0, 0), v = norm([b[0] - a[0], 0, b[2] - a[2]]); SX.jet = { t: 0, p: a, v, r: [rahmen(s, _r2).rx, 0, rahmen(s, _r2).rz], d: jetWeg(0) }; const q = SX.jet.r, k = Math.sign(q[0] * v[2] - q[2] * v[0]) || 1; SX.jet.r = [v[2] * k, 0, -v[0] * k]; ton.spiel("k-jets", 1); }
      const j = SX.jet; if (j && j.t < 4.4) {
        j.t += dt; const d1 = jetWeg(j.t), alt = j.d; j.d = d1; if (alt < 0 && d1 >= 0) { stoss(0.75); for (let i = 0; i < 26 * viel; i++) teil(ort(s + zu(4, 40), zu(-8, 8), zu(0, 1)), zu(-3, 3), zu(1, 5), zu(-3, 3), 0.5, 2, 1.2, 1, 1, 1, 0.35, 0, 0, 1.5); }
        if (d1 > -30) for (let i = 0; i < 5; i++) { const n = Math.floor(d1 / 7) - Math.floor(alt / 7); for (let k = 0; k < Math.min(n, 3); k++) { const p = jetOrt(i, d1 - 7 - k * 7); teil(p, zu(-0.6, 0.6), zu(-0.4, 0.4), zu(-0.6, 0.6), 0.75, 3.4, bild.klein ? 1.9 : 2.7, ...(i === 0 || i > 2 ? [0.92, 0.97, 1.08] : [0.95, 0.07, 0.05]), 0.85, 0, 0, 0.8); } }
      }
      // Schneeball
      const u = BALL - s; if (u < 112 && u > -46) {
        const x = ballX(u), h = ballHoehe(x), p = ort(BALL, x, h); if (einmal("ballTon")) { ton.spiel("k-ball", 1, 0.9, -6); }
        if (u < 66 && einmal("ballMuh")) ton.spiel("k-kuh", 0.8, 1.15, -8);
        if (x < -13) { spiel.beben = Math.max(spiel.beben, 0.3 * sm(100, 40, u)); if (Math.random() < dt * 16) film(ort(BALL + zu(-3, 3), x + zu(-3, 1), h - BALLR * 0.6), zu(2.5, 4), 1, { fps: 24, deck: 0.8 }); if (Math.random() < dt * 14) truemmer(BALL + zu(-4, 4), x + 3, h - 2, zu(-5, 5), zu(4, 16), zu(4, 10), "stein", { w: zu(0.25, 0.8), lag: L.schnee }); }
        else if (einmal("ballSprung")) { ton.spiel("k-schnee", 1, 0.7, -8); stoss(0.8); lupe(1.25, 0.42); for (const q of [-3, 1, 4]) film(ort(BALL + q, -12, h - 3), 5, 1, { fps: 20 }); for (let i = 0; i < 14; i++) truemmer(BALL + zu(-4, 4), -12, h - 3, zu(-6, 6), zu(3, 14), zu(5, 12), "stein", { w: zu(0.2, 0.7), lag: L.schnee }); }
        for (let i = 0; i < 3; i++) if (Math.random() < dt * 40 * viel) teil([p[0] + zu(-4, 4), p[1] + zu(-4, 1), p[2] + zu(-4, 4)], zu(-1, 1), zu(-3, 0), zu(-1, 1), zu(0.06, 0.3), 0.1, 1.1, 1, 1, 1, 0.9, 0, 7, 0.6);
        if (u < 4 && einmal("ballBum")) { stoss(1); ton.spiel("k-lawine", 0.6, 1.3, 9, 1.6); }
      }
      // Kuh auf Ski
      const k = SKI - s; if (k < 96 && k > -30) {
        const x = skiX(k), h = skiHoehe(x), p = ort(SKI, x, h); if (x < -17) { if (Math.random() < dt * 60) teil(p, zu(-2, 2), zu(1, 5), zu(-2, 2), 0.4, 2, 0.8, 1, 1, 1, 0.7, 0, 3, 1.2); }
        else if (einmal("ski")) { ton.spiel("k-kuh", 1, 1.05, -6); ton.spiel("k-schnee", 0.7, 1.1, -8); lupe(1.0, 0.5); film(ort(SKI, -16, h - 0.6), 4.5, 1, { fps: 20 }); }
        if (Math.random() < dt * 50 * viel) teil(plus(p, [zu(-1, 1), zu(-0.4, 0.4), zu(-1, 1)]), 0, 0.4, 0, 0.12, 0.7, 0.9, 1, 1, 1, 0.55, 0, 2, 1);
      }
    }
    if (w === 1) {
      // Vulkan: Blitz, Säule, dann kommt die Druckwelle beim Laster an
      if (s > AUSBRUCH && s < AUSBRUCH + 70 && SX.vt === undefined) {
        SX.vt = 0; spiel.blitz = 0.6; spiel.blitzF = [1, 0.72, 0.4]; ton.spiel("k-ausbruch", 1); ton.bass(1.1); lupe(0.9, 0.5); stoss(0.7); const p = [0, 0, 0];
        SX.vf = film(p, 158, 10, { fps: 7.2 }); SX.vr = [film(p, 330, 9, { fps: 13, f: [1.5, 0.85, 0.5], deck: 0.9 }), film(p, 250, 8, { fps: 11, f: [1.7, 0.9, 0.45] })];
      }
      if (SX.vt !== undefined && SX.vt < 14) {
        const t = (SX.vt += dt), m = STIMMUNG[1].mitte, fuss = himmelsort(m, 0.092, 300); SX.ausbruch = Math.max(0.001, sm(1.5, 3.3, t)); if (SX.vf) { SX.vf.p = [fuss[0], fuss[1] + 135, fuss[2]]; SX.vf.deck = 1 - sm(2.5, 3.35, t); } for (const f of SX.vr) f.p = [fuss[0], fuss[1] + 8, fuss[2]];
        if (t > 0.8 && einmal("welle")) { stoss(1.5); schuetteln(4); ton.spiel("k-explosion2", 0.8, 0.6); spiel.blitz = 0.35; spiel.blitzF = [1, 0.8, 0.6]; T.fedV += 4; const r = rahmen(s, _r2); for (let i = 0; i < 90 * viel; i++) { const p = ort(s + zu(8, 60), zu(-20, 20), zu(0, 9)); teil(p, -r.fx * zu(30, 60), zu(0, 4), -r.fz * zu(30, 60), zu(0.04, 0.12), 0.05, zu(0.5, 1), 1, zu(0.4, 0.7), 0.2, 1, 1, 0, 0.4); if (i % 3 === 0) teil(p, -r.fx * 30, zu(1, 4), -r.fz * 30, 1, 3.4, 0.9, 0.42, 0.33, 0.3, 0.5, 0, 0, 1); } }
        if (t < 2.4) spiel.beben = Math.max(spiel.beben, 0.35);
        // Lavabomben: schlagen links und rechts neben der Strasse ein
        SX.bomben ??= []; if (t > 0.3 && t < 6 && Math.random() < dt * 4.2) { const sg = Math.random() < 0.5 ? -1 : 1, q = s + zu(75, 125), x = sg * zu(16, 46); SX.bomben.push({ t: 0, d: zu(1.5, 2.1), a: [fuss[0], fuss[1] + 10, fuss[2]], b: ort(q, x, boden(1, q, x)), s: q, x, g: zu(1, 2.2), h: zu(70, 120) }); }
      }
      if (SX.bomben) for (let i = SX.bomben.length - 1; i >= 0; i--) { const b = SX.bomben[i]; b.t += dt / b.d; if (b.t >= 1) { SX.bomben.splice(i, 1); if (b.s > s + 6) { film(plus(b.b, [0, 4, 0]), zu(6, 9), 0, { fps: 19, wachs: 0.2 }); film(b.b, 13, 7, { fps: 17, d: 0, f: [0.8, 0.5, 0.3], deck: 0.5 }); licht(plus(b.b, [0, 3, 0]), 34, [4, 1.7, 0.5], 0.5); stoss(0.55, b.s - s); ton.spiel(Math.random() < 0.5 ? "k-explosion" : "k-explosion2", 0.45, zu(0.8, 1.1), b.x, 0, true); } continue; } b.p = bombenOrt(b, b.t); const n = bild.klein ? 2 : 4, von = b.t - dt / b.d; b.r = (b.r || 0) + dt * 60 * n; while (b.r > 0) { b.r--; const p = bombenOrt(b, mi(von, b.t, Math.random())), g = b.g * 1.25; if (Math.random() < 0.4) teil(p, zu(-1, 1), zu(0, 2), zu(-1, 1), g, g * 2.4, 0.9, 0.24, 0.17, 0.16, 0.4, 0, 0, 1); teil(p, 0, 0, 0, g * zu(0.7, 1.1), 0.15, 0.5, 1, zu(0.3, 0.5), 0.1, 0.5, 1, 0, 1); } }
      // Käseballon: getroffen, die Luft geht aus
      const u = BALLON - s; if (u < 66 && u > -40 && SX.bt === undefined) { SX.bt = 0; const p = ballonOrt(0).p; film(plus(p, [0, 10, 0]), 6, 0, { fps: 22 }); film(plus(p, [0, 10, 0]), 7, 5, { fps: 26 }); funken(plus(p, [0, 10, 0]), 30, 14); ton.spiel("k-explosion", 0.5, 1.3, 6, 0, true); ton.spiel("k-ballon", 1, 1, 5); }
      if (u < 96 && einmal("ballonMuh")) ton.spiel("k-kuh", 0.7, 0.95, 6);
      if (SX.bt >= 0 && SX.bt < 4.2) { const t = (SX.bt += dt); if (t > 0.7 && einmal("ballonMuh2")) ton.spiel("k-kuh", 0.9, 1.35, 6); const b = ballonOrt(t); for (let k = 0; k < 2; k++) if (Math.random() < dt * 60 * viel) teil(plus(b.p, [zu(-1, 1), 3, zu(-1, 1)]), zu(-3, 3), zu(-9, -2), zu(-3, 3), 0.8, 3, 1.1, 0.95, 0.9, 0.78, 0.5, 0, 0, 1.2); if (t > 3.9 && einmal("ballonWeg")) { film(b.p, 9, 5, { fps: 26 }); film(b.p, 5, 8, { fps: 30, f: [1.4, 1.2, 0.7] }); } }
      // Lavaschlange
      if (s > SCHLANGE - 96 && s < SPRUNG.wechsel) {
        const q = schlangeKopf(); if (einmal("schlange")) { const p = ort(SCHLANGE, -31, 0); film(p, 11, 2, { fps: 13, d: 0 }); film(p, 9, 0, { fps: 18 }); ton.spiel("k-drache", 1, 0.95, -8); stoss(0.9); licht(ort(SCHLANGE, -24, 6), 60, [6, 2, 0.4], 1.6); }
        if (q > 0.97 && einmal("schlange2")) { const p = ort(SCHLANGE, 31, -1); film(p, 10, 2, { fps: 13, d: 0 }); stoss(0.8); }
        spiel.beben = Math.max(spiel.beben, 0.28); for (let i = 0; i < 5; i++) if (Math.random() < dt * 60 * viel) { const k = q - Math.random() * 0.8; if (k > 0.02 && k < 0.98) { const p = schlangeOrt(k); teil(plus(p, [zu(-1.6, 1.6), -1.4, zu(-1.6, 1.6)]), zu(-1, 1), zu(-3, 1), zu(-1, 1), zu(0.1, 0.32), 0.06, zu(0.8, 1.6), 1, zu(0.35, 0.6), 0.08, 1, 1, 13, 0.3); } }
        if (Math.random() < dt * 9) licht(schlangeOrt(kl(q)), 46, [4.5, 1.5, 0.3], 0.4);
      }
    }
    if (w === 2) {
      // Das Feuerwerkslager geht hoch
      if (s > FEUERWERK && s < FEUERWERK + 60 && !SX.fw) { SX.fw = 1; ton.spiel("k-feuerwerk", 1); stoss(0.8); const p = ort(FEUERWERK + 62, -21, 5); film(p, 11, 5, { fps: 20 }); film(p, 9, 0, { fps: 18 }); funken(p, 50, 26, { f: [1, 0.8, 0.4], w: 0.12 });
        for (let i = 0; i < 9; i++) rakete(FEUERWERK + zu(52, 84), -zu(9, 30), zu(7, 17), zu(6, 10), 12 + (i % 3), i * 0.09 + 0.1);
        for (let i = 0; i < 34; i++) { const t = 0.6 + i * 0.15 + zu(0.1), e = i % 2 ? 1 : -1, d = zu(75, 135); rakete(FEUERWERK + t * 46 + d, e * d * zu(0.03, 0.3), d * zu(0.17, 0.32), d * zu(0.15, 0.24), 12 + (i % 3), t); }
      }
      if (SX.rak) for (let i = SX.rak.length - 1; i >= 0; i--) { const r = SX.rak[i]; r.t += dt; if (r.t > -0.62 && r.h > 20 && Math.random() < dt * 60) { const k = 1 + r.t / 0.62, p = ort(r.s, mi(r.von, r.x, k), r.h * (0.12 + 0.88 * (1 - (1 - k) * (1 - k)))); teil(p, zu(-1, 1), -zu(4, 9), zu(-1, 1), 0.3, 0.05, 0.4, 1, 0.8, 0.45, 1, 1, 2, 1); } if (r.t >= 0) { SX.rak.splice(i, 1); if (r.s > s + 4) raketePlatzt(r); } }
      // Christbaum: hebt ab wie eine Rakete
      const u = BAUM - s; if (u < 112 && u > -20 && SX.ct === undefined) { SX.ct = 0; ton.spiel("k-start", 1, 0.9, 8); stoss(0.8); const p = ort(BAUM, 22, 0.6); film(p, 13, 7, { fps: 15, d: 0, f: [0.95, 0.8, 0.6], deck: 0.8 }); for (const x of [-4, 0, 4]) film(plus(p, [x, 2, 0]), 6, 1, { fps: 17 }); }
      if (SX.ct >= 0 && SX.ct < 4) {
        const t = (SX.ct += dt), p = baumOrt(); if (t < 2.55) {
          spiel.beben = Math.max(spiel.beben, 0.4 * sm(2.2, 0.2, t)); for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) film(plus(p, [zu(-0.8, 0.8), 1 - i * 2.4, zu(-0.8, 0.8)]), zu(2.4, 3.8), 0, { b: 3, ende: 19, fps: 30, v: [0, -16, 0], deck: 0.95 }); for (let i = 0; i < 3; i++) if (Math.random() < dt * 50 * viel) teil(plus(p, [zu(-1.4, 1.4), -2, zu(-1.4, 1.4)]), zu(-5, 5), zu(-12, -4), zu(-5, 5), 1.4, 4.6, 1.8, 0.85, 0.84, 0.88, 0.55, 0, 0, 1.4); licht(plus(p, [0, -2, 0]), 60, [5, 2.8, 1], 0.12);
          if (t > 0.15 && Math.random() < dt * 15) { const k = Math.random(), f = Math.random() < 0.5 ? [1.5, 0.06, 0.05] : [1.5, 0.95, 0.25]; truemmer(BAUM + 34 * t + 9 * t * t + zu(-6, 2), mi(22, 9, sm(0.9, 2.3, t)) + zu(0, 7) * (1 - k), p[1] - ort(BAUM + 34 * t, 5, 0)[1] + k * 22 + 4, zu(20, 40), zu(3, 9), zu(0, 6), "kugel", { w: zu(0.7, 1.15), lag: L.schnee, f, sprung: 0.6, leben: 3.4 }); }
        } else if (einmal("baumBum")) { const q = plus(p, [0, 14, 0]); film(q, 46, 13, { fps: 13, f: [1.8, 1.2, 0.45] }); film(q, 34, 12, { fps: 15, f: [0.45, 1.7, 0.5] }); film(q, 38, 14, { fps: 14, f: [1.8, 0.25, 0.2] }); film(q, 30, 8, { fps: 22, f: [1.5, 1.2, 0.8] }); licht(q, 130, [5, 3.6, 1.6], 0.9); ton.spiel("k-explosion2", 0.8, 0.9, 6); ton.spiel("k-kaese", 0.6, 0.8); spiel.blitz = Math.max(spiel.blitz, 0.35); spiel.blitzF = [1, 0.9, 0.7]; for (let i = 0; i < 6; i++) rakete(BAUM + zu(140, 190), zu(-34, 34), zu(20, 42), zu(15, 24), 12 + (i % 3), 0.25 + i * 0.16); }
      }
      // Kuhschlitten vor dem Mond
      if (s > SCHLITTEN - 62 && s < SCHLITTEN + 74) { if (einmal("schlitten")) ton.spiel("k-schlitten", 1, 1, -6); if (s > SCHLITTEN - 6 && einmal("schlitten2")) { ton.spiel("k-kuh", 0.7, 1.1); ton.spiel("k-schlitten", 0.8, 1.05, 4); } for (let i = 0; i < 3; i++) if (Math.random() < dt * 50 * viel) teil(plus(schlittenOrt(-0.04 - zu(0.02)), [zu(-2, 2), zu(-1, 2), zu(-2, 2)]), zu(-2, 2), zu(-3, 0.5), zu(-2, 2), zu(0.3, 0.6), 0.05, zu(1, 2.1), 1, zu(0.75, 0.95), 0.4, 1, 1, 2, 0.6); }
    }
    if (w === 3) {
      // Riesenmaus
      const u = MAUS - s; if (u < 160 && u > -40) { const auf = mausAuf(), tief = KRATER.tief[3]; if (auf > 0.02 && auf < 0.97) { spiel.beben = Math.max(spiel.beben, 0.25); if (Math.random() < dt * 34) { const a = zu(TAU); truemmer(MAUS + Math.cos(a) * 11, MAUSX + Math.sin(a) * 10, tief + 6 + auf * 14, zu(-7, 7), zu(-7, 7), zu(8, 17), "stein", { w: zu(0.5, 2), lag: L.emmentaler, f: [1.1, 1, 0.8] }); } if (Math.random() < dt * 26) wolke(ort(MAUS + zu(-10, 10), MAUSX + zu(-10, 10), tief + 8 + auf * 12), 1, 4, 5, STAUB[3], 0.5, 1.7); } if (auf > 0.3 && einmal("maus")) ton.spiel("k-maus", 1, 0.6, -8); if (u < 40 && einmal("maus2")) ton.spiel("k-maus", 1, 0.74, -10); }
      // Mondfähre startet
      const f = START - s; if (f < 112 && f > -20 && SX.ft === undefined) { SX.ft = 0; ton.spiel("k-start", 0.9, 1.1, 8); const p = ort(START, 23, boden(3, START, 23) + 0.3); film(p, 14, 7, { fps: 13, d: 0, f: [1, 0.85, 0.55], deck: 0.8 }); film(plus(p, [0, 2, 0]), 7, 1, { fps: 15, f: [1, 0.86, 0.55] }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; teil(plus(p, [0, 0.6, 0]), Math.cos(a) * 17, zu(0, 1), Math.sin(a) * 17, 1, 5, 1.8, ...STAUB[3], 0.6, 0, 0, 1.6); } }
      if (SX.ft >= 0 && SX.ft < 5) { SX.ft += dt; const p = faehrOrt(); for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) { teil(p, zu(-2, 2), -zu(12, 20), zu(-2, 2), 1.1, 0.3, 0.45, 0.6, 0.78, 1, 1, 1, 0, 0.5); teil(p, zu(-1.5, 1.5), -zu(9, 15), zu(-1.5, 1.5), 1.5, 0.4, 0.35, 1, 0.6, 0.25, 1, 1, 0, 0.5); } if (Math.random() < dt * 40 * viel) teil(plus(p, [0, -3, 0]), zu(-3, 3), zu(-9, -4), zu(-3, 3), 1.2, 4.6, 1.6, 0.95, 0.88, 0.7, 0.4, 0, 0, 1); if (SX.ft < 2) licht(p, 40, [3, 2.6, 2.4], 0.12); }
      // Ufo holt sich eine Kuh
      const o = UFO - s; if (o < 176 && einmal("ufoTon")) ton.spiel("k-ufo", 0.75, 0.9, -8); if (o < 128 && einmal("ufoMuh")) ton.spiel("k-muh", 1, 1, -8);
      if (o < 58 && o > -30 && SX.ufo === undefined) { SX.ufo = 0; ton.spiel("k-ufo", 0.8, 1.5, -6, 1.5); } if (SX.ufo >= 0 && SX.ufo < 4) { const a = ufoOrt(); SX.ufo += dt; const b = ufoOrt(); if (SX.ufo > 0.55) { if (einmal("ufoWeg")) { ton.spiel("k-rakete", 0.9, 0.7, -4); film(b, 13, 8, { fps: 24, f: [0.8, 1.3, 1.7] }); stoss(0.5); } for (let i = 0; i < 5; i++) teil(plus(a, [zu(-5, 5), zu(-1, 1), zu(-5, 5)]), 0, 0, 0, zu(0.15, 0.4), 0.02, zu(0.4, 0.9), 0.5, 1, 1.2, 0.9, 1, 0, 0); } }
    }
    if (w === 4) {
      // Riesenkuh hebt den Kopf
      const u = RIESIN - s; if (u < 66 && u > -30) { if (einmal("riesin")) { ton.spiel("k-riesenmuh", 1, 0.85, 8); } if (u > 0) spiel.beben = Math.max(spiel.beben, 0.3 * sm(66, 50, u) * sm(4, 20, u)); const m = riesenMaul(); for (let i = 0; i < 4; i++) if (Math.random() < dt * 60 * viel) teil(plus(m, [zu(-1.2, 1.2), zu(-0.5, 0.5), zu(-1.2, 1.2)]), zu(-0.6, 0.6), zu(-3, 0), zu(-0.6, 0.6), zu(0.12, 0.36), 0.1, zu(0.8, 1.6), 1, 1, 1.05, 0.95, 0, 12, 0.3); }
      else if (u >= 66 && u < 175 && Math.random() < dt * 26) { const p = ort(RIESIN + zu(-1.6, 1.6), 8.5 + zu(-1, 1), 0.2); teil(p, zu(-2, 2), zu(2, 5), zu(-2, 2), 0.16, 0.1, 0.7, 1, 1, 1.05, 0.9, 0, 12, 0.3); }
      // Zwei Planeten
      if (s > PLANETEN && s < PLANETEN + 60 && !SX.pl) { const az = BAHN.h[Math.min(LANG - 1, PLANETEN + 90)] + 0.2, m = himmelsort(az, 0.215, 400); SX.pl = { m, q: norm([Math.cos(az), 0.22, -Math.sin(az)]) }; SX.plt = 0; ton.spiel("k-spannung", 0.55, 1.5); }
      if (SX.plt >= 0 && SX.plt < 12) {
        const alt = SX.plt, t = (SX.plt += dt), m = SX.pl.m; if (alt < 1.6 && t >= 1.6) { spiel.blitz = 0.5; spiel.blitzF = [1, 0.92, 0.82]; film(m, 170, 11, { fps: 9 }); film(m, 290, 9, { fps: 7, f: [1.1, 0.75, 1.3], deck: 0.8 }); film(m, 190, 8, { fps: 10, f: [1.6, 1.3, 1.1] }); ton.spiel("k-planet", 1); ton.bass(1); stoss(0.6); SX.brocken = Array.from({ length: bild.klein ? 26 : 44 }, (_, i) => { const a = zu(TAU), e = zu(-1, 1), c = Math.sqrt(1 - e * e); return { v: [Math.cos(a) * c, e, Math.sin(a) * c].map((v) => v * zu(18, 62)), g: zu(1.6, 7) * (i % 6 ? 1 : 1.6), d: zu(TAU), art: i % 3 }; }); }
        if (t > 2.4 && einmal("planetWelle")) { stoss(1.3); schuetteln(3); T.fedV += 3; }
      }
      // Weltraumwal
      const o = WAL - s; if (o < 150 && einmal("wal")) ton.spiel("k-wal", 1, 0.95, -6); if (o < 100 && o > -40) { const x = walX(o), p = ort(WAL, x, walHoehe(x)); if (o < 33 && einmal("walLupe")) { lupe(1.2, 0.45); ton.spiel("k-wolken", 0.6, 0.8); } spiel.beben = Math.max(spiel.beben, 0.3 * sm(70, 30, o) * sm(-30, 0, o)); const r = rahmen(WAL, _r2); for (let i = 0; i < 6; i++) if (Math.random() < dt * 60 * viel) { const l = zu(-15, 14); teil([p[0] + r.rx * l + zu(-3, 3), p[1] + zu(-4, 1), p[2] + r.rz * l + zu(-3, 3)], r.rx * 8, zu(-2, 2), r.rz * 8, zu(0.12, 0.42), 0.12, zu(1, 1.9), 0.95, 0.98, 1.15, 0.9, i % 2, i % 2 ? 1 : 9, 0.5); } }
    }
  }
  const bombenOrt = (b, t) => [mi(b.a[0], b.b[0], t), mi(b.a[1], b.b[1], t * t) + b.h * 4 * t * (1 - t) * 0.55, mi(b.a[2], b.b[2], t)];
  // Ballon: schwebt, bis ihn die Bombe trifft – dann saust er im Zickzack davon
  function ballonOrt(t) { const p = ort(BALLON, 9, 17 + Math.sin(spiel.zeit * 0.9) * 0.7); if (!t) return { p, q: qLage(rahmen(BALLON, _r2).h + 3.5 + Math.sin(spiel.zeit * 0.3) * 0.2, Math.sin(spiel.zeit * 0.8) * 0.04, Math.sin(spiel.zeit) * 0.04), g: 1 }; const r = rahmen(BALLON, _r2), a = t * 6.2 + Math.sin(t * 5) * 0.8, w = 7 * sm(0, 0.8, t), x = Math.sin(a) * w - 8 * sm(0, 1.4, t), y = 3 * Math.sin(t * 8.5) * sm(0, 0.5, t) + 3.2 * t * t, v = 18 * t + 9 * t * t; return { p: [p[0] + r.rx * x + r.fx * v, p[1] + y, p[2] + r.rz * x + r.fz * v], q: qLage(a * 1.5, Math.sin(t * 8.5) * 0.9 * sm(0, 0.5, t), Math.cos(a) * 1.1 * sm(0, 0.5, t)), g: mi(1, 0.45, sm(0, 3.8, t)) }; }
  const schlangeKopf = () => mi(0, 1.2, kl((T.s - (SCHLANGE - 96)) / 100));
  // hebt ab, legt sich nach vorn und fliegt vor dem Laster her über die Strasse
  function baumOrt() { const t = SX.ct || 0, a = Math.max(0, t - 0.25); return ort(BAUM + 34 * a + 9 * a * a, mi(22, 5, sm(0.9, 2.3, t)), boden(2, BAUM, 22) - 0.3 + (t < 0.35 ? Math.sin(t * 60) * 0.12 : 0) + 18 * (1 - Math.exp(-a * a * 0.95)) + a * 1.5); }
  // a: Winkel neben dem Mond, wächst mit dem Weg; der Schlitten zieht von links nach rechts
  function schlittenOrt(da = 0) { const a = (T.s - SCHLITTEN) * 0.0062 + da; return himmelsort(BAHN.h[MOND.kante] + a, 0.185 + 0.045 * Math.cos(a * 4) + a * 0.05, 118); }
  const MAUSX = -20.5, MAUSG = 1.7, mausAuf = () => sm(158, 86, MAUS - T.s); // steht unten im Krater, der Kopf reicht bis zum fliegenden Laster
  const faehrOrt = () => { const t = SX.ft || 0; return ort(START, 23, boden(3, START, 23) - 0.2 + 3.4 * t * t + 1.1 * t * t * t); };
  const riesenKopf = () => { const u = RIESIN - T.s; return 0.03 * Math.sin(spiel.zeit * 2.2) + 0.98 * sm(66, 36, u); };
  function riesenLage() { const r = rahmen(RIESIN, _r2); return { p: ort(RIESIN, 30, -1.6), q: qLage(Math.atan2(-r.rx, -r.rz), 0, 0) }; }
  function riesenMaul() { const { p, q } = riesenLage(), a = riesenKopf(), y = 2 - 18, z = 21 - 10.5, c = Math.cos(a), s = Math.sin(a), d = qDreh(q, [0, 18 + c * y + s * z, 10.5 + c * z - s * y]); return plus(p, d); }

  // Bild für Bild aufstellen
  function schauStellen() {
    const s = T.s, w = spiel.welt, z = spiel.zeit;
    if (w === 0) {
      const j = SX.jet; if (j && j.t < 4.4) for (let i = 0; i < 5; i++) { const a = jetOrt(i, j.d), b = jetOrt(i, j.d + 4), k = STAFFEL[i][0]; modell("jet", a, 1.25, qFlug(a, b, -Math.sign(k) * sm(120, 260, j.d) * 0.95 + Math.sin(z * 3 + i) * 0.02), 1.15); }
      const u = BALL - s; if (u < 112 && u > -46) { const x = ballX(u), p = ort(BALL, x, ballHoehe(x)), r = rahmen(BALL, _r2), sg = r.fx * r.rz - r.fz * r.rx > 0 ? 1 : -1, q = qMul(qAchse(r.fx * sg, 0, r.fz * sg, -x / BALLR * 0.9), qLage(0.7)); stell("schneeball", p[0], p[1], p[2], BALLR, q, 1, 1, 1, -1, 1.02, 1.03, 1.06, 0); for (const [t, n, tief, g] of BALLDRAN) { const m = qDreh(q, n), o = plus(p, m, BALLR * tief), q2 = qMul(q, qHoch(n)); if (t === "ski") stell("quader", ...plus(o, m, g * 0.4), 1, q2, 0.16, g, 0.05, L.schnee, 0.9, 0.06, 0.05, 0); else if (t === "pfosten") { stell("quader", ...plus(o, m, 1), 1, q2, 0.12, 2.4, 0.12, L.holz, 1.4, 1.2, 1, 0); stell("quader", ...plus(o, m, 1.9), 1, q2, 1.3, 0.8, 0.07, L.schnee, 1, 0.75, 0.05, 0); } else if (t === "schwebkuh") modell(t, plus(o, m, 0.1), g, qMul(q2, qAchse(1, 0, 0, -1.15 + Math.sin(z * 9) * 0.07)), 1.1); else modell(t, o, g, q2); } }
      const k = SKI - s; if (k < 96 && k > -30) { const x = skiX(k), a = ort(SKI, x, skiHoehe(x)), b = ort(SKI, x + 0.6, skiHoehe(x + 0.6)); let q = qFlug(a, b); const d = sm(-15, 17, x) * TAU; q = qMul(q, qAchse(1, 0, 0, -d)); const m = qDreh(q, [0, -1.5, 0]); modell("skikuh", [a[0] + m[0], a[1] + 1.5 + m[1], a[2] + m[2]], 1.4, q, 1.1); }
    }
    if (w === 1) {
      if (SX.bomben) for (const b of SX.bomben) if (b.p) brocken("glutstein", b.p, b.g, qLage(b.t * 9, b.t * 7), [1, 1, 1], 1.5);
      const u = BALLON - s; if (u < 330 && (SX.bt || 0) < 3.9) { const b = ballonOrt(SX.bt || 0); modell("ballon", b.p, b.g * 1.35, b.q, 2.1, 0.02); }
      if (s > SCHLANGE - 96 && s < SPRUNG.wechsel) {
        const q = schlangeKopf(), n = 44; for (let i = 1; i < n; i++) { const k = q - i * 0.0185; if (k < -0.02 || k > 1.02) continue; const a = schlangeOrt(k), b = schlangeOrt(k + 0.012), g = 2.7 * (1 - 0.8 * Math.pow(i / n, 1.7)) * (1 + 0.04 * Math.sin(z * 8 - i * 0.7)); stell("glied", a[0], a[1], a[2], g, qFlug(a, b), 1, 1, 1, -1, 1.7, 1.35, 1.25, 0.12); }
        if (q < 1.06) { const a = schlangeOrt(q - 0.012), b = schlangeOrt(q + 0.02), f = qMul(qFlug(a, b), qAchse(1, 0, 0, 0.72 + Math.sin(z * 5) * 0.08)), m = qDreh(f, [0, -4.6, -0.8]); modell("schlange", plus(a, m), 1.75, f, 1.6); }
      }
    }
    if (w === 2) {
      const u = BAUM - s; if (u < 260 && u > -24 && (SX.ct || 0) < 2.55) { const p = baumOrt(); const t = SX.ct || 0; stell("baum", p[0], p[1], p[2], 1, qMul(qLage(Math.atan2(kam.p[0] - p[0], kam.p[2] - p[2])), qAchse(0, 0, 1, Math.sin(t * 5) * 0.09 * sm(0.2, 1, t))), 30, 30, 1, -1, 1.5, 1.6, 1.5, 0); }
      if (s > SCHLITTEN - 74 && s < SCHLITTEN + 82) {
        const lage = (d) => { const a = schlittenOrt(d), b = schlittenOrt(d + 0.02); return [a, qFlug(a, b)]; }; const [p, q] = lage(-0.045); modell("schlitten", plus(p, [0, Math.sin(z * 3) * 0.25, 0]), 1.45, q, 1.5); const sitz = plus(p, qDreh(q, [0, 4.4, 3.4]));
        for (let i = 0; i < 3; i++) for (const e of [-1, 1]) { const [a, f] = lage(0.03 + i * 0.056), g = Math.sin(z * 11 + i * 1.7 + (e > 0 ? 0.9 : 0)), o = plus(a, qDreh(f, [e * 1.5, 0.9 + g * 0.45, 0])); modell("rentierkuh", o, 1.35, qMul(f, qAchse(1, 0, 0, -g * 0.2)), 1.45); if (i === 2) { const m = plus(o, qDreh(f, [0, 2.6, 1.4])), v = [m[0] - sitz[0], m[1] - sitz[1], m[2] - sitz[2]], l = Math.hypot(...v), k = plus(sitz, v, 0.5); stell("quader", k[0], k[1] - 0.2, k[2], 1, qFlug(sitz, m), 0.09, 0.09, l, L.holz, 1.2, 0.7, 0.35, 0); if (e > 0) SX.nase = plus(o, qDreh(f, [0.9, 3.05, 3.7])); } }
      } else SX.nase = null;
    }
    if (w === 3) {
      const u = MAUS - s; if (u < 160 && u > -34) { const auf = mausAuf(), nah = sm(74, 20, u) * sm(-26, 0, u), l = ort(T.s + 6, T.x, 2), o = ort(MAUS, MAUSX, KRATER.tief[3] - 4.5 - 32 * (1 - auf) + Math.sin(z * 1.8) * 0.25), g = Math.atan2(l[0] - o[0], l[2] - o[2]); DINGE.maus.gelenk = [11, -2, 9, -0.08 + 0.1 * Math.sin(z * 9) * sm(0.85, 1, auf) - 0.2 * nah]; modell("maus", o, MAUSG, qLage(g, 0.06 + nah * 0.12, Math.sin(z * 1.3) * 0.04), 1.1);
        // Schollen rundum: hier ist sie durch den Kraterboden gebrochen
        for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, d = streu(i, 71), r = 9.6 + d * 4, k = 1.5 + 2.6 * streu(i, 72), q = ort(MAUS + Math.cos(a) * r, MAUSX + Math.sin(a) * r, KRATER.tief[3] + 0.2 + k * 0.25 + 3 * Math.sin(Math.PI * kl(auf * 1.6 - d * 0.4))); if (auf > 0.05) stell("asteroid", q[0], q[1], q[2], k, qLage(d * 9, d * 5), 1.2, 0.75, 1, L.emmentaler, 1.15, 1, 0.72, 0); } }
      if (START - s < 330 && (SX.ft || 0) < 5) modell("faehre", faehrOrt(), 1.5, qLage(0.7, Math.sin(z * 2.2) * 0.03 * sm(0, 1, SX.ft || 0), Math.sin(z * 1.7) * 0.04 * sm(0, 1, SX.ft || 0)), 1);
      const o = UFO - s; if (o < 330 && (SX.ufo || 0) < 3) { const p = ufoOrt(), t = SX.ufo || 0, r = rahmen(UFO, _r2), kipp = sm(0.35, 0.9, t) * 0.5; modell("ufo", p, 1, qMul(qLage(r.h + 0.9, -kipp, 0), qAchse(0, 1, 0, 0)), 1.1); const auf = kl((165 - o) / 107), h0 = boden(3, UFO, -16); if (auf < 0.99) { const g = 1.8 * (1 - 0.75 * sm(0.8, 1, auf)), q2 = qLage(1.2 + auf * 7, Math.sin(auf * 9) * 0.7, Math.sin(auf * 6) * 0.9), m = qDreh(q2, [0, -1.5 * g, 0]), k = ort(UFO, -16, mi(h0 + 2.7, 15.5, auf) + (auf > 0 ? Math.sin(z * 3) * 0.2 : 0)); modell("schwebkuh", auf > 0 ? plus(k, m) : ort(UFO, -16, h0), g, auf > 0 ? q2 : qLage(1.2), 1.35); } }
    }
    if (w === 4) {
      const u = RIESIN - s; if (u < 420 && u > -50) { const { p, q } = riesenLage(); DINGE.trinkkuh.gelenk = [18, 9.6, 5, riesenKopf()]; modell("trinkkuh", p, 1, q, 1.15); for (const [a, d, g] of [[7.5, 0, 7.4], [-14, 0.8, 8.2]]) { const o = plus(p, qDreh(q, [0, 0, a])), m = qLage(d, 0.4 * d, 0.2); stell("asteroid", o[0], o[1] - g * 1.05, o[2], g, m, 1, 0.62, 1, -1, 0.95, 0.85, 0.95, 0); } }
      if (SX.pl) { const t = SX.plt; if (t < 1.72) { const [a, b] = planetOrt(), g = 1 - sm(1.6, 1.72, t); stell("planet", a[0], a[1], a[2], 37 * g, qLage(z * 0.25, 0.3), 1, 1, 1, L.emmentaler, 1.15, 1, 0.75, sm(0.8, 1.6, t) * 0.5); stell("planet", b[0], b[1], b[2], 24 * g, qLage(-z * 0.4, -0.2), 1, 1, 1, L.basalt, 2.2, 1.05, 0.95, sm(0.8, 1.6, t) * 0.9); } if (SX.brocken && t < 12) { const e = t - 1.6; for (const b of SX.brocken) { const p = plus(SX.pl.m, b.v, e + 0.25); stell("asteroid", p[0], p[1], p[2], b.g, qLage(b.d + e, b.d + e * 0.8), 1, 1, 1, b.art ? -1 : L.emmentaler, ...(b.art ? [1, 0.8, 0.75] : [1.3, 1.1, 0.8]), 1.6 * Math.exp(-e * 0.7)); } } }
      const o = WAL - s; if (o < 110 && o > -50) { const x = walX(o), a = ort(WAL, x, walHoehe(x)), b = ort(WAL, x + 1, walHoehe(x + 1)), q = qMul(qFlug(a, b, Math.sin(x * 0.04) * 0.3), qAchse(1, 0, 0, 0.12)), m = qDreh(q, [0, -8, 0]); DINGE.wal.gelenk = [8, -1, -15, 0.42 * Math.sin(x * 0.12 + 1.2) + 0.12]; modell("wal", plus(a, m), 1, q, 1.25, 0); }
    }
  }
  // Was dazu durchscheinend gemalt wird (kommt sortiert zwischen die Effektfilme)
  function schauFilme(dazu) {
    if (spiel.welt === 3) { const o = UFO - T.s; if (o < 330 && SX.ufo === undefined || SX.ufo < 0.5) { const p = ufoOrt(), h = 17 - boden(3, UFO, -16); dazu([p[0], p[1] - h / 2 + 0.6, p[2]], h / 2, 0, 0, 15, 1.25 * sm(330, 200, o) * (1 - sm(0.3, 0.5, SX.ufo || 0)), [0.62, 1.35, 1.25]); } }
  }
  function schauGlanz() {
    const w = spiel.welt, z = spiel.zeit; if (w === 0 && SX.jet && SX.jet.t < 4.4) for (let i = 0; i < 5; i++) { const a = jetOrt(i, SX.jet.d - 6.5); glanz(plus(a, [0, 1.35, 0]), 0.95 + Math.sin(z * 50 + i) * 0.12, [1, 0.62, 0.25], 0.9); }
    if (w === 2) {
      const u = BAUM - T.s; if (u < 260 && u > -24 && (SX.ct || 0) < 2.55) { const p = baumOrt(), n = bild.klein ? 26 : 44; for (let i = 0; i < n; i++) { const y = 0.2 + 0.68 * streu(i, 61), b = (0.94 - y) * 0.4 * (streu(i, 62) * 2 - 1), f = [[1, 0.75, 0.35], [1, 0.25, 0.15], [1, 0.8, 0.45], [0.45, 0.7, 1]][i % 4]; glanz([p[0] + kam.r[0] * b * 30, p[1] + y * 30, p[2] + kam.r[2] * b * 30], 0.55, f, 0.35 + 0.65 * Math.pow(Math.sin(z * (2 + streu(i, 63) * 3) + i) * 0.5 + 0.5, 2)); } glanz([p[0], p[1] + 28.6, p[2]], 4.2, [1, 0.85, 0.45], 0.8 + 0.2 * Math.sin(z * 7)); glanz([p[0], p[1] + 28.6, p[2]], 1.6, [1, 1, 0.9], 1); }
      if (SX.nase) { glanz(SX.nase, 1.7, [1, 0.12, 0.05], 0.75 + 0.25 * Math.sin(z * 9)); glanz(SX.nase, 0.6, [1, 0.6, 0.5], 1); }
    }
    if (w === 1 && SX.bomben) for (const b of SX.bomben) if (b.p) { glanz(b.p, b.g * 3.4, [1, 0.42, 0.1], 0.9); glanz(b.p, b.g * 1.3, [1, 0.85, 0.5], 1); }
    if (w === 3 && SX.ft >= 0 && SX.ft < 5) glanz(faehrOrt(), 3, [0.7, 0.82, 1], 0.9);
    if (w === 1 && SX.bt === undefined && BALLON - T.s < 330) glanz(plus(ballonOrt(0).p, [0, 8.2, 0]), 2, [1, 0.62, 0.22], 0.55 + 0.35 * Math.sin(z * 13) * Math.sin(z * 3));
  }
  // Neue Formen für die Schaustücke
  function schauDinge() {
    for (const n of ["jet", "skikuh", "ballon", "ufo", "schlitten", "schwebkuh", "maus", "wal", "trinkkuh", "schlange"]) ding(n, MODELLE[n], { max: 5 }); ding("rentierkuh", MODELLE.rentierkuh, { max: 6 });
    const kugel = (n, m, beule) => { const P = Array.from({ length: n + 1 }, (_, i) => [Math.max(0.0005, Math.sin((i / n) * Math.PI)), Math.cos((i / n) * Math.PI)]); const N = drehkoerper(P, m, (a, j) => [a * 6, j * 3], L.schnee); if (beule) for (let i = 0; i < N.n; i++) { const o = i * 5, [x, y, z] = [N.f[o], N.f[o + 1], N.f[o + 2]], b = 1 + beule * (berge(x * 2.1 + 5 + z, y * 2.1 + z * 1.7) - 0.2); N.f[o] *= b; N.f[o + 1] *= b; N.f[o + 2] *= b; } return N.fertig(); };
    ding("schneeball", kugel(18, 28, 0.13), { max: 1 }); ding("planet", kugel(26, 44, 0.02), { max: 2, schatten: false }); ding("kugel", kugel(8, 12, 0), { max: 60 });
    // Glied der Lavaschlange: geschuppte Tonne mit Rückenzacken, liegt längs in z
    let N = drehkoerper([[0.72, -0.62], [0.93, -0.42], [1, -0.1], [1.02, 0.2], [0.9, 0.5], [0.7, 0.66]], 14, (a, j) => [0.1 + a * 0.8, 0.15 + j * 0.3], L.glutstein); for (let i = 0; i < N.n; i++) { const o = i * 5, y = N.f[o + 1], z = N.f[o + 2]; N.f[o + 1] = -z; N.f[o + 2] = y; const b = i * 12, ny = N.b[b + 1], nz = N.b[b + 2]; N.b[b + 1] = -((nz << 24) >> 24) & 255; N.b[b + 2] = ny; }
    const zacke = (x, y, g, h) => { const o = N.n, l = Math.hypot(x, y), e = [x / l, y / l], sp = [x + e[0] * h, y + e[1] * h, -h * 0.55], F = [[x - e[1] * g, y + e[0] * g, 0.05], [x + e[1] * g, y - e[0] * g, 0.05], [x, y, 0.5], [x, y, -0.45]]; for (const [a, b] of [[0, 2], [2, 1], [1, 3], [3, 0]]) { const A = F[a], B = F[b], n = norm(kreuz([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [sp[0] - A[0], sp[1] - A[1], sp[2] - A[2]])), m = N.n; for (const [p, u] of [[A, [0.3, 0.4]], [B, [0.5, 0.4]], [sp, [0.4, 0.62]]]) N.punkt(p[0], p[1], p[2], u[0], u[1], ...n, L.basalt, 0, 0, 0, 1.0, 0.95, 0.9); N.i.push(m, m + 1, m + 2); } };
    zacke(0, 0.92, 0.2, 0.85); zacke(0.55, 0.76, 0.14, 0.4); zacke(-0.55, 0.76, 0.14, 0.4); ding("glied", N.fertig(), { max: 60 });
    // Christbaum: freigestelltes Foto, dreht sich zur Kamera
    N = new Netz(); { const o = N.n; for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) N.punkt(x, y, 0, 0.5 + (x + 0.5) * 0.498 + 0.001, 0.999 - y * 0.498, 0, 0.6, 0.8, L.schau2, 0, 0, 0); N.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } ding("baum", N.fertig(), { loch: true, max: 1 });
  }

  function ereignisse(dt) {
    const s = T.s, w = spiel.welt; schauEreignisse(dt);
    // Lawine: erst hinter dem Laster, dann überholt sie links, und bei LAWINE.von
    // stürzt sie quer über die Strasse – der Laster fährt mitten hindurch.
    const LV = LAWINE.von, LB = LAWINE.bis, wald = w === 2 ? ab(s, 2874, 3112, 18) : 0, soll = w === 0 ? (s < 90 ? 1 : ab(s, 318, LB + 40, 12)) : wald; lawine.an += (soll - lawine.an) * (1 - Math.exp(-dt * 2)); lawine.vor = w === 0 ? (s < 200 ? -22 : mi(-26, 62, sm(318, LV - 30, s))) : mi(-26, 34, sm(2874, 3024, s));
    if (((w === 0 && s > 330 && s < LB) || wald > 0.2) && Math.random() < dt * 13) { const a = s + zu(10, 70); const p = ort(a, -zu(9, 13), zu(1, 4)); teil(p, zu(-2, 2), 1, zu(-2, 2), 1.5, 6, 1.6, 1, 1, 1, 0.5, 0, 0.5, 0.8); truemmer(a, -zu(9, 14), zu(2, 6), zu(2, 9), zu(5, 13), zu(2, 7), Math.random() < 0.3 ? "quader" : "stein", Math.random() < 0.3 ? { m: [0.18, 0.14, zu(1.5, 3)], lag: L.holz } : { w: zu(0.2, 0.75), lag: L.schnee }); }
    if (w === 0 && s > 340 && s < LB) imUmkreis(0, s + lawine.vor - 8, s + lawine.vor + 6, (e) => { if (e.x < -11 && e.typ === "tanne" && Math.random() < dt * 5) wegsprengen(e, zu(2, 8), zu(5, 10), zu(4, 8)); });
    spiel.quer = w === 0 ? sm(LV - 185, LV - 85, s) : 0; spiel.weiss = w === 0 ? sm(LV - 16, LV + 8, s) * (1 - sm(LB - 10, LB + 6, s)) : 0; T.schnee = Math.max(spiel.weiss, (T.schnee || 0) - dt * 0.24);
    if (w === 0 && spiel.lawine === 0 && s > LV - 175) { spiel.lawine = 1; ton.spiel("k-lawine", 1, 0.85, -5, 5); }
    if (spiel.lawine === 1 && s > LV - 150 && s < LV) { spiel.beben = Math.max(spiel.beben, 0.42 * sm(LV - 150, LV - 20, s)); if (Math.random() < dt * 26) { const baum = Math.random() < 0.3; truemmer(LV + zu(0, 90), -zu(8, 26), zu(5, 13), zu(-3, 3), zu(13, 24), zu(0, 7), baum ? "tanne" : "stein", baum ? { w: zu(4, 7), m: [0.5, 1, 0.5], dw: 3 } : { w: zu(0.4, 1.6), lag: L.schnee }); } }
    if (spiel.lawine === 1 && s > LV - 8) { spiel.lawine = 2; ton.dumpf(true); ton.spiel("k-durch", 1); ton.bass(0.8); stoss(1.2); schuetteln(5); film(ort(s + 13, -3, 2), 7, 1, { fps: 22 }); film(ort(s + 16, 4, 2), 7, 1, { fps: 20 }); spiel.blitz = 0.45; spiel.blitzF = [0.95, 0.97, 1]; }
    if (spiel.lawine === 2) {
      spiel.beben = Math.max(spiel.beben, 0.5); if (Math.random() < dt * 9) T.fedV += zu(-3, 2.4); const r = rahmen(s, _r2), n = dt * (bild.klein ? 130 : 240); for (let i = Math.random() < n % 1 ? -1 : 0; i < Math.floor(n); i++) { const p = ort(s + zu(6, 40), T.x + zu(-9, 9), zu(0.2, 7)); teil(p, -r.fx * 26 + r.rx * 9, zu(-2, 1), -r.fz * 26 + r.rz * 9, zu(0.02, 0.05), 0.03, 0.8, 0.5, 0.55, 0.62, 0.8, 1, 0, 0.1); }
      if (Math.random() < dt * 11) truemmer(s + zu(12, 34), -zu(7, 12), zu(1, 5), zu(-4, 6), zu(12, 20), zu(0, 5), "stein", { w: zu(0.25, 0.9), lag: L.schnee });
      if (s > LB - 3) { spiel.lawine = 3; ton.dumpf(false); ton.spiel("k-schnee", 1, 0.8); ton.spiel("k-lawine", 0.8, 1.15, 0, 2); stoss(0.9); spiel.blitz = 0.55; spiel.blitzF = [1, 0.96, 0.88]; lupe(0.7, 0.45); T.schub = 0.8; punkte(30, "Durch die Lawine"); for (const x of [-6, 0, 6]) film(ort(s + 9, x, 1.6), 6, 1, { fps: 20 }); }
    }
    if (T.schnee > 0.05 && spiel.lawine === 3 && Math.random() < dt * 70 * T.schnee) { const p = ort(T.s - zu(-2, 2.6), T.x + zu(-1, 1), T.h + zu(1.6, 2.7)), r = rahmen(s, _r2); teil(p, r.fx * T.v * 0.3, zu(0, 2), r.fz * T.v * 0.3, 0.12, 0.7, 0.6, 1, 1, 1, 0.5, 0, 0.5, 1.5); }
    // Brücke: das Mittelstück bricht weg, während der Laster darauf zurast
    if (w === 0 && spiel.bricht < 0 && s > BRUECKE.kante - 42) { spiel.bricht = 0; ton.spiel("k-bruecke", 1); stoss(0.8, 60); const m = (BRUECKE.luecke + BRUECKE.ende) / 2; for (let i = 0; i < 6; i++) wolke(ort(m + zu(-14, 14), zu(-6, 6), zu(-3, 1)), 3, 7, 4, STAUB[0], 0.5, 2.4); film(ort(m, 0, 0.2), 16, 7, { fps: 15 / 0.7, d: 0, f: [0.7, 0.7, 0.75], deck: 0.7 }); film(ort(m, -3, 0), 9, 1, { fps: 14 }); }
    if (spiel.bricht >= 0) { spiel.bricht += dt; if (spiel.bricht < 1.6 && Math.random() < dt * 22) truemmer(zu(BRUECKE.luecke, BRUECKE.ende), zu(-6, 6), zu(-1, 1), zu(-4, 4), zu(-5, 5), zu(2, 8), "stein", { w: zu(0.4, 1.3), lag: L.mauer }); }
    // Der Tunnel zerspringt
    if (w === 0 && s > TUNNEL.bruch - 62 && !spiel.spannung) { spiel.spannung = true; ton.spiel("k-spannung", 0.9, 1.75); ton.dumpf(true); }
    if (w === 0 && s >= TUNNEL.bruch) {
      spiel.spannung = false; spiel.bruch = 0; weltSetzen(1); spiel.blitz = 1.15; spiel.blitzF = [1, 0.78, 0.5]; stoss(1.6); lupe(1.5, 0.3); ton.dumpf(false); ton.spiel("k-bruch", 1, 1); ton.spiel("k-vulkan", 0.7, 1, 0, 7); ton.bass(1.3); schuetteln(6); punkte(25);
      for (let i = 0; i < 6; i++) film(ort(s + 30 + i * 13, i % 2 ? 11 : -11, 3 + (i % 3) * 2), 6.5, 0, { warte: i * 0.08, fps: 17, wachs: 0.3 }); funken(ort(s + 8, 0, 3), 60, 20); for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1; truemmer(s + zu(4, 42), e * zu(4, 6.5), zu(1, 6), zu(-6, 14), e * zu(-6, 7), zu(3, 12), i % 3 ? "stein" : "quader", i % 3 ? { w: zu(0.3, 1.2), lag: L.tunnel, glut: 0.5 } : { m: [zu(0.8, 2), zu(0.15, 0.3), zu(0.8, 2)], lag: L.tunnel, glut: 0.4 }); }
    }
    if (spiel.bruch >= 0) spiel.bruch += dt;
    // Häuser
    for (const k of knalle) { if (k.weg || weltBei(k.s) !== w) continue; const u = k.s - s; if (u < 105 && !k.pfeif && w === 1) { k.pfeif = true; ton.spiel("k-meteor", 0.4, zu(0.9, 1.1), k.x); } if (w === 1 && u < 118 && u > 60) { const p = ort(k.s + (u - 60) * 0.5, k.x * 0.85 + (u - 60) * 0.35 * Math.sign(k.x), k.haus.mass.h * 0.7 + (u - 60) * 1.0); k.p = p; teil(p, zu(-1, 1), zu(0, 2), zu(-1, 1), 1.3, 4.5, 1.2, 0.22, 0.18, 0.18, 0.5, 0, -0.5, 1); teil(p, zu(-2, 2), zu(0, 3), zu(-2, 2), 1.7, 0.3, 0.35, 1, 0.5, 0.12, 0.9, 1, 0, 1); } else k.p = null; if (u < 60) { k.weg = true; hausKnall(k.haus, w === 1 ? 11 : 12); } }
    // Kirchturm: kippt über die Strasse und zerschellt vor dem Laster
    if (w === 1 && turm.zeit < 0 && turm.s - s < 150) { turm.zeit = 0; const p = ort(turm.s, turm.x - 3, 3); film(p, 7, 0, { fps: 20 }); knall(turm.s, turm.x - 3.4, 1.5, 5); ton.spiel("k-turm", 0.9, 0.9, 5); }
    if (turm.zeit >= 0 && turm.kaputt < 0) { const u = turm.s - s; turm.um = Math.pow(kl((150 - u) / 84), 2.3) * 1.5; turm.zeit += dt; if (Math.random() < dt * 20) wolke(ort(turm.s + zu(-3, 3), turm.x + zu(-4, 1), zu(0, 3)), 1, 3, 2.4, STAUB[1], 0.5, 1.6); if (u < 66) turmBruch(); }
    if (turm.kaputt >= 0) turm.kaputt += dt;
    // Lavafontänen
    if (w === 1) for (const f of FONTAENEN) { const u = f[0] - s; if (u > 6 && u < 170 && Math.random() < dt * (u < 90 ? 0.95 : 0.6)) { const b = inLuecke(1, f[0]) ? -7 : Math.abs(f[1]) < 13 ? -3.2 : -4, g = zu(7, 12); const p = ort(f[0], f[1], b + g * 0.92); film(p, g, 2, { fps: 13, d: 0 }); licht(ort(f[0], f[1], 3), 34, [4.5, 1.5, 0.3], 1); if (u < 80) ton.spiel("k-meteor", 0.25, 0.6, f[1]); } }
    // Die Strasse bricht weg: erst reissen die Fugen auf, dann fallen die Platten in die Lava
    if (w === 1) for (const l of DECKEL) { if (l.zeit < 0) { if (s > l.a - 74 && Math.random() < dt * 30) { const p = ort(zu(l.a, l.b), l.sg * zu(0, 5.5), 0.1); teil(p, zu(-1, 1), zu(3, 7), zu(-1, 1), 0.5, 1.8, 0.8, 0.3, 0.22, 0.2, 0.5, 0, -1, 1); funken(p, 3, 6); } if (s > l.a - 60) { l.zeit = 0; const m = (l.a + l.b) / 2, erst = l === DECKEL[0]; ton.spiel("k-strasse", erst ? 1 : 0.75, erst ? 0.92 : zu(0.95, 1.15), l.sg * 4); if (erst) { ton.bass(0.9); lupe(0.7, 0.5); } stoss(1.1, 25); film(ort(m, l.sg * 3, LAVA_TIEF + 6), 9, 2, { fps: 14, d: 0, warte: 0.2 }); licht(ort(m, l.sg * 3, 1), 30, [6, 2.2, 0.5], 1.4); for (let i = 0; i < 5; i++) wolke(ort(zu(l.a, l.b), l.sg * zu(0, 5), 0), 2, 5, 2, STAUB[1], 0.5, 1.6); for (let i = 0; i < 10; i++) truemmer(zu(l.a, l.b), l.sg * zu(0, 5), 0.2, zu(-5, 5), zu(-4, 4), zu(4, 11), "glutstein", { w: zu(0.1, 0.3), glut: 0.5 }); } }
      else { l.zeit += dt; const u = l.a - s; if (u > -20 && u < 70 && Math.random() < dt * 22) funken(ort(zu(l.a, l.b), l.sg * zu(0, 5), LAVA_TIEF + 0.4), 3, 9); if (l.zeit > 0.5 && !l.platsch) { l.platsch = true; film(ort(zu(l.a, l.b), l.sg * 3.4, LAVA_TIEF + 5), 8, 2, { fps: 14, d: 0 }); } } }
    // Zug
    if (w === 2) { const u = ZUG.gleis - s; zug.u = u; if (u < 230 && !zug.laut) { zug.laut = true; ton.spiel("k-horn", 0.9, 0.8, -4); } if (u < 150 && u > 20 && !zug.laut2) { zug.laut2 = true; ton.spiel("k-horn", 1, 0.75, -4); } if (u < 0 && !zug.bum) { zug.bum = true; ton.spiel("k-vorbei", 1, 0.7); } }
    // Stadel: vorne hinein, hinten hinaus
    if (w === 2 && stadel.zeit < 0 && s > STADEL - 7 - 5) {
      stadel.zeit = 0; stadel.bruch = ort(s - 1, T.x, 1.1); lupe(0.75, 0.36); stoss(1.1); schuetteln(5); ton.spiel("k-stadel", 1); ton.spiel("k-holz", 1, 0.8); punkte(20, "Mitten durch den Stadel"); T.v *= 0.96;
      for (let i = 0; i < (bild.klein ? 30 : 55); i++) truemmer(STADEL + zu(-7, 7), zu(-6, 6), zu(0.5, 7), T.v * zu(0.4, 1.3), zu(-9, 9), zu(1, 11), "quader", { m: [zu(0.12, 0.26), zu(0.05, 0.09), zu(0.8, 3)], lag: L.holz, f: [0.8, 0.66, 0.52], leben: zu(2, 3.6) });
      for (let i = 0; i < (bild.klein ? 50 : 110); i++) teil(ort(STADEL + zu(-6, 14), zu(-6, 6), zu(0.3, 6)), zu(-7, 7), zu(1, 8), zu(-7, 7), zu(0.05, 0.13), 0.05, zu(1.2, 2.8), 1, 0.82, 0.36, 1, 0, 3.4, 1.4);
      for (let i = 0; i < 5; i++) wolke(ort(STADEL + zu(-6, 9), zu(-6, 6), zu(1, 5)), 3, 6, 2.6, [0.95, 0.8, 0.5], 0.42, 1.8); film(ort(STADEL + 2, 0, 0.1), 17, 7, { fps: 15 / 0.7, d: 0, f: [0.6, 0.5, 0.35], deck: 0.6 });
    }
    // Weltwechsel mitten im Sprung über die Lava
    if (w === 1 && s >= SPRUNG.wechsel) { weltSetzen(2); spiel.blitz = 1.5; spiel.blitzF = [0.8, 0.92, 1]; stoss(1.2); ton.spiel("k-donner", 1, 1); ton.bass(1); film(ort(s + 26, -6, 2), 10, 1, { fps: 16 }); film(ort(s + 32, 7, 1), 11, 1, { fps: 15 }); }
    // Hinauf zum Vollmond: in die Wolken hinein, darin wechselt die Welt, und oben
    // liegt der Mond als kleine Kugel im All, die dem Laster entgegenwächst
    if (w === 2 && s > MOND.kante) { const r = rahmen(s, _r2); if (s > MOND.kante + 14 && !spiel.wolkenTon) { spiel.wolkenTon = true; ton.spiel("k-wolken", 1); } for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) teil(ort(s + zu(10, 60), zu(-16, 16), T.h + zu(-7, 11)), -r.fx * 34, 0, -r.fz * 34, zu(0.03, 0.06), 0.04, 1, 1, 0.9, 0.6, 1, 1, 0, 0.05); }
    if (w === 2 && s >= MOND.wechsel) { spiel.wolkenTon = false; weltSetzen(3); ton.dumpf(false); ton.spiel("k-kaese", 0.6, 0.6); }
    // Vom Mond ins All: kein Schnitt, der Mond bleibt einfach unter dem Laster zurück
    if (w === 3 && s >= ALL.wechsel) { weltSetzen(4); ton.dumpf(false); }
    if (w === 4) raumstation(dt);
    if (w === 3 && !spiel.muh && s > KRATER.kante + 6) { spiel.muh = true; ton.spiel("k-kuh", 0.95, 1, 6); }
    // Sturz zurück zur Erde: der Laster glüht wie eine Raumkapsel
    { const heim = T.luft && T.sprung === HEIM && spiel.zustand === "faehrt", soll2 = heim ? (w === 4 ? sm(HEIM.kante + 26, HEIM.kante + 62, s) : 1) : 0; spiel.glut += (soll2 - spiel.glut) * (1 - Math.exp(-dt * (soll2 ? 9 : 4))); if (heim && w === 4 && s > HEIM.kante + 34 && !spiel.wolkenTon) { spiel.wolkenTon = true; ton.spiel("k-wolken", 0.8, 0.85); } if (soll2 > 0.1 && !spiel.glutTon) { spiel.glutTon = true; ton.spiel("k-glut", 1); }
      if (spiel.glut > 0.08 && heim) { const r = rahmen(s, _r2), v = [r.fx * T.v, T.vh, r.fz * T.v]; for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) film(ort(s + zu(1.6, 3), T.x + zu(-1, 1), T.h + zu(0, 1.6)), zu(1.6, 2.8) * spiel.glut, 0, { b: 4, ende: 17, fps: 34, v: v.map((q) => q * 0.86), deck: 0.75 * spiel.glut }); for (let i = 0; i < 6; i++) if (Math.random() < dt * 90) teil(ort(s + zu(0, 3), T.x + zu(-1.5, 1.5), T.h + zu(-0.3, 2.4)), v[0] * 0.55 + zu(-4, 4), v[1] * 0.5 + zu(0, 6), v[2] * 0.55 + zu(-4, 4), zu(0.05, 0.16), 0.02, zu(0.4, 0.8), 1, zu(0.4, 0.7), 0.15, spiel.glut, 1, 0, 0.4); licht(ort(s + 3, T.x, T.h + 1), 16, [3.4 * spiel.glut, 1.5 * spiel.glut, 0.4], 0.12); spiel.beben = Math.max(spiel.beben, 0.55 * spiel.glut); } }

    // Umgebung: Asche und Glut, Schneeflocken, Gischt
    const n = bild.klein ? 0.6 : 1, h = kam.p; if (w === 1) { if (Math.random() < dt * 60 * n) { const p = ort(s + zu(-4, 55), zu(-22, 22), zu(0, 14)); teil(p, zu(-2, 2), zu(0.5, 4), zu(-2, 2), zu(0.03, 0.09), 0.02, zu(1.2, 2.6), 1, zu(0.3, 0.6), 0.1, 1, 1, -1, 0.4); } }
    else if (w === 4) { if (Math.random() < dt * 60 * n) { const p = ort(s + zu(6, 70), zu(-24, 24), zu(-9, 14)); teil(p, zu(-0.3, 0.3), zu(-0.3, 0.3), zu(-0.3, 0.3), zu(0.02, 0.06), 0.02, zu(1.2, 2.6), zu(0.7, 1), zu(0.8, 1), 1, 0.9, 1, 0, 0.1); } if (Math.random() < dt * 24 * n) teil(ort(s + zu(4, 50), zu(-6, 6), 0.1), zu(-0.6, 0.6), zu(0.8, 2.4), zu(-0.6, 0.6), zu(0.04, 0.12), 0.03, zu(0.8, 1.8), 0.95, 0.97, 1, 0.9, 0, 0, 0.6); }
    else if (w === 3) { if (Math.random() < dt * 26 * n) { const p = ort(s + zu(4, 55), zu(-20, 20), zu(0.5, 13)); teil(p, zu(-0.6, 0.6), zu(-0.3, 0.6), zu(-0.6, 0.6), zu(0.03, 0.08), 0.03, zu(1.5, 3), 1, 0.85, 0.5, 0.7, 1, 0, 0.2); } }
    else if (Math.random() < dt * (w === 2 ? 130 : 50) * n) { const p = ort(s + zu(0, 46), zu(-18, 18), zu(0, 12)); teil(p, zu(-2, 2), zu(-3, -1), zu(-2, 2), zu(0.03, 0.07), 0.05, zu(1.5, 3), 0.95, 0.97, 1, 0.85, 0, 0.6, 0.3); }
    void h;
  }

  // Staubfahne, Bremsfunken, Auspuff
  let staubUhr = 0;
  function fahrspur(dt) {
    staubUhr += dt * T.v; if (T.luft || T.tot) return; const r = rahmen(T.s, _r2), f = STAUB[spiel.welt];
    if (spiel.welt === 4) { // vier Düsen halten den Laster über der Milch
      while (staubUhr > 0.9) { staubUhr -= 0.9; for (const sg of [-1, 1]) for (const z of [-1.5, 1.8]) { const p = ort(T.s + z, T.x + sg * 0.85, 0.55); teil(p, r.fx * T.v * 0.72 + zu(-0.6, 0.6), -zu(2, 4), r.fz * T.v * 0.72 + zu(-0.6, 0.6), 0.36, 0.08, 0.17, 0.35, 0.65, 1, 0.85, 1, 0, 0.5); } if (Math.random() < 0.7) { const sg = Math.random() < 0.5 ? -1 : 1, p = ort(T.s - 1, T.x + sg * 0.9, 0.12); teil(p, r.fx * T.v * 0.3 + r.rx * sg * zu(2, 5), zu(1.5, 4.5), r.fz * T.v * 0.3 + r.rz * sg * zu(2, 5), 0.1, 0.35, zu(0.5, 1), 0.95, 0.97, 1, 0.8, 0, 3, 1); } }
      return;
    }
    while (staubUhr > 1.15) { staubUhr -= 1.15; for (const sg of [-1, 1]) { const p = ort(T.s - 1.6, T.x + sg * 0.95, 0.15); teil(p, r.fx * T.v * 0.35 + zu(-1, 1) + r.rx * sg * 1.6, zu(0.6, 2), r.fz * T.v * 0.35 + zu(-1, 1) + r.rz * sg * 1.6, 0.35, zu(1.3, 2.4), zu(0.5, 0.95), f[0], f[1], f[2], spiel.welt === 1 ? 0.24 : 0.36, 0, 0.6, 2); } if (Math.abs(T.vx) > 5 || Math.random() < 0.1) { const p = ort(T.s + 1.9, T.x + (Math.random() < 0.5 ? -0.95 : 0.95), 0.12); funken(p, 2, 4, { v: [r.fx * T.v * 0.7, 1.5, r.fz * T.v * 0.7], w: 0.035 }); } }
    if (T.schub > 0.15) for (const sg of [-0.75, 0.75]) { const p = ort(T.s - 2.9, T.x + sg, 0.55); teil(p, r.fx * T.v * 0.8, zu(0, 1), r.fz * T.v * 0.8, 0.42, 0.1, 0.16, 1, 0.55, 0.16, T.schub, 1, 0, 1); teil(p, r.fx * T.v * 0.5 + zu(-2, 2), zu(0, 2), r.fz * T.v * 0.5 + zu(-2, 2), 0.18, 0.05, 0.4, 1, 0.4, 0.1, 1, 1, 0, 1); }
  }

  // Ein Stück fliegt weiter; falsch, wenn es weg ist
  function flug(t, dt) {
    t.alter += dt; if (t.alter > t.leben || t.s < T.s - 24) return false;
    t.s += t.vs * dt; t.x += t.vx * dt; t.vh -= (spiel.welt >= 3 && !t.kaese ? (spiel.welt === 4 ? 1.2 : 5.5) : 17) * dt; t.h += t.vh * dt; const b = Math.abs(t.x) < 5.8 ? (inLuecke(spiel.welt, t.s) ? -30 : spiel.welt === 1 && lochBei(t.s, t.x) ? -9 : 0) : boden(spiel.welt, kl(t.s, 1, LANG - 4), t.x), u = b + t.r;
    if (!t.kaese && t.s > T.s + 4 && Math.abs(t.x) < 5.8 && spiel.zustand === "faehrt" && spiel.quer <= 0) { const sg = Math.abs(t.x) > 1.4 ? Math.sign(t.x) : Math.sign(t.vx) || 1; if (t.vx * sg < 8) t.vx += sg * 42 * dt; } // räumt die Fahrbahn
    if (t.h < u && t.vh < 0) { t.h = u; t.vh = Math.abs(t.vh) * t.sprung; const rb = t.roll ? 0.97 : 0.62; t.vs *= rb; t.vx *= rb; t.dw *= t.roll ? 0.9 : 0.55; if (t.roll) { t.vs = Math.max(t.vs, T.v * 0.86); t.dw = 0; t.liegt = true; } if (t.vh < 1.2) t.vh = 0; else if (t.w * Math.max(...t.m) > 0.8 && Math.random() < 0.5) wolke(ort(t.s, t.x, b + 0.2), 1, 2, 0.9, STAUB[spiel.welt], 0.35, 0.8); }
    if (t.liegt) { t.rw = (t.rw || 0) + (t.vs * dt) / 0.45; t.q = qMul(qLage(rahmen(kl(t.s, 0, LANG - 3), _r2).h + kl(-t.vx * 0.05, -0.5, 0.5)), qMul(qAchse(1, 0, 0, t.rw), qAchse(0, 0, 1, Math.PI / 2))); t.x = kl(t.x, -5, 5); t.vx *= Math.exp(-dt); }
    else if (t.dw) t.q = qMul(qAchse(t.a[0], t.a[1], t.a[2], t.dw * dt), t.q);
    if (t.rauch && Math.random() < dt * 22 * t.rauch) { const p = ort(t.s, t.x, t.h); teil(p, 0, 1, 0, 0.3 * t.rauch, 1.3 * t.rauch, 0.8, 0.18, 0.16, 0.16, 0.5, 0, -1, 1); if (t.glut || t.rauch > 1) teil(p, zu(-1, 1), 1, zu(-1, 1), 0.45, 0.1, 0.25, 1, 0.45, 0.12, 0.9, 1, 0, 1); }
    return true;
  }
  // Lose Laibe, die man wieder einfangen kann: Sie zählen, also rollen sie im festen Takt
  function laibeRollen(dt) {
    for (let i = KL.length - 1; i >= 0; i--) {
      const t = KL[i]; if (!flug(t, dt)) { KL.splice(i, 1); continue; }
      if (t.alter > t.frei && Math.abs(t.s - T.s) < 3 && Math.abs(t.x - T.x) < 1.7 && T.h < 1.6 && spiel.zustand === "faehrt") { KL.splice(i, 1); kaeseDazu(); }
    }
  }
  function bewegen(dt) {
    for (let i = TR.length - 1; i >= 0; i--) if (!flug(TR[i], dt)) TR.splice(i, 1);
    for (let i = FI.length - 1; i >= 0; i--) { const f = FI[i]; if (f.warte > 0) { f.warte -= dt; continue; } f.b += f.fps * dt; if (f.bis && (f.bis -= dt) <= 0) { FI.splice(i, 1); continue; } f.w += f.w * f.wachs * dt; f.p[0] += f.v[0] * dt; f.p[1] += f.v[1] * dt; f.p[2] += f.v[2] * dt; if (f.b >= f.ende) FI.splice(i, 1); }
    for (let i = 0; i < PN; i++) { const o = i * PB; if (PA[o + 7] <= 0) continue; const a = (PA[o + 6] += dt); if (a >= PA[o + 7]) { PA[o + 7] = 0; continue; } const b = Math.exp(-PA[o + 16] * dt); PA[o + 3] *= b; PA[o + 4] = PA[o + 4] * b - PA[o + 15] * dt; PA[o + 5] *= b; PA[o] += PA[o + 3] * dt; PA[o + 1] += PA[o + 4] * dt; PA[o + 2] += PA[o + 5] * dt; }
    for (let i = LICHTER.length - 1; i >= 0; i--) { LICHTER[i].t += dt; if (LICHTER[i].t > LICHTER[i].dauer) LICHTER.splice(i, 1); }
    for (const h of HAEUSER) if (h.zeit >= 0 && h.zeit < 6) h.zeit += dt;
  }

  // ---------------------------------------------------------------------------
  // 7  Kamera und Bild
  // ---------------------------------------------------------------------------
  // Je Welt: Himmel, Sonne (oder Mond, oder Glut), Umgebungslicht, Nebel, Farben
  const STIMMUNG = [
    { himmel: "h0", mitte: 0, seite: -0.32, hoch: 0.27, sonne: [3.7, 2.45, 1.35], oben: [0.5, 0.66, 1.0], unten: [0.3, 0.3, 0.36], zenit: [0.42, 0.56, 0.74], nebel: [0.0021, 0.34, 0, 0], nebelT: [1, 1, 1], nacht: 0, nass: 0.5, hell: 0.5, sicht: 520, dunkel: 1, rauch: [1, 0.95, 0.9], farbe: [1.03, 1, 0.95], tief: [0.012, 0.012, 0.03], grad: [0.35, 1.12, 0.42, 0.02], schein: 0.25 },
    { himmel: "h1", mitte: 0, seite: 0.1, hoch: 0.5, sonne: [1.5, 0.74, 0.4], oben: [0.3, 0.33, 0.6], unten: [0.66, 0.26, 0.12], zenit: [0.05, 0.05, 0.1], nebel: [0.0042, 0.3, 0, 0], nebelT: [1.15, 0.95, 0.9], nacht: 1, nass: 0.55, hell: 1.12, sicht: 360, dunkel: 1.08, rauch: [0.75, 0.5, 0.42], farbe: [1.04, 1, 0.98], tief: [0.02, 0.008, 0.025], grad: [0.4, 1.14, 0.55, 0.026], schein: 1.7 },
    { himmel: "h2", mitte: 0, seite: 0.5, hoch: 0.55, sonne: [0.6, 0.84, 1.15], oben: [0.2, 0.38, 0.5], unten: [0.14, 0.18, 0.28], zenit: [0.02, 0.06, 0.12], nebel: [0.0036, 0.05, 0, 0], nebelT: [1.05, 1.05, 1.1], nacht: 1, nass: 1, hell: 1.05, sicht: 360, dunkel: 1.1, rauch: [0.62, 0.76, 0.95], farbe: [0.98, 1, 1.04], tief: [0.008, 0.014, 0.04], grad: [0.4, 1.12, 0.5, 0.026], schein: 1.9 },
    { himmel: "h3", mitte: 0, seite: 1.2, hoch: 0.42, sonne: [2.9, 2.35, 1.55], oben: [0.2, 0.24, 0.42], unten: [0.4, 0.3, 0.15], zenit: [0.006, 0.007, 0.016], nebel: [0.0012, 0.12, 0, 0], nebelT: [0.62, 0.55, 0.42], nacht: 0.45, nass: 0.22, hell: 0.62, sicht: 480, dunkel: 1.1, rauch: [1, 0.9, 0.68], farbe: [1.03, 1, 0.95], tief: [0.01, 0.01, 0.03], grad: [0.4, 1.1, 0.42, 0.018], schein: 0.9, horizont: 0.375 },
    { himmel: "h4", mitte: 0, seite: 0.9, hoch: 0.55, sonne: [2.5, 2.4, 2.45], oben: [0.4, 0.46, 0.85], unten: [0.42, 0.46, 0.7], zenit: [0.02, 0.02, 0.05], nebel: [0.0007, 0.05, 0, 0], nebelT: [0.7, 0.75, 1], nacht: 0.7, nass: 0.35, hell: 0.72, sicht: 520, dunkel: 1.05, rauch: [0.86, 0.88, 1], farbe: [1, 1, 1.04], tief: [0.012, 0.008, 0.035], grad: [0.4, 1.12, 0.45, 0.02], schein: 0.8, horizont: 0.5, rund: true },
  ];
  // Mitte des Himmelsbilds: mittlere Fahrtrichtung der Welt; auf dem Mond steht die
  // Erde genau vor der letzten Schanze
  STIMMUNG.forEach((m, w) => { let a = 0, n = 0; const [von, bis] = w === 1 ? [TUNNEL.bruch, SPRUNG.wechsel - 6] : w === 3 ? [ALL.kante, ALL.kante + 5] : WELTEN[w]; for (let s = von; s < Math.min(bis, RUNDE); s += 5) { a += BAHN.h[s]; n++; } m.mitte = a / n; const az = m.mitte + m.seite; if (w === 2) m.mitte = BAHN.h[MOND.kante] + 0.492; // dort, wo im Panorama der gemalte Mond steht, kommt die Mondscheibe hin
    m.richtung = norm([Math.sin(az) * Math.cos(m.hoch), Math.sin(m.hoch), Math.cos(az) * Math.cos(m.hoch)]); });

  // Bis der Vulkan ausbricht, steht er still unter klarem Sternenhimmel
  const RUHIG = { himmel: "h1r", mitte: 0, dunkel: 1.25 }, _ruhig = {};
  function stimmung() {
    const M = stimmungWelt(); if (spiel.welt !== 1) return M; const a = SX.vt === undefined ? (T.s > AUSBRUCH + 70 ? 1 : 0) : SX.ausbruch; if (a >= 1) return M;
    Object.assign(_ruhig, M); RUHIG.mitte = M.mitte; if (a > 0) { spiel.hmix = 1 - a; spiel.halt = RUHIG; } else { _ruhig.himmel = RUHIG.himmel; _ruhig.dunkel = RUHIG.dunkel; } return _ruhig;
  }
  // Beim Sprung zum Mond, ins All und zur Erde blendet das Licht der einen Welt in
  // das der nächsten über, statt umzuspringen
  const _mix = {}; function stimmungWelt() {
    const b = STIMMUNG[spiel.welt]; spiel.hmix = 0; spiel.halt = STIMMUNG[spiel.vorher]; const rand = spiel.welt === 3 && T.s > ALL.rampe - 130; if (spiel.misch >= 1 && !mondBogen.an && !rand) return b; const a = STIMMUNG[spiel.vorher], t = sm(0, 1, spiel.misch);
    for (const k in b) { const x = a[k], y = b[k]; _mix[k] = Array.isArray(y) && Array.isArray(x) ? y.map((v, i) => mi(x[i], v, t)) : typeof y === "number" && typeof x === "number" && !["mitte", "horizont", "sicht", "dunkel"].includes(k) ? mi(x, y, t) : y; } _mix.horizont = b.horizont; _mix.rund = b.rund; _mix.richtung = norm(_mix.richtung);
    if (mondBogen.an) { const c = STIMMUNG[4]; _mix.himmel = c.himmel; _mix.mitte = c.mitte; _mix.horizont = c.horizont; _mix.rund = true; spiel.hmix = sm(0.5, 0.97, mondBogen.f); spiel.halt = b; }
    else if (rand) { const c = STIMMUNG[4]; _mix.himmel = c.himmel; _mix.mitte = c.mitte; _mix.horizont = c.horizont; _mix.rund = true; spiel.hmix = 1 - sm(ALL.rampe - 120, ALL.kante - 4, T.s); spiel.halt = b; } // von weit weg sieht man rund um den Mond nur Sterne
    return _mix;
  }
  // Wolken auf dem Weg zum Mond und zurück: wie viele ziehen vorbei, wie dicht ist es darin?
  function wolkenBand() {
    const s = T.s, w = spiel.welt, f = T.luft ? T.sprung : null; let zahl = 0, dicht = 0, farbe = [0.6, 0.68, 0.86], bunt = [0.6, 0.72, 0.95];
    if (w === 2 && s > MOND.kante - 6) { zahl = sm(MOND.kante - 6, MOND.kante + 26, s); dicht = sm(MOND.wechsel - 27, MOND.wechsel - 2, s); }
    else if (w === 3 && s < MOND.wechsel + 70 && f === MOND) { zahl = 1 - sm(MOND.wechsel + 12, MOND.wechsel + 58, s); dicht = 1 - sm(MOND.wechsel + 2, MOND.wechsel + 42, s); }
    else if (w === 4 && s > RUNDE - 70 && f === HEIM) { zahl = sm(RUNDE - 62, RUNDE - 28, s); dicht = sm(RUNDE - 30, RUNDE - 3, s); farbe = [0.93, 0.86, 0.8]; bunt = [1.25, 1.1, 1]; }
    else if (w === 0 && s < 60 && f === HEIM) { zahl = 1 - sm(12, 54, s); dicht = 1 - sm(2, 38, s); farbe = [0.93, 0.86, 0.8]; bunt = [1.3, 1.18, 1.08]; }
    spiel.dunst = dicht; spiel.dunstF = farbe; spiel.wolken = zahl; spiel.wolkenF = bunt;
  }
  // Der Käsemond von weitem: eine kleine Kugel, die sich im Anflug zur Ebene öffnet
  const mondBogen = { an: false, c: [0, 0, 0], k: 0, hub: 0, f: 1 };
  function mondFormen() {
    const b = mondBogen, f = kl((T.s - MOND.wechsel) / (MOND.land - 14 - MOND.wechsel)); b.f = f; b.an = spiel.welt === 3 && f < 1 && T.s < MOND.land; if (!b.an) { b.k = b.hub = 0; return; }
    ort(MOND.land + 78, 0, 0, b.c); b.k = Math.pow(1 - f, 2.2) / 70; b.hub = 96 * Math.pow(1 - f, 1.6); if (b.k < 2e-6) b.k = 0;
  }

  const kam = { p: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], x: 0, h: 0, phi: 2.7, rad: 8, fov: 1, sicht: 0, seite: 1, zit: 0, auf: 0, zug: 0, phi2: 0, tot: null };
  const mP = M4(), mV = M4(), mVP = M4(), mSP = M4(), mSV = M4(), mS = M4();
  let heldM = matQ([0, 0, 0], [0, 0, 0, 1]);

  function kamera(dt) {
    const hoch = bild.h > bild.b, titel = spiel.zustand === "titel" || spiel.zustand === "laden"; let phi;
    if (titel) { kam.zit += dt * 0.16; phi = 2.75 + Math.sin(kam.zit * 1.3) * 0.62; } else phi = kam.phi * (1 - sm(0.5, 2.7, spiel.start));
    if (T.tot) { if (T.sturz !== "kipp") return kameraSturz(dt); kam.phi2 += (0.75 - kam.phi2) * (1 - Math.exp(-dt * 0.5)); kam.zug += (3.4 - kam.zug) * (1 - Math.exp(-dt * 1.1)); phi = kam.phi2 * Math.sign(T.sg || 1); } else kam.phi2 = kam.zug = 0;
    const b = kl(1 - Math.abs(phi) / 1.6); // 1 = Verfolgung, 0 = Blick auf den Laster
    const R = mi(hoch ? 7.6 : 6.6, hoch ? 8.4 : 7.5, b) + T.schub * 0.8 + kam.zug, cs = T.s - Math.cos(phi) * R, xx = T.x * (b > 0.5 ? 0.78 : 0.9);
    kam.x += (xx - kam.x) * (1 - Math.exp(-dt * 9)); kam.h += (T.h - kam.h) * (1 - Math.exp(-dt * (T.luft ? (T.sprung && T.sprung.blick ? 9 : 5) : 11)));
    { const j = T.sprung, auf = T.luft && j && j.blick && spiel.zustand === "faehrt" ? kl(T.vh / T.v, -0.35, 0.6) * 17 * j.blick : 0; kam.auf += (auf - kam.auf) * (1 - Math.exp(-dt * 5)); }
    let cx = kam.x + Math.sin(phi) * R * 0.92; const eng = spiel.welt === 0 && T.s > TUNNEL.von - 14 ? 5.3 : 40; cx = kl(cx, -eng, eng);
    const ch = mi(hoch ? 2.0 : 1.5, hoch ? 4.9 : 4.3, b) + kam.h - Math.min(kam.h * 0.18, 1.5) + kam.zug * 0.28; const e = ort(cs, cx, ch), bo = Math.abs(cx) > 6 ? boden(spiel.welt, kl(cs, 0, LANG - 4), cx) + 0.8 : 0; if (ch < bo) e[1] += bo - ch;
    const zv = ort(T.s + (hoch ? 13 : 10), T.x * 0.62 + kam.x * 0.25, (hoch ? 0.9 : 1.5) + kam.h - Math.min(kam.h * 0.28, 2.4) + kam.auf), zl = ort(T.s + (titel ? 0.4 : 0), T.x, 1.25 + T.h); const zi = [mi(zl[0], zv[0], sm(0.4, 1, b)), mi(zl[1], zv[1], sm(0.4, 1, b)), mi(zl[2], zv[2], sm(0.4, 1, b))];
    if (b > 0.99 && T.luft) { const wl = ort(T.s, T.x, T.h + 1.5), d = Math.hypot(zi[0] - e[0], zi[2] - e[2]), grenze = Math.atan2(wl[1] - e[1], Math.hypot(wl[0] - e[0], wl[2] - e[2])) - kam.fov * 0.2; if (Math.atan2(zi[1] - e[1], d) < grenze) zi[1] = e[1] + Math.tan(grenze) * d; }
    const bb = spiel.beben * spiel.beben, t = spiel.echt * 34; const w = (k) => rausch(t * 0.9, k * 7.7);
    e[0] += w(1) * bb * 0.34; e[1] += w(2) * bb * 0.3; e[2] += w(3) * bb * 0.34;
    kameraFertig(e, zi, b, cs, titel, w(4) * bb * 0.05);
  }
  // Nach dem Absturz bleibt die Kamera an der Kante stehen und schaut dem Laster nach
  function kameraSturz(dt) {
    const k = (kam.tot = kam.tot || { s: kam.s, x: kam.x, h: 3 + T.h, z: ort(T.s, T.x, T.h + 1), ks: T.s }), loch = T.sturz === "loch", all = spiel.welt === 4; const g = 1 - Math.exp(-dt * 2.6);
    k.s += (Math.min(T.s - (loch ? 6.5 : all ? 9 : 6), k.ks + 26) - k.s) * g; k.x += ((loch ? -T.sg * 1.6 : T.sg * (all ? 4.6 : 6.3)) - k.x) * g; k.h += ((loch ? 5 : all ? 2.4 : 6.2) - k.h) * g; const e = ort(k.s, k.x, k.h), p = ort(T.s, T.x, T.h + 0.8); for (let i = 0; i < 3; i++) k.z[i] += (p[i] - k.z[i]) * (1 - Math.exp(-dt * 9));
    const bb = spiel.beben * spiel.beben, t = spiel.echt * 31; for (let i = 0; i < 3; i++) e[i] += rausch(t, i * 7.7 + 3) * bb * 0.3; kam.x = k.x; kam.h = k.h - 3; kameraFertig(e, k.z, 0.9, k.s, false, rausch(t, 40) * bb * 0.04);
  }
  function kameraFertig(e, zi, b, cs, titel, wackel) {
    const hoch = bild.h > bild.b, dt = 1 / 60; let v = norm([zi[0] - e[0], zi[1] - e[1] + (T.fed * 0.4), zi[2] - e[2]]); let r = norm(kreuz(v, [0, 1, 0])), u = kreuz(r, v);
    const ro = (T.tot ? 0 : -T.vx * 0.0065 * b + rahmen(T.s, _r2).k * 3.2 * b + T.rand * 0.05) + wackel, c = Math.cos(ro), s = Math.sin(ro); const r2 = [r[0] * c + u[0] * s, r[1] * c + u[1] * s, r[2] * c + u[2] * s], u2 = [u[0] * c - r[0] * s, u[1] * c - r[1] * s, u[2] * c - r[2] * s];
    kam.p = e; kam.r = r2; kam.u = u2; kam.v = v; kam.s = cs;
    const seite = bild.b / bild.h, tempo = sm(20, 48, T.v); let f = mi(0.98, 1.2, tempo) + T.schub * 0.16 + (T.luft && T.sprung !== "klein" ? 0.08 : 0); if (seite < 1.2) f = 2 * Math.atan((Math.tan(f / 2) * 1.02) / Math.max(0.6, Math.pow(seite, 0.5))); if (titel) f = hoch ? 1.15 : 0.82; else f = mi(0.9, f, b); kam.fov += (f - kam.fov) * (1 - Math.exp(-dt * 4)); kam.sicht = Math.tan(kam.fov / 2); kam.seite = seite;
    perspektive(mP, kam.fov, seite, 0.25, 900); sicht(mV, e, r2, u2, v); mul(mVP, mP, mV);
  }

  function heldLage() {
    const r = rahmen(T.s, _r2), schw = T.schweb * (0.4 + Math.sin(spiel.zeit * 2.2) * 0.09), p = ort(T.s, T.x, T.h + 0.02 + T.fed * 0.35 + schw); let q = qLage(r.h + T.gier, Math.atan(-r.g) + T.nick + T.fed * 0.12, T.roll + T.schweb * Math.sin(spiel.zeit * 1.4) * 0.025);
    if (T.tot) q = qMul(q, qMul(qAchse(0, 0, 1, T.kipp), qAchse(1, 0, 0, T.kopf)));
    if (T.tot) p[1] += 0.9; heldM = matQ(p, q); T.q = q; T.p = p;
    if (T.tot) { const d = qDreh(q, [0, -0.9, 0]); heldM[12] += d[0]; heldM[13] += d[1]; heldM[14] += d[2]; }
  }
  const amHeld = (x, y, z) => { const d = qDreh(T.q, [x, y, z]); return [heldM[12] + d[0], heldM[13] + d[1], heldM[14] + d[2]]; };

  // Fels um seine Mitte gedreht; p ist der Punkt am Boden
  const MITTE = { brocken: 0.8, glutstein: 0.86, asteroid: 0.79 };
  function brocken(n, p, g, q, f, glut, gefahr = false) { const c = MITTE[n] * g, d = qDreh(q, [0, -c, 0]); stell(gefahr ? n + "!" : n, p[0] + d[0], p[1] + c * 0.96 + d[1], p[2] + d[2], g, q, 1, 1, 1, -1, f[0], f[1], f[2], glut); }
  // Beim Sprung ins All sieht man die nächste Welt schon, bevor man dort ist
  const nachbarn = () => (spiel.welt === 3 && T.s > KRATER.ende ? [3, 4] : spiel.welt === 4 && T.s < ALL.ende + 90 ? [4, 3] : [spiel.welt]);
  const HELI_VORN = 0, KUH = { s: 3678, x: 13, h: 12 };
  function aufstellen(M) {
    for (const k in DINGE) DINGE[k].n = 0; schauStellen(); const w = spiel.welt, s0 = kam.s - 10, s1 = kam.s + (bild.klein ? Math.min(M.sicht, 270) : M.sicht); const ruck = kam.phi > 1 && spiel.start < 2.4 ? 60 : 0;
    // Herumstehendes: fertige 16 Zahlen je Ding
    for (const w2 of nachbarn()) for (let k = Math.floor((s0 - ruck) / FACH); k <= Math.floor(s1 / FACH); k++) { const f = SACHEN[w2].get(k); if (!f) continue; for (const e of f) { if (e.weg) continue; const t = DINGE[e.typ]; if (t.n < t.max) t.d.set(e.d, t.n++ * 16); } }
    for (const o of HI) {
      if (o.weg || weltBei(o.s) !== w && !(w === 0 && o.s < TUNNEL.bruch) && !(w === 3 && o.s > ALL.wechsel)) continue; const u = wo(o); if (u > (o.typ === "heli" ? 262 : 215) || u < -26) continue; const r = rahmen(o.os, _r2), h = r.h, st = Math.atan(-r.g), p = ort(o.os, o.ox, o.oh), t = o.typ, gw = 1 + 0.3 * sm(40, 115, u); // von weitem etwas grösser, damit man es sieht
      const F = (n, x, y, z, m, lag, f = [1, 1, 1], gl2 = 0, q2) => { const q = qLage(h, st), d = qDreh(q, [-x, y, z]); stell(n, p[0] + d[0], p[1] + d[1], p[2] + d[2], 1, q2 ? qMul(q, q2) : q, m[0], m[1], m[2], lag, f[0], f[1], f[2], gl2); };
      if (o.a.v && t !== "satellit") stell(t + "!", p[0], p[1], p[2], gw, qLage(h + Math.PI, -st, Math.sin(spiel.zeit * 9 + o.saat * 9) * 0.02), 1, 1, 1, -1, 1, 1, 1, 0);
      else if (t === "stand") stell(t, p[0], p[1], p[2], 1, qLage(h + (o.x > 0 ? 1 : o.x < 0 ? -1 : 0) * Math.PI / 2 + Math.PI * (o.x === 0 ? 1 : 0), 0), 1, 1, 1, -1, 1, 1, 1, 0);
      else if (t === "stein" || t === "roll") {
        const w3 = w === 3 && o.s > ALL.wechsel ? 4 : w, n = STEINART[w3], f2 = STEINFARBE[w3], achse = [r.fx, 0, r.fz]; let q = qLage(o.dreh), g = t === "roll" ? 1.12 : 0.94 + o.saat * 0.16;
        if (w3 === 4) q = qMul(qAchse(0.36, 0.8, 0.48, spiel.zeit * (t === "roll" ? 1.7 : 0.5) + o.saat * 9), q); else if (t === "roll") q = qMul(qAchse(...achse, Math.max(0, u - o.F) * 0.5 * (o.ox < o.x ? -1 : 1)), qMul(qLage(h), qMul(qAchse(1, 0, 0, -Math.min(u, 90) * 0.26), qLage(o.dreh)))); else if (o.wurf) q = qMul(qAchse(...achse, o.wurf), q);
        if (t === "stein" && u > 165 && o.p <= 0 && w3 !== 4) continue; brocken(n, p, g * gw, q, f2, 0, true);
        if (t === "stein" && o.p > 0.35 && w3 !== 4) for (let i = 0; i < 3; i++) { const a = o.dreh + i * 2.3, k = sm(0.35 + i * 0.15, 0.95, o.p), e = 1.25 + streu(o.s, i) * 0.55, q2 = ort(o.os, o.ox + Math.cos(a) * e * mi(2.4, 1, k), 0), v2 = Math.sin(a) * e * 0.8; brocken(n, [q2[0] + r.fx * v2, q2[1] + (1 - k) * k * 3, q2[2] + r.fz * v2], 0.16 + streu(o.s, i + 5) * 0.2, qLage(a + (1 - k) * 9, (1 - k) * 11), f2, 0); }
      }
      else if (t === "satellit") stell("satellit!", p[0], p[1] + 0.2, p[2], 0.86 * gw, qLage(h + 0.35 * Math.sin(spiel.zeit * 0.7 + o.saat * 9) + (o.x > 0 ? 0.4 : -0.4), st, Math.sin(spiel.zeit * 0.9 + o.saat * 5) * 0.22), 1, 1, 1, -1, 1, 1, 1, 0);
      else if (t === "meteor") { const n = w === 3 || w === 4 ? "asteroid" : "glutstein", f2 = n === "asteroid" ? [0.9, 0.75, 0.65] : [1, 1, 1]; if (u > EINSCHLAG) { const q = ort(o.s, o.x, 0.09), g = 1.5 + Math.sin(spiel.zeit * 9) * 0.12; if (u < 175) stell("ring", q[0], q[1], q[2], g, qLage(rahmen(o.s, _r2).h, st), 1, 1, 1, -1, 1, 1, 1, 0); if (u < 160) brocken(n, p, 0.95 * gw, qLage(u * 0.2, u * 0.13), f2, 1.3, true); } else brocken(n, [p[0], p[1] - 0.12, p[2]], gw, qLage(o.dreh, 0.3), f2, 0.9 * Math.exp((u - EINSCHLAG) * 0.16), true); }
      else if (t === "heli") { // Anflug, Trudeln, am Schluss liegt er auf der Seite
        const k = o.um || 0, q = qLage(h + HELI_VORN + (k < 1 ? k * k * 15 + Math.sin(u * 0.045) * 0.75 * (1 - k) : 0.9), k < 1 ? -0.16 * (1 - k) + Math.sin(k * 21) * 0.4 * k : 0.12, k < 1 ? Math.sin(k * 17) * 0.5 * k + Math.sin(spiel.zeit * 3) * 0.05 : 0.34), r2 = qMul(q, qAchse(0, 1, 0, spiel.zeit * 34)), kopf = qDreh(q, [0, 4.15, 1.1]);
        stell("heli!", p[0], p[1] + (k < 1 ? 0 : -0.35), p[2], 1.12, q, 1, 1, 1, -1, ...(k > 0.02 ? [0.6, 0.55, 0.52] : [1.5, 1.5, 1.6]), k > 0.02 ? 0.12 : 0.1); if (k < 1) for (const w2 of [0, Math.PI / 2]) stell("quader", p[0] + kopf[0], p[1] + kopf[1], p[2] + kopf[2], 1, qMul(r2, qAchse(0, 1, 0, w2)), 9.6, 0.04, 0.26, L.basalt, 0.3, 0.3, 0.32, 0);
        if (o.bombe) brocken("glutstein", o.bombe, 1.1, qLage(u * 0.2, u * 0.13), [1, 1, 1], 1.5);
      }
      else if (t === "faehre") { if (u > AUFSETZEN && u < 200) { const q = ort(o.s, o.x, 0.09); stell("ring", q[0], q[1], q[2], 2.7 + Math.sin(spiel.zeit * 9) * 0.15, qLage(rahmen(o.s, _r2).h, st), 1, 1, 1, -1, 1, 1, 1, 0); } stell("faehre!", p[0], p[1], p[2], 1, qLage(h + 0.4, st, Math.sin(spiel.zeit * 2.3) * 0.05 * Math.min(1, o.oh)), 1, 1, 1, -1, 1, 1, 1, 0); }
      else if (t === "kisten") { for (const [x, y, z, g, d] of [[-0.62, 0.5, 0, 1, 0.1], [0.55, 0.5, 0.1, 1, -0.2], [-0.05, 1.45, 0, 0.9, 0.35], [0.05, 0.45, -0.95, 0.85, 0.5]]) F("quader", x, y, z, [g, g, g], L.holz, [1.7, 1.45, 1.1], 0, qAchse(0, 1, 0, d)); }
      else if (t === "zaun" || t === "schranke") { const b = o.a.hw, n = t === "zaun" ? 3 : 7; for (let i = 0; i < n; i++) F("quader", mi(-b, b, i / (n - 1)), 0.65, 0, [0.15, 1.35, 0.15], L.holz, [1.5, 1.3, 1]); if (t === "zaun") for (const y of [0.45, 0.85, 1.2]) F("quader", 0, y, -0.1, [b * 2.1, 0.17, 0.06], L.holz, [1.7, 1.45, 1.1], 0, qAchse(0, 0, 1, (y - 0.8) * 0.06)); else for (let i = 0; i < 12; i++) { const x = mi(-b, b, (i + 0.5) / 12); for (const y of [0.75, 1.25]) F("quader", x, y, -0.1, [(b * 2) / 12, 0.26, 0.07], L.schnee, i % 2 ? [0.85, 0.06, 0.03] : [0.95, 0.95, 0.95]); } }
      else if (t === "schneemann") { F("stein", 0, 0.5, 0, [1.35, 1.2, 1.35], L.schnee); F("stein", 0, 1.25, 0, [0.95, 0.9, 0.95], L.schnee); F("stein", 0, 1.82, 0, [0.62, 0.62, 0.62], L.schnee); F("pfahl", 0, 2.02, 0, [0.44, 0.42, 0.44], L.basalt, [0.25, 0.25, 0.3]); F("pfahl", 0, 2.02, 0, [0.72, 0.05, 0.72], L.basalt, [0.25, 0.25, 0.3]); F("quader", 0, 1.82, -0.42, [0.07, 0.07, 0.4], L.schnee, [1, 0.3, 0.02]); F("quader", 0, 1.53, 0, [0.72, 0.13, 0.72], L.schnee, [0.8, 0.04, 0.03]); }
      else if (t === "kaese") { const q = qMul(qLage(h + spiel.zeit * 2.4), qAchse(1, 0, 0, Math.PI / 2)); stell("kaese", p[0], p[1] + 1.05 + Math.sin(spiel.zeit * 4) * 0.12, p[2], 1.25, q, 1, 0.34, 1, -1, 1, 1, 1, 0.22); }
      else if (t === "rampe") stell("rampe", p[0], p[1], p[2], 1, qLage(h, st), 1, 1, 1, -1, 1, 1, 1, 0);
    }
    for (const liste of [TR, KL]) for (const t of liste) { const p = ort(t.s, t.x, t.h), a = sm(t.leben, t.leben - 0.4, t.alter); if (DINGE[t.typ].loch && t.typ === "tanne") p[1] -= 0.1; stell(t.typ, p[0], p[1], p[2], t.w * (a || 0.01), t.q, t.m[0], t.m[1], t.m[2], t.lag, t.f[0], t.f[1], t.f[2], t.glut * Math.exp(-t.alter * 0.8)); }
    for (const l of ladung) { const p = amHeld(l.x, l.y + l.hoch, l.z), q = qMul(T.q, qMul(qAchse(1, 0, 0, l.n - l.hoch * 0.3), qMul(qAchse(0, 0, 1, l.r + l.hoch * 0.25), qAchse(0, 1, 0, l.dreh)))); stell("kaese", p[0], p[1], p[2], l.w, q, 1, 0.32, 1, -2, 1, 1, 1, 0); }
    for (const k of knalle) if (k.p && !k.weg) brocken("glutstein", k.p, 1.2, qLage(k.p[1] * 0.3, k.p[1] * 0.2), [1, 1, 1], 1.5);
    // Die Kuh schwebt neben dem Kratersprung vorbei
    if (w === 3) { const u = KUH.s - T.s; if (u < 200 && u > -20) { const p = ort(KUH.s, KUH.x + u * 0.014, KUH.h + Math.sin(spiel.zeit * 0.8) * 0.5), r = rahmen(KUH.s, _r2); stell("kuh", p[0], p[1], p[2], 8.5, qMul(qLage(r.h + Math.PI + 0.25), qAchse(0, 0, 1, Math.sin(spiel.zeit * 0.5) * 0.35 + 0.15)), 1, 1, 1, -1, 1, 1, 1, 0); } }
    if (mondBogen.an && mondBogen.k > 0.0007) { const b = mondBogen, R = 1 / b.k, r = R * 0.994 - 2.4; stell("mondkern", b.c[0], b.c[1] + b.hub - R, b.c[2], r, [0, 0, 0, 1], 1, 1, 1, -1, 1, 1, 1, 0); }
    if (w === 4 && T.s > STATION.rampe - 230 && T.s < STATION.ende + 30) {
      const z = Math.max(0, spiel.station), weit = 14.6 + 4.6 * z, h = rahmen(STATION.mitte, _r2).h; for (const sg of [-1, 1]) { const p = ort(STATION.mitte + sg * z * 0.7, sg * weit, STH + sg * z * 0.5 - 1.2); stell("station", p[0], p[1], p[2], 1, qMul(qLage(h + Math.PI / 2 * sg + sg * z * 0.1), qAchse(0, 0, 1, sg * z * 0.09 + 0.25)), 1, 1, 1, -1, 1, 1, 1, z > 0 ? 0.05 : 0); }
      if (spiel.station < 0) { const k = kl((152 - (STATION.mitte - T.s)) / 62); if (k > 0) { const p = brockenOrt(k); brocken("asteroid", p, 3.4, qLage(spiel.zeit * 2, spiel.zeit * 1.3), [0.9, 0.8, 0.75], 0.7); } }
    }
    if (w === 2 && zug.u < 260 && zug.u > -30) { for (let i = 0; i < 6; i++) { const x = zug.u * 0.62 - 26 + i * 16.7 - 20 * 0; const p = ort(ZUG.gleis, -x, 0.18), r = rahmen(ZUG.gleis, _r2); stell("wagen", p[0], p[1], p[2], 1, qLage(r.h, 0), 1, 1, 1, -1, 1, 1, 1, 0); } }
  }

  // --- Lawine und Filme in einen Puffer --------------------------------------
  const filmP = gl.createBuffer(), teilP = gl.createBuffer(), filmV = gl.createVertexArray(), teilV = gl.createVertexArray(), leerV = gl.createVertexArray(); const FD = new Float32Array(240 * 12), PD = new Float32Array(PN * 12);
  for (const [v, p, g] of [[filmV, filmP, FD.byteLength], [teilV, teilP, PD.byteLength]]) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, p); gl.bufferData(gl.ARRAY_BUFFER, g, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } }
  gl.bindVertexArray(null);
  for (let i = 0; i < 30; i++) lawine.wolken.push({ a: streu(i, 1), b: streu(i, 2), c: streu(i, 3), d: streu(i, 4) });
  function filmListe(M) {
    const z = []; const dazu = (p, w, b, d, art, deck, f) => { const t = (p[0] - kam.p[0]) * kam.v[0] + (p[1] - kam.p[1]) * kam.v[1] + (p[2] - kam.p[2]) * kam.v[2]; if (t > 0.5 || art === 7) z.push([t, p, w, b, d, art, deck * (art === 7 ? 1 : sm(art === 3 || art === 2 ? 6 : 2.5, art === 3 || art === 2 ? 17 : 10, t)) * (art === 0 && b > 12 ? mi(0.8, 0.45, (b - 12) / 12) : 1), f]); };
    for (const f of FI) {
      if (f.warte > 0) continue;
      if (f.art === 7 || f.art === 9) { const t = f.b / f.ende; dazu(f.p, f.w * (0.12 + 0.88 * (1 - Math.pow(1 - t, 2.4))), 0, 0, f.art, f.deck * Math.pow(1 - t, 1.4), f.f); } // Druckwelle: läuft schnell aus und verblasst
      else if (f.art === 8) dazu(f.p, f.w, 0, 0, 8, f.deck * Math.pow(1 - f.b / f.ende, 1.6), f.f);
      else if (f.art === 6) dazu(f.p, f.w, f.b, 0, 6, f.deck * sm(0, 1.2, f.bis0 - f.bis), f.f);
      else dazu(f.p, f.w, f.b, f.d, f.art, f.deck, f.f);
    }
    schauFilme(dazu);
    const lf = spiel.welt === 0 ? [1.32, 1.24, 1.16] : [0.5, 0.62, 0.82];
    if (lawine.an > 0.02) {
      const hinten = spiel.welt === 0 && T.s < 200; for (let i = 0; i < 30; i++) {
        const w = lawine.wolken[i], anim = spiel.zeit * 15 + w.d * 26; let s, x, g, hoehe = null, deck = lawine.an * 0.97;
        if (hinten) { s = T.s - 25 - w.a * 34 - T.s * 0.12; x = (w.b - 0.5) * 44; g = 9 + w.c * 9; } else { const l = (w.a * 72 + spiel.zeit * 6) % 72; s = T.s + lawine.vor - l + 12; const nah = i % 5 < 3; x = nah ? -10.2 - w.b * 5 : -17 - w.b * 36; g = nah ? 4.2 + w.c * 3.4 + l * 0.05 : 7 + w.c * 6 + w.b * 7; deck *= sm(0, 9, l) * sm(72, 58, l); if (nah) hoehe = 0.4 + w.d * 3.5; }
        const h = hoehe ?? boden(spiel.welt, kl(s, 1, LANG - 4), kl(x, -120, 100)); if (hinten) dazu(ort(s, x, Math.max(-6, Math.min(h, 14)) + g * 0.62), g, anim, 0, 3, deck, lf); else dazu(ort(s, x, h + g * 0.55), g, anim, 0, 3, deck, lf);
      }
    }
    if (spiel.wolken > 0.01) { const n = bild.klein ? 34 : 48, f = spiel.wolkenF; for (let i = 0; i < n; i++) { const a = streu(i, 31), b = streu(i, 32), c = streu(i, 33), d = streu(i, 34), l = ((a * 96 - T.s * 1.05) % 96 + 96) % 96, x = (b - 0.5) * 52, y = (c - 0.45) * 30; if (l < 5) continue; const nah = Math.hypot(x - T.x, y) < 6 ? 0.45 : 1; dazu(ort(T.s - 3 + l, x, T.h + y), 8 + d * 8, spiel.zeit * 11 + d * 26, 0, 3, spiel.wolken * 0.85 * nah * sm(96, 74, l) * sm(3, 16, l) * sm(0, 0.35, spiel.wolken - d * 0.4), f); } }
    // Quer über die Strasse: Wolken strömen von links nach rechts durch die Rinne
    if (spiel.quer > 0.01 && T.s < LAWINE.bis + 26) {
      const l = LAWINE.bis - LAWINE.von, n = bild.klein ? 46 : 64; for (let i = 0; i < n; i++) {
        const a = streu(i, 21), b = streu(i, 22), c = streu(i, 23), d = streu(i, 24), s = LAWINE.von - 4 + a * (l + 2); if (s < kam.s) continue;
        const zug2 = (b + spiel.zeit * (0.16 + c * 0.1)) % 1, front = kl(spiel.quer * 1.5 - d * 0.35 - (1 - a) * 0.12), x = mi(-74 - c * 16, mi(-46, 34, zug2), front), g = 5.5 + c * 6 + sm(6, 40, Math.abs(x)) * 4, h = kl(boden(0, s, kl(x, -90, 90)), -12, 30);
        dazu(ort(s, x, h + g * (0.5 + d * 0.35)), g, spiel.zeit * 17 + d * 26, 0, 3, front > 0.02 ? 0.96 * sm(0, 0.1, zug2) * sm(1, 0.86, zug2) * sm(0, 0.15, front) : 0, lf);
      }
    }
    z.sort((a, b) => b[0] - a[0]); const n = Math.min(240, z.length), ab0 = z.length - n; for (let i = 0; i < n; i++) { const [, p, w, b, d, art, deck, f] = z[i + ab0], o = i * 12; FD[o] = p[0]; FD[o + 1] = p[1]; FD[o + 2] = p[2]; FD[o + 3] = w; FD[o + 4] = b; FD[o + 5] = d; FD[o + 6] = art; FD[o + 7] = kl(deck); FD[o + 8] = f[0]; FD[o + 9] = f[1]; FD[o + 10] = f[2]; FD[o + 11] = 0; } void M;
    return n;
  }
  function teilListe(art) { let n = 0; for (let i = 0; i < PN; i++) { const o = i * PB, l = PA[o + 7]; if (l <= 0 || (PA[o + 14] > 0.5) !== (art === 1)) continue; const t = PA[o + 6] / l, q = n++ * 12, st = 0.035; PD[q] = PA[o]; PD[q + 1] = PA[o + 1]; PD[q + 2] = PA[o + 2]; PD[q + 3] = mi(PA[o + 8], PA[o + 9], art ? t : Math.sqrt(t)); PD[q + 4] = PA[o + 10]; PD[q + 5] = PA[o + 11]; PD[q + 6] = PA[o + 12]; PD[q + 7] = PA[o + 13] * (art ? 1 - t * t : Math.min(1, t * 9) * (1 - t)); PD[q + 8] = PA[o + 3] * st; PD[q + 9] = PA[o + 4] * st; PD[q + 10] = PA[o + 5] * st; PD[q + 11] = art; } return n; }
  // Scheinwerfer der Wagen, genau an den Lampen der Modelle (quer, hoch, nach vorn). Sie
  // liegen über Feuer und Rauch und sind von weitem etwas grösser: So erkennt man
  // einen Wagen an seinen Lichtern.
  const LAMPEN = { auto: [[-0.66, 0.78, 1.95], [0.66, 0.78, 1.95]], bus: [[-0.88, 1.24, 3.8], [0.88, 1.24, 3.8]], dreirad: [[0, 0.85, 1.65]], traktor: [[-0.46, 1.4, 2.75], [0.46, 1.4, 2.75]], rover: [[-0.36, 1.02, 1.75], [0.36, 1.02, 1.75]] };
  function scheinwerfer(o) {
    const u = o.s - T.s, l = o.os - T.s; if (!LAMPEN[o.typ] || l < 0 || l > 230) return; const r = rahmen(o.os, _r2), q = qLage(r.h + Math.PI, Math.atan(r.g)), p = ort(o.os, o.ox, o.oh), gw = 1 + 0.3 * sm(40, 115, u);
    const hupe = l < o.F + 24 && l > o.F - 22 && Math.sin((o.F + 24 - l) * 0.42) > 0.1 ? 1.5 : 1, g = (o.typ === "rover" ? 0.72 : 1) * hupe, fern = sm(25, 130, l); // blendet zweimal auf, sobald er in der Spur ist
    for (const lampe of LAMPEN[o.typ]) {
      const d = qDreh(q, lampe), e = [p[0] + d[0] * gw, p[1] + d[1] * gw, p[2] + d[2] * gw], a = [kam.p[0] - e[0], kam.p[1] - e[1], kam.p[2] - e[2]], n = 0.45 / Math.hypot(...a); for (let i = 0; i < 3; i++) e[i] += a[i] * n; // ein Stück vor das Blech
      glanz(e, g * (0.5 + fern * 0.45), [1, 0.86, 0.6], 0.4); glanz(e, g * (0.2 + fern * 0.34), [1, 0.97, 0.9], 1); // Hof und Lampe
    }
  }
  function glanz(p, w, f, a) { if (glanz.n >= 130) return; const q = glanz.n++ * 12; glanz.d.set([p[0], p[1], p[2], w, f[0], f[1], f[2], a, 0, 0, 0, 1], q); }
  glanz.d = new Float32Array(130 * 12); glanz.n = 0;

  const U = (P, n, art, ...w) => { const u = P.u[n]; if (u !== undefined) gl["uniform" + art](u, ...w); };
  function lichtSetzen(P, M, innen) {
    U(P, "uAuge", "3fv", kam.p); U(P, "uSonne", "3fv", M.richtung); U(P, "uSonneF", "3fv", M.sonne); U(P, "uObenF", "3fv", M.oben); U(P, "uUntenF", "3fv", M.unten); const we = Math.max(spiel.weiss, spiel.dunst), wf = spiel.dunst > spiel.weiss ? spiel.dunstF : [0.86, 0.9, 0.97]; U(P, "uNebel", "4f", mi(M.nebel[0], 0.03, Math.pow(we, 1.4)), M.nebel[1], M.nebel[2], M.nebel[3]); U(P, "uDicht", "4f", wf[0], wf[1], wf[2], we); U(P, "uRund", "1f", M.rund ? 1 : 0); U(P, "uBiege", "4f", ...mondBogen.c, mondBogen.k); U(P, "uHub", "1f", mondBogen.hub); U(P, "uRuss", "1f", T.russ || 0); U(P, "uFein", "1f", bild.klein ? 0 : 1); U(P, "uSchneeD", "1f", T.schnee || 0); U(P, "uNebelT", "3fv", M.nebelT);
    U(P, "uNacht", "1f", M.nacht); U(P, "uNass", "1f", M.nass); U(P, "uZeit", "1f", spiel.zeit); U(P, "uInnen", "1f", innen); U(P, "uHell", "1f", M.hell); const la = Math.pow(0.5 + 0.5 * Math.cos(T.s * 0.7854), 3); U(P, "uLampe", "2f", la, 0); U(P, "uLampeF", "3f", 2.4, 1.6, 0.8);
    const lp = new Float32Array(16), lf = new Float32Array(12); LICHTER.forEach((l, i) => { const k = 1 - l.t / l.dauer, a = k * k; lp.set([l.p[0], l.p[1], l.p[2], l.r], i * 4); lf.set([l.f[0] * a, l.f[1] * a, l.f[2] * a], i * 3); }); U(P, "uLP", "4fv", lp); U(P, "uLF", "3fv", lf);
    const sp = amHeld(0, 0.95, 2.6), sr = qDreh(T.q, [0, -0.09, 1]); U(P, "uSW", "4f", sp[0], sp[1], sp[2], T.tot ? 0 : Math.max(M.nacht * M.schein, spiel.innen * 1.4)); U(P, "uSR", "3fv", norm(sr));
    U(P, "uS", "1i", 1); U(P, "uH", "1i", 2); U(P, "uT", "1i", 0); U(P, "uHeld", "1i", 3); U(P, "uSchatten", "1f", bild.ohneSchatten ? 0 : 1); U(P, "uHim", "4f", M.mitte, Math.PI, M.horizont || 1 / 3, M.dunkel); U(P, "uZenit", "3fv", M.zenit); U(P, "uRelief", "1f", 0.075);
    { const g = rahmen(T.s, _r2).h + T.gier; U(P, "uAO", "4f", heldM[12], heldM[14], Math.sin(g), Math.cos(g)); U(P, "uAOs", "1f", T.tot ? 0 : Math.exp(-T.h * 1.1)); }
    U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uZeitV", "1f", spiel.zeit);
  }
  function voll(P) { gl.bindVertexArray(leerV); gl.drawArrays(gl.TRIANGLES, 0, 3); bild.ruf++; void P; }
  const sichtbarS = (s0, s1, a, b) => s1 > a && s0 < b;
  // Vollmond über dem Bergdorf: wächst beim Absprung, bis er das Bild füllt.
  // Zurück genauso mit der Erde.
  function kugelSetzen(P) {
    U(P, "uT", "1i", 0); const w = spiel.welt, s = T.s; let az, el, rad, lag, hell, hof;
    if (w === 2) { const flug = kl((s - MOND.kante) / (MOND.wechsel - MOND.kante)); az = BAHN.h[MOND.kante]; el = 0.17 + flug * 0.03; rad = 0.115 + 0.1 * sm(700, 76, MOND.wechsel - s) + 0.2 * flug * flug; lag = L.vollmond; hell = 1.12; hof = [0.5, 0.42, 0.22]; }
    else if ((w === 3 && (s > ALL.rampe - 130 || mondBogen.an)) || w === 4) { const flug = kl((s - HEIM.kante) / (RUNDE - HEIM.kante)); az = STIMMUNG[3].mitte; el = mi(mi(0.08, 0.05, sm(ALL.kante, HEIM.kante, s)), -0.06, flug); rad = 0.352 + 0.14 * sm(ALL.ende, HEIM.kante, s) + 0.85 * Math.pow(flug, 1.9); lag = L.erde; hell = 1.05; hof = [0.14, 0.3, 0.6]; }
    else { U(P, "uKugel", "4f", 0, 1, 0, 0); return; }
    const m = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], r = norm(kreuz(m, [0, 1, 0])), o = kreuz(r, m); U(P, "uKugel", "4f", m[0], m[1], m[2], Math.min(rad, 1.35)); U(P, "uKr", "3fv", r); U(P, "uKo", "3fv", o); U(P, "uKf", "3fv", hof); U(P, "uKl", "2f", lag, hell);
  }

  function zeichnen() {
    mondFormen(); wolkenBand(); const M = stimmung(); bild.ruf = 0; bild.dreiecke = 0; heldLage(); aufstellen(M); dingeHochladen();
    const zurueck = kam.v[0] * Math.sin(BAHN.h[Math.max(0, T.s | 0)]) + kam.v[2] * Math.cos(BAHN.h[Math.max(0, T.s | 0)]) < 0.3; const a = kam.s - (zurueck ? 220 : 30), b = kam.s + (zurueck ? 60 : bild.klein ? Math.min(M.sicht, 420) : M.sicht);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, TEX.schichten);
    // Schatten um den Laster
    if (!bild.ohneSchatten) {
      const mitte = ort(T.s + 9, T.x * 0.5, 0), l = M.richtung, e = [mitte[0] + l[0] * 60, mitte[1] + l[1] * 60, mitte[2] + l[2] * 60], v = [-l[0], -l[1], -l[2]], r = norm(kreuz(v, [0, 1, 0])), u = kreuz(r, v); parallel(mSP, 22, 22, 5, 130); sicht(mSV, e, r, u, v); mul(mS, mSP, mSV);
      gl.bindFramebuffer(gl.FRAMEBUFFER, schattenF); gl.viewport(0, 0, SG, SG); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
      for (const [n, loch] of [["sInst", false], ["sLoch", true]]) { const P = fertig(PROG[n]); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mS); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uT", "1i", 0); dingeZeichnen(true, loch); }
      const P = fertig(PROG.sHeld); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mS); U(P, "uSVP", "Matrix4fv", false, mS); U(P, "uM", "Matrix4fv", false, heldM); U(P, "uRad", "1f", T.rad); U(P, "uLenk", "1f", T.lenk); gl.bindVertexArray(MODELLE.laster.vao); gl.drawElements(gl.TRIANGLES, MODELLE.laster.zahl, gl.UNSIGNED_INT, 0); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, ziel.szene.f); gl.viewport(0, 0, bild.b, bild.h); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, schattenT); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, TEX[M.himmel]); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, TEX.laster);
    let P = fertig(PROG.held); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); U(P, "uM", "Matrix4fv", false, heldM); U(P, "uRad", "1f", T.rad); U(P, "uLenk", "1f", T.lenk); if (spiel.dunst > 0) U(P, "uNebel", "4f", 0.004, 0, 0, 0); gl.bindVertexArray(MODELLE.laster.vao); gl.drawElements(gl.TRIANGLES, MODELLE.laster.zahl, gl.UNSIGNED_INT, 0); bild.ruf++;
    P = fertig(PROG.inst); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); dingeZeichnen(false, false); dingeZeichnen(false, false, true);
    // Häuser, Turm, Tunnel
    P = fertig(PROG.scherbe); gl.useProgram(P.p); lichtSetzen(P, M, 0);
    for (const h of HAEUSER) { if (h.w !== spiel.welt || !sichtbarS(h.s - 8, h.s + 8, a, b) || h.zeit > 4.5) continue; U(P, "uM", "Matrix4fv", false, h.M); if (h.zeit >= 0) { const q = h.bruch || ort(h.s, h.x - Math.sign(h.x) * 1.5, 1.5); U(P, "uBruch", "4f", q[0], q[1], q[2], h.kraft); U(P, "uFront", "4f", 0, h.stadel ? 0.16 : 1, h.zeit, 2); } else U(P, "uFront", "4f", 0, 1, 0, 0); gl.bindVertexArray(h.netz.vao); gl.drawElements(gl.TRIANGLES, h.netz.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    if (spiel.welt === 1 && turm.kaputt < 4 && sichtbarS(turm.s - 8, turm.s + 8, a, b)) { const r = rahmen(turm.s, {}), q0 = qLage(r.h - Math.PI / 2 * -1), fuss = ort(turm.s, turm.x, 0); const q = qMul(qAchse(r.fx, 0, r.fz, -turm.um), q0), dr = ort(turm.s, turm.x - 3.1, 0), v = qDreh(qAchse(r.fx, 0, r.fz, -turm.um), [fuss[0] - dr[0], 0, fuss[2] - dr[2]]); U(P, "uM", "Matrix4fv", false, matQ([dr[0] + v[0], dr[1] + v[1] - 0.2, dr[2] + v[2]], q)); if (turm.kaputt >= 0) { const m = ort(turm.s, 2, -3); U(P, "uBruch", "4f", m[0], m[1], m[2], 8); U(P, "uFront", "4f", 0, 0.7, turm.kaputt, 2); } else U(P, "uFront", "4f", 0, 1, 0, 0); gl.bindVertexArray(turmN.vao); gl.drawElements(gl.TRIANGLES, turmN.zahl, gl.UNSIGNED_INT, 0); }
    if (spiel.welt === 0 && b > TUNNEL.von || (spiel.welt === 1 && spiel.bruch >= 0 && spiel.bruch < 3.2)) { U(P, "uInnen", "1f", spiel.welt === 0 ? 1 : Math.exp(-spiel.bruch * 5)); U(P, "uM", "Matrix4fv", false, EINS); const m = ort(T.s, 0, 2); U(P, "uBruch", "4f", m[0], m[1], m[2], 9); U(P, "uFront", "4f", TUNNEL.bruch - 4 + Math.max(0, spiel.bruch) * 190, 190, 0, spiel.bruch >= 0 ? 1 : 0); gl.bindVertexArray(tunnelNetz.vao); gl.drawElements(gl.TRIANGLES, tunnelNetz.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    if (spiel.welt === 0 && spiel.bricht < 5 && sichtbarS(BRUECKE.luecke, BRUECKE.ende, a, b)) { U(P, "uInnen", "1f", 0); U(P, "uM", "Matrix4fv", false, EINS); const m = ort((BRUECKE.luecke + BRUECKE.ende) / 2, 0, -4); U(P, "uBruch", "4f", m[0], m[1], m[2], 2); U(P, "uFront", "4f", 0, 1, Math.max(0, spiel.bricht), spiel.bricht >= 0 ? 3 : 0); gl.bindVertexArray(brueckeN.vao); gl.drawElements(gl.TRIANGLES, brueckeN.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    if (spiel.welt === 1) for (const l of DECKEL) if (l.zeit < 2.6 && sichtbarS(l.a, l.b, a, b)) { U(P, "uInnen", "1f", 0); U(P, "uM", "Matrix4fv", false, EINS); U(P, "uBruch", "4f", 0, 0, 0, 1); U(P, "uFront", "4f", 0, 1, Math.max(0, l.zeit), l.zeit >= 0 ? 3 : 0); gl.bindVertexArray(l.netz.vao); gl.drawElements(gl.TRIANGLES, l.netz.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; }
    // Gelände und Strasse
    P = fertig(PROG.fest); gl.useProgram(P.p); lichtSetzen(P, M, 0); for (const w2 of nachbarn()) for (const t of GEL[w2].teile) if (sichtbarS(t.s0, t.s1, a, b)) { gl.bindVertexArray(t.vao); gl.drawElements(gl.TRIANGLES, t.zahl, gl.UNSIGNED_INT, 0); bild.ruf++; bild.dreiecke += t.zahl / 3; }
    if (spiel.welt === 0 && b > TUNNEL.von) { U(P, "uInnen", "1f", 1); gl.bindVertexArray(tunnelBoden.vao); gl.drawElements(gl.TRIANGLES, tunnelBoden.zahl, gl.UNSIGNED_INT, 0); }
    P = fertig(PROG.loch); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); dingeZeichnen(false, true);
    // Himmel dahinter
    P = fertig(PROG.himmel); gl.useProgram(P.p); gl.depthMask(false); U(P, "uH", "1i", 2); U(P, "uHim", "4f", M.mitte, Math.PI, M.horizont || 1 / 3, M.dunkel); U(P, "uZenit", "3fv", M.zenit); U(P, "uR", "3fv", kam.r); U(P, "uO", "3fv", kam.u); U(P, "uV", "3fv", kam.v); U(P, "uFeld", "2f", kam.sicht * kam.seite, kam.sicht); U(P, "uInnen", "1f", 0); U(P, "uBlitz", "1f", 0); { const we = Math.max(spiel.weiss, spiel.dunst), wf = spiel.dunst > spiel.weiss ? spiel.dunstF : [0.86, 0.9, 0.97]; U(P, "uDicht", "4f", wf[0], wf[1], wf[2], we); } U(P, "uRund", "1f", M.rund ? 1 : 0); { const alt = spiel.halt, hm = spiel.hmix; U(P, "uH2", "1i", 13); U(P, "uHMix", "1f", hm); if (hm > 0) { gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, TEX[alt.himmel]); U(P, "uHim2", "4f", alt.mitte, Math.PI, alt.horizont || 1 / 3, alt.dunkel); } } kugelSetzen(P); voll(P);
    // Rauch, Staub, Feuer, Funken
    gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 0.7);
    const nf = filmListe(M); if (nf) { P = fertig(PROG.film); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uRe", "3fv", kam.r); U(P, "uOb", "3fv", kam.u); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, TEX.feuer); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, TEX.rest); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, TEX.lawine); ["turm", "stern", "rauch"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE10 + i); gl.bindTexture(gl.TEXTURE_2D, TEX[n]); }); ["uA", "uB", "uC"].forEach((n, i) => U(P, n, "1i", 4 + i)); ["uD", "uE", "uF"].forEach((n, i) => U(P, n, "1i", 10 + i)); [["uG", "ausbruch", 14], ["uI", "planet", 15], ["uJ", "feuerwerk", 9]].forEach(([n, t, e]) => { gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(gl.TEXTURE_2D, TEX[t]); U(P, n, "1i", e); }); U(P, "uZeit", "1f", spiel.zeit); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA); if (spiel.welt === 0) gl.blendColor(0, 0, 0, 0.35); gl.bindVertexArray(filmV); gl.bindBuffer(gl.ARRAY_BUFFER, filmP); gl.bufferSubData(gl.ARRAY_BUFFER, 0, FD, 0, nf * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nf); bild.ruf++; }
    P = fertig(PROG.teil); gl.useProgram(P.p); U(P, "uVP", "Matrix4fv", false, mVP); U(P, "uRe", "3fv", kam.r); U(P, "uOb", "3fv", kam.u); U(P, "uAuge", "3fv", kam.p); U(P, "uTon", "3fv", M.rauch.map((v) => v * (1 - spiel.innen * 0.7))); gl.bindVertexArray(teilV); gl.bindBuffer(gl.ARRAY_BUFFER, teilP);
    let n = teilListe(0); if (n) { gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PD, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    n = teilListe(1); glanz.n = 0; if (!T.tot) { const stark = M.nacht || spiel.innen; for (const x of [-0.83, 0.83]) glanz(amHeld(x, 0.8, -2.86), stark ? 0.2 : 0.13, [1, 0.08, 0.03], stark ? 0.9 : 0.5); if (stark || kam.phi > 1) for (const x of [-0.72, 0.72]) { const p = amHeld(x, 1.05, 2.55), d = (kam.p[0] - p[0]) * qDreh(T.q, [0, 0, 1])[0] + (kam.p[2] - p[2]) * qDreh(T.q, [0, 0, 1])[2]; if (d > 0) glanz(p, 0.42, [1, 0.85, 0.55], stark ? 0.7 : 0.4); } }
    for (const o of HI) if (o.a.v && !o.weg && weltBei(o.s) === spiel.welt) scheinwerfer(o);
    schauGlanz();
    if (M.nacht) imUmkreis(spiel.welt, kam.s + 2, kam.s + 170, (e) => { if (e.typ === "licht") glanz([e.d[0], e.d[1], e.d[2]], spiel.welt === 3 ? 0.7 : 1.5, e.f, spiel.welt === 3 ? 0.3 : 0.4); });
    PD.set(glanz.d.subarray(0, Math.min(glanz.n, PN - n) * 12), n * 12); n += Math.min(glanz.n, PN - n);
    if (n) { gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PD, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    // Felsen schimmern in ihrer eigenen Farbe ganz leicht durch Feuer und Rauch
    P = fertig(PROG.inst); gl.useProgram(P.p); lichtSetzen(P, M, spiel.innen); gl.blendFuncSeparate(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA, gl.ZERO, gl.ONE); gl.blendColor(0, 0, 0, 0.3); dingeZeichnen(false, false, true, true);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    // Glätten, Leuchten, Endbild
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ziel.szene.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, ziel.flach.f); gl.blitFramebuffer(0, 0, bild.b, bild.h, 0, 0, bild.b, bild.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    const gang = (prog, quelle, nach, ex, ey) => { const Q = fertig(PROG[prog]); gl.useProgram(Q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, ziel[nach].f); gl.viewport(0, 0, ziel[nach].b, ziel[nach].h); gl.activeTexture(gl.TEXTURE0 + 7); gl.bindTexture(gl.TEXTURE_2D, ziel[quelle].t); U(Q, "uQ", "1i", 7); U(Q, "uE", "2f", ex, ey); voll(Q); };
    gang("helles", "flach", "h1", 1 / bild.b, 1 / bild.h); gang("weich", "h1", "h1b", 1 / ziel.h1.b, 0); gang("weich", "h1b", "h1", 0, 1 / ziel.h1.h); gang("weich", "h1", "h2", 1.6 / ziel.h1.b, 0); gang("weich", "h2", "h2b", 1 / ziel.h2.b, 1 / ziel.h2.h); gang("weich", "h2b", "h2", 1.6 / ziel.h2.b, -1.6 / ziel.h2.h);
    P = fertig(PROG.ende); gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, flaeche.width, flaeche.height); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, ziel.flach.t); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, ziel.h1.t); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, ziel.h2.t); U(P, "uQ", "1i", 7); U(P, "uB1", "1i", 8); U(P, "uB2", "1i", 9);
    const titel = spiel.zustand === "titel", sog = (titel ? 0.02 : sm(20, 46, T.v) * 0.075 + T.schub * 0.075 + spiel.beben * 0.03) * (bild.klein ? 1 : 0.6); U(P, "uScharf", "1f", bild.klein ? 0 : 0.42); U(P, "uSog", "4f", sog, 0.5, 0.52, (0.0012 + spiel.beben * 0.0035 + T.schub * 0.0012) * (bild.klein ? 1 : 0.55)); const bl = Math.min(1, spiel.blitz); U(P, "uBlende", "4f", ...spiel.blitzF, bl); const dunkel = spiel.innen * 0.1; U(P, "uFarbe", "3f", M.farbe[0] + spiel.rot * 0.06 + spiel.glut * 0.08, M.farbe[1] - spiel.rot * 0.2 - spiel.glut * 0.06, M.farbe[2] - spiel.rot * 0.22 - spiel.glut * 0.2); U(P, "uTief", "3fv", M.tief); U(P, "uGrad", "4f", M.grad[0], M.grad[1], M.grad[2] + dunkel, M.grad[3]); U(P, "uZeit", "1f", spiel.zeit); voll(P);
    for (let i = 0; i < 16; i++) { gl.activeTexture(gl.TEXTURE0 + i); if (i !== 0) gl.bindTexture(gl.TEXTURE_2D, null); }
  }
  const EINS = matQ([0, 0, 0], [0, 0, 0, 1]); let tunnelBoden;

  // Grösse und Auflösung: so scharf, wie es das Gerät flüssig schafft.
  // stufe² · Grundmass = gerechnete Bildpunkte. Am Handy ist das Grundmass schon
  // nahe an der echten Auflösung; am Rechner darf die Stufe bis zur vollen
  // 4K-Auflösung steigen, solange die Grafikkarte dafür Luft hat.
  const guete = { stufe: kl(parseFloat(frage.get("q")) || (bild.klein ? 1 : 1.2), 0.35, 1.8), fest: frage.has("q"), ms: 16, takt: 16.7, n: 0, uhr: 0, runter: 0, deckel: 9, karte: 0, messungen: 0 };
  const GRUND = bild.klein ? 1.15e6 : 2.1e6, HOECHST = bild.klein ? 1.15e6 : 6.6e6;
  const uhr = !bild.klein && !guete.fest ? gl.getExtension("EXT_disjoint_timer_query_webgl2") : null; let frageGL = null, wartet = false;
  function uhrAn() { if (!uhr || wartet) return; frageGL = frageGL || gl.createQuery(); gl.beginQuery(uhr.TIME_ELAPSED_EXT, frageGL); uhrAn.an = true; }
  function uhrAus() {
    if (!uhr) return; if (uhrAn.an) { gl.endQuery(uhr.TIME_ELAPSED_EXT); uhrAn.an = false; wartet = true; return; }
    if (wartet && gl.getQueryParameter(frageGL, gl.QUERY_RESULT_AVAILABLE)) { wartet = false; if (!gl.getParameter(uhr.GPU_DISJOINT_EXT)) { const ms = gl.getQueryParameter(frageGL, gl.QUERY_RESULT) / 1e6; if (ms > 0.05 && ms < 200) { guete.karte += (ms - guete.karte) * (guete.messungen < 8 ? 0.4 : 0.08); guete.messungen++; } } }
  }
  function groesse(zwingen) {
    const b = Math.max(1, buehne.clientWidth || innerWidth), h = Math.max(1, buehne.clientHeight || innerHeight), dpr = Math.min(devicePixelRatio || 1, bild.klein ? 2.5 : 3), voll2 = dpr * dpr * b * h, punkteZahl = Math.min(voll2, HOECHST, GRUND * guete.stufe * guete.stufe), f = Math.sqrt(punkteZahl / (b * h)); guete.voll = Math.sqrt(Math.min(voll2, HOECHST) / GRUND);
    // Die Leinwand darf feiner sein als das gerechnete Bild: der letzte Durchgang schärft nach
    const l = bild.klein || guete.fest ? f : Math.min(dpr, f * 1.5), x = Math.round(b * f), y = Math.round(h * f), lx = Math.round(b * l), ly = Math.round(h * l);
    if (flaeche.width !== lx || flaeche.height !== ly) { flaeche.width = lx; flaeche.height = ly; } else if (!zwingen && x === bild.b && y === bild.h) return; bild.stufe = guete.stufe; if (zwingen || x !== bild.b || y !== bild.h) ziele(x, y);
  }
  function gueteMessen(ms) {
    if (guete.fest || ms > 250) return; guete.ms += (ms - guete.ms) * 0.06; guete.takt = Math.min(guete.takt + 0.002, Math.max(6.5, ms)); guete.uhr += ms; if (guete.uhr < 1300) return;
    const setzen = (st) => { guete.stufe = st; guete.uhr = 0; guete.ms = Math.min(guete.ms, 17); guete.messungen = 0; groesse(true); };
    if (guete.ms > 21.5 && guete.stufe > 0.45) { guete.deckel = guete.stufe * 0.96; guete.runter++; const st = Math.max(0.45, guete.stufe * (guete.ms > 32 ? 0.76 : 0.88)); if (st < 0.62) bild.ohneSchatten = guete.ms > 30; setzen(st); return; }
    const ruhig = spiel.zustand !== "faehrt" || spiel.blitz > 0.6, oben = Math.min(bild.klein ? 0.95 : guete.voll || 1, guete.deckel); if (guete.stufe >= oben - 0.03 || guete.runter > 2) return;
    // Mit Uhr der Grafikkarte: gleich auf das Mass springen, das passt. Ohne: vorsichtig herantasten.
    if (uhr && guete.messungen > 12) { const luft = kl(guete.takt * 0.6, 5.5, 9.5) / guete.karte; if (ruhig && luft > 1.15) setzen(Math.min(oben, guete.stufe * Math.sqrt(luft))); }
    else if (!uhr && ruhig && guete.ms < 17.8 && guete.uhr > (bild.klein ? 9000 : 2200)) setzen(Math.min(oben, guete.stufe * 1.15));
  }

  // ---------------------------------------------------------------------------
  // 8  Klang
  // ---------------------------------------------------------------------------
  const ton = (() => {
    const DATEI = ["k-explosion", "k-explosion2", "k-holz", "k-lawine", "k-motor", "k-bruch", "k-blech", "k-stein", "k-schnee", "k-landung", "k-horn", "k-turm", "k-vulkan", "k-vorbei", "k-reifen", "k-donner", "k-kaese", "k-spannung", "k-meteor", "k-durch", "k-heli", "k-absturz", "k-stadel", "k-bruecke", "k-kuh", "k-glut", "k-rakete", "k-steinfall", "k-strasse", "k-klippe", "k-station", "k-wolken", "k-milch", "k-jets", "k-ball", "k-ausbruch", "k-ballon", "k-drache", "k-feuerwerk", "k-start", "k-schlitten", "k-maus", "k-ufo", "k-muh", "k-riesenmuh", "k-planet", "k-wal", "musik1", "musik2", "musik3", "musik4"];
    const puffer = {}; let ac = null, aus = null, bMusik, fMusik, bFx, hFx, bRoll, bMotor, motor, motorG, lawG, windG, windF, verz, laeuft = null, stumm = false; const letzte = {}; let fertigLaden = null;
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    function laden() { return (fertigLaden = fertigLaden || Promise.all(DATEI.map(async (n) => { try { const r = await fetch(ORT + n + ".mp3" + STAND); const a = await r.arrayBuffer(); const o = new Off(1, 1, 44100); puffer[n] = await new Promise((ja, nein) => { const p = o.decodeAudioData(a, ja, nein); if (p && p.catch) p.catch(nein); }); } catch (e) { console.warn("Klang fehlt:", n, e); } }))); }
    const G = (v, nach) => { const g = ac.createGain(); g.gain.value = v; if (nach) g.connect(nach); return g; };
    function start() {
      const c = kids()?.audioKontext?.() || null; if (!c || ac) return; ac = c; // die Tonausgabe der App: null, solange der Ton aus ist; sonst weckt der Ruf sie gleich
      const ko = ac.createDynamicsCompressor(); ko.threshold.value = -15; ko.knee.value = 14; ko.ratio.value = 7; ko.attack.value = 0.004; ko.release.value = 0.17; aus = G(stumm ? 0 : 0.95, kids()?.ausgang?.() || ac.destination); ko.connect(aus); // dahinter sitzt der Regler oben rechts
      fMusik = ac.createBiquadFilter(); fMusik.type = "lowpass"; fMusik.frequency.value = 20000; bMusik = G(0.62, ko); bFx = G(0.95, ko);
      // Was dauernd läuft (Musik, Motor, Grollen der Lawine), bekommt weniger Tiefbass.
      // So hört man die Einschläge wieder als Einschläge.
      const flach = (db, nach) => { const f = ac.createBiquadFilter(); f.type = "lowshelf"; f.frequency.value = 125; f.gain.value = db; f.connect(nach); return f; }; fMusik.connect(flach(-6, bMusik));
      // Kleine Explosionen ohne Tiefbass: der bleibt den grossen Momenten
      hFx = ac.createBiquadFilter(); hFx.type = "highpass"; hFx.frequency.value = 130; hFx.connect(bFx); bMotor = G(1, flach(-6, ko)); bRoll = flach(-9, bFx);
      // Bass: Verzerrer legt Obertöne dazu, damit man ihn auch am Handy hört
      verz = ac.createWaveShaper(); const k = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5 - 1) * 2.6; k[i] = Math.tanh(x) * 0.9 + Math.tanh(x * x * x * 0.5) * 0.1; } verz.curve = k; verz.connect(G(0.8, ko));
      // Fahrtwind aus Rauschen
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); let l = 0; for (let i = 0; i < nd.length; i++) { l = l * 0.96 + (Math.random() * 2 - 1) * 0.16; nd[i] = l; } const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; windF = ac.createBiquadFilter(); windF.type = "bandpass"; windF.frequency.value = 500; windF.Q.value = 0.5; windG = G(0, ko); ns.connect(windF); windF.connect(windG); ns.start();
      laden().then(() => { schleifen(); if (soll !== null) musik(soll); });
    }
    let soll = null;
    function schleife(n, g) { if (!puffer[n]) return null; const s = ac.createBufferSource(); s.buffer = puffer[n]; s.loop = true; s.loopStart = 0.06; s.loopEnd = puffer[n].duration - 0.06; s.connect(g); s.start(0, 0.06); return s; }
    let geweckt = 0; const wecken = () => { const n = performance.now(); if (n - geweckt > 400) { geweckt = n; start(); } }; // der Ton wurde eben erst eingeschaltet
    function schleifen() { if (motor) return; motorG = G(0, bMotor); motor = schleife("k-motor", motorG); lawG = G(0, bRoll); schleife("k-lawine", lawG); }
    function musik(w) {
      soll = w; if (!ac) return; const n = ["musik1", "musik2", "musik1", "musik3", "musik4"][w]; if (!puffer[n]) return; const t = ac.currentTime; if (laeuft) { const a = laeuft; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, w === 1 ? 0.02 : 0.25); a.s.stop(t + 1.5); }
      const g = G(0, fMusik), s = ac.createBufferSource(); s.buffer = puffer[n]; s.loop = true; s.loopEnd = puffer[n].duration - 0.05; s.connect(g); s.playbackRate.value = w === 2 ? 1.06 : 1;  g.gain.setTargetAtTime(1, t, w === 1 ? 0.005 : 0.12); s.start(t, w === 2 ? 12 : 0); laeuft = { s, g, rate: w === 2 ? 1.06 : 1 };
    }
    function spiel_(n, laut = 1, rate = 1, x = 0, dauer = 0, duenn = false) {
      if (!ac || eilig || !puffer[n] || ac.state !== "running") return; const t = ac.currentTime; if (letzte[n] && t - letzte[n] < 0.045) return; letzte[n] = t; const s = ac.createBufferSource(); s.buffer = puffer[n]; s.playbackRate.value = rate * (spiel.tempo < 0.8 ? mi(0.72, 1, spiel.tempo) : 1); const g = G(laut, null); s.connect(g);
      if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = kl((x - T.x) / 14, -0.8, 0.8); g.connect(p); p.connect(duenn ? hFx : bFx); } else g.connect(duenn ? hFx : bFx); s.start(t); if (dauer) { g.gain.setTargetAtTime(0, t + dauer * 0.6, dauer * 0.2); s.stop(t + dauer * 1.6); }
    }
    function bass(st) {
      if (!ac || eilig || ac.state !== "running") return; const t = ac.currentTime; if (letzte.bass && t - letzte.bass < 0.8) return; letzte.bass = t; const o = ac.createOscillator(), g = G(0, verz), d = 0.55 + st * 0.55; o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12); o.frequency.exponentialRampToValueAtTime(27, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(Math.min(1.5, 0.6 + st * 0.7), t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.05);
      // Musik weicht dem Schlag kurz aus
      const m = bMusik.gain; m.cancelScheduledValues(t); m.setTargetAtTime(0.62 * mi(0.65, 0.22, kl(st)), t, 0.012); m.setTargetAtTime(0.62, t + 0.16 + st * 0.14, 0.22);
    }
    return {
      laden, start, musik, bass, spiel: spiel_, get da() { return !!ac; },
      // Pause und Hintergrund: alles leise, ohne die Schleifen anzuhalten
      leise(an) { stumm = an; if (aus) aus.gain.setTargetAtTime(an ? 0 : 0.95, ac.currentTime, 0.04); },
      // Die Tafel kommt: Die Musik blendet aus
      ende() { soll = null; if (!ac || !laeuft) return; const a = laeuft, t = ac.currentTime; laeuft = null; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, 0.5); a.s.stop(t + 3); },
      // Tiefbass nur bei den grossen Explosionen und höchstens alle paar Sekunden
      explosion(g, fern, x, feuer) { const l = kl(1.15 - fern / 130, 0.15, 1), t = ac ? ac.currentTime : 0, tief = g >= 5.5 && (!letzte.tief || t - letzte.tief > 3.2); if (tief) letzte.tief = t; spiel_(Math.random() < 0.5 ? "k-explosion" : "k-explosion2", (feuer ? 0.7 + g * 0.05 : 0.4) * l, zu(0.85, 1.15) * (g < 4 ? 1.15 : 0.95), x, 0, !tief); if (tief) bass(kl(0.2 + g * 0.09, 0, 0.9) * l); },
      dumpf(an) { if (!ac) return; fMusik.frequency.cancelScheduledValues(ac.currentTime); fMusik.frequency.setTargetAtTime(an ? 420 : 20000, ac.currentTime, an ? 0.4 : 0.03); },
      aus() { if (!ac) return; if (laeuft) { laeuft.s.playbackRate.setTargetAtTime(0.35, ac.currentTime, 0.7); laeuft.g.gain.setTargetAtTime(0.25, ac.currentTime, 0.9); } },
      get knoten() { return { ac, aus }; },
      takt() { if (!ac && spiel.zustand === "faehrt" && kids()?.audioEnabled?.() || ac && ac.state === "suspended" && !stumm && kids()?.audioEnabled?.()) wecken(); if (!ac || !motor) return; const t = ac.currentTime, an = spiel.zustand === "faehrt" ? 1 : 0; motor.playbackRate.setTargetAtTime((0.62 + T.v / 46 + (T.luft ? 0.35 : 0) + T.schub * 0.2) * mi(0.6, 1, spiel.tempo), t, 0.06); motorG.gain.setTargetAtTime(an * (0.34 + T.schub * 0.15), t, 0.1); lawG.gain.setTargetAtTime(spiel.zustand === "faehrt" ? Math.max(lawine.an * (T.s < 200 ? 0.75 : 0.9), spiel.weiss) : 0, t, 0.2); windG.gain.setTargetAtTime(an * sm(15, 50, T.v) * (T.luft ? 0.5 : 0.22), t, 0.08); windF.frequency.setTargetAtTime(350 + T.v * 16, t, 0.1); if (laeuft && spiel.zustand === "faehrt") laeuft.s.playbackRate.setTargetAtTime(laeuft.rate * mi(0.72, 1, sm(0.3, 0.9, spiel.tempo)), t, 0.05); },
    };
  })();

  // ---------------------------------------------------------------------------
  // 9  Bedienung und Ablauf
  // ---------------------------------------------------------------------------
  // phase: laden – bereit (Titelfahrt) – wartet (Los! im Multiplayer, aber die Bilder
  // laden noch) – spiel – ende (die Tafel steht) – zuschauen. Was der Laster gerade
  // tut, steht in spiel.zustand (titel, faehrt, aus, fertig, pause).
  let phase = "laden", gegner = null, zuschauer = null, saat = 0, eilig = false;
  const zufall = window.LernappZufall?.fuer?.("noBrakes") || { neu() {}, zahl: Math.random, halte() {} };
  const TOP_COUNT = 5, store = cloudApi ? cloudApi.register({ key: "lernapp.ohneBremsen", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) }) : { read: () => null, update() {} };

  const taste = { l: false, r: false }, finger = new Map(); let gedrueckt = false;
  const lenkung = () => { let l = taste.l, r = taste.r; let zuletzt = 0; for (const v of finger.values()) zuletzt = v; if (zuletzt < 0) { l = true; r = false; } else if (zuletzt > 0) { r = true; l = false; } return (r ? 1 : 0) - (l ? 1 : 0); };
  const loslassen = () => { taste.l = taste.r = false; finger.clear(); gedrueckt = false; };
  const seiteVon = (e) => { const b = host.getBoundingClientRect(); return e.clientX < b.left + b.width / 2 ? -1 : 1; };
  // Was angefasst werden kann, gehört nicht dem Spiel: Knöpfe, die Tafel, der Tonregler
  const bedienfeld = (e) => e.target.closest?.("button, a, input, .cm-overlay, .gz-tafel, .gz-steuer, .gz-leiste, .ton-regler");
  host.addEventListener("pointerdown", (e) => {
    if (bedienfeld(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (phase === "spiel" && spiel.zustand !== "pause") finger.set(e.pointerId, seiteVon(e)); else if (phase === "bereit" || phase === "spiel") gedrueckt = true;
  });
  addEventListener("pointermove", (e) => { if (finger.has(e.pointerId)) finger.set(e.pointerId, seiteVon(e)); });
  // Losfahren erst beim Loslassen: Nur das gilt auf iPhone und iPad als Berührung,
  // die Ton erlaubt.
  addEventListener("pointerup", (e) => { finger.delete(e.pointerId); if (gedrueckt) { gedrueckt = false; losOderWeiter(); } });
  addEventListener("pointercancel", (e) => { finger.delete(e.pointerId); gedrueckt = false; });
  for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) buehne.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener("blur", loslassen);
  const LINKS = ["ArrowLeft", "a", "A"], RECHTS = ["ArrowRight", "d", "D"];
  document.addEventListener("keydown", (e) => {
    const l = LINKS.includes(e.key), r = RECHTS.includes(e.key), los = e.key === " " || e.key === "Enter"; if (!l && !r && !los) return;
    if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement?.tagName === "INPUT" || (los && ["BUTTON", "A"].includes(document.activeElement?.tagName))) return;
    if (phase !== "bereit" && phase !== "spiel" && phase !== "wartet") return;
    e.preventDefault(); if (l) taste.l = true; else if (r) taste.r = true; else if (!e.repeat) losOderWeiter();
  });
  document.addEventListener("keyup", (e) => { if (LINKS.includes(e.key)) taste.l = false; if (RECHTS.includes(e.key)) taste.r = false; });
  function losOderWeiter() { if (phase === "bereit" && !shell.live) losGehts(); else if (phase === "spiel" && spiel.zustand === "pause") weiter(); }

  // Anzeigen
  let hTempo = -1, hPunkte = -1, hKaese = -1, hMal = -1; const kaeseE = [...$("kaese").children];
  const zahl = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  function hud() { if (hKaese !== spiel.kaese) { hKaese = spiel.kaese; kaeseE.forEach((e, i) => e.classList.toggle("weg", i >= hKaese)); } if (hMal !== spiel.mal) { hMal = spiel.mal; $("mal").textContent = "×" + hMal; $("mal").classList.toggle("an", hMal > 1); } }
  const neuAn = (e) => { e.classList.remove("an"); void e.offsetWidth; e.classList.add("an"); };
  function schwebe(wort, p) { if (eilig) return; const e = document.createElement("div"); e.className = "ohb-schwebe"; e.innerHTML = `<b>+${zahl(p)}</b> ${wort}`; const k = $("schweben"); k.prepend(e); while (k.children.length > 3) k.lastChild.remove(); setTimeout(() => e.remove(), 1500); }
  // Käse fällt herunter: die Zahl springt kurz neben dem Vorrat auf
  function verlust(n) { if (eilig) return; $("verlust").textContent = "−" + n; neuAn($("verlust")); }
  let ansageUhr = 0; function ansage(t) { if (eilig) return; const e = $("ansage"); e.textContent = t; neuAn(e); clearTimeout(ansageUhr); ansageUhr = setTimeout(() => e.classList.remove("an"), 2300); }
  function anzeigeLeeren() { clearTimeout(ansageUhr); $("ansage").classList.remove("an"); $("ansage").textContent = ""; $("schweben").replaceChildren(); $("verlust").classList.remove("an"); hPunkte = hTempo = -1; hud(); }

  function auf0(s) { Object.assign(T, { s, x: 0, h: 0, v: 20, vx: 0, vh: 0, luft: false, gier: 0, roll: 0, nick: 0, fed: 0, fedV: 0, schub: 0, schutz: 0, kratzt: 0, tot: 0, dreh: 0, schnee: 0, mauer: 0, prall: 0, rand: 0, ruht: 0, russ: 0, kipp: 0, kopf: 0, lava: false, liegt: false, sprung: null, schweb: 0 }); spiel.misch = 1; spiel.dunst = spiel.wolken = 0; mondBogen.k = mondBogen.hub = 0; mondBogen.an = false; kam.tot = null; kam.phi2 = kam.zug = 0; spiel.glut = 0; kam.x = 0; kam.h = 0; kam.auf = 0; spiel.kaese = 12; laden(); rundeStellen(); TR.length = KL.length = 0; FI.length = 0; PA.fill(0); LICHTER.length = 0; }
  // Die Titelfahrt: Der Laster fährt gemächlich vor sich hin, die Kamera umkreist ihn
  function titel() { Object.assign(spiel, { zustand: "titel", runde: 0, welt: 0, tempo: 1, lupe: 0, beben: 0, rot: 0, innen: 0, spannung: false, ruf: 0 }); buehne.dataset.welt = "0"; zeigen("titel"); wahlWurf = Math.random; auf0(30); lawine.an = 1; }
  // Die Fahrt beginnt. Welche Hindernisse kommen und wie ein verlorener Laib rollt, hängt
  // nur an der Saat; Funken, Trümmer und Wolken würfeln für sich.
  let ersteFahrt = true;
  function losfahren() {
    wahlWurf = wuerfel(saat); kaeseWurf = wuerfel(saat ^ 0x5bd1e995); wahl.length = 0; rest = 0; takte = 0; ms0 = 0; damals.c = 4; damals.aus = 0; damals.fehlt = damals.weg = damals.geholt = 0; damals.holt = false;
    const erst = ersteFahrt; ersteFahrt = false; ton.start(); Object.assign(spiel, { zustand: "faehrt", welt: 0, runde: 0, zeit: 0, start: erst ? 0 : 1.2, ruf: erst ? 1.5 : 1.7, punkte: 0, mal: 1, kette: 0, ketteZeit: 0, kaputt: 0, meter: 0, tempo: 1, lupe: 0, blitz: erst ? 0.4 : 1, blitzF: [1, 1, 1], beben: 0.5, innen: 0, rot: 0, spannung: false }); buehne.dataset.welt = "0"; zeigen("faehrt"); auf0(4); kam.phi = 2.7; lawine.an = 1; anzeigeLeeren(); ton.leise(false); ton.musik(0); ton.dumpf(false); ton.spiel("k-horn", 0.6, 1);
  }
  function ergebnis() { if (spiel.zustand !== "aus") return; spiel.zustand = "fertig"; zeigen("fertig"); }
  // Wer die App verlässt, soll danach nicht im Graben liegen: Die Fahrt hält an und geht mit
  // einem Tippen weiter. Im Multiplayer läuft die Zeit für alle, dort nicht.
  function pause() { if (phase !== "spiel" || shell.live || (spiel.zustand !== "faehrt" && spiel.zustand !== "aus")) return; spiel.davor = spiel.zustand; spiel.zustand = "pause"; loslassen(); zeigen("pause"); }
  function weiter() { if (spiel.zustand !== "pause") return; spiel.zustand = spiel.davor || "faehrt"; zeigen("faehrt"); letzte = 0; ton.start(); ton.leise(false); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); ton.leise(true); } else { letzte = 0; if (spiel.zustand !== "pause") ton.leise(false); } });

  // --- Der feste Takt --------------------------------------------------------
  // Alles, was die Fahrt entscheidet, rechnet in Schritten von 16.5 ms – egal, wie oft
  // das Gerät zeichnet. Dieselbe Saat und dieselbe Hand geben so überall dieselbe
  // Fahrt, und die Aufzeichnung (geist.js, alle 33 ms eine Probe) fasst je zwei Takte
  // zusammen. Funken, Trümmer und Kamera laufen im Takt der Bilder (nebenher, kamera).
  const DT = 0.0165;
  const spielTempo = () => (spiel.zustand === "titel" ? 0.62 : spiel.tempo); // im Titelbild gemächlich, sonst mit Zeitlupe
  const steuern = () => (spiel.zustand === "aus" || spiel.zustand === "fertig" ? 0 : spiel.auto || spiel.zustand === "titel" ? selbst(spiel.fahrer ? spiel.fahrer(zielspur()) : undefined) : lenkung());
  function takt(lenk) {
    spiel.echt += DT; if (spiel.lupe > 0) spiel.lupe -= DT; const st = spiel.lupe > 0 ? spiel.lupeT : 1; spiel.tempo += (st - spiel.tempo) * (1 - Math.exp(-DT * (st < spiel.tempo ? 22 : 5))); const dt = DT * spielTempo(); spiel.zeit += dt;
    if (spiel.zustand === "faehrt") spiel.start += DT; spiel.misch = Math.min(1, spiel.misch + dt * 1.5); T.schweb += ((spiel.welt === 4 && !T.tot && !T.luft ? 1 : 0) - T.schweb) * (1 - Math.exp(-dt * 5));
    // Das Ergebnis kommt erst, wenn das Wrack liegt
    if (spiel.zustand === "aus") { spiel.ausUhr += DT; if (T.ruht) spiel.ruhUhr += DT; if (spiel.ruhUhr > 1.2 || spiel.ausUhr > 5) ergebnis(); }
    spiel.beben = Math.max(0, spiel.beben - DT * (spiel.beben > 0.8 ? 1.9 : 1.35)); spiel.blitz = Math.max(0, spiel.blitz - DT * (spiel.blitz > 0.9 ? 2.6 : 3.4)); spiel.rot = Math.max(0, spiel.rot - DT * 2.6); spiel.innen = spiel.welt === 0 ? sm(TUNNEL.von - 3, TUNNEL.von + 8, T.s) : spiel.bruch >= 0 ? Math.exp(-spiel.bruch * 5) * (spiel.welt === 1 ? 1 : 0) : 0;
    if (spiel.ketteZeit > 0 && spiel.zustand === "faehrt") { spiel.ketteZeit -= dt; if (spiel.ketteZeit <= 0) { spiel.kette = 0; spiel.mal = 1; hud(); } }
    if (spiel.zustand !== "laden" && spiel.zustand !== "fertig" || T.tot) fahren(dt, lenk);
    if (spiel.zustand === "titel" && T.s > 104) { auf0(24); spiel.blitz = 0.9; spiel.blitzF = [1, 1, 1]; }
    laibeRollen(dt); if (spiel.zustand === "faehrt") spiel.punkte += T.v * dt * 0.05;
  }
  function nebenher(dt) { fahrspur(dt); bewegen(dt); }
  // Ein Bild liegt meist zwischen zwei Takten: Gezeichnet wird, wo der Laster in diesem
  // Augenblick ist. Danach steht alles wieder genau, wo es war (zurueck).
  const davor = {}; let rest = 0;
  function voraus(r) {
    const dt = r * spielTempo(), w = spiel.welt; Object.assign(davor, { s: T.s, x: T.x, h: T.h, rad: T.rad, kipp: T.kipp, kopf: T.kopf, zeit: spiel.zeit, echt: spiel.echt, start: spiel.start });
    spiel.zeit += dt; spiel.echt += r; if (spiel.zustand === "faehrt") spiel.start += r; for (const k of KL) { k.s0 = k.s; k.x0 = k.x; k.h0 = k.h; k.s += k.vs * dt; k.x += k.vx * dt; if (k.vh) k.h += k.vh * dt; }
    if (spiel.zustand === "fertig" && !T.tot) return; if (T.tot && T.ruht) { if (w === 4) { T.kipp += T.kippV * dt; T.kopf += T.kopfV * dt; } return; }
    T.s = Math.min(LANG - 6, T.s + T.v * dt); T.x += T.vx * dt; T.rad += (T.v * dt) / 0.43;
    if (T.tot) { T.h += T.vh * dt; if (T.boden0 !== null) T.h = Math.max(T.h, T.boden0); T.kipp += T.kippV * dt; T.kopf += T.kopfV * dt; return; }
    const ax = Math.abs(T.x), ho = rampenHoehe(T.s, T.x)[0]; if (ax > 4.62 && ax > Math.abs(davor.x) && (T.luft || kante(w, T.s, Math.sign(T.x)) === "fest")) T.x = Math.sign(T.x) * Math.max(4.62, Math.abs(davor.x));
    if (T.luft) { T.h += T.vh * dt - 0.5 * T.g * dt * dt; if (T.h < ho && !inLuecke(w, T.s)) T.h = ho; } else if (ho >= T.h - 0.05) T.h = ho;
  }
  function zurueck() { T.s = davor.s; T.x = davor.x; T.h = davor.h; T.rad = davor.rad; T.kipp = davor.kipp; T.kopf = davor.kopf; spiel.zeit = davor.zeit; spiel.echt = davor.echt; spiel.start = davor.start; for (const k of KL) { k.s = k.s0; k.x = k.x0; k.h = k.h0; } }
  function anzeige() {
    const p = punkteJetzt(); if (p !== hPunkte && phase !== "bereit") { hPunkte = p; shell.setCount(p); }
    const kmh = Math.round(T.v * 4.05); if (kmh !== hTempo) { hTempo = kmh; $("tempo").textContent = kmh; }
    if (spiel.ruf && spiel.zustand === "faehrt" && spiel.start >= spiel.ruf) { spiel.ruf = 0; ansage("Bremse kaputt!"); }
  }
  // Beim Zuschauen steht da, was der andere hatte – nicht, was der Nachbau zählt
  const punkteJetzt = () => (phase === "zuschauen" && zuschauer?.lauf ? Math.round(zuschauer.lauf.wert(Math.min(zuschauer.zeit(), zuschauer.lauf.dauer))) : Math.round(spiel.punkte));
  function malen(dt) { voraus(rest); kamera(dt); uhrAn(); zeichnen(); uhrAus(); zurueck(); ton.takt(); anzeige(); }

  // --- Aufzeichnung ----------------------------------------------------------
  // Eine Probe je zwei Takte. c: die beiden Lenkungen (0 bis 8), dazu 9 × wie die
  // Fahrt zu Ende ging, dazu 36 × die Laibe auf der Brücke. WARTET: noch nicht los.
  const ENDEN = ["", "kipp", "sturz", "loch"], WARTET = 36 * 13, PROBE = 33; let takte = 0, ms0 = 0; // ms0: so spät ging es los (nur im Multiplayer, wenn die Bilder noch luden)
  const ms = () => ms0 + takte * DT * 1000, spur = { a: 0, b: 0, c: 4 };
  function spurSetzen(hand) { spur.a = Math.round((spiel.runde * RUNDE + T.s) * 10); spur.b = Math.round(T.x * 100); spur.c = hand + 9 * (T.tot ? Math.max(1, ENDEN.indexOf(T.sturz)) : 0) + 36 * spiel.kaese; }
  let hand = 0;
  // Ein Takt der eigenen Fahrt
  function eigenerTakt() {
    const l = steuern(), zwei = takte % 2; hand = zwei ? hand + 3 * (l + 1) : l + 1; takt(l); takte++;
    if (zwei) { spurSetzen(hand); gegner?.takt(Math.round(spiel.punkte), spur); }
    if (spiel.zustand === "fertig") finish();
  }

  // --- Zuschauen -------------------------------------------------------------
  // damals: was die Aufzeichnung für die zwei Takte sagt, die gerade laufen
  const damals = { c: 4, aus: 0, kaese: 12, fehlt: 0, weg: 0, holt: false, geholt: 0 }; let gesehen = 0, warteAuf = "";
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return; if (!bereit) { warteAuf = "zuschauen"; return; }
    startRun(); losfahren(); phase = "zuschauen"; gesehen = 0; shell.setPhase("play"); zuschauer.los();
  }
  function zuschauenTakt(dt) {
    const lauf = zuschauer?.lauf; if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), schluss = performance.now() + 15; let n = 0; const fern = t - ms() > 700; eilig = fern; // weit hinten: lautlos aufholen
    while (spiel.zustand !== "fertig" && ms() + DT * 1000 <= t + 1e-6 && (n < 8 || (fern && performance.now() < schluss))) {
      const zwei = takte % 2, bis = Math.min((Math.floor(takte / 2) + 1) * PROBE, lauf.dauer);
      if (!zwei) { const o = lauf.ort(bis), c = o ? Math.max(0, Math.round(o.c) || 0) : 4; damals.wartet = c >= WARTET; damals.c = c % 9; damals.aus = damals.wartet ? 0 : Math.floor(c / 9) % 4; damals.kaese = Math.floor(c / 36); }
      if (damals.wartet) { takte++; continue; }
      takt((zwei ? Math.floor(damals.c / 3) : damals.c % 3) - 1); takte++; n++;
      if (fern) { if (n % 4 === 0) nebenher(4 * DT * spielTempo()); }
      if (zwei) { richten(lauf.ort(bis)); if (damals.aus && spiel.zustand === "faehrt") ende(ENDEN[damals.aus], Math.sign(T.x) || 1); }
    }
    eilig = false; rest = kl((t - ms()) / 1000, 0, DT);
    // Nach dem Ende brennt das Wrack weiter, wie im Spiel hinter der Tafel
    if (spiel.zustand === "fertig" || (T.tot && lauf.fertig?.(zuschauer.zeit()))) { rest = 0; if (T.tot) takt(0); }
    const vor = kl((t - gesehen) / 1000, 0, 0.05), sim = spiel.zustand === "fertig" ? dt : vor; gesehen = t; if (!fern) nebenher(sim * spielTempo());
    malen(sim); zuschauer.weiter();
  }
  // Zurück auf die Spur von damals. Dieselbe Saat und dieselbe Hand geben dieselbe Fahrt;
  // daneben liegt der Nachbau nur, wo die Hand dünner aufgezeichnet ist (Multiplayer).
  function richten(o) {
    if (!o || T.tot || spiel.zustand !== "faehrt") return; const ds = o.a / 10 - (spiel.runde * RUNDE + T.s), dx = o.b / 100 - T.x, live = Boolean(zuschauer.live);
    // In der Datenbank stehen a und b oft nur alle halbe Sekunde, dazwischen liegt eine Gerade: Daneben heisst dort, länger daneben.
    const weit = Math.abs(ds) > (live ? 0.4 : 3) || Math.abs(dx) > (live ? 0.12 : 0.8); damals.weg = weit ? damals.weg + PROBE / 1000 : 0;
    if (weit && (live || damals.weg > 0.7)) { damals.holt = true; damals.geholt++; } else if (Math.abs(ds) < 0.2 && Math.abs(dx) < 0.08) damals.holt = false;
    if (damals.holt && Math.abs(ds) < 400) { T.s = Math.max(0, T.s + (Math.abs(ds) > 25 ? ds : ds * 0.14)); T.x += dx * 0.22; }
    // Die Laibe: Bleibt die Zahl länger daneben, gilt die von damals
    if (damals.kaese > 12 || damals.kaese === spiel.kaese) { damals.fehlt = 0; return; } damals.fehlt += PROBE / 1000; if (damals.fehlt < 0.6) return; damals.fehlt = 0;
    if (spiel.kaese > damals.kaese) kaeseWeg(spiel.kaese - damals.kaese); else { while (spiel.kaese < damals.kaese) laibDazu(); hud(); }
  }

  // --- Ablauf ----------------------------------------------------------------
  let frame = 0, letzte = 0, nachBis = 0, grafikWeg = false;
  const stopLoop = () => { cancelAnimationFrame(frame); frame = 0; letzte = 0; };
  function bildlauf(jetzt) {
    frame = requestAnimationFrame(bildlauf); if (!bereit) return; const echt = letzte ? jetzt - letzte : 16; letzte = jetzt; if (spiel.zustand === "pause") return; gueteMessen(echt);
    const dt = Math.min(0.05, Math.max(0, echt / 1000));
    if (phase === "zuschauen") { zuschauenTakt(dt); return; }
    rest += dt; while (rest >= DT) { rest -= DT; if (phase === "spiel") eigenerTakt(); else takt(steuern()); }
    nebenher(dt * spielTempo()); malen(dt); if (phase === "ende" && jetzt > nachBis) stopLoop(); // hinter der Tafel brennt das Wrack noch eine Weile
  }

  // Die Runde beginnt mit dem ersten Tipp – oder im Multiplayer zum gemeinsamen Start
  // (game-shell.js, live.los). Sind die Bilder dann noch nicht da, sobald sie es sind.
  function losGehts() {
    if (phase === "laden" && shell.live) { phase = "wartet"; shell.setPhase("play"); gegner?.los(); warten(); return; } if (phase !== "bereit" && phase !== "wartet") return;
    const spaet = phase === "wartet"; phase = "spiel"; losfahren(); if (spaet) ms0 = Math.ceil((gegner?.zeit?.() || 0) / PROBE) * PROBE; else { shell.setPhase("play"); gegner?.los(); } kids()?.vibrate?.(8); if (!frame) frame = requestAnimationFrame(bildlauf);
  }
  function warten() { if (phase !== "wartet") return; if (bereit) { losGehts(); return; } spur.a = spur.b = 0; spur.c = WARTET; gegner?.takt(0, spur); setTimeout(warten, 30); }

  function startRun() {
    stopLoop(); shell.closeOverlay(); if (grafikWeg) { location.reload(); return; }
    zufall.neu(); saat = frage.has("saat") ? +frage.get("saat") || 0 : Math.floor(zufall.zahl() * 4294967296);
    phase = bereit ? "bereit" : "laden"; shell.setPhase("intro"); loslassen(); eilig = false; rest = 0; ton.leise(false);
    shell.setCount(0); gegner?.runde(); shell.clear(); shell.play.append(platz);
    if (!bereit) return; groesse(); titel(); anzeigeLeeren(); frame = requestAnimationFrame(bildlauf);
  }

  function zaehleHoch(ziel) {
    const e = host.querySelector(".cm-result-score"); if (!e) return; if (kids()?.prefersReducedMotion?.() || ziel <= 1) { e.textContent = String(ziel); return; }
    const start = performance.now(); e.textContent = "0"; const lauf = (now) => { if (!e.isConnected) return; const k = kl((now - start) / 900); e.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) requestAnimationFrame(lauf); }; requestAnimationFrame(lauf);
  }
  const WARUM = { kipp: "Kein Käse mehr auf der Ladefläche", sturz: "Über die Kante gestürzt", loch: "In die Lava gefallen" };
  function finish() {
    if (phase !== "spiel" && phase !== "wartet") return; const punkte = Math.round(spiel.punkte), gefahren = phase === "spiel"; phase = "ende"; loslassen();
    if (gefahren && spiel.zustand !== "fertig") { spiel.zustand = "fertig"; zeigen("fertig"); } // die Zeit ist um (Multiplayer), oder die Grafik ist weg
    ton.ende(); nachBis = performance.now() + 20000; const geist = gegner?.ende(gefahren ? punkte : 0) || null;
    store.update((alt) => ({ runs: (Number(alt.runs) || 0) + 1, scores: [...(alt.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({ label: "Deine Punkte", points: gefahren ? punkte : 0, detail: [T.tot ? WARUM[T.sturz] : "", `${zahl(gefahren ? spiel.meter : 0)} m gefahren`, `${spiel.kaputt} kaputt gemacht`].filter(Boolean).join(" · "), geist }); zaehleHoch(gefahren ? punkte : 0);
  }

  shell = shellApi.mount({
    host, title: "Ohne Bremsen", area: "geschwindigkeit", accent: "#C4452F", accentDark: "#7c2417", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "noBrakes", fassung: "o2", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "noBrakes", host, art: "tempo", fassung: "o2", zufall, uhr: ms }) || null;
  startRun();
  zuschauer?.laden?.then((da) => { if (da) zuschauenStarten(); });

  new ResizeObserver(() => { if (bereit) groesse(); }).observe(buehne);
  addEventListener("pagehide", () => { stopLoop(); ton.leise(true); });
  addEventListener("pageshow", (e) => { if (e.persisted && !frame) { ton.leise(false); frame = requestAnimationFrame(bildlauf); } });
  // Die Grafikkarte gibt auf (meist, weil die App lange im Hintergrund war): Eine laufende
  // Fahrt zählt mit dem, was sie bis dahin hat; danach kommt die Seite frisch.
  flaeche.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); grafikWeg = true; stopLoop(); if (phase === "spiel") { finish(); return; } if (phase === "ende" || shell.live) return;
    let vorhin = 0; try { vorhin = +sessionStorage.getItem("ohneBremsen.neu") || 0; sessionStorage.setItem("ohneBremsen.neu", String(Date.now())); } catch { /* privat */ }
    if (Date.now() - vorhin > 60000) { const neu = () => { if (!document.hidden) location.reload(); }; neu(); document.addEventListener("visibilitychange", neu); } else { bereit = false; phase = "laden"; zeigen("laden"); $("laden").textContent = "Die Grafik ist ausgestiegen – bitte die Seite neu öffnen."; }
  });

  (async () => {
    ton.laden();
    await Promise.all([ladeSchichten(), ladeModelle(), ladeTextur("laster", "laster", { klein: 0.5 }), ...[1, 2, 3, 4, 5].map((n) => ladeTextur("h" + (n - 1), "himmel" + n, { um: true, spiegel: true, klein: 0.75, fein: true })),
      ladeTextur("h1r", "himmel2r", { um: true, spiegel: true, klein: 0.75, fein: true }), ...["feuer", "turm", "stern", "rauch", "ausbruch", "planet", "feuerwerk"].map((n) => ladeTextur(n, "fx-" + n, { stufen: false, klein: 0.75, fein: true })), ladeTextur("rest", "fx-rest", { stufen: false }), ladeTextur("lawine", "fx-lawine", { stufen: false, klein: 0.75 })]);
    $("laden").textContent = "Berge auftürmen …"; await new Promise((r) => setTimeout(r, 20));
    dingeBauen(); weltBauen(); { const N = new Netz(); fahrbahn(N, 0, TUNNEL.von, TUNNEL.bis); tunnelBoden = N.fertig(); } for (const k in PROG) fertig(PROG[k]);
    groesse(true); titel(); takt(0); malen(DT); bereit = true; if (warteAuf) { warteAuf = ""; phase = "bereit"; zuschauenStarten(); } else if (phase === "laden") { phase = "bereit"; frame = requestAnimationFrame(bildlauf); }
  })().catch((e) => { console.error(e); $("laden").textContent = "Das Laden hat nicht geklappt – bitte die Seite neu öffnen."; });

  // Die Hindernisse der ersten beiden Runden als Text: für die Prüfung «dieselbe Strecke»
  function kursText(runden = 2) {
    const wurf = wahlWurf, alt = [...wahl], runde = spiel.runde; wahlWurf = wuerfel(saat); wahl.length = 0; const aus = [];
    for (let i = 0; i < runden; i++) { spiel.runde = i; aus.push(streckeWaehlen().map(([s, x, typ, von]) => `${typ}${s}/${x}${von === undefined ? "" : "<" + von}`).join(" ")); }
    wahlWurf = wurf; wahl.length = 0; wahl.push(...alt); spiel.runde = runde; return aus.join(" | ");
  }
  // Für die Prüfskripte und die Vorführung
  window.LernappOhneBremsen = {
    T, spiel, kam, bild, guete, damals, losGehts, kursText, pause, weiter, ton,
    get phase() { return phase; }, get bereit() { return bereit; }, get punkte() { return Math.round(spiel.punkte); }, get ms() { return ms(); }, get saat() { return saat; }, get laeuft() { return Boolean(frame); },
    halte: (s) => zufall.halte?.(s), autopilot(an = true, fahrer = null) { spiel.auto = Boolean(an); spiel.fahrer = fahrer; },
    // Scharf bleiben, auch wenn der Rechner langsam zeichnet (Bilder für die Startseite)
    scharf(stufe = 1.8) { guete.fest = true; guete.stufe = stufe; groesse(true); },
    // Die Fahrt vorspulen, ohne zu zeichnen: so viele Sekunden, höchstens bis zum Ende
    vor(sekunden) { eilig = true; for (let i = 0; i < sekunden / DT && phase === "spiel" && spiel.zustand !== "pause"; i++) { eigenerTakt(); if (i % 2) nebenher(2 * DT * spielTempo()); } eilig = false; anzeige(); },
  };
  if (pruefen) { spiel.auto = frage.has("auto"); window.OhneBremsen = Object.assign(Object.create(window.LernappOhneBremsen), { HI: () => HI, takt, KL, TR, FI, DINGE, zeichnen, rundeStellen, groesse, gueteMessen, SPRUENGE, STIMMUNG, BAHN, LOECHER, STRECKE, wahl, streckeWaehlen, mondBogen, SX: () => SX, boden, kante, ende, selbst, ort, zug: kurvenzug, los: losfahren, RUNDE,
    schrittWelt() { takt(steuern()); nebenher(DT * spielTempo()); kamera(DT); }, bild1(dt, mal = true) { rest += dt; while (rest >= DT) { rest -= DT; takt(steuern()); } nebenher(dt * spielTempo()); if (mal) malen(dt); else { voraus(rest); kamera(dt); zurueck(); } },
    setzen(s, w) { T.s = s; if (w !== undefined) { spiel.welt = w; buehne.dataset.welt = String(w); } }, halt() { stopLoop(); spiel.zustand = "titel"; }, neueSaat(s) { saat = s; } }); }
})();
