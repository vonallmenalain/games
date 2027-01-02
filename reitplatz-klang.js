/* =====================================================================
   Reitplatzferien – Stimme, Musik und Klänge

   Die Stimme redet immer ganze Sätze und nie zwei auf einmal: Was neu
   kommt, wartet, bis der laufende Satz fertig ist. Nur was auf einen Tipp
   antwortet (SOFORT), löst ihn ab. Solange sie redet, treten Musik und
   Klänge zurück. Die Sätze stehen in scripts/reitplatz-stimme.mjs.
   ===================================================================== */

(function () {
  "use strict";

  const R = (window.Reitplatz = window.Reitplatz || {});
  const kids = () => window.LernappKids;
  const kontext = () => kids()?.audioKontext?.() || null;
  const ausgang = () => kids()?.ausgang?.() || null;

  /* ---- Dateien ---- */
  const puffer = new Map();
  const bereit = new Map();
  function laden(datei) {
    if (puffer.has(datei)) return puffer.get(datei);
    const c = kontext();
    if (!c) return Promise.resolve(null);
    const p = fetch(`${R.ORDNER}${datei}.mp3${R.STAND}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => { c.decodeAudioData(roh, ok, nein); }))
      .then((b) => { bereit.set(datei, b); return b; })
      .catch(() => { puffer.delete(datei); return null; });
    puffer.set(datei, p);
    return p;
  }

  /* ---- Die Stimme ---- */
  const SOFORT = /^(da|wahl|wer|will|tel|preis|zu|fessel-2|ball-2|graben-2)(-|$)/;
  const FRIST = 14000; // so lange darf ein Satz warten, bis er überholt ist
  let schlange = [];
  let jetzt = null; // { id, quelle }
  let lauf = 0;
  R.gesagt = [];
  R.zuletztGesagt = 0;
  function abbrechen() {
    lauf += 1;
    const j = jetzt; jetzt = null;
    if (j?.regler) { try { const c = j.regler.context; j.regler.gain.setTargetAtTime(0.0001, c.currentTime, 0.03); j.quelle.stop(c.currentTime + 0.15); } catch { /* schon still */ } }
  }
  R.schweig = () => { schlange = []; abbrechen(); leiser(false); };
  R.redet = () => Boolean(jetzt) || schlange.length > 0;
  R.sprich = (...ids) => {
    const da = ids.filter(Boolean);
    if (!da.length) return;
    const t = performance.now();
    R.zuletztGesagt = t;
    if (SOFORT.test(da[0])) { schlange = []; abbrechen(); }
    for (const id of da) if (!schlange.some((s) => s.id === id) && jetzt?.id !== id) schlange.push({ id, t });
    if (schlange.length > 4) schlange.splice(0, schlange.length - 4);
    for (const s of schlange) laden(`s-${s.id}`);
    if (!jetzt) naechster();
  };
  async function naechster() {
    const meine = ++lauf;
    let s = schlange.shift();
    while (s && performance.now() - s.t > FRIST) s = schlange.shift();
    if (!s) { jetzt = null; leiser(false); return; }
    jetzt = { id: s.id };
    R.gesagt.push(s.id);
    if (R.gesagt.length > 300) R.gesagt.shift();
    const b = await laden(`s-${s.id}`);
    if (meine !== lauf) return;
    const c = kontext(); const aus = ausgang();
    if (!b || !c || !aus || c.state !== "running") { jetzt = null; window.setTimeout(() => { if (meine === lauf) naechster(); }, 60); return; }
    leiser(true);
    const q = c.createBufferSource(); const g = c.createGain();
    g.gain.value = 0.86 / Math.max(0.6, spitze(b)); q.buffer = b;
    q.connect(g).connect(aus);
    jetzt.quelle = q; jetzt.regler = g;
    q.onended = () => { if (meine !== lauf) return; jetzt = null; window.setTimeout(() => { if (meine === lauf) naechster(); }, 180); };
    q.start();
  }
  const spitzen = new WeakMap();
  function spitze(b) {
    if (!spitzen.has(b)) { let m = 0; const d = b.getChannelData(0); for (let i = 0; i < d.length; i += 3) { const a = Math.abs(d[i]); if (a > m) m = a; } spitzen.set(b, m); }
    return spitzen.get(b);
  }

  /* ---- Musik im Kreis: das Ende blendet in den Anfang ---- */
  const LAUT = { hof: 0.30, wunder: 0.30, finster: 0.34, rennen: 0.26, fest: 0.24, schlaf: 0.16 };
  let musik = null, effekte = null;
  function leiser(ja) {
    try { if (musik?.regler) musik.regler.gain.setTargetAtTime(musik.laut * (ja ? 0.32 : 1), musik.regler.context.currentTime, ja ? 0.12 : 0.4); } catch { /* egal */ }
    try { if (effekte) effekte.gain.setTargetAtTime(ja ? 0.5 : 1, effekte.context.currentTime, ja ? 0.08 : 0.25); } catch { /* egal */ }
  }
  R.musikAus = () => {
    const m = musik; musik = null;
    if (!m) return;
    window.clearTimeout(m.uhr);
    if (!m.regler) return;
    try { m.regler.gain.setTargetAtTime(0.0001, m.regler.context.currentTime, 0.35); } catch { /* egal */ }
    window.setTimeout(() => { m.quellen.forEach((q) => { try { q.stop(); } catch { /* aus */ } }); try { m.regler.disconnect(); } catch { /* weg */ } }, 1600);
  };
  R.musik = async (name) => {
    R.musikName = name;
    if (musik?.name === name) return;
    R.musikAus();
    const m = { name, regler: null, quellen: [], uhr: 0, laut: LAUT[name] || 0.26 };
    musik = m;
    const b = await laden(`musik-${name === "schlaf" ? "wunder" : name}`);
    const c = kontext(); const aus = ausgang();
    if (musik !== m) return;
    if (!b || !c || !aus) { musik = null; return; }
    m.regler = c.createGain(); m.regler.gain.value = 0.0001; m.regler.connect(aus);
    m.regler.gain.setTargetAtTime(m.laut * (R.redet() ? 0.32 : 1), c.currentTime, 0.7);
    const BLENDE = 1.2;
    const runde = (wann) => {
      if (musik !== m) return;
      const q = c.createBufferSource(); const g = c.createGain();
      q.buffer = b;
      g.gain.setValueAtTime(0.0001, wann); g.gain.linearRampToValueAtTime(1, wann + BLENDE);
      g.gain.setValueAtTime(1, wann + b.duration - BLENDE); g.gain.linearRampToValueAtTime(0.0001, wann + b.duration);
      q.connect(g).connect(m.regler); q.start(wann);
      m.quellen = [...m.quellen.slice(-1), q];
      const n = wann + b.duration - BLENDE;
      m.uhr = window.setTimeout(() => runde(n), Math.max(100, (n - c.currentTime - 1) * 1000));
    };
    runde(c.currentTime + 0.05);
  };

  /* ---- Klänge aus Tönen und Rauschen ---- */
  let rauschen = null;
  function ton(c, a, f, t, dauer, laut = 0.12, art = "sine", nach = null, an = 0.012) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = art; o.frequency.setValueAtTime(f, t);
    if (nach) o.frequency.exponentialRampToValueAtTime(nach, t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, laut), t + an); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    o.connect(g).connect(a); o.start(t); o.stop(t + dauer + 0.05);
  }
  function wind(c, a, t, dauer, von, bis, laut = 0.3, guete = 1, an = 0.25) {
    if (!rauschen || rauschen.sampleRate !== c.sampleRate) { rauschen = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1; }
    const q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    q.buffer = rauschen; q.loop = true; f.type = "bandpass"; f.Q.value = guete;
    f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(bis, t + dauer);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(laut, t + dauer * an); g.gain.linearRampToValueAtTime(0.0001, t + dauer);
    q.connect(f).connect(g).connect(a); q.start(t, Math.random()); q.stop(t + dauer + 0.05);
  }
  const glocke = (c, a, f, t, d = 0.9, l = 0.09) => { ton(c, a, f, t, d, l, "sine", null, 0.004); ton(c, a, f * 2.76, t, d * 0.5, l * 0.35, "sine", null, 0.004); ton(c, a, f * 5.4, t, d * 0.22, l * 0.16, "sine", null, 0.004); };
  const lauf_ = (c, a, t, l, s, d, v, art) => l.forEach((f, i) => ton(c, a, f, t + i * s, d, v, art));
  function probe(c, a, datei, t, laut = 1) {
    const b = bereit.get(datei);
    if (!b) { laden(datei); return false; }
    const q = c.createBufferSource(), g = c.createGain(); g.gain.value = laut; q.buffer = b; q.connect(g).connect(a); q.start(t); return true;
  }
  const LEITER = [523, 587, 659, 784, 880, 1046, 1175, 1319, 1568];
  let stufe = 0, stufeZeit = 0;
  const K = {
    tipp: (c, a, t) => ton(c, a, 740, t, 0.09, 0.1),
    glitzer: (c, a, t) => { stufe = t - stufeZeit < 0.9 ? Math.min(stufe + 1, LEITER.length - 1) : 0; stufeZeit = t; glocke(c, a, LEITER[stufe] * 1.5, t, 0.35, 0.06); },
    ton: (c, a, t, o) => { const f = LEITER[(o.hoehe || 0) % LEITER.length]; glocke(c, a, f, t, 1.1, 0.13); },
    sprung: (c, a, t) => { ton(c, a, 330, t, 0.22, 0.09, "triangle", 720); wind(c, a, t, 0.2, 500, 1500, 0.10); },
    huf: (c, a, t) => { const f = 150 + Math.random() * 50; ton(c, a, f, t, 0.07, 0.30, "sine", f * 0.5, 0.003); wind(c, a, t, 0.05, 1500, 700, 0.12, 1.5, 0.05); },
    fluegel: (c, a, t) => { wind(c, a, t, 0.3, 260, 900, 0.30, 0.9); wind(c, a, t + 0.14, 0.24, 700, 240, 0.18, 0.9); },
    klapp: (c, a, t) => { wind(c, a, t, 0.09, 900, 2600, 0.35, 0.9, 0.1); ton(c, a, 240, t + 0.06, 0.07, 0.08, "triangle", 150); },
    seite: (c, a, t) => { wind(c, a, t, 0.45, 600, 2400, 0.36, 0.8); wind(c, a, t + 0.38, 0.12, 1200, 400, 0.3, 0.8, 0.05); },
    strudel: (c, a, t) => { wind(c, a, t, 1.6, 300, 1200, 0.4, 1.4); [500, 700, 620, 860].forEach((f, i) => ton(c, a, f, t + 0.2 * i, 0.16, 0.05, "sine", f * 1.7)); },
    stumpf: (c, a, t) => ton(c, a, 230, t, 0.18, 0.13, "triangle", 160),
    treffer: (c, a, t) => { ton(c, a, 660, t, 0.12, 0.10, "triangle", 990); wind(c, a, t, 0.14, 1800, 3600, 0.16); },
    puff: (c, a, t) => { wind(c, a, t, 0.3, 900, 260, 0.45, 0.7, 0.05); lauf_(c, a, t + 0.05, [784, 1046, 1319], 0.06, 0.3, 0.07); },
    wandel: (c, a, t) => { lauf_(c, a, t, [523, 659, 784, 1046, 1319, 1568], 0.055, 0.5, 0.07); wind(c, a, t, 0.7, 1200, 5200, 0.12); },
    schwert: (c, a, t) => { wind(c, a, t, 0.24, 900, 4200, 0.4, 1.6); wind(c, a, t + 0.16, 0.6, 420, 90, 0.6, 0.7, 0.08); glocke(c, a, 1480, t, 0.6, 0.05); },
    fall: (c, a, t) => ton(c, a, 740, t, 0.55, 0.11, "sine", 150),
    wurf: (c, a, t) => { wind(c, a, t, 0.32, 700, 2600, 0.3, 2.4); ton(c, a, 880, t, 0.2, 0.05, "sine", 1320); },
    baum: (c, a, t) => { [0, 0.12, 0.21, 0.3].forEach((d) => wind(c, a, t + d, 0.06, 1500, 700, 0.4, 2, 0.05)); wind(c, a, t + 0.4, 0.7, 500, 1600, 0.3); },
    bumm: (c, a, t) => { ton(c, a, 120, t, 0.5, 0.42, "sine", 42, 0.005); wind(c, a, t, 0.4, 320, 70, 0.5, 0.6, 0.04); },
    ab: (c, a, t) => ton(c, a, 520, t, 0.16, 0.10, "triangle", 330),
    auf: (c, a, t) => ton(c, a, 390, t, 0.2, 0.10, "triangle", 780),
    pfiff: (c, a, t) => { ton(c, a, 1500, t, 0.16, 0.06, "sine", 2100); ton(c, a, 1700, t + 0.2, 0.3, 0.06, "sine", 1250); },
    spirale: (c, a, t) => [0, 1, 2, 3, 4].forEach((i) => ton(c, a, 440 * 1.19 ** i, t + i * 0.07, 0.2, 0.07, "sine", 440 * 1.19 ** i * 1.5)),
    klatsch: (c, a, t) => { wind(c, a, t, 0.14, 1200, 300, 0.5, 0.8, 0.05); ton(c, a, 300, t, 0.2, 0.12, "sine", 520); },
    rempler: (c, a, t) => { ton(c, a, 260, t, 0.22, 0.2, "triangle", 120); wind(c, a, t, 0.12, 800, 300, 0.3, 0.8, 0.05); },
    jahr: (c, a, t) => { lauf_(c, a, t, [392, 494, 587, 740, 880, 1175], 0.12, 0.9, 0.06); wind(c, a, t, 1.8, 400, 3200, 0.16); },
    juhu: (c, a, t) => lauf_(c, a, t, [659, 880, 1108], 0.08, 0.3, 0.09),
    funkeln: (c, a, t) => [1568, 2093, 1760, 2349].forEach((f, i) => glocke(c, a, f, t + i * 0.09, 0.6, 0.04)),
    schatz: (c, a, t) => { [784, 988, 1175, 1568].forEach((f, i) => glocke(c, a, f, t + i * 0.08, 0.7, 0.09)); },
    kauf: (c, a, t) => { glocke(c, a, 988, t, 0.25, 0.1); glocke(c, a, 1319, t + 0.1, 0.6, 0.1); },
    kleid: (c, a, t) => { wind(c, a, t, 0.25, 1500, 4200, 0.14); lauf_(c, a, t + 0.05, [784, 1175], 0.08, 0.3, 0.06); },
    glocke: (c, a, t) => { for (let i = 0; i < 4; i += 1) glocke(c, a, i % 2 ? 1568 : 1319, t + i * 0.15, 0.7, 0.12); },
    klau: (c, a, t) => lauf_(c, a, t, [880, 698, 587, 440], 0.09, 0.22, 0.09, "triangle"),
    ball: (c, a, t) => { ton(c, a, 200, t, 0.7, 0.16, "sine", 620); ton(c, a, 206, t + 0.02, 0.7, 0.10, "sine", 640); },
    platz: (c, a, t) => { wind(c, a, t, 0.1, 2600, 700, 0.6, 0.7, 0.04); ton(c, a, 900, t, 0.1, 0.16, "sine", 260, 0.003); [1319, 1568, 2093].forEach((f, i) => glocke(c, a, f, t + 0.06 + i * 0.06, 0.5, 0.06)); },
    gong: (c, a, t) => glocke(c, a, 392, t, 1.3, 0.13),
    sieg: (c, a, t) => { [523, 659, 784, 1046].forEach((f, i) => { ton(c, a, f, t + i * 0.11, 0.4, 0.09, "triangle"); glocke(c, a, f * 2, t + i * 0.11, 0.5, 0.03); }); },
    fanfare: (c, a, t) => { [[523, 0], [523, 0.16], [523, 0.3], [659, 0.44], [784, 0.66], [659, 0.86], [784, 1], [1046, 1.16]].forEach(([f, d]) => { ton(c, a, f, t + d, d > 1.1 ? 1.1 : 0.26, 0.07, "sawtooth"); ton(c, a, f / 2, t + d, d > 1.1 ? 1.1 : 0.26, 0.09, "triangle"); }); },
    feuer: (c, a, t) => { ton(c, a, 300, t, 0.3, 0.05, "sine", 1100); wind(c, a, t + 0.28, 0.6, 2600, 500, 0.4, 0.6, 0.04); },
    stein: (c, a, t) => { glocke(c, a, 1760 + Math.random() * 300, t, 0.25, 0.07); wind(c, a, t, 0.05, 2600, 1200, 0.25, 1.5, 0.05); },
    zaehl: (c, a, t) => ton(c, a, 523, t, 0.3, 0.16, "triangle"),
    los: (c, a, t) => { ton(c, a, 1046, t, 0.7, 0.16, "triangle"); ton(c, a, 1319, t, 0.7, 0.08, "triangle"); },
    runde: (c, a, t) => { glocke(c, a, 1046, t, 0.5, 0.1); glocke(c, a, 1319, t + 0.1, 0.7, 0.1); },
    schluerf: (c, a, t) => [0, 0.45, 0.9, 1.35].forEach((d) => { wind(c, a, t + d, 0.3, 500, 1400, 0.24, 2.4); ton(c, a, 420, t + d + 0.2, 0.09, 0.05, "sine", 760); }),
    verwandlung: (c, a, t) => { lauf_(c, a, t, [392, 494, 587, 784, 988, 1175, 1568, 1976], 0.07, 1.1, 0.07); [784, 988, 1175, 1568].forEach((f) => glocke(c, a, f, t + 0.65, 1.8, 0.05)); wind(c, a, t, 1.6, 700, 6000, 0.2); },
    knurr: (c, a, t) => { ton(c, a, 96, t, 0.55, 0.26, "sawtooth", 58, 0.04); ton(c, a, 101, t, 0.5, 0.18, "sawtooth", 62, 0.05); wind(c, a, t, 0.5, 240, 120, 0.4, 1.2, 0.2); },
    stampf: (c, a, t) => { ton(c, a, 74, t, 0.2, 0.34, "sine", 40, 0.004); wind(c, a, t, 0.1, 200, 80, 0.3, 0.8, 0.05); },
    lach: (c, a, t) => [0, 0.14, 0.28, 0.42, 0.58].forEach((d, i) => { ton(c, a, 250 - i * 16, t + d, 0.12, 0.13, "sawtooth", 170 - i * 12, 0.01); ton(c, a, 128 - i * 8, t + d, 0.12, 0.12, "triangle", 90, 0.01); }),
    magieweg: (c, a, t) => { lauf_(c, a, t, [1568, 1319, 1046, 880, 698, 523, 392, 262], 0.07, 0.4, 0.09, "triangle"); wind(c, a, t, 1, 3200, 200, 0.4, 0.8); },
    strahlen: (c, a, t) => { ton(c, a, 110, t, 1.6, 0.16, "sawtooth", 880, 0.05); ton(c, a, 165, t, 1.6, 0.1, "sawtooth", 1320, 0.05); wind(c, a, t, 1.5, 300, 5200, 0.4, 0.9, 0.4); },
    steinrolle: (c, a, t) => { wind(c, a, t, 1.8, 130, 260, 0.9, 1.1, 0.2); [0, 0.3, 0.55, 0.9, 1.2].forEach((d) => ton(c, a, 88, t + d, 0.16, 0.2, "sine", 52, 0.005)); },
    saug: (c, a, t) => { wind(c, a, t, 1.4, 2400, 160, 0.5, 1.6, 0.6); ton(c, a, 420, t, 1.2, 0.08, "sine", 70); },
    blitz: (c, a, t) => { wind(c, a, t, 0.09, 6000, 1800, 0.9, 0.7, 0.02); ton(c, a, 1900, t, 0.16, 0.12, "sawtooth", 120, 0.003); wind(c, a, t + 0.06, 1.1, 460, 70, 0.8, 0.6, 0.05); },
    lehrton: (c, a, t) => { glocke(c, a, 1046, t, 0.5, 0.12); glocke(c, a, 784, t + 0.2, 0.8, 0.12); },
    eule: (c, a, t) => { ton(c, a, 392, t, 0.3, 0.1, "sine", 370, 0.05); ton(c, a, 392, t + 0.5, 0.16, 0.09, "sine", 380, 0.04); ton(c, a, 400, t + 0.7, 0.5, 0.11, "sine", 350, 0.06); },
    platsch: (c, a, t) => { wind(c, a, t, 0.5, 900, 2600, 0.5, 0.7, 0.06); ton(c, a, 260, t, 0.16, 0.12, "sine", 520); },
    blubber: (c, a, t) => [0, 0.13, 0.24, 0.41, 0.5].forEach((d, i) => ton(c, a, 230 + i * 46, t + d, 0.11, 0.1, "sine", 420 + i * 60)),
    muenze: (c, a, t) => { glocke(c, a, 2093, t, 0.3, 0.07); glocke(c, a, 2637, t + 0.06, 0.5, 0.06); },
    schreck: (c, a, t) => { ton(c, a, 300, t, 0.4, 0.14, "sawtooth", 720, 0.01); wind(c, a, t, 0.35, 700, 2600, 0.35, 0.9, 0.05); },
    ticktack: (c, a, t) => { ton(c, a, 1300, t, 0.04, 0.05, "square"); ton(c, a, 1000, t + 0.5, 0.04, 0.05, "square"); },
    donner: (c, a, t) => { wind(c, a, t, 0.1, 3000, 900, 0.35, 0.8, 0.05); wind(c, a, t + 0.04, 1.7, 320, 60, 0.8, 0.6, 0.08); },
    sonne: (c, a, t) => { [523, 659, 784, 1046, 1319].forEach((f, i) => ton(c, a, f, t + i * 0.09, 1.2, 0.06)); },
    wolke: (c, a, t) => ton(c, a, 300, t, 0.4, 0.13, "sine", 900),
    eisknack: (c, a, t) => { [0, 0.05, 0.11].forEach((d) => wind(c, a, t + d, 0.06, 4600, 2200, 0.4, 1.6, 0.05)); glocke(c, a, 2093, t, 0.4, 0.05); },
    ofen: (c, a, t) => { wind(c, a, t, 1.8, 240, 700, 0.35, 0.7); ton(c, a, 196, t, 0.2, 0.12, "triangle", 150); },
    klirr: (c, a, t) => [0, 0.11, 0.19, 0.34, 0.42].forEach((d, i) => { glocke(c, a, 1480 + (i % 3) * 310, t + d, 0.16, 0.05); wind(c, a, t + d, 0.05, 3200, 1800, 0.16, 1.8, 0.05); }), // eine Rüstung klappert
    wind: (c, a, t) => { wind(c, a, t, 2.2, 300, 900, 0.3, 1.6, 0.4); wind(c, a, t + 1, 1.9, 800, 260, 0.24, 1.6, 0.4); },
    mampf: (c, a, t) => [0, 0.17, 0.34].forEach((d) => { wind(c, a, t + d, 0.09, 1700, 700, 0.42, 1.2, 0.08); ton(c, a, 200, t + d, 0.08, 0.10, "triangle", 130); }),
    wieher: (c, a, t) => { if (probe(c, a, "k-wieher", t, 0.7)) return; const o = c.createOscillator(), v = c.createOscillator(), vg = c.createGain(), g = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(620, t); o.frequency.linearRampToValueAtTime(980, t + 0.15); o.frequency.exponentialRampToValueAtTime(360, t + 0.9); v.frequency.value = 15; vg.gain.value = 90; v.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.11, t + 0.08); g.gain.linearRampToValueAtTime(0.0001, t + 0.95); o.connect(g).connect(a); o.start(t); v.start(t); o.stop(t + 1); v.stop(t + 1); },
    gack: (c, a, t) => [0, 0.11, 0.2, 0.34].forEach((d, i) => ton(c, a, 620 + (i === 3 ? 260 : i * 30), t + d, i === 3 ? 0.18 : 0.06, 0.08, "triangle", i === 3 ? 560 : 480, 0.004)),
    piep: (c, a, t) => [0, 0.1, 0.22].forEach((d) => ton(c, a, 2300, t + d, 0.07, 0.05, "sine", 2900, 0.004)),
    grunz: (c, a, t) => [0, 0.2, 0.34].forEach((d) => { ton(c, a, 130, t + d, 0.13, 0.16, "sawtooth", 92, 0.02); wind(c, a, t + d, 0.13, 420, 260, 0.3, 3, 0.04); }),
    maeh: (c, a, t) => { for (let i = 0; i < 7; i++) { ton(c, a, i % 2 ? 350 : 320, t + i * 0.09, 0.11, 0.1, "sawtooth", i % 2 ? 330 : 300, 0.02); ton(c, a, 700, t + i * 0.09, 0.09, 0.03, "triangle", 640, 0.02); } },
    muh: (c, a, t) => { ton(c, a, 155, t, 1.05, 0.13, "sawtooth", 118, 0.16); ton(c, a, 157, t + 0.02, 1.0, 0.16, "triangle", 120, 0.16); wind(c, a, t, 1, 320, 240, 0.12, 2, 0.3); },
    rauch: (c, a, t) => { wind(c, a, t, 0.42, 2600, 300, 0.55, 0.7, 0.04); ton(c, a, 190, t, 0.16, 0.16, "sine", 70, 0.004); lauf_(c, a, t + 0.08, [880, 1175, 1568], 0.05, 0.2, 0.05); },
    hahn: (c, a, t) => [[740, 0, 0.14], [988, 0.16, 0.14], [1319, 0.32, 0.6]].forEach(([f, d, l]) => ton(c, a, f, t + d, l, 0.08, "triangle", d > 0.3 ? 900 : f * 1.1)),
    klavier: (c, a, t, o) => { const f = LEITER[(o.hoehe || 0) % LEITER.length] / 2; ton(c, a, f, t, 1.1, 0.16, "triangle", null, 0.004); ton(c, a, f * 2, t, 0.6, 0.05, "sine", null, 0.004); ton(c, a, f * 3, t, 0.25, 0.02, "sine", null, 0.004); },
    orgel: (c, a, t, o) => { const f = LEITER[(o.hoehe || 0) % LEITER.length] / 2; for (const [k, l] of [[1, 0.05], [1.006, 0.05], [2, 0.03]]) ton(c, a, f * k, t, 0.4, l, "sawtooth", null, 0.05); },
    trommel: (c, a, t) => { ton(c, a, 170, t, 0.28, 0.4, "sine", 78, 0.003); wind(c, a, t, 0.09, 1400, 500, 0.35, 0.8, 0.04); },
    schellen: (c, a, t) => [0, 0.07, 0.15, 0.24, 0.35].forEach((d, i) => { glocke(c, a, 2400 + (i % 3) * 420, t + d, 0.14, 0.04); wind(c, a, t + d, 0.06, 6200, 4200, 0.22, 1.6, 0.05); }),
    gitarre: (c, a, t) => [196, 247, 294, 392, 494, 587].forEach((f, i) => { ton(c, a, f, t + i * 0.055, 1.3, 0.09, "triangle", null, 0.003); ton(c, a, f * 2, t + i * 0.055, 0.5, 0.025, "sine", null, 0.003); }),
    trompete: (c, a, t) => [[392, 0, 0.14], [523, 0.16, 0.14], [659, 0.32, 0.14], [784, 0.48, 0.5]].forEach(([f, d, l]) => { ton(c, a, f, t + d, l, 0.06, "sawtooth", null, 0.03); ton(c, a, f * 1.004, t + d, l, 0.05, "square", null, 0.03); }),
    wuff: (c, a, t) => [0, 0.26].forEach((d) => { ton(c, a, 300, t + d, 0.14, 0.2, "sawtooth", 150, 0.01); wind(c, a, t + d, 0.12, 900, 400, 0.3, 1, 0.08); }),
    miau: (c, a, t) => { ton(c, a, 620, t, 0.22, 0.08, "triangle", 980, 0.05); ton(c, a, 980, t + 0.2, 0.42, 0.09, "triangle", 520, 0.02); },
    quak: (c, a, t) => [0, 0.18, 0.34].forEach((d) => { ton(c, a, 430, t + d, 0.11, 0.08, "sawtooth", 330, 0.01); ton(c, a, 860, t + d, 0.1, 0.03, "square", 660, 0.01); }),
    stufe: (c, a, t, o) => { const f = 262 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 24][Math.min(12, o.hoehe || 0)] / 12); ton(c, a, f, t, 0.16, 0.13, "triangle", f * 0.97, 0.004); wind(c, a, t, 0.05, 900, 400, 0.3, 1.4, 0.05); },
    treppe: (c, a, t) => { wind(c, a, t, 0.9, 300, 900, 0.35, 1, 0.5); [0, 0.11, 0.22, 0.33, 0.44, 0.55, 0.66, 0.77].forEach((d, i) => ton(c, a, 300 + i * 34, t + d, 0.07, 0.12, "triangle", 190, 0.004)); wind(c, a, t + 0.9, 0.16, 500, 160, 0.6, 0.8, 0.04); ton(c, a, 130, t + 0.9, 0.2, 0.24, "sine", 62, 0.004); },
    tuer: (c, a, t) => { wind(c, a, t, 0.12, 500, 1100, 0.3, 1.6, 0.1); ton(c, a, 180, t + 0.12, 0.1, 0.16, "triangle", 110); },
    telefon: (c, a, t) => { for (let i = 0; i < 8; i += 1) ton(c, a, i % 2 ? 1175 : 1397, t + i * 0.06, 0.07, 0.08); },
    tut: (c, a, t) => { ton(c, a, 440, t, 0.45, 0.07); ton(c, a, 440, t + 0.8, 0.45, 0.07); },
    farbe: (c, a, t) => { ton(c, a, 620, t, 0.12, 0.10, "sine", 1100); },
    "z-regenbogen": (c, a, t) => lauf_(c, a, t, [523, 587, 659, 784, 880, 1046, 1175], 0.05, 0.55, 0.075),
    "z-gewitter": (c, a, t) => { wind(c, a, t + 0.22, 0.08, 4200, 1400, 0.6, 0.8, 0.04); wind(c, a, t + 0.26, 0.8, 380, 70, 0.7, 0.6, 0.06); },
    "z-eis": (c, a, t) => { [1568, 2093, 2637, 3136, 2637].forEach((f, i) => glocke(c, a, f, t + i * 0.06, 0.4, 0.04)); wind(c, a, t, 0.5, 2600, 6000, 0.16); },
    "z-pflanzen": (c, a, t) => { lauf_(c, a, t, [330, 392, 494, 587, 784], 0.07, 0.4, 0.09, "triangle"); wind(c, a, t, 0.5, 500, 1500, 0.22, 1.2); },
    "z-wasser": (c, a, t) => { wind(c, a, t, 0.9, 420, 1700, 0.5, 0.8); [700, 980, 840].forEach((f, i) => ton(c, a, f, t + 0.12 * i, 0.12, 0.05, "sine", f * 1.6)); },
  };
  R.KLAENGE = Object.keys(K);
  const zuletzt = {};
  R.klang = (name, o = {}) => {
    const c = kontext(), aus = ausgang();
    if (!c || !aus || c.state !== "running" || !K[name]) return;
    const t = c.currentTime + 0.005;
    if (t - (zuletzt[name] ?? -1) < 0.045) return; // zehn Sterne auf einmal klingen wie einer
    zuletzt[name] = t;
    if (effekte?.context !== c) { effekte = c.createGain(); effekte.connect(aus); }
    let ziel = effekte;
    if (o.laut !== undefined && o.laut < 1) { ziel = c.createGain(); ziel.gain.value = o.laut; ziel.connect(effekte); window.setTimeout(() => { try { ziel.disconnect(); } catch { /* weg */ } }, 4000); }
    try { K[name](c, ziel, t, o); } catch { /* ohne Ton geht es auch */ }
  };
  R.tonWecken = () => { const c = kontext(); if (!c) return; if (c.state !== "running") c.resume?.().catch(() => {}); laden("k-wieher"); };
  R.vorladen = (...ids) => ids.forEach((id) => laden(id));
})();
