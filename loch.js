/*
 * loch.js – Loch.
 * ---------------------------------------------------------------------------
 * Du bist ein Loch im Boden. Was darüber gerät und schmaler ist als du, fällt
 * hinein, und mit jedem Bissen wirst du breiter: erst Milchkannen und Schafe,
 * dann Autos, Ställe und Kirchen, zuletzt die Wolkenkratzer der Stadt. Dagegen
 * fahren Betonmischer an: Wer breiter ist als das Loch, füllt es auf, und die
 * Runde ist aus. Wer schmaler ist, flieht – und wer eben noch gejagt hat und
 * jetzt hineinpasst, bringt am meisten.
 *
 * Gezeichnet wird mit three.js (loch/three.js, r180, MIT): nur die Teile, die
 * das Spiel braucht, in einer Datei zusammengefasst. Neu gebaut wird sie mit
 *
 *   npx esbuild ein.js --bundle --format=esm --minify --legal-comments=inline \
 *     --target=es2021 --outfile=loch/three.js
 *
 * wobei ein.js eine Zeile ist: export { … } from "three" mit den Namen, die
 * hier als T.… vorkommen.
 *
 *   1  Die Regeln: Welt aus Zahlen, Wachsen, Mischer, Punkte
 *   2  Bausteine der Shader
 *   3  Der Boden aus Schollen, die an der Kante abbrechen
 *   4  Die Häuser der Stadt
 *   5  Das Bild (three.js)
 *   6  Der Klang
 *   7  Bedienung, Ablauf, Aufzeichnung, Zuschauen
 *
 * Bilder, Modelle und Geräusche liegen in loch/ (mit Higgsfield erzeugt, hier
 * klein gerechnet).
 */
(() => {
  "use strict";

  const ORT = "loch/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  if (document.body.dataset.page !== "loch") return;
  const host = document.querySelector("#loc-stage"), shellApi = window.LernappGameShell, cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;
  const kids = () => window.LernappKids || null;
  const hol = async (name) => { const a = await fetch(ORT + name + STAND); if (!a.ok) throw new Error(`${name}: ${a.status}`); return a; };
  let T = null; // three.js, sobald es geladen ist

  // ---------------------------------------------------------------------------
  // 1  Die Regeln
  // ---------------------------------------------------------------------------
  const Regeln = (() => {
    // Kennt kein Bild: Was gezeichnet wird, steht in Abschnitt 5. Alles in Metern, x nach Osten, z nach Süden.
    // Die Welt ist fest: Jeder Ort hat immer dieselben Dinge, auch wenn man wegfährt und wiederkommt.
    const TAU = Math.PI * 2;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const mix = (a, b, t) => a + (b - a) * t;
    // b: so breit muss das Loch sein. l: wahre Länge des Modells. raster: Abstand der Rasterfelder in Breiten, p: wie oft ein Feld belegt ist.
    const KLASSEN = [
      { id: "kanne", n: "eine Milchkanne", b: .55, l: .55, raster: 4.2, p: .55 },
      { id: "wanderer", n: "ein Wanderer", b: .85, l: .78, raster: 4.6, p: .5, lebt: 1 },
      { id: "schaf", n: "ein Schaf", b: 1.1, l: 1.35, raster: 3.4, p: .62, lebt: 1 },
      { id: "heuballen", n: "ein Heuballen", b: 1.6, l: 1.6, raster: 3.4, p: .6 },
      { id: "kuh", n: "eine Kuh", b: 2.2, l: 2.7, raster: 3.3, p: .62, lebt: 1 },
      { id: "traktor", n: "ein Traktor", b: 3.1, l: 3.7, raster: 4.6, p: .45 },
      { id: "auto", n: "ein Auto", b: 3.6, l: 4.1, raster: 4.2, p: .7, strasse: 1 },
      { id: "tanne", n: "eine Tanne", b: 4.6, l: 5.2, raster: 2.3, p: .72 },
      { id: "stadel", n: "ein Stadel", b: 7, l: 7.4, raster: 3.4, p: .55, haus: 1 },
      { id: "postauto", n: "ein Postauto", b: 8, l: 10, raster: 13, p: .7, strasse: 1 },
      { id: "chalet", n: "ein Chalet", b: 11.5, l: 12, raster: 2.9, p: .62, haus: 1 },
      { id: "wohnblock", n: "ein Wohnblock", b: 15, l: 15.5, stadt: 1, haus: 1 },
      { id: "hof", n: "ein Bauernhof", b: 18, l: 21, raster: 3.4, p: .5, haus: 1 },
      { id: "buero", n: "ein Bürohaus", b: 21, l: 21, stadt: 1, haus: 1 },
      { id: "kirche", n: "eine Kirche", b: 25, l: 22, raster: 4.2, p: .55, haus: 1 },
      { id: "hochhaus", n: "ein Hochhaus", b: 30, l: 29, stadt: 1, haus: 1, turm: 1 },
      { id: "turm", n: "ein Wolkenkratzer", b: 41, l: 38, stadt: 1, haus: 1, turm: 1 },
      { id: "burg", n: "eine Burg", b: 46, l: 50, raster: 3.3, p: .6, haus: 1 },
      { id: "stadion", n: "ein Stadion", b: 72, l: 78, stadt: 1, haus: 1 },
      { id: "gipfel", n: "ein Berggipfel", b: 84, l: 95, raster: 2, p: .9, haus: 1 },
    ];
    const NR = Object.fromEntries(KLASSEN.map((c, k) => [c.id, k]));
    const MISCHER_KLASSE = { id: "mischer", n: "ein Betonmischer", l: 1.12 };

    // Punkte: Je knapper etwas hineinpasst, desto mehr. Der Durchmesser wächst wie Zinseszins, die Punkte nicht.
    const bissen = (q) => Math.max(1, Math.round(10 * q * q));
    const MISCHER = 25, JAEGER = 100, ETAPPE = 50, BLINKT = 5; // Mischer; einer, der eben noch gejagt hat; jede Verdopplung; so lange zählt er als Jäger (s)
    const K = { ding: .28, mischer: .55, jaeger: 1.4, tempo: .37, dreh: 9, lahm: .3, wende: 1.7, erst: 9, ab: 60, bis: 130, mehr: 25, zaeh: .45 };
    const START = 8, NAH = .2, FERN = .37; // Durchmesser am Anfang, grosszügig wie aus einem Helikopter; Anteil des Lochs an der Bildbreite nach und vor dem Herauszoomen

    // --- Strassen: zwei Scharen von Kurven, im Boden-Shader gleich gerechnet
    const STRASSE = { halb: 3, ns: 120, ow: 210 };
    const kurveNS = (z) => 17 * Math.sin(z / 61) + 6 * Math.sin(z / 23 + 1);
    const kurveOW = (x) => 14 * Math.sin(x / 57 + 2) + 5 * Math.sin(x / 21);
    function strasse(x, z) {
      const a = x - kurveNS(z), i = Math.round(a / STRASSE.ns), sa = 17 / 61 * Math.cos(z / 61) + 6 / 23 * Math.cos(z / 23 + 1), da = (a - i * STRASSE.ns) / Math.hypot(1, sa);
      const c = z - kurveOW(x), j = Math.round(c / STRASSE.ow), sc = 14 / 57 * Math.cos(x / 57 + 2) + 5 / 21 * Math.cos(x / 21), dc = (c - j * STRASSE.ow) / Math.hypot(1, sc);
      const la = Math.hypot(1, sa), lc = Math.hypot(1, sc);
      return Math.abs(da) < Math.abs(dc) ? { ab: da, qx: 1 / la, qz: -sa / la, fx: sa / la, fz: 1 / la } : { ab: dc, qx: -sc / lc, qz: 1 / lc, fx: 1 / lc, fz: sc / lc };
    }

    // --- Städte: jeden Kilometer eine, alle im gleichen, leicht gedrehten Strassenraster. Der Boden-Shader rechnet dasselbe.
    const STADT = { weit: 1000, block: 64, rand: 7.5, c: Math.cos(.5), s: Math.sin(.5) };
    function streu(x, y, z) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h & 0xffff) / 65535; }
    function stadtMitte(x, z) { const j = Math.round(z / STADT.weit), o = (j & 1) * STADT.weit / 2; return [Math.round((x - o) / STADT.weit) * STADT.weit + o, j * STADT.weit]; }
    const stadionBei = (m) => { const t = Math.round(m[0] / 500 + m[1] / 1000) & 2 ? -1 : 1; return [m[0] + t * 318, m[1] + 130]; };
    const blockMitte = (u, v) => { const a = (u + .5) * STADT.block, b = (v + .5) * STADT.block; return [a * STADT.c - b * STADT.s, a * STADT.s + b * STADT.c]; };
    function blockDrin(u, v, m) { const [x, z] = blockMitte(u, v); return Math.hypot(x - m[0], z - m[1]) + 30 * Math.sin(u * 2.399 + v * 1.713) < 250; }
    // Was liegt hier? 0 Land, 1 Strasse, 2 Grundstück, 3 Vorplatz des Stadions
    function stadtBei(x, z, g = STADT.rand) {
      const m = stadtMitte(x, z), d = Math.hypot(x - m[0], z - m[1]); if (d > 440 + g) return 0; const st = stadionBei(m); if (Math.hypot(x - st[0], z - st[1]) < 46 + g) return 3; if (d > 330 + g * 1.5) return 0;
      const u = x * STADT.c + z * STADT.s, v = -x * STADT.s + z * STADT.c, B = STADT.block; if (![[-g, -g], [g, -g], [-g, g], [g, g]].some(([a, b]) => blockDrin(Math.floor((u + a) / B), Math.floor((v + b) / B), m))) return 0;
      return Math.min(Math.abs(u - Math.round(u / B) * B), Math.abs(v - Math.round(v / B) * B)) < STADT.rand ? 1 : 2;
    }

    // --- Die Welt aus Zufallszahlen, die nur vom Ort abhängen
    const folge = (h) => () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    function wuerfel(k, ix, iz) { const h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(k + 7, 1274126177); return folge(Math.imul(h ^ (h >>> 13), 1103515245)); }
    const schluessel = (k, ix, iz) => ((ix + 524288) * 1048576 + (iz + 524288)) * 32 + k;
    function weltNeu() {
      const roh = new Map(), gut = new Map();
      function feld(k, ix, iz) {
        const s = schluessel(k, ix, iz); let o = roh.get(s); if (o !== undefined) return o;
        const c = KLASSEN[k], g = c.b * c.raster, w = wuerfel(k, ix, iz); o = null;
        if (w() < c.p) {
          let x = (ix + .5 + (w() - .5) * .62) * g, z = (iz + .5 + (w() - .5) * .62) * g, dreh = w() * TAU; const f = mix(.86, 1.16, w()), b = c.b * f, st = strasse(x, z);
          if (stadtBei(x, z, 9 + b * .6)) { roh.set(s, null); return null; }
          if (c.strasse) { if (Math.abs(st.ab) < g * .5) { const spur = w() < .5 ? -1 : 1; x += (spur * 1.45 - st.ab) * st.qx; z += (spur * 1.45 - st.ab) * st.qz; dreh = Math.atan2(st.fx, st.fz) + (spur * (st.fz ? 1 : 1) > 0 ? 0 : Math.PI); o = 1; } }
          else if (Math.abs(st.ab) > STRASSE.halb + b * .55 + .3) { o = 1; if (c.haus && Math.abs(st.ab) < 30) dreh = Math.atan2(st.qx, st.qz) + (w() < .5 ? 0 : Math.PI) + (w() - .5) * .3; }
          if (o) o = { s, k, x, z, b, dreh, zufall: w() };
        }
        roh.set(s, o); return o;
      }
      function ding(k, ix, iz) {
        const s = schluessel(k, ix, iz); let o = gut.get(s); if (o !== undefined) return o; o = feld(k, ix, iz);
        if (o) for (let j = k; j < KLASSEN.length && o; j++) {
          if (KLASSEN[j].stadt) continue;
          const g = KLASSEN[j].b * KLASSEN[j].raster, jx = Math.floor(o.x / g), jz = Math.floor(o.z / g);
          for (let a = -1; a < 2 && o; a++) for (let e = -1; e < 2; e++) { const n = feld(j, jx + a, jz + e); if (!n || n === o || (j === k && n.s < o.s)) continue; if (Math.hypot(n.x - o.x, n.z - o.z) < (n.b + o.b) * .56) { o = null; break; } }
        }
        gut.set(s, o); return o;
      }
      // Ein Häuserblock mit allem, was dazugehört. In der Mitte stehen die Wolkenkratzer, gegen aussen wird es niedriger.
      function block(u, v, m) {
        const s = (u + 524288) * 1048576 + (v + 524288), L = []; if (!blockDrin(u, v, m)) return L;
        const w = wuerfel(97, u, v), B = STADT.block, [mx, mz] = blockMitte(u, v), kern = Math.hypot(mx - m[0], mz - m[1]), art = streu(u, v, 77); let n = 0;
        const dazu = (id, a, b, f, dreh, extra) => { const k = NR[id], x = (u + .5) * B + a, z = (v + .5) * B + b; L.push({ s: -(s * 64 + ++n), k, x: x * STADT.c - z * STADT.s, z: x * STADT.s + z * STADT.c, b: KLASSEN[k].b * f, dreh: dreh - .5, zufall: w(), stadt: 1, ...extra }); }, viertel = () => Math.floor(w() * 4) * TAU / 4;
        if (art < .1 && kern > 40) for (let i = 0; i < 9; i++) dazu("tanne", ((i % 3) - 1) * 16 + (w() - .5) * 9, (Math.floor(i / 3) - 1) * 16 + (w() - .5) * 9, mix(.9, 1.3, w()), w() * TAU); // Park
        else if (kern < 125 && art < .8) dazu("turm", (w() - .5) * 5, (w() - .5) * 5, mix(.88, 1.1, w()), viertel(), { hy: mix(.8, 1.2, w()) });
        else if (kern < 205 && art < .72) dazu("hochhaus", (w() - .5) * 12, (w() - .5) * 12, mix(.88, 1.14, w()), viertel(), { hy: mix(.8, 1.25, w()) });
        else for (let i = 0; i < 4; i++) { if (w() < .06) continue; const gross = w() < (kern < 205 ? .85 : .35); dazu(gross ? "buero" : "wohnblock", (i % 2 ? 1 : -1) * 12.4, (i > 1 ? 1 : -1) * 12.4, mix(.88, gross ? 1.08 : 1.2, w()), viertel(), { hy: mix(.85, 1.15, w()) }); }
        if (art >= .1) for (const [a, b] of [[-23, 0], [23, 0], [0, -23], [0, 23]]) if (w() < .5) dazu("tanne", a + (w() - .5) * 3, b + (w() - .5) * 26, mix(.75, 1, w()), w() * TAU);
        for (let e = 0; e < 2; e++) for (let i = 0; i < 4; i++) if (w() < .62) { const spur = w() < .5 ? -1 : 1, l = (i - 1.5) * 13 + (w() - .5) * 6, q = -B / 2 + spur * 2.3, bus = w() < .12; dazu(bus ? "postauto" : "auto", e ? l : q, e ? q : l, bus ? .95 : mix(.9, 1.1, w()), (e ? -TAU / 4 : 0) + (spur * (e ? -1 : 1) > 0 ? 0 : TAU / 2)); }
        return L;
      }
      function stadion(m) { const [x, z] = stadionBei(m), s = (Math.round(m[0] / 500) + 524288) * 1048576 + Math.round(m[1] / 1000) + 524288; return { s: -(s * 64), k: NR.stadion, x, z, b: 72, dreh: .4, zufall: .3, stadt: 1 }; }
      // Alle Stadtdinge in einem Fenster, die grössten zuerst; f gibt false zurück, sobald der Rest zu klein ist
      const staedte = new Map();
      function stadtAlles(m) {
        const s = m[0] * 1e6 + m[1]; let L = staedte.get(s); if (L) return L; L = [stadion(m)]; const cu = Math.floor((m[0] * STADT.c + m[1] * STADT.s) / STADT.block), cv = Math.floor((-m[0] * STADT.s + m[1] * STADT.c) / STADT.block);
        for (let u = cu - 5; u <= cu + 5; u++) for (let v = cv - 5; v <= cv + 5; v++) L.push(...block(u, v, m)); L.sort((a, b) => b.b - a.b); staedte.set(s, L); return L;
      }
      function stadtDinge(x0, x1, z0, z1, f) {
        const W = STADT.weit; for (let j = Math.floor((z0 - 440) / W); j <= Math.ceil((z1 + 440) / W); j++) for (let i = Math.floor((x0 - 940) / W); i <= Math.ceil((x1 + 440) / W); i++) {
          const m = [i * W + (j & 1) * W / 2, j * W]; if (m[0] < x0 - 440 || m[0] > x1 + 440 || m[1] < z0 - 440 || m[1] > z1 + 440) continue; for (const o of stadtAlles(m)) if (f(o) === false) break;
        }
      }
      return { ding, stadtDinge, putzen() { if (staedte.size > 90) staedte.clear(); if (roh.size > 60000) roh.clear(); if (gut.size > 60000) gut.clear(); } };
    }

    // Ein Spiel. saat: Wo es beginnt und woher die Mischer kommen, hängt nur an ihr. halb: das halbe
    // Bild in Lochsichten; es entscheidet nur, was gezeichnet wird, nie, was geschieht.
    // demo: die Vorführung vor dem Start, bei der Stadt, ohne Wachsen und ohne Mischer.
    function spielNeu({ demo = false, saat = 0, halb = .5, melde = () => {} } = {}) {
      const welt = weltNeu(), weg = new Set(), wurf = demo ? Math.random : folge(saat | 0), wurfM = folge((saat ^ 0x5bd1e995) | 0), zwischen = (a, b, w = wurf) => a + w() * (b - a);
      const s = { x: 0, z: 0, x0: 0, z0: 0, schau: false, d: demo ? 15 : START, vb: 0, vbZiel: 0, t: 0, r: [0, 0], v: [0, 0], punkte: 0, etappe: 1, D: new Map(), M: [], halb, aus: false, taeter: null, groesst: 0, groesster: "", demo };
      s.vb = s.vbZiel = s.d / (demo ? .3 : NAH);
      // Anfang: neben einer Strasse, nichts Grosses im Weg
      for (let v = 0; v < 400; v++) {
        // Am Horizont liegt immer eine Stadt
        const [sx, sz] = stadtMitte(zwischen(-2500, 2500), zwischen(-2500, 2500)), z = sz + (demo ? zwischen(385, 430) : zwischen(500, 560)), x = kurveNS(z) + (Math.round(sx / STRASSE.ns) + Math.round(zwischen(-1, 1))) * STRASSE.ns + (demo ? 11 : 6.4) * (wurf() < .5 ? -1 : 1); s.x = s.x0 = x; s.z = s.z0 = z; let frei = Math.abs(strasse(x, z).ab) > 5;
        for (let k = demo ? 7 : 5; k < KLASSEN.length && frei; k++) { if (KLASSEN[k].stadt) continue; const g = KLASSEN[k].b * KLASSEN[k].raster, ix = Math.floor(x / g), iz = Math.floor(z / g); for (let a = -1; a < 2; a++) for (let e = -1; e < 6; e++) { const o = welt.ding(k, ix + a, iz + e); if (o && (Math.hypot(o.x - x, o.z - z) < o.b * .6 + s.d * (demo ? .7 : 2.2) || (demo && o.b > 10 && o.z > z - 4 && o.z < z + 14 + o.b * 1.2 && Math.abs(o.x - x) < 8 + o.b * .75))) frei = false; } }
        if (frei) break;
      }
      let zuletzt = null, naechst = K.erst;
      function saen() {
        if (zuletzt && Math.hypot(s.x - zuletzt[0], s.z - zuletzt[1]) < s.vb * .12 && Math.abs(s.vb / zuletzt[2] - 1) < .06 && s.t - zuletzt[3] < .5) return;
        zuletzt = [s.x, s.z, s.vb, s.t]; const da = new Set(), vb = Math.max(s.vb, s.vbZiel);
        const mass = Math.max(s.d, NAH * .85 * s.vb), sued = 1.5 * vb, breit = (vor) => Math.min(5 * vb, vb * (s.halb * 1.25 + .35) + vor * (.36 + s.halb * .42));
        const nimm = (o) => { da.add(o.s); if (!s.D.has(o.s)) s.D.set(o.s, o); };
        const sicht = Math.max(8 * vb, 860), seit = Math.max(5 * vb, 480); // die Skyline steht schon am Anfang am Horizont
        welt.stadtDinge(s.x - seit, s.x + seit, s.z - sicht, s.z + sued, (o) => { if (o.b < mass * .15) return false; const vor = s.z - o.z; if (weg.has(o.s) || o.b < mass * mix(.15, .24, o.zufall) || vor < -sued - o.b || vor > Math.min(sicht, o.b * 46) || Math.abs(o.x - s.x) > Math.min(seit, vb * (s.halb * 1.25 + .35) + Math.max(0, vor) * (.36 + s.halb * .42)) + o.b * .5) return; nimm(o); });
        for (let k = 0; k < KLASSEN.length; k++) {
          const c = KLASSEN[k]; if (c.stadt) continue; if (c.b * 1.16 < mass * .15) continue; const g = c.b * c.raster, n = Math.min(9 * vb, c.b * 46);
          for (let iz = Math.floor((s.z - n) / g); iz <= (s.z + sued) / g; iz++) {
            const hw = breit(Math.max(0, s.z - (iz + .5) * g));
            for (let ix = Math.floor((s.x - hw) / g); ix <= (s.x + hw) / g; ix++) { const o = welt.ding(k, ix, iz); if (!o || weg.has(o.s) || o.b < mass * mix(.15, .24, o.zufall)) continue; nimm(o); }
          }
        }
        for (const [key, o] of s.D) if (!da.has(key)) s.D.delete(key);
        welt.putzen();
      }
      saen();
      function wachse(b, k) {
        if (demo) return;
        s.d = Math.sqrt(s.d ** 2 + k * b * b * mix(1, K.zaeh, klemm(Math.log2(s.d / 30) / 1.6, 0, 1))); // ein grosses Loch wächst zäher, sonst ist die Stadt nach zehn Sekunden weg
        if (s.d / s.vbZiel > FERN) { s.vbZiel = s.d / NAH; melde("zoom"); }
        while (s.d >= START * 2 ** s.etappe) { s.etappe++; s.punkte += ETAPPE; melde("doppelt", ETAPPE); }
      }
      // Der Beton gewinnt: Der nächste Mischer (oder der, der getroffen hat) füllt das Loch auf.
      s.beenden = (m = s.M.filter((n) => !n.flieht).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]) => { if (s.aus) return; if (m) m.taeter = true; s.taeter = m || null; s.aus = true; melde("ende"); };
      // Beim Zuschauen, wenn der Nachbau eine andere Breite hat als damals
      s.breite = (d) => { s.d = d; if (d / s.vbZiel > FERN) s.vbZiel = d / NAH; while (d >= START * 2 ** s.etappe) s.etappe++; };
      let reif = [];
      s.takt = (dt, ziel) => {
        s.t += dt; s.vb = mix(s.vb, s.vbZiel, 1 - Math.exp(-2.6 * dt)); const v = K.tempo * s.vb * (demo ? .3 : 1), w = ziel || [0, 0], e = 1 - Math.exp(-K.dreh * dt);
        s.r = [mix(s.r[0], w[0], e), mix(s.r[1], w[1], e)]; s.v = [s.r[0] * v, s.r[1] * v]; s.x += s.v[0] * dt; s.z += s.v[1] * dt; const R = s.d / 2;
        for (const o of s.D.values()) if (o.b <= s.d) { const g = R - o.b * .16, dx = o.x - s.x, dz = o.z - s.z; if (g > 0 && dx * dx + dz * dz < g * g) reif.push(o); }
        if (reif.length) { // in fester Reihenfolge: Die von D hängt am Bildformat
          reif.sort((a, b) => a.s - b.s); for (const o of reif) { const q = o.b / s.d, p = bissen(q); s.D.delete(o.s); weg.add(o.s); if (o.b > s.groesst) { s.groesst = o.b; s.groesster = KLASSEN[o.k].n; } s.punkte += p; wachse(o.b, K.ding); melde("friss", o, q, p); } reif = [];
        }
        saen(); const k = klemm((s.t - K.ab) / (K.bis - K.ab), 0, 1); // die erste Minute gemütlich, dann immer schneller
        if (!demo && (naechst -= dt) < 0 && s.M.length < 1 + s.t / K.mehr) {
          naechst = mix(6.2, 2, k) * zwischen(.8, 1.2, wurfM); const a = zwischen(0, TAU, wurfM), vb = s.vbZiel, nord = -Math.sin(a), q = vb * mix(1.7, nord > 0 ? 3.4 : 1.35, Math.abs(nord) ** 2); // gleich weit weg, ob hoch oder quer gespielt wird
          s.M.push({ x: s.x + Math.cos(a) * q, z: s.z + Math.sin(a) * q, b: Math.max(s.d, NAH * vb) * zwischen(1.16, mix(1.4, 1.85, k), wurfM), hx: -Math.cos(a), hz: -Math.sin(a), frisch: 0, jagt: false, neu: 0, nr: wurfM() }); melde("mischer");
        }
        for (const m of s.M) {
          m.neu += dt; const dx = s.x - m.x, dz = s.z - m.z, a = Math.hypot(dx, dz) || 1, passt = m.b <= s.d;
          // Wer nahe war und dich gejagt hat, gilt nach dem Umkippen der Lage noch eine Weile als Jäger: So lange gibt er die Bonusgrösse.
          if (!passt) { if (a < s.vb * 1.1) m.jagt = true; m.frisch = 0; } else { if (m.jagt) { m.jagt = false; m.frisch = BLINKT; melde("gedreht", m); } m.frisch = Math.max(0, m.frisch - dt); }
          m.flieht = passt;
          const voll = K.tempo * s.vb, weit = klemm((a / s.vb - 1.05) * 1.6, 0, 1.4), sp = voll * (passt ? .6 : mix(K.lahm, 1, k) + Math.max(0, s.t - K.bis) * .012 + weit), g = passt ? -1 : 1, c = 1 - Math.exp(-(passt ? 5 : mix(K.wende, 4.2, k)) * dt);
          m.hx = mix(m.hx, dx / a * g, c); m.hz = mix(m.hz, dz / a * g, c); const h = Math.hypot(m.hx, m.hz) || 1; m.hx /= h; m.hz /= h; m.v = sp; m.x += m.hx * sp * dt; m.z += m.hz * sp * dt;
          for (const n of s.M) if (n !== m) { const ex = m.x - n.x, ez = m.z - n.z, l = Math.hypot(ex, ez) || 1, soll = (m.b + n.b) * .5; if (l < soll) { m.x += ex / l * (soll - l) * 4 * dt; m.z += ez / l * (soll - l) * 4 * dt; } }
          if (passt) { if (a < R - m.b * .14) { const jaeger = m.frisch > 0, p = jaeger ? JAEGER : MISCHER; m.weg = true; s.punkte += p; if (m.b > s.groesst) { s.groesst = m.b; s.groesster = MISCHER_KLASSE.n; } const vorher = s.d; wachse(m.b, jaeger ? K.jaeger : K.mischer); melde("mischerWeg", m, jaeger, p, vorher); } }
          else if (!s.schau && a < s.d * .36 + m.b * .2) { s.beenden(m); return; } // schau: Wann Schluss ist, sagt die Aufzeichnung
        }
        s.M = s.M.filter((m) => !m.weg && Math.hypot(m.x - s.x, m.z - s.z) < 5 * s.vb);
      };
      return s;
    }
    return { TAU, klemm, mix, KLASSEN, MISCHER_KLASSE, bissen, MISCHER, JAEGER, ETAPPE, BLINKT, K, START, NAH, FERN, STRASSE, kurveNS, kurveOW, strasse, STADT, streu, stadtMitte, stadtBei, weltNeu, spielNeu };
  })();

  // ---------------------------------------------------------------------------
  // 2  Bausteine der Shader
  // ---------------------------------------------------------------------------
  const Glsl = (() => {
    // Bausteine für die Shader: Boden, Krater, Licht im Loch, Dunst.
    const KOPF = /* glsl */ `
    #define TAU 6.2831853
    uniform vec2 uLoch, uLochM, uQ0, uO; uniform float uR, uVB, uS, uZeit; uniform vec3 uSonne, uKam;
    uniform highp sampler2D uSaat; uniform sampler2D uZust, tWiese, tAlm, tAsph, tErde, tWand, tFels;
    float hash3(ivec3 p) { uint h = uint(p.x) * 374761393u ^ uint(p.y) * 668265263u ^ uint(p.z) * 1274126177u; h = (h ^ (h >> 13)) * 1103515245u; h ^= h >> 16; return float(h & 0xffffu) / 65535.; }
    float rausch3(vec3 p) { ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hash3(i), hash3(i + ivec3(1,0,0)), f.x), mix(hash3(i + ivec3(0,1,0)), hash3(i + ivec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + ivec3(0,0,1)), hash3(i + ivec3(1,0,1)), f.x), mix(hash3(i + ivec3(0,1,1)), hash3(i + ivec3(1,1,1)), f.x), f.y), f.z); }
    float rausch2(vec2 p) { ivec3 i = ivec3(ivec2(floor(p)), 5); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash3(i), hash3(i + ivec3(1,0,0)), f.x), mix(hash3(i + ivec3(0,1,0)), hash3(i + ivec3(1,1,0)), f.x), f.y); }
    // Hügel in der Ferne: Rund um das Loch ist die Welt flach, weiter weg steigt sie zu einem Tal an
    float huegel(vec2 rel) {
      float r = length(rel) / uVB, a = smoothstep(2.7, 13., r); if (a <= 0.) return 0.; vec2 w = rel + uLoch; float n = 0., g = 0., lg = log2(uVB * 5.);
      for (int j = 0; j < 4; j++) { float l = floor(lg) - 1. + float(j), k = max(0., 1. - abs(l - lg) * .62), u = exp2(-l) * TAU; n += k * (sin(w.x * u + l * 2.1) * cos(w.y * u * .83 + l) + .5 * sin(w.x * u * .47 - w.y * u * .61 + l * 3.)); g += k; }
      n /= g; float tal = mix(.04, 1., smoothstep(.04, .6, abs(rel.x) / (r * uVB))); return uVB * a * (r * .1 + n * .85 + .35) * tal;
    }
    // Ist diese Stelle im Loch von der Sonne beschienen?
    float imLicht(vec3 p, float weich) { if (p.y >= 0.) return 1.; vec2 s = normalize(uSonne.xz); float b = dot(p.xz, s), c = dot(p.xz, p.xz) - uR * uR, l = -b + sqrt(max(0., b * b - c)); return smoothstep(-weich, weich, p.y / uR + l / uR * uSonne.y / length(uSonne.xz)); }
    vec3 dunst(vec3 f, vec3 p) { vec3 d = p - uKam; float l = length(d); d /= l; float s = pow(max(0., dot(normalize(d.xz), normalize(uSonne.xz))), 3.), k = 1. - exp(-pow(l / (uVB * 8.5), 1.6)); return mix(f, mix(vec3(.74, .67, .57), vec3(.98, .85, .64), s * .8), k * .72); }
    `;
    // Stadt: rechnet dasselbe wie stadtBei() in Abschnitt 1
    const STADT_G = /* glsl */ `
    const vec2 SK = vec2(.8775825618903728, .479425538604203);
    bool blockDrin(vec2 b, vec2 m) { vec2 c = (b + .5) * 64.; return length(vec2(c.x * SK.x - c.y * SK.y, c.x * SK.y + c.y * SK.x) - m) + 30. * sin(b.x * 2.399 + b.y * 1.713) < 250.; }
    // Farbe der Stadt an dieser Stelle; a: 1 = Stadt
    vec4 stadt(vec2 W, vec2 w, float px, vec2 dx, vec2 dy, out float hh) {
      hh = .2; float j = floor(W.y / 1000. + .5), o = 500. * mod(j, 2.); vec2 m = vec2(floor((W.x - o) / 1000. + .5) * 1000. + o, j * 1000.); float d = length(W - m); if (d > 400.) return vec4(0.);
      float tt = mod(floor(floor(m.x / 500. + m.y / 1000. + .5) * .5), 2.) > .5 ? -1. : 1.; vec2 st = W - m - vec2(tt * 318., 130.); float ds = length(st); vec2 q = vec2(W.x * SK.x + W.y * SK.y, -W.x * SK.y + W.y * SK.x);
      vec3 as = zweiLagen(tAsph, w, max(4., uVB * .55), dx, dy); float la = as.g; vec3 platte = as * vec3(2.1, 1.98, 1.8);
      if (ds < 52.) { hh = la; vec3 p = platte * mix(.8, 1., step(.08, abs(fract(ds / 6.) - .5) * 2.)); return vec4(p, 1. - smoothstep(51. - px, 51. + px, ds)); }
      if (d > 345.) return vec4(0.);
      bool drin = blockDrin(floor((q + vec2(-7.5, -7.5)) / 64.), m) || blockDrin(floor((q + vec2(7.5, -7.5)) / 64.), m) || blockDrin(floor((q + vec2(-7.5, 7.5)) / 64.), m) || blockDrin(floor((q + 7.5) / 64.), m); if (!drin) return vec4(0.);
      vec2 n = floor(q / 64. + .5), e = q - n * 64., a = abs(e); float ab = min(a.x, a.y), zu = max(a.x, a.y), gu = floor(zu); vec2 b = floor(q / 64.); hh = la * .8;
      // Grundstück: Platten, Rasen in den Pärken, helle Ränder
      float art = hash3(ivec3(ivec2(b), 77)); vec3 f = platte * mix(.74, .95, step(.06, fract(q.x / 3.)) * step(.06, fract(q.y / 3.))) * (.82 + .3 * hash3(ivec3(ivec2(b), 5)));
      if (art < .1) { vec3 g = zweiLagen(tWiese, w, max(2., uVB * .5), dx, dy) * vec3(.8, .92, .62); vec2 k = b * 64. + 32. - q; float weg = min(abs(k.x + k.y) * .707, abs(k.x - k.y) * .707); f = mix(f * 1.1, g, smoothstep(1.4 - px, 1.4 + px, weg) * smoothstep(9.5 - px, 9.5 + px, ab)); }
      float geh = 1. - smoothstep(7.5 - px, 7.5 + px, ab); f = mix(f, platte * 1.18 * mix(.86, 1., step(.05, fract(zu / 1.5))), geh);
      // Fahrbahn mit Mittellinie, Haltelinien und Zebrastreifen
      float fb = 1. - smoothstep(4.7 - px, 4.7 + px, ab); vec3 t = as * vec3(.84, .84, .86) * mix(.84, 1.06, smoothstep(.3, 1.3, abs(ab - 2.35)));
      float quer = a.x < a.y ? e.x : e.y, ml = (1. - smoothstep(.09, .09 + max(px, .02), abs(quer))) * min(1., .16 / px) * step(12., zu) * step(.45, fract(zu / 7.)), ze = step(7.9, zu) * step(zu, 10.4) * smoothstep(.0, .3, abs(fract(quer / 1.15) - .5) - .22) * step(abs(quer), 4.3), hl = step(11.3, zu) * step(zu, 11.8) * step(abs(quer), 4.4);
      t = mix(t, vec3(.74, .73, .69) * (.6 + la * 1.4), max(ml, max(ze * min(1., .8 / px), hl * min(1., .5 / px))) * .8);
      // Von ganz oben sind die echten Autos zu klein zum Fressen, der Verkehr bleibt aber sichtbar
      float fernv = smoothstep(95., 150., uVB); if (fernv > 0. && zu > 13.) { float seg = a.x < a.y ? q.y : q.x, c = floor(seg / 6.4), lane = quer > 0. ? 1. : -1., hz = hash3(ivec3(int(c), int(dot(n, vec2(7., 131.))) * 2 + int(lane), a.x < a.y ? 3 : 4)); vec2 p = vec2(abs(abs(quer) - 2.35), abs(fract(seg / 6.4) - .5) * 6.4); if (hz < .42) { float ka = (1. - smoothstep(.95 - px * .5, .95 + px * .5, p.x)) * (1. - smoothstep(2.1 - px * .5, 2.1 + px * .5, p.y)); vec3 lack = hz < .1 ? vec3(.5, .04, .03) : hz < .2 ? vec3(.72, .7, .66) : hz < .28 ? vec3(.05, .13, .3) : hz < .35 ? vec3(.06) : vec3(.4, .41, .43); lack *= mix(1., .35, step(.7, p.y) * step(p.y, 1.25)); t = mix(t, lack, ka * fernv); } }
      f = mix(f, t, fb); return vec4(f, 1.);
    }
    `;
    const BODEN = /* glsl */ `
    vec2 warp(vec2 q) { const float k = TAU / 128.; return vec2(.17 * sin(k * (37. * q.y + 11. * q.x)) + .075 * sin(k * (83. * q.y - 29. * q.x) + 1.7), .17 * sin(k * (41. * q.x - 13. * q.y) + .6) + .075 * sin(k * (79. * q.x + 31. * q.y) + 4.1)); }
    vec4 zustand(vec2 c) { return texelFetch(uZust, ivec2(mod(c + uO, 128.)), 0); }
    // Welche Scholle ist das, und wie weit ist es bis zu ihrem Rand?
    void scholle(vec2 rel, out vec4 st, out vec4 nb, out float rand, out float kante) {
      vec2 q = rel / uS + uQ0; q += warp(q + uO); vec2 c = floor(q), f = q - c, r1 = vec2(9.), r2 = vec2(9.), i1 = c, i2 = c; float d1 = 99., d2 = 99.;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(i, j), r = g + texelFetch(uSaat, ivec2(mod(c + g + uO, 128.)), 0).xy - f; float d = dot(r, r); if (d < d1) { d2 = d1; r2 = r1; i2 = i1; d1 = d; r1 = r; i1 = c + g; } else if (d < d2) { d2 = d; r2 = r; i2 = c + g; } }
      rand = dot(.5 * (r1 + r2), normalize(r2 - r1)); st = zustand(i1); nb = zustand(i2); vec2 m = mod(i1 + i2 + 2. * uO, 128.); kante = hash3(ivec3(ivec2(m), 3));
    }
    vec3 zweiLagen(sampler2D t, vec2 w, float g, vec2 dx, vec2 dy) { float l = log2(g), i = floor(l), f = smoothstep(.25, .75, l - i), k = exp2(-i), h = k * .5; return mix(textureGrad(t, w * k, dx * k, dy * k).rgb, textureGrad(t, w * h + .37, dx * h, dy * h).rgb, f); }
    ${STADT_G}
    // rgb: Farbe, a: Höhe fürs Relief
    vec4 bodenFarbe(vec2 rel, float erde, float rand, vec4 st, vec4 nb, float kante) {
      vec2 w = rel + uLochM, dx = dFdx(w), dy = dFdy(w), W = rel + uLoch; float px = length(vec2(length(dx), length(dy))) * .7;
      float fern = smoothstep(9., 34., uVB), g1 = max(2., uVB * .5);
      vec3 a = zweiLagen(tWiese, w, g1, dx, dy), b = zweiLagen(tAlm, w, max(8., uVB * .9), dx * 1.7, dy * 1.7); vec3 gras = mix(a, b, .25 + .6 * fern);
      float gross = zweiLagen(tAlm, w.yx + 9., uVB * 4., dx.yx, dy.yx).g, fl = rausch2(W / (uVB * .0 + 23.)) * .5 + rausch2(W / 61. + 7.) * .5;
      gras *= mix(.72, 1.34, smoothstep(.05, .3, gross)); gras = mix(gras, gras * vec3(1.3, 1.08, .66), smoothstep(.5, .85, fl) * .6); gras *= vec3(.86, .86, .8); gras = mix(vec3(dot(gras, vec3(.35, .55, .1))), gras, .86);
      float r = length(rel) / uVB, wald = smoothstep(4.5, 7., r) * smoothstep(.46, .56, rausch2(w / exp2(floor(log2(uVB * 1.6))) + 3.)); gras = mix(gras, vec3(.035, .055, .02) * (.6 + 2. * gross + rausch2(w / (uVB * .055))), wald * .85);
      vec3 f = gras; float h = dot(gras, vec3(.6)) * 1.2, le = 0.;
      // Kiesweg
      float wx = W.x - 60. - 25. * sin(W.y / 71. + 2.) - 8. * sin(W.y / 19.), wd = abs(wx - 120. * floor(wx / 120. + .5)); float kies = (1. - smoothstep(1.1, 1.75, wd + (gross - .15) * 2.)) * (1. - .75 * (1. - smoothstep(.12, .4, wd)));
      // Strasse
      float s1 = 17./61.*cos(W.y/61.) + 6./23.*cos(W.y/23.+1.), s2 = 14./57.*cos(W.x/57.+2.) + 5./21.*cos(W.x/21.);
      float a1 = W.x - 17.*sin(W.y/61.) - 6.*sin(W.y/23.+1.), a2 = W.y - 14.*sin(W.x/57.+2.) - 5.*sin(W.x/21.);
      a1 = abs(a1 - 120. * floor(a1 / 120. + .5)) / sqrt(1. + s1 * s1); a2 = abs(a2 - 210. * floor(a2 / 210. + .5)) / sqrt(1. + s2 * s2); float ab = min(a1, a2), zu = max(a1, a2);
      vec3 er = vec3(0.); float bank = 1. - smoothstep(3.1, 4., ab + (gross - .15) * 1.5), roh = max(max(kies, bank * .8), erde); 
      if (roh > .003) { er = zweiLagen(tErde, w, max(2., uVB * .42), dx, dy); float he = dot(er, vec3(.7)); vec3 kf = mix(er * vec3(1.9, 1.75, 1.55) + .02, vec3(.24, .2, .15) * (.6 + he * 2.4), .55); float ke = smoothstep(.25, .75, max(kies, bank * .8) + (he - .1) * .8); f = mix(f, kf, ke); le = smoothstep(.32, .6, erde + (he - .13) * 1.3); f = mix(f, er * 1.25, le); h = mix(h, he * 1.7, max(le, ke)); }
      float sm = 1. - smoothstep(3. - px, 3. + px, ab + (gross - .15) * .25); 
      if (sm > 0.) { vec3 as = zweiLagen(tAsph, w, max(4., uVB * .55), dx, dy); float la = as.g; as = as * vec3(.92, .88, .84) * mix(.82, 1.08, smoothstep(.3, 1.2, abs(abs(ab) - 1.35))); float lw = .065, li = (1. - smoothstep(lw, lw + max(px, .012), abs(ab - 2.72))) * min(1., lw * 2.2 / px) * step(3.1, zu); as = mix(as, vec3(.78, .76, .7) * (.55 + la * 1.6), li * .85); f = mix(f, as, sm * (1. - le)); h = mix(h, la * .8, sm * (1. - le)); }
      { float hs; vec4 sf = stadt(W, w, px, dx, dy, hs); f = mix(f, sf.rgb, sf.a * (1. - le)); h = mix(h, hs, sf.a * (1. - le)); }
      // Risse: dunkle Fuge mit hellerer Bruchkante; am Rand des Lochs schaut Erde hervor
      float sch = max(st.b, nb.b), offen = step(.5, nb.r), za = rausch2(rel / uS * 5.3 + uQ0 * 5.3 + 3.), zb = rausch2(rel / uS * 1.7 + uQ0 * 1.7); float br = (.0045 + .036 * sch * sch) * smoothstep(.04, .4, sch) * mix(.15, 1., smoothstep(-.12, .12, sch * .72 - kante)) * (.5 + .8 * zb); rand = max(0., rand + (za - .5) * mix(min(.08, br * 1.5), .08, offen));
      float fu = (1. - smoothstep(br * .5, br + .01 + px / uS * .6, rand)) * smoothstep(.0012, .0035, br), hell = (1. - smoothstep(br, br * 2.6 + .02, rand)) * step(.002, br); f = mix(f, f * 1.15 + vec3(.05, .03, .014), hell * .55 * (1. - offen)); f = mix(f, vec3(.02, .012, .007), fu * (1. - offen));
      float lippe = offen * (1. - smoothstep(.02, .15 + .1 * kante, rand + (h - .2) * .12)); if (lippe > 0.) { vec3 e2 = zweiLagen(tErde, w, max(1., uVB * .3), dx, dy); f = mix(f, e2 * vec3(1.5, 1.15, .8), lippe * .9); h = mix(h, .1, lippe); }
      return vec4(f, h * (1. - fu * .8));
    }
    `;
    const RELIEF = /* glsl */ `
    vec3 relief(vec3 p, vec3 n, float h, float st) { vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * st; g *= min(1., .34 * abs(det) / max(length(g), 1e-9)); return normalize(abs(det) * n - g); }
    `;
    const WAND_V = /* glsl */ `
    uniform highp sampler2D uRand; attribute vec2 aOrt; varying vec3 vRel; varying float vT; varying vec2 vDir;
    void main() {
      float w = aOrt.x / 192. * TAU, t = aOrt.y; vec2 d = vec2(cos(w), sin(w)); float rd = texelFetch(uRand, ivec2(int(aOrt.x + .5) % 192, 0), 0).r;
      vec3 p = vec3(d.x * rd + uLoch.x, -t * uR, d.y * rd + uLoch.y); float lg = log2(uR), fl = floor(lg), ft = smoothstep(.1, .9, lg - fl), k1 = exp2(-fl), k2 = k1 * .5;
      float n = mix(rausch3(p * k1 * 1.7), rausch3(p * k2 * 1.7), ft), m = mix(rausch3(p * k1 * 4.3 + 9.), rausch3(p * k2 * 4.3 + 9.), ft);
      float la = t * 3. + n * 1.3, st = floor(la) + smoothstep(.0, .5, fract(la)) - la + .5; // Bänke im Fels
      float tief = smoothstep(.05, .5, t), r = rd / uR; r += .035 * (1. - tief) * smoothstep(0., .03, t); r -= .13 * smoothstep(.15, 2.2, t) + tief * (.24 * (n - .5) + .13 * (abs(m - .5) * 2. - .5)) - .085 * st * smoothstep(.35, .7, t) ; r -= .06 * (m - .5) * smoothstep(0., .1, t);
      vRel = vec3(d.x * r * uR, -(t + .012) * uR, d.y * r * uR); vT = t; vDir = d; gl_Position = projectionMatrix * modelViewMatrix * vec4(vRel, 1.);
    }`;
    const WAND_F = /* glsl */ `
    varying vec3 vRel; varying float vT; varying vec2 vDir;
    vec3 schicht(vec2 uv, float t, float dunkel, vec2 fx, vec2 fy, float k) { vec2 q = vec2(uv.x * k / 2.6, 1. - clamp(t / 1.5, 0., .985)); vec3 a = textureGrad(tWand, q, vec2(fx.x * k / 2.6, -fx.y / 1.5), vec2(fy.x * k / 2.6, -fy.y / 1.5)).rgb; vec3 b = textureGrad(tFels, vec2(uv.x, uv.y) * k * .9, vec2(fx.x, fx.y * uR) * k * .9, vec2(fy.x, fy.y * uR) * k * .9).rgb; return mix(a, b * vec3(.82, .72, .62) * .8, dunkel); }
    void main() {
      vec2 w = vRel.xz + uLochM; float lg = log2(uR), fl = floor(lg), ft = smoothstep(.3, .7, lg - fl), k1 = exp2(-fl), k2 = k1 * .5;
      float t = vT + (rausch3(vec3(w * k1 * .9, 3.)) - .5) * .16 * smoothstep(.05, .4, vT), du = smoothstep(1.02, 1.3, t); vec2 g = vec2(vT, 0.); float tx = dFdx(vT), ty = dFdy(vT);
      float bx = pow(abs(vDir.y), 3.), bz = pow(abs(vDir.x), 3.); bx /= bx + bz; vec2 X = vec2(w.x, vRel.y), Z = vec2(w.y, vRel.y); vec3 c = vec3(0.);
      vec2 Xx = vec2(dFdx(w.x), tx), Xy = vec2(dFdy(w.x), ty), Zx = vec2(dFdx(w.y), tx), Zy = vec2(dFdy(w.y), ty);
      if (bx > .02) c += bx * mix(schicht(X, t, du, Xx, Xy, k1), schicht(X, t, du, Xx, Xy, k2), ft);
      if (bx < .98) c += (1. - bx) * mix(schicht(Z + 5., t, du, Zx, Zy, k1), schicht(Z + 5., t, du, Zx, Zy, k2), ft);
      c = mix(c, c * vec3(1.18, .98, .76), (1. - smoothstep(.35, .75, t)) * .6); // Lehm wärmer
      vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel))); if (dot(n, uKam - vRel) < 0.) n = -n; float h = dot(c, vec3(.45, .4, .3)); c *= mix(.5, 1.45, smoothstep(.02, .3, h)); 
      float li = imLicht(vRel, .07), nd = max(0., dot(n, uSonne)); vec3 sonne = vec3(1., .78, .54) * 4. * nd * li * smoothstep(-.01, .07, vT); float ao = exp(-1.45 * vT) * (.45 + .55 * smoothstep(0., .06, vT)); 
      vec3 himmel = mix(vec3(.62, .6, .66), vec3(.9, .72, .5), .35) * (.55 + .45 * n.y) * 1.5 * ao; vec3 rueck = vec3(1., .6, .32) * .55 * max(0., -dot(vDir, normalize(uSonne.xz)) * -1.) * exp(-1.3 * vT);
      vec3 f = c * (sonne + himmel + rueck); f *= 1. - smoothstep(.95, 2.0, vT); 
      gl_FragColor = vec4(f, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);
    }`;
    const STAUB_V = /* glsl */ `
    attribute vec3 aPos; attribute vec4 aArt; attribute vec4 aFarbe; varying vec2 vUv, vOrt; varying vec4 vFarbe; varying float vY, vGr; varying vec3 vRel;
    void main() { float s = sin(aArt.y), c = cos(aArt.y); vec2 q = mat2(c, s, -s, c) * position.xy; vec4 m = modelViewMatrix * vec4(aPos, 1.); m.xy += q * aArt.x; m.z += aArt.x * .22; gl_Position = projectionMatrix * m; float k = mod(aArt.w, 4.); vUv = (uv + vec2(mod(k, 2.), floor(k * .5))) * .5; vOrt = position.xy; vFarbe = aFarbe; vGr = aArt.x; vRel = aPos + (vec4(q * aArt.x, 0., 0.) * viewMatrix).xyz; vY = aArt.w >= 4. ? 9e9 : vRel.y; vFarbe.a *= aArt.z; }`;
    const STAUB_F = /* glsl */ `
    uniform sampler2D tStaub; varying vec2 vUv, vOrt; varying vec4 vFarbe; varying float vY, vGr; varying vec3 vRel;
    void main() { float t = texture2D(tStaub, vUv).g, a = smoothstep(.03, .55, t) * vFarbe.a * smoothstep(-.05, .28, vY / vGr); if (a < .004) discard; vec3 f = vFarbe.rgb * (.42 + t * 1.05) * (1. + .22 * dot(normalize(vec3(vOrt, .4)), normalize((viewMatrix * vec4(uSonne, 0.)).xyz)));
      if (vRel.y < 0.) { float d = -vRel.y / uR; f *= mix(.38, 1., imLicht(vRel, .25)) * exp(-.55 * d); } gl_FragColor = vec4(dunst(f, vRel) * a, a); }`;
    return { KOPF, STADT_G, BODEN, RELIEF, WAND_V, WAND_F, STAUB_V, STAUB_F };
  })();

  // ---------------------------------------------------------------------------
  // 3  Der Boden aus Schollen
  // ---------------------------------------------------------------------------
  const Schollen = (() => {
    const { TAU, klemm, mix } = Regeln;
    // Der Boden besteht aus Schollen (Voronoi-Zellen). Diese Datei weiss, welche noch da sind, bricht sie an der Lochkante heraus und schliesst sie hinter dem Loch wieder.
    // Der Shader (Abschnitt 2) rechnet mit denselben Formeln: Jede Änderung an warp() oder am Raster muss an beiden Orten passieren.
    const N = 128, k = TAU / N, sin = Math.sin;
    const warpX = (x, z) => .17 * sin(k * (37 * z + 11 * x)) + .075 * sin(k * (83 * z - 29 * x) + 1.7);
    const warpZ = (x, z) => .17 * sin(k * (41 * x - 13 * z) + .6) + .075 * sin(k * (79 * x + 31 * z) + 4.1);
    const ECKEN = 192, MAX = 110, VERT = MAX * 46;

    function feldNeu() {
      const saat = new Float32Array(N * N * 4), zust = new Uint8Array(N * N * 4), erde = new Float32Array(N * N), schaden = new Float32Array(N * N), weg = new Uint8Array(N * N), zufall = new Float32Array(N * N), bx = new Int32Array(N * N).fill(1e9), bz = new Int32Array(N * N);
      for (let i = 0; i < N * N; i++) { saat[i * 4] = .1 + Math.random() * .8; saat[i * 4 + 1] = .1 + Math.random() * .8; zufall[i] = Math.random(); }
      const rand = new Float32Array(ECKEN), f = { saat, zust, rand, s: 0, ox: 0, oz: 0, qx: 0, qz: 0, stuecke: [], erde };
      const pos = new Float32Array(VERT * 3), ruhe = new Float32Array(VERT * 2), art = new Float32Array(VERT * 2), idx = new Uint16Array(MAX * 44 * 3); Object.assign(f, { pos, ruhe, art, idx, nV: 0, nI: 0 });
      const platz = (ix, iz) => (((iz % N) + N) % N) * N + (((ix % N) + N) % N);
      // Nächste Scholle an einem Ort (relativ zum Loch)
      let gx = 0, gz = 0;
      function finde(x, z) {
        let qx = x / f.s + f.qx, qz = z / f.s + f.qz; const ax = qx + f.mx, az = qz + f.mz; qx += warpX(ax, az); qz += warpZ(ax, az); const cx = Math.floor(qx), cz = Math.floor(qz), fx = qx - cx, fz = qz - cz; let b = 99, wo = 0;
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = platz(cx + i + f.ox, cz + j + f.oz), rx = i + saat[p * 4] - fx, rz = j + saat[p * 4 + 1] - fz, d = rx * rx + rz * rz; if (d < b) { b = d; wo = p; gx = cx + i; gz = cz + j; } }
        return wo;
      }
      const zurueck = (qx, qz) => { let x = qx, z = qz; for (let i = 0; i < 3; i++) { const a = warpX(x + f.mx, z + f.mz), b = warpZ(x + f.mx, z + f.mz); x = qx - a; z = qz - b; } return [(x - f.qx) * f.s, (z - f.qz) * f.s]; };
      function vieleck(ix, iz) { // Zelle ix, iz (relativ zu ox, oz) als Vieleck in Metern
        const p0 = platz(ix + f.ox, iz + f.oz), sx = ix + saat[p0 * 4], sz = iz + saat[p0 * 4 + 1]; let P = [[sx - 1.6, sz - 1.6], [sx + 1.6, sz - 1.6], [sx + 1.6, sz + 1.6], [sx - 1.6, sz + 1.6]];
        for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if (i || j) {
          const p = platz(ix + i + f.ox, iz + j + f.oz), nx = ix + i + saat[p * 4] - sx, nz = iz + j + saat[p * 4 + 1] - sz, c = (nx * nx + nz * nz) / 2, Q = [];
          for (let a = 0; a < P.length; a++) { const A = P[a], B = P[(a + 1) % P.length], da = (A[0] - sx) * nx + (A[1] - sz) * nz - c, db = (B[0] - sx) * nx + (B[1] - sz) * nz - c; if (da <= 0) Q.push(A); if (da < 0 !== db < 0) { const t = da / (da - db); Q.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } P = Q;
        }
        const aus = []; for (let a = 0; a < P.length; a++) { const A = P[a], B = P[(a + 1) % P.length]; aus.push(A); if (Math.hypot(B[0] - A[0], B[1] - A[1]) > .42) aus.push([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]); }
        return aus.slice(0, 14).map(([x, z]) => zurueck(x, z));
      }
      f.raster = (sp, R) => {
        const wunsch = f.s ? f.s / R : 0; if (f.s && wunsch > .25 && wunsch < .56) { lage(sp); return false; }
        const alt = f.s ? { s: f.s, erde: erde.slice(), bx: bx.slice(), bz: bz.slice() } : null; f.s = 2 ** Math.round(Math.log2(R * .38)); lage(sp); bx.fill(1e9);
        fenster(sp, (p, x, z) => { weg[p] = Math.hypot(x, z) < R ? 1 : 0; erde[p] = 0; schaden[p] = 0; if (alt) { const ax = Math.floor((x + sp.x) / alt.s), az = Math.floor((z + sp.z) / alt.s), a = platz(ax, az); if (alt.bx[a] === ax && alt.bz[a] === az) erde[p] = alt.erde[a]; } });
        f.stuecke = f.stuecke.filter((c) => c.art === "faellt"); return !!alt;
      };
      function lage(sp) { f.ox = Math.floor(sp.x / f.s); f.oz = Math.floor(sp.z / f.s); f.qx = sp.x / f.s - f.ox; f.qz = sp.z / f.s - f.oz; f.mx = ((f.ox % N) + N) % N; f.mz = ((f.oz % N) + N) % N; }
      let lx = 1e9, lz = 0;
      function fenster(sp, neu) { lx = f.ox; lz = f.oz; for (let j = -64; j < 64; j++) for (let i = -64; i < 64; i++) { const ix = f.ox + i, iz = f.oz + j, p = platz(ix, iz); if (bx[p] === ix && bz[p] === iz) continue; bx[p] = ix; bz[p] = iz; neu(p, (i + saat[p * 4] - f.qx) * f.s, (j + saat[p * 4 + 1] - f.qz) * f.s); } }
      f.schritt = (sp, R, dt, los) => {
        if (f.ox !== lx || f.oz !== lz) fenster(sp, (p) => { weg[p] = 0; erde[p] = 0; schaden[p] = 0; });
        const vx = sp.v[0], vz = sp.v[1], T = .23, v = Math.hypot(vx, vz), n = Math.ceil((R * 2.2 + v * T) / f.s) + 1;
        for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
          const p = platz(i + f.ox, j + f.oz); let x = i + saat[p * 4], z = j + saat[p * 4 + 1]; x = (x - warpX(x + f.mx, z + f.mz) - f.qx) * f.s; z = (z - warpZ(x / f.s + f.qx + f.mx, z + f.mz) - f.qz) * f.s;
          const a = Math.hypot(x, z), t = v > 0 ? klemm((x * vx + z * vz) / (v * v), 0, T) : 0, seg = Math.hypot(x - vx * t, z - vz * t), q = zufall[p];
          if (!weg[p]) {
            const soll = klemm((R * 1.8 - seg) / (R * .75), 0, 1) * (.62 + .38 * q); schaden[p] = soll > schaden[p] ? Math.min(soll, schaden[p] + dt * 6) : Math.max(0, schaden[p] - dt * .12);
            if (seg < R * (.9 + .15 * q) && (seg < R * .86 || a > R * .5)) { weg[p] = 1; const da = f.stuecke.find((c) => c.p === p && c.art === "steigt"); if (da) { da.art = "faellt"; da.vy = 0; } else if (f.stuecke.length < MAX) { const P = vieleck(i, j); if (P.length > 2) { const w = Math.atan2(-z, -x), c = { p, ix: i + f.ox, iz: j + f.oz, x, z, y: 0, vy: 0, P: P.map(([px, pz]) => [px - x, pz - z]), wx: Math.sin(w), wz: -Math.cos(w), a: 0, va: 0, warte: a < R * .8 ? 0 :   .03 + .1 * q, t: 0, art: "wackelt", dick: f.s * mix(.38, .7, q), erde: erde[p] / 1 }; f.stuecke.push(c); los("bricht", x, z, f.s); } } }
          } else if (a > R * (1.08 + .1 * q) && x * vx + z * vz <= 0 && !f.stuecke.some((c) => c.p === p && c.art === "steigt")) {
            if (f.stuecke.length < MAX) { const P = vieleck(i, j); f.stuecke.push({ p, ix: i + f.ox, iz: j + f.oz, x, z, y: -f.s * 1.2, vy: 0, P: P.map(([px, pz]) => [px - x, pz - z]), wx: 1, wz: 0, a: 0, va: 0, t: 0, art: "steigt", dick: f.s * .5, erde: 1 }); los("schliesst", x, z, f.s); } else { weg[p] = 0; erde[p] = 1; }
          }
        }
        const g = R * 12, lauf = [];
        for (const c of f.stuecke) {
          c.t += dt; const fest = c.art !== "faellt"; const m = fest ? 1 : Math.exp(-c.t2 * 7); c.x -= vx * dt * m; c.z -= vz * dt * m;
          if (c.art === "wackelt") { const u = klemm(c.t / c.warte, 0, 1); c.y = -f.s * .13 * u * u; c.a = .13 * u * u; if (c.t >= c.warte) { c.art = "faellt"; c.t2 = 0; c.vy = -R * .9; c.va = mix(1.2, 5, Math.random()); } lauf.push(c); }
          else if (c.art === "steigt") { const u = klemm(c.t / .26, 0, 1); c.y = -f.s * 1.2 * (1 - u) ** 2; if (u >= 1) { weg[c.p] = 0; if (bx[c.p] === c.ix && bz[c.p] === c.iz) { erde[c.p] = 1; schaden[c.p] = 0; } } else lauf.push(c); }
          else { c.t2 = (c.t2 || 0) + dt; c.vy -= g * dt; c.y += c.vy * dt; c.a += c.va * dt; const a = Math.hypot(c.x, c.z) || 1; c.x -= c.x / a * R * .55 * dt; c.z -= c.z / a * R * .55 * dt; if (c.y > -2.5 * R) lauf.push(c); }
        }
        f.stuecke = lauf;
        for (let p = 0; p < N * N; p++) { if (erde[p] > 0) erde[p] = Math.max(0, erde[p] - dt * .055); zust[p * 4] = weg[p] * 255; zust[p * 4 + 1] = erde[p] * 255; zust[p * 4 + 2] = schaden[p] * 255; }
        // Umriss des Lochs: für jede Richtung die äusserste fehlende Scholle
        for (let i = 0; i < ECKEN; i++) { const w = i / ECKEN * TAU, c = Math.cos(w), s = Math.sin(w), st = R * .07; let r = R * 1.55, d = 0; while (r > R * .5 && !weg[finde(c * r, s * r)]) r -= st; let a = r, b = r + st; for (d = 0; d < 3; d++) { const m = (a + b) / 2; if (weg[finde(c * m, s * m)]) a = m; else b = m; } rand[i] = b; }
        // Schollen als Körper: oben derselbe Boden wie vorher, seitlich Erde
        let v0 = 0, i0 = 0;
        for (const c of f.stuecke) {
          const n = c.P.length; if (n < 3 || v0 + n * 3 + 1 > VERT) continue; const ca = Math.cos(c.a), sa = Math.sin(c.a), rx = c.x + (c.art === "faellt" ? 0 : 0), basis = v0, restX = c.ix * f.s - sp.x, restZ = c.iz * f.s - sp.z; if (c.rx === undefined) { c.rx = c.x - restX; c.rz = c.z - restZ; }
          const setz = (px, py, pz, tief, x0, z0) => { const h = px * c.wz * -1 + pz * c.wx, ax = -c.wz, az = c.wx, l = h, qx = px - ax * l, qz = pz - az * l; /* Drehung um die Achse (wx, wz) */ const y2 = py * ca - l * sa, l2 = py * sa + l * ca; pos[v0 * 3] = rx + qx + ax * l2; pos[v0 * 3 + 1] = c.y + y2; pos[v0 * 3 + 2] = c.z + qz + az * l2; ruhe[v0 * 2] = restX + c.rx + x0; ruhe[v0 * 2 + 1] = restZ + c.rz + z0; art[v0 * 2] = tief; art[v0 * 2 + 1] = c.erde; v0++; };
          for (const [x, z] of c.P) setz(x, 0, z, 0, x, z); for (const [x, z] of c.P) setz(x, 0, z, .02, x, z); c.P.forEach(([x, z], i) => { const e = .72 + .2 * ((i * 7) % 5) / 5; setz(x * e, -c.dick * (.7 + .5 * ((i * 3) % 4) / 4), z * e, 1, x, z); }); setz(0, -c.dick * 1.25, 0, 1.2, 0, 0);
          for (let i = 1; i < n - 1; i++) { idx[i0++] = basis; idx[i0++] = basis + i + 1; idx[i0++] = basis + i; }
          for (let i = 0; i < n; i++) { const e = (i + 1) % n, o = basis + n, u = basis + 2 * n; idx[i0++] = o + i; idx[i0++] = o + e; idx[i0++] = u + i; idx[i0++] = o + e; idx[i0++] = u + e; idx[i0++] = u + i; idx[i0++] = u + i; idx[i0++] = u + e; idx[i0++] = basis + 3 * n; }
        }
        f.nV = v0; f.nI = i0;
      };
      f.randBei = (x, z) => { const w = Math.atan2(z, x); return rand[Math.round((w < 0 ? w + TAU : w) / TAU * ECKEN) % ECKEN]; };
      return f;
    }
    return { warpX, warpZ, ECKEN, MAX, VERT, feldNeu };
  })();

  // ---------------------------------------------------------------------------
  // 4  Die Häuser der Stadt
  // ---------------------------------------------------------------------------
  const Stadt = (() => {
    // Die Häuser der Stadt, gebaut aus Quadern mit Fotofassaden. Masse in Metern, am Schluss auf Breite 1 gebracht wie alle Modelle.
    // UV: 0–50 Fassade (kachelt), ab 100 Dachblatt, ab 200 Geschossdecken im Innern (nur zu sehen, wenn das Haus zerbricht).
    // Felder und Geschosse je Kachel, Feldbreite und Geschosshöhe in Metern
    const FASSADE = { "f-glas": [6, 6, 3.1, 3.7], "f-stein": [8, 6, 3, 3.7], "f-beton": [6, 7, 3.3, 3.5], "f-wohn": [6, 5, 3.1, 3.1], stadion: [1, 1, 1, 1] };

    function bauer(fassade) {
      const [nx, ny, fb, gh] = FASSADE[fassade], P = [], N = [], U = [], I = [], IP = [], IN = [], IU = [], II = [];
      function vier(p, n, u, innen) { const [A, B, C, D] = innen ? [IP, IN, IU, II] : [P, N, U, I], o = A.length / 3; for (let i = 0; i < 4; i++) { A.push(...p[i]); B.push(...n); C.push(...u[i]); } D.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const b = {
        // Quader: Mitte x/z, Breite w, Tiefe d, von y0 bis y1. dach: Viertel des Dachblatts (0–3)
        quader(x, z, w, d, y0, y1, { dach = 0, glatt = false, rand = .9, decken = true } = {}) {
          const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, yo = y1 + rand, dx = (dach % 2) * .5, dy = Math.floor(dach / 2) * .5, D = (s, t) => [100 + dx + .006 + s * .488, dy + .006 + t * .488], v0 = y0 / gh / ny, v1 = yo / gh / ny;
          const wand = (a, c, n, l) => { const f = Math.max(1, Math.round(l / fb)) / nx, s = Math.round(a[0] * 7 + a[1] * 3) / nx, u = glatt ? [D(.1, .9), D(.3, .9), D(.3, .97), D(.1, .97)] : [[s % 1 + 1, v0], [s % 1 + 1 + f, v0], [s % 1 + 1 + f, v1], [s % 1 + 1, v1]]; vier([[a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], yo, c[1]], [a[0], yo, a[1]]], n, u); };
          wand([x0, z1], [x1, z1], [0, 0, 1], w); wand([x1, z1], [x1, z0], [1, 0, 0], d); wand([x1, z0], [x0, z0], [0, 0, -1], w); wand([x0, z0], [x0, z1], [-1, 0, 0], d);
          const e = rand > 0 ? Math.min(.6, w * .06) : 0, a0 = x0 + e, a1 = x1 - e, c0 = z0 + e, c1 = z1 - e;
          vier([[a0, y1, c1], [a1, y1, c1], [a1, y1, c0], [a0, y1, c0]], [0, 1, 0], glatt ? [D(.06, .5), D(.16, .5), D(.16, .42), D(.06, .42)] : [D(0, 1), D(1, 1), D(1, 0), D(0, 0)]);
          if (rand > 0) { const q = [D(.02, .985), D(.2, .985), D(.2, .995), D(.02, .995)]; for (const [p, r, s, t, n] of [[[x0, z1], [x1, z1], [a1, c1], [a0, c1], [0, 0, -1]], [[x1, z1], [x1, z0], [a1, c0], [a1, c1], [-1, 0, 0]], [[x1, z0], [x0, z0], [a0, c0], [a1, c0], [0, 0, 1]], [[x0, z0], [x0, z1], [a0, c1], [a0, c0], [1, 0, 0]]]) { vier([[p[0], yo, p[1]], [r[0], yo, r[1]], [s[0], yo, s[1]], [t[0], yo, t[1]]], [0, 1, 0], q); vier([[t[0], yo, t[1]], [s[0], yo, s[1]], [s[0], y1, s[1]], [t[0], y1, t[1]]], n, q); } }
          if (decken) { const ab = Math.max(gh, (y1 - y0) / 26); for (let y = y0 + ab; y < y1 - 1; y += ab) for (const [h, n] of [[.45, 1], [0, -1]]) { const p = [[x0 + .1, y + h, z1 - .1], [x1 - .1, y + h, z1 - .1], [x1 - .1, y + h, z0 + .1], [x0 + .1, y + h, z0 + .1]]; vier(n > 0 ? p : p.reverse(), [0, n, 0], [[200, 0], [201, 0], [201, 1], [200, 1]], true); } }
          return b;
        },
        vier, // einzelne Fläche: vier Ecken, Richtung, vier UV
        kasten(x, z, w, d, y0, h, dach = 0) { return b.quader(x, z, w, d, y0, y0 + h, { dach, glatt: true, rand: 0, decken: false }); },
        fertig() {
          let x = 0, h = 0; for (let i = 0; i < P.length; i += 3) { x = Math.max(x, Math.abs(P[i]), Math.abs(P[i + 2])); h = Math.max(h, P[i + 1]); } const f = .5 / x; let mx = 0, mz = 0; for (let i = 0; i < P.length; i += 3) { mx = Math.max(mx, Math.abs(P[i])); mz = Math.max(mz, Math.abs(P[i + 2])); }
          const geo = (P, N, U, I) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P.map((v) => v * f), 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
          const o = P.length / 3; return { masse: [2 * mx * f, b.hoch * f, 2 * mz * f], ganz: geo(P, N, U, I), bruch: geo([...P, ...IP], [...N, ...IN], [...U, ...IU], [...I, ...II.map((i) => i + o)]) };
        },
      };
      return b;
    }
    const U = -3; // so tief stecken die Mauern im Boden, damit an Hängen nichts schwebt
    function bau(fassade, f) { const b = bauer(fassade); b.hoch = f(b); return { fassade, ...b.fertig() }; }

    const BAUTEN = {
      // Wolkenkratzer: Glas mit schräg versetztem Kopf
      turm: () => bau("f-glas", (b) => { b.quader(0, 0, 42, 40, U, 11, { dach: 0 }).quader(0, 0, 34, 34, 11, 92, { dach: 0 }).quader(-3.5, 2, 25, 27, 92, 114, { dach: 2 }).kasten(-13, 11.5, 5, 5, 114, 4.5).kasten(5.5, -8, 4, 4, 114, 3).kasten(11, -10, 7, 6, 92, 3.2).kasten(-13, 11.5, .7, .7, 118, 22, 1); return 116; }),
      // Wolkenkratzer: Kalkstein mit Absätzen und Spitze
      turm2: () => bau("f-stein", (b) => { b.quader(0, 0, 42, 40, U, 26, { dach: 3 }).quader(0, 0, 34, 32, 26, 64, { dach: 3 }).quader(0, 0, 26, 25, 64, 98, { dach: 0 }).quader(0, 0, 17, 17, 98, 114, { dach: 0 }).quader(0, 0, 9, 9, 114, 122, { dach: 0, decken: false }).kasten(0, 0, 4, 4, 122, 7, 1).kasten(0, 0, 1, 1, 129, 16, 1).kasten(16, 15, 5, 4, 26, 3).kasten(-17, -12, 4, 6, 26, 3.4); return 122; }),
      hochhaus: () => bau("f-beton", (b) => { b.quader(0, 3, 29, 24, U, 8, { dach: 1 }).quader(0, 0, 26, 16.5, 8, 66, { dach: 0 }).kasten(-3, 0, 8, 6, 66, 4).kasten(6, 2, 4, 3, 66, 2.2).kasten(-10, -3, .4, .4, 66, 11, 1); return 66; }),
      hochhaus2: () => bau("f-glas", (b) => { b.quader(0, 0, 27, 25, U, 58, { dach: 1 }).quader(-5, 0, 15, 20, 58, 71, { dach: 2 }).kasten(-10, 7, 4, 4, 71, 3); return 71; }),
      hochhaus3: () => bau("f-stein", (b) => { b.quader(0, 0, 28, 24, U, 40, { dach: 3 }).quader(0, 0, 21, 18, 40, 60, { dach: 3 }).kasten(3, 2, 6, 5, 60, 4).kasten(-9, 8, 4, 4, 40, 3); return 60; }),
      buero: () => bau("f-beton", (b) => { b.quader(0, 0, 20, 16.5, U, 24.5, { dach: 0 }).kasten(2, 0, 6, 5, 24.5, 3); return 24.5; }),
      buero2: () => bau("f-glas", (b) => { b.quader(0, 0, 20, 18, U, 8, { dach: 1 }).quader(-1.5, 0, 16, 15, 8, 30, { dach: 1 }).kasten(3, 3, 4, 3, 30, 2.4); return 30; }),
      buero3: () => bau("f-stein", (b) => { b.quader(0, 0, 21, 18, U, 26, { dach: 3 }).kasten(-5, -4, 4, 4, 26, 2.6); return 26; }),
      // Stadion: ovale Ringe aus Aussenwand, Dach und Rängen um das Spielfeld
      stadion: () => bau("stadion", (b) => {
        const N = 40, ort = (i, a, c) => { const w = i / N * Math.PI * 2, x = Math.cos(w), z = Math.sin(w), k = (Math.abs(x) ** 2.7 + Math.abs(z) ** 2.7) ** (-1 / 2.7); return [x * k * a, z * k * c]; };
        const ring = (a0, c0, y0, a1, c1, y1, v0, v1, mal, um) => { for (let i = 0; i < N; i++) { const [px, pz] = ort(i, a0, c0), [qx, qz] = ort(i + 1, a0, c0), [rx, rz] = ort(i + 1, a1, c1), [sx, sz] = ort(i, a1, c1), p = [[px, y0, pz], [qx, y0, qz], [rx, y1, rz], [sx, y1, sz]], u = [[i / N * mal, v0], [(i + 1) / N * mal, v0], [(i + 1) / N * mal, v1], [i / N * mal, v1]], e = [qx - px, 0, qz - pz], f = [sx - px, y1 - y0, sz - pz]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l * (um ? 1 : -1)); b.vier(um ? p : [p[1], p[0], p[3], p[2]], um ? n : n, um ? u : [u[1], u[0], u[3], u[2]]); } };
        const V = (y) => 1 - y / 2048; ring(37, 30.5, U, 39, 32.5, 13.5, V(1195), V(805), 5, false); ring(39.6, 33, 13.5, 31, 24.4, 16.6, V(795), V(405), 4, false); ring(31, 24.4, 16.6, 38.6, 32, 12.6, V(700), V(500), 4, false);
        ring(22.6, 15.6, 1, 38.2, 31.6, 13, V(395), V(5), 4, true); ring(22.6, 15.6, 0, 22.6, 15.6, 1, V(1160), V(1130), 4, true);
        b.vier([[-23, .3, 16], [23, .3, 16], [23, .3, -16], [-23, .3, -16]], [0, 1, 0], [[.002, V(2044)], [.632, V(2044)], [.632, V(1204)], [.002, V(1204)]]);
        const grau = (y0, y1, u0 = 1420) => [[u0 / 2048, V(1900)], [(u0 + 200) / 2048, V(1900)], [(u0 + 200) / 2048, V(1300)], [u0 / 2048, V(1300)]], mast = (x, z, w, y0, y1, u0) => { for (const [ax, az, bx, bz, n] of [[-1, 1, 1, 1, [0, 0, 1]], [1, 1, 1, -1, [1, 0, 0]], [1, -1, -1, -1, [0, 0, -1]], [-1, -1, -1, 1, [-1, 0, 0]]]) b.vier([[x + ax * w, y0, z + az * w], [x + bx * w, y0, z + bz * w], [x + bx * w, y1, z + bz * w], [x + ax * w, y1, z + az * w]], n, grau(0, 0, u0)); b.vier([[x - w, y1, z + w], [x + w, y1, z + w], [x + w, y1, z - w], [x - w, y1, z - w]], [0, 1, 0], grau()); };
        for (const x of [-1, 1]) for (const z of [-1, 1]) { mast(x * 34, z * 28, .7, U, 27, 1420); mast(x * 34, z * 28, 2.1, 27, 31, 1760); }
        return 16.6;
      }),
      wohnblock: () => bau("f-wohn", (b) => { b.quader(0, 0, 15.5, 12.4, U, 15.6, { dach: 3 }).kasten(4, 3, 2, 1.4, 15.6, 2.2, 3); return 15.6; }),
      wohnblock2: () => bau("f-wohn", (b) => { b.quader(0, 3, 15.5, 9.3, U, 18.6, { dach: 0 }).quader(-4.6, -4.7, 6.2, 6.2, U, 12.4, { dach: 3 }).kasten(3, 3, 3, 2.4, 18.6, 2.2); return 18.6; }),
    };
    const ARTEN = { turm: ["turm", "turm2"], hochhaus: ["hochhaus", "hochhaus2", "hochhaus3"], buero: ["buero", "buero2", "buero3"], wohnblock: ["wohnblock", "wohnblock2"], chalet: ["chalet", "chalet2"] };
    return { BAUTEN, ARTEN };
  })();

  // ---------------------------------------------------------------------------
  // 5  Das Bild
  // ---------------------------------------------------------------------------
  const Bild = (() => {
    const { KLASSEN, MISCHER_KLASSE, TAU, klemm, mix, strasse, stadtBei } = Regeln, { BAUTEN, ARTEN } = Stadt, { KOPF, BODEN, RELIEF, WAND_V, WAND_F, STAUB_V, STAUB_F } = Glsl, { feldNeu, ECKEN, VERT } = Schollen;
    // three.js zeichnet die Welt rund um das Loch. Das Loch steht immer im Nullpunkt, die Welt zieht darunter durch.
    const strassAb = (x, z) => Math.abs(strasse(x, z).ab);
    const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
    const GLATT = new Set(["schaf", "kuh", "wanderer", "kanne", "heuballen", "tanne"]), ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

    async function weltNeu(leinwand, gl2, fortschritt) {
      // --- Laden
      let da = 0; const soll = KLASSEN.length + 15, fertig = (x) => { fortschritt(++da / soll); return x; };
      async function textur(n, { wdh = true, farbe = true, aniso = 8, kipp = false } = {}) {
        const b = new Image(); b.src = ORT + n + ".webp" + STAND; await b.decode(); const t = new T.Texture(b); t.wrapS = t.wrapT = wdh ? T.RepeatWrapping : T.ClampToEdgeWrapping; if (farbe) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.flipY = kipp; t.needsUpdate = true; return fertig(t);
      }
      // modelle.bin: Länge des Kopfs (Uint32), Kopf als JSON, dann die Netze. Je Netz p (Orte), u (Bild), i (Dreiecke) als [Byte, Anzahl].
      async function modelleHolen() {
        const b = await (await hol("modelle.bin")).arrayBuffer(), n = new DataView(b).getUint32(0, true), k = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), ab = 4 + n, teil = ([wo, wie], Typ) => new Typ(b, ab + wo, wie);
        for (const m of Object.values(k)) for (const a of ["nah", "fern"]) { const [p, u, i] = m[a]; m[a] = { p: teil(p, Int16Array), u: teil(u, Uint16Array), i: teil(i, Uint16Array) }; } return k;
      }
      const alleK = [...KLASSEN, MISCHER_KLASSE], [modelle, tWiese, tAlm, tAsph, tErde, tWand, tFels, tStaub, tPano, tBusch, tBaum, ...tK] = await Promise.all([modelleHolen().then(fertig), textur("wiese"), textur("alm"), textur("asphalt"), textur("erde"), textur("wand", { kipp: true }), textur("fels"), textur("staub", { wdh: false, farbe: false, aniso: 1, kipp: true }), textur("panorama", { wdh: false, kipp: true }), textur("buesche", { wdh: false, kipp: true }), textur("baeume", { wdh: false, kipp: true }), ...alleK.map((k) => (BAUTEN[k.id] ? null : textur(k.id, { wdh: false, aniso: 4 })))]);
      const [tChalet2, tDach, ...tF] = await Promise.all([textur("chalet2", { wdh: false, aniso: 4 }), textur("dach"), ...["f-glas", "f-stein", "f-beton", "f-wohn", "stadion"].map((n) => textur(n, { kipp: true }))]), fassaden = { stadion: tF[4], "f-glas": tF[0], "f-stein": tF[1], "f-beton": tF[2], "f-wohn": tF[3] };

      const gl = new T.WebGLRenderer({ canvas: leinwand, context: gl2, antialias: true, powerPreference: "high-performance" }); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.02; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor("#0a0705");
      const szene = new T.Scene(), kam = new T.PerspectiveCamera(50, 1, .1, 1000), sonne = new T.DirectionalLight("#ffc98a", 4.3), himmel = new T.HemisphereLight("#c3d2ee", "#7a6242", 1.05); szene.add(sonne, sonne.target, himmel);
      const SONNE = new T.Vector3(.8, .62, -.3).normalize(); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -.0006; sonne.shadow.normalBias = .02;
      const feld = feldNeu(), dt32 = (a, w, h, f, t) => { const x = new T.DataTexture(a, w, h, f, t); x.needsUpdate = true; return x; };
      const tSaat = dt32(feld.saat, 128, 128, T.RGBAFormat, T.FloatType), tZust = dt32(feld.zust, 128, 128, T.RGBAFormat, T.UnsignedByteType), tRand = dt32(feld.rand, ECKEN, 1, T.RedFormat, T.FloatType); tZust.wrapS = tZust.wrapT = T.RepeatWrapping; tZust.magFilter = tZust.minFilter = T.LinearFilter; tZust.needsUpdate = true;
      const U = { uLoch: { value: new T.Vector2() }, uLochM: { value: new T.Vector2() }, uQ0: { value: new T.Vector2() }, uO: { value: new T.Vector2() }, uR: { value: 1 }, uVB: { value: 5 }, uS: { value: 1 }, uZeit: { value: 0 }, uSonne: { value: SONNE }, uKam: { value: new T.Vector3() }, uSaat: { value: tSaat }, uZust: { value: tZust }, uRand: { value: tRand }, tWiese: { value: tWiese }, tAlm: { value: tAlm }, tAsph: { value: tAsph }, tErde: { value: tErde }, tWand: { value: tWand }, tFels: { value: tFels }, tStaub: { value: tStaub } };

      // --- Boden: Lambert mit eigener Farbe, damit Licht und Schatten von three.js stimmen
      function bodenStoff(def) {
        const m = new T.MeshLambertMaterial({ side: def.SCHOLLE ? T.DoubleSide : T.FrontSide }); m.defines = def; m.customProgramCacheKey = () => Object.keys(def).join();
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, U);
          s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec3 vRel; varying vec2 vRuhe, vArt;\n#ifdef SCHOLLE\nattribute vec2 aRuhe, aArt;\n#endif`)
            .replace("#include <beginnormal_vertex>", `#ifdef SCHOLLE\n vec3 objectNormal = vec3(0., 1., 0.);\n#else\n vec2 bp = position.xz * uVB; float e = uVB * .08; vec3 objectNormal = normalize(vec3(huegel(bp - vec2(e, 0.)) - huegel(bp + vec2(e, 0.)), 2. * e, huegel(bp - vec2(0., e)) - huegel(bp + vec2(0., e))));\n#endif`)
            .replace("#include <begin_vertex>", `#ifdef SCHOLLE\n vec3 transformed = position; vRuhe = aRuhe; vArt = aArt;\n#else\n vec3 transformed = vec3(bp.x, huegel(bp), bp.y); vRuhe = bp; vArt = vec2(0.);\n#endif\n vRel = transformed;`);
          s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\n${BODEN}\n${RELIEF}\nvarying vec3 vRel; varying vec2 vRuhe, vArt;`)
            .replace("#include <map_fragment>", `vec4 st = vec4(0.), nb = vec4(0.); float rand = 1., kante = 1.; vec4 bf;
              #ifdef INNEN
                scholle(vRuhe, st, nb, rand, kante); if (st.r > .5) discard;
              #endif
              float r0 = length(vRuhe) / uVB, erde = texture2D(uZust, (vRuhe / uS + uQ0 + uO) / 128.).g * (1. - smoothstep(.9, 1.6, r0));
              #ifdef SCHOLLE
                erde = max(erde, vArt.y); bf = bodenFarbe(vRuhe, erde, 1., st, nb, 1.);
                if (vArt.x > .001) { vec2 q = vRuhe + uLochM; float g = exp2(-floor(log2(uR))); vec3 c = texture2D(tErde, vec2(q.x + q.y, vArt.x * uS * .6 + q.x * .3) * g * 1.2).rgb * vec3(1.75, 1.2, .78); bf = vec4(mix(c * .55, c, smoothstep(0., .25, vArt.x)), dot(c, vec3(.6))); }
              #else
                bf = bodenFarbe(vRuhe, erde, rand, st, nb, kante);
              #endif
              diffuseColor.rgb = bf.rgb;`)
            .replace("#include <normal_fragment_maps>", `#ifdef SCHOLLE\n if (vArt.x > .001) normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))) * -1.; if (dot(normal, normalize(vViewPosition)) < 0.) normal = -normal;\n#endif\n diffuseColor.rgb *= mix(.62, 1.28, smoothstep(.02, .32, bf.a));`)
            .replace("#include <aomap_fragment>", `#include <aomap_fragment>\n if (vRel.y < 0.) { float d = -vRel.y / uR; reflectedLight.directDiffuse *= imLicht(vRel, .1); reflectedLight.indirectDiffuse *= exp(-1.1 * d); }`)
            .replace("#include <fog_fragment>", `if (vRel.y < 0.) gl_FragColor.rgb *= 1. - smoothstep(1.05, 2.2, -vRel.y / uR); gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`);
        }; return m;
      }
      function ringe(R, A) { const P = [], I = []; for (const r of R) for (let i = 0; i < A; i++) { const w = i / A * TAU; P.push(Math.cos(w) * r, 0, Math.sin(w) * r); } for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; I.push(a, b, a + A, b, b + A, a + A); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
      const netz = (g, m, sch = false, o = 0) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.receiveShadow = sch; x.renderOrder = o; szene.add(x); return x; };
      netz(ringe([0, .2, .7], 112), bodenStoff({ INNEN: 1 }), true, 2); netz(ringe([.7, 1, 1.6, 2.4, 3.2, 3.9, 4.6, 5.4, 6.2, 7, 7.9, 8.8, 9.8, 11, 12.4, 14, 16, 19, 24, 34], 112), bodenStoff({ AUSSEN: 1 }), true, 3);
      const sg = new T.BufferGeometry(), sA = { position: [feld.pos, 3], aRuhe: [feld.ruhe, 2], aArt: [feld.art, 2] }; for (const n in sA) sg.setAttribute(n, new T.BufferAttribute(...sA[n]).setUsage(T.DynamicDrawUsage)); sg.setIndex(new T.BufferAttribute(feld.idx, 1).setUsage(T.DynamicDrawUsage)); netz(sg, bodenStoff({ SCHOLLE: 1 }), true, 1);

      // --- Kraterwand
      { const P = [], I = [], H = 40; for (let j = 0; j <= H; j++) for (let i = 0; i <= ECKEN; i++) P.push(i, j === 0 ? 0 : .02 + 2.1 * ((j - 1) / (H - 1)) ** 1.25); for (let j = 0; j < H; j++) for (let i = 0; i < ECKEN; i++) { const a = j * (ECKEN + 1) + i, b = a + ECKEN + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute("aOrt", new T.Float32BufferAttribute(P, 2)); g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(P.length / 2 * 3), 3)); g.setIndex(I);
        netz(g, new T.ShaderMaterial({ uniforms: U, vertexShader: KOPF + WAND_V, fragmentShader: KOPF + RELIEF + WAND_F, side: T.DoubleSide }), false, 0); }
      const grund = netz(new T.CircleGeometry(1.3, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: "#000" }));

      // --- Panorama
      const pano = netz(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tPano, toneMapped: false, depthWrite: false, depthTest: false, fog: false }), false, -5);

      // --- Dinge
      function geometrie(e, art, id) {
        const { p, u, i } = e[art], f = Math.max(1, e.masse[1]) / 32000, g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(Float32Array.from(p, (v) => v * f), 3)); g.setAttribute("uv", new T.BufferAttribute(u, 2, true)); g.setIndex(new T.BufferAttribute(i, 1));
        // Weiche Normalen über gleiche Orte hinweg
        const P = g.attributes.position.array, orte = new Map(), nr = new Uint32Array(P.length / 3), nx = []; for (let v = 0; v < nr.length; v++) { const s = p[v * 3] + "," + p[v * 3 + 1] + "," + p[v * 3 + 2]; let o = orte.get(s); if (o === undefined) { orte.set(s, o = nx.length / 3); nx.push(0, 0, 0); } nr[v] = o; }
        const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(); for (let t = 0; t < i.length; t += 3) { A.fromArray(P, i[t] * 3); B.fromArray(P, i[t + 1] * 3).sub(A); C.fromArray(P, i[t + 2] * 3).sub(A); B.cross(C); for (let j = 0; j < 3; j++) { const o = nr[i[t + j]] * 3; nx[o] += B.x; nx[o + 1] += B.y; nx[o + 2] += B.z; } }
        const n = new Float32Array(P.length); for (let v = 0; v < nr.length; v++) { const o = nr[v] * 3; A.set(nx[o], nx[o + 1], nx[o + 2]).normalize(); if (id === "tanne") A.lerp(B.set(P[v * 3], (P[v * 3 + 1] - .3) * .7, P[v * 3 + 2]).normalize(), .55).normalize(); A.toArray(n, v * 3); } g.setAttribute("normal", new T.BufferAttribute(n, 3)); return g;
      }
      const STUECKE = 7;
      function dingStoff(id, map, saaten, tiefe, bau) {
        const ST = saaten?.length;
        const m = tiefe ? new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }) : new T.MeshLambertMaterial({ map, flatShading: !GLATT.has(id), side: saaten ? T.DoubleSide : T.FrontSide }); m.defines = { ...(saaten ? { BRUCH: 1 } : {}), ...(id === "tanne" ? { WIND: 1 } : {}), ...(id === "auto" ? { LACK: 1 } : {}), ...(bau && !tiefe ? { STADT: 1 } : {}) }; m.customProgramCacheKey = () => (tiefe ? "t" : GLATT.has(id) ? "g" : "f") + (saaten ? "b" + ST : "") + (bau ? "s" : "") + (id === "tanne" ? "w" : id === "auto" ? "l" : "");
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, U, saaten ? { uTeil: { value: saaten } } : {}, bau ? { tDach: { value: tDach } } : {});
          s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nattribute vec4 aInfo; varying vec4 vInfo; varying vec3 vRel, vM;`).replace("#include <project_vertex>", `vInfo = aInfo; vM = transformed;\n#ifdef WIND\n { vec3 o = instanceMatrix[3].xyz; float wi = transformed.y * transformed.y * .012; transformed.x += wi * sin(uZeit * 1.7 + o.x * .3 + uLoch.x * .3 + aInfo.z * 40.); transformed.z += wi * sin(uZeit * 1.3 + aInfo.z * 70.); }\n#endif\n#include <project_vertex>\n vRel = (instanceMatrix * vec4(transformed, 1.)).xyz;`);
          s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec4 vInfo; varying vec3 vRel, vM;\n#ifdef BRUCH\nuniform vec3 uTeil[${ST}];\n#endif\n#ifdef STADT\nuniform sampler2D tDach;\n#endif`)
            .replace("#include <map_fragment>", `
              #ifdef STADT
                vec2 hu = vMapUv, hx = dFdx(hu), hy = dFdy(hu); bool fas = hu.x < 50.; if (hu.x < 150.) diffuseColor.rgb *= fas ? textureGrad(map, hu, hx, hy).rgb : textureGrad(tDach, hu, hx, hy).rgb; else diffuseColor.rgb = vec3(.3, .27, .23) * (.5 + .9 * rausch3(vM * 40.));
              #else
              #include <map_fragment>
              #endif
              #ifdef BRUCH
                if (vInfo.x >= 0.) { vec3 q = vM + (vec3(rausch3(vM * 21.), rausch3(vM * 23. + 7.), rausch3(vM * 22. + 3.)) - .5) * .13; float b = 9.; int wer = 0; for (int i = 0; i < ${ST}; i++) { vec3 e = q - uTeil[i]; float d = dot(e, e); if (d < b) { b = d; wer = i; } } if (wer != int(vInfo.x + .5)) discard; }
              #endif
              ${tiefe ? "" : `
              #ifdef LACK
                { vec3 c = diffuseColor.rgb; float rot = smoothstep(.02, .12, c.r - max(c.g, c.b) * 1.6), l = c.r * .95 + .02; vec3 z = vInfo.z < .3 ? vec3(1., .07, .05) : vInfo.z < .45 ? vec3(.9, .88, .84) : vInfo.z < .6 ? vec3(.09, .2, .42) : vInfo.z < .72 ? vec3(.2, .3, .2) : vInfo.z < .86 ? vec3(.42, .43, .45) : vec3(.8, .55, .12); diffuseColor.rgb = mix(c, z * l, rot * step(.3, vInfo.z)); }
              #endif
              diffuseColor.rgb *= vInfo.w * mix(vec3(1.), vec3(1.12, 1., .82), vInfo.z);
              #ifdef BRUCH
                #ifdef STADT
                  if (!gl_FrontFacing) diffuseColor.rgb = vec3(.2, .175, .15) * (.45 + .9 * rausch3(vM * vec3(30., 90., 30.)));
                #else
                  if (!gl_FrontFacing) diffuseColor.rgb = vec3(.13, .075, .04) * (.5 + 1.1 * rausch3(vM * vec3(9., 60., 9.)));
                #endif
              #endif`}`);
          if (!tiefe) s.fragmentShader = s.fragmentShader.replace("#include <aomap_fragment>", `#include <aomap_fragment>\n float unten = max(0., -vRel.y / uR); if (vRel.y < 0.) { reflectedLight.directDiffuse *= imLicht(vRel, .12); reflectedLight.indirectDiffuse *= exp(-1.0 * unten); }`).replace("#include <fog_fragment>", `gl_FragColor.rgb *= 1. - smoothstep(1.05, 2.2, unten); gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`);
        }; return m;
      }
      function schar(geo, mat, max, schatten, tief) { const g = geo.clone(), m = new T.InstancedMesh(g, mat, max), info = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute("aInfo", info); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = schatten; m.receiveShadow = true; if (tief) m.customDepthMaterial = tief; m.count = 0; szene.add(m); return { m, info, n: 0, max }; }
      const arten = alleK.flatMap((k, i) => (ARTEN[k.id] || [k.id]).map((id) => [k, i, id])).map(([k, i, id]) => {
        const wald = id === "tanne", bau = BAUTEN[id] && BAUTEN[id](), e = bau || modelle[id], tex = bau ? fassaden[bau.fassade] : id === "chalet2" ? tChalet2 : tK[i], nah = bau ? bau.ganz : geometrie(e, "nah", id), stoff = dingStoff(id, tex, null, false, bau), tief = dingStoff(id, tex, null, true), a = { k, i, id, masse: e.masse, bau: !!bau, turm: !!k.turm, nah: schar(nah, stoff, wald ? 160 : bau ? 320 : 180, true, tief) };
        a.fern = bau ? a.nah : schar(geometrie(e, "fern", id), stoff, wald ? 700 : 420, true, tief);
        // Bruchstücke: Häuser in sieben Teile, Türme in Lagen zu je zwei Teilen übereinander
        if (k.turm) a.saaten = Array.from({ length: 12 }, (_, j) => { const w = (j % 2) * TAU / 2 + Math.floor(j / 2) * 1.25 + rnd(-.3, .3), y = (Math.floor(j / 2) + .5) / 6; return new T.Vector3(Math.cos(w) * .24 * e.masse[0], e.masse[1] * (y + rnd(-.03, .03)), Math.sin(w) * .24 * e.masse[2]); });
        else if (k.haus) a.saaten = Array.from({ length: STUECKE }, (_, j) => { const w = (j + rnd(.2, .8)) / (STUECKE - 1) * TAU; return j === STUECKE - 1 ? new T.Vector3(0, e.masse[1] * .8, 0) : new T.Vector3(Math.cos(w) * .31 * e.masse[0], e.masse[1] * (j % 2 ? .22 : .55), Math.sin(w) * .31 * e.masse[2]); });
        if (a.saaten) a.bruch = schar(bau ? bau.bruch : nah, dingStoff(id, tex, a.saaten, false, bau), k.turm ? 240 : 280, true, dingStoff(id, tex, a.saaten, true));
        return a;
      });
      const artListe = KLASSEN.map((k, i) => arten.filter((a) => a.i === i)), artVon = (o) => { if (o.k === undefined) return arten[arten.length - 1]; const L = artListe[o.k]; return L[Math.floor(o.zufall * L.length)]; };

      // --- Trümmer: Steine und Latten
      const klein = (geo, farbTex, n) => { const m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ map: farbTex, flatShading: true }), n); m.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec3 vRel;`).replace("#include <project_vertex>", `#include <project_vertex>\n vRel = (instanceMatrix * vec4(transformed, 1.)).xyz;`); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec3 vRel;`).replace("#include <aomap_fragment>", `#include <aomap_fragment>\n float unten = max(0., -vRel.y / uR); if (vRel.y < 0.) { reflectedLight.directDiffuse *= imLicht(vRel, .12); reflectedLight.indirectDiffuse *= exp(-1.0 * unten); }`).replace("#include <fog_fragment>", `gl_FragColor.rgb *= 1. - smoothstep(1.05, 2.2, unten); gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`); }; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, new T.Color("#fff")); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; szene.add(m); return m; };
      const brockenGeo = (() => { const g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, h = new Map(); for (let i = 0; i < p.count; i++) { const s = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!h.has(s)) h.set(s, rnd(.62, 1.12)); const f = h.get(s); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .78, p.getZ(i) * f); } return g; })();
      const steinNetz = klein(brockenGeo, tFels, 420), lattenNetz = klein(new T.BoxGeometry(1, 1, 1), tErde, 260); const findlinge = klein(brockenGeo, tFels, 160); findlinge.castShadow = steinNetz.castShadow = lattenNetz.castShadow = true;

      // --- Holzzäune bei den Häusern
      const zaunNetz = (() => { const P = [], N = [], V = [], I = []; for (const [x, y, z, a, b, c] of [[-.5, .45, 0, .075, .95, .075], [0, .36, .02, 1.04, .085, .035], [0, .72, .02, 1.04, .085, .035]]) { const q = new T.BoxGeometry(a, b, c).translate(x, y, z), o = P.length / 3; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); V.push(...q.attributes.uv.array); for (const i of q.index.array) I.push(i + o); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(V, 2)); g.setIndex(I); const m = klein(g, tErde, 420); m.material.flatShading = false; m.castShadow = true; return m; })();
      // --- Gräser und Büsche
      const buschGeo = (() => { const P = [], V = [], N = [], I = []; for (let e = 0; e < 1; e++) { const c = 1, s = 0, b = P.length / 3; for (const [x, y] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { P.push(x * c, y, x * s); V.push(x + .5, y); N.push(0, 1, 0); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(V, 2)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; })();
      const buschStoff = new T.MeshLambertMaterial({ map: tBusch, side: T.DoubleSide, alphaTest: .4, alphaToCoverage: true }); buschStoff.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nattribute vec4 aInfo; varying vec3 vRel; varying float vHoch;`).replace("#include <uv_vertex>", `#include <uv_vertex>\n vHoch = uv.y; vMapUv = (uv + vec2(mod(aInfo.x, 4.), 1. - floor(aInfo.x / 4.))) * vec2(.25, .5);`).replace("#include <project_vertex>", `transformed.x += transformed.y * .06 * sin(uZeit * 2.1 + aInfo.z * 60.);\n#include <project_vertex>\n vRel = (instanceMatrix * vec4(transformed, 1.)).xyz;`); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec3 vRel; varying float vHoch;`).replace("#include <map_fragment>", `#include <map_fragment>\n diffuseColor.rgb *= mix(vec3(.5, .52, .4), vec3(1.15, 1.08, .8), vHoch);`).replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;").replace("#include <fog_fragment>", `gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`); };
      const buesche = schar(buschGeo, buschStoff, 700, false);

      // --- Bäume: fotoechte Bilder, die sich um ihren Stamm zur Kamera drehen; der Schatten kommt vom 3D-Modell
      const BAUM = [[1.043, 1.529], [0.675, 1.534], [1.15, 1.51], [1.317, 1.278]], baumGeo = new T.PlaneGeometry(1, 1).translate(0, .5, 0), baumStoff = new T.MeshLambertMaterial({ map: tBaum, side: T.DoubleSide, alphaTest: .36, alphaToCoverage: true }); baumGeo.attributes.normal.array.set([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]);
      baumStoff.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nattribute vec4 aInfo; varying vec4 vInfo; varying vec3 vRel;`).replace("#include <uv_vertex>", `#include <uv_vertex>\n vInfo = aInfo; vMapUv = (uv * vec2(.996) + .002 + vec2(mod(aInfo.x, 2.), 1. - floor(aInfo.x / 2.))) * .5;`).replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>\n transformedNormal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);`).replace("#include <project_vertex>", `transformed.x += transformed.y * transformed.y * .02 * sin(uZeit * 1.6 + aInfo.z * 60.);\n#include <project_vertex>\n vRel = (instanceMatrix * vec4(transformed, 1.)).xyz;`);
        s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec4 vInfo; varying vec3 vRel;`).replace("#include <map_fragment>", `#include <map_fragment>\n diffuseColor.rgb *= vInfo.w * mix(vec3(.86, .95, .8), vec3(1.2, 1.06, .74), vInfo.z);`).replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;").replace("#include <aomap_fragment>", `#include <aomap_fragment>\n float unten = max(0., -vRel.y / uR); if (vRel.y < 0.) { reflectedLight.directDiffuse *= imLicht(vRel, .12); reflectedLight.indirectDiffuse *= exp(-1.0 * unten); }`).replace("#include <fog_fragment>", `gl_FragColor.rgb *= 1. - smoothstep(1.05, 2.2, unten); gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`); };
      const baeume = schar(baumGeo, baumStoff, 900, false); baeume.m.receiveShadow = false; { const a = arten.find((a) => a.id === "tanne"); a.fern.m.material = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); a.fern.m.customDepthMaterial = undefined; a.fern.max = 700; }
      const baum = (x, y, z, neig, nx, nz, q, l, zufall, dicht, hell) => { // Stamm als Richtung, Bildbreite quer zum Blick
        if (baeume.n >= baeume.max) return; const t = q ? V.set(0, 1, 0).applyQuaternion(q) : V.set(nx * Math.sin(neig), Math.cos(neig), nz * Math.sin(neig)), b = hv.set(x - kam.position.x, y - kam.position.y, z - kam.position.z).normalize(), art = Math.floor(zufall * 11) % 11, k = art === 10 ? 3 : art % 3, [br, ho] = BAUM[k], quer = S.crossVectors(t, b), sin = Math.max(.45, quer.length() ** .6); quer.normalize(); const w = l * br * (zufall * 7 % 1 < .5 ? -1 : 1), h = l * ho / sin, A = baeume.m.instanceMatrix.array, i = baeume.n * 16;
        A[i] = quer.x * w; A[i + 1] = quer.y * w; A[i + 2] = quer.z * w; A[i + 3] = 0; A[i + 4] = t.x * h; A[i + 5] = t.y * h; A[i + 6] = t.z * h; A[i + 7] = 0; A[i + 8] = b.x; A[i + 9] = b.y; A[i + 10] = b.z; A[i + 11] = 0; A[i + 12] = x; A[i + 13] = y; A[i + 14] = z; A[i + 15] = 1; baeume.info.setXYZW(baeume.n++, k, dicht, zufall * 13 % 1, hell); };

      // --- Staub
      const MAXST = 230, stG = new T.InstancedBufferGeometry(), eb = new T.PlaneGeometry(1, 1); stG.index = eb.index; stG.setAttribute("position", eb.attributes.position); stG.setAttribute("uv", eb.attributes.uv); const stA = { aPos: 3, aArt: 4, aFarbe: 4 }; for (const n in stA) stG.setAttribute(n, stA[n] = new T.InstancedBufferAttribute(new Float32Array(MAXST * stA[n]), stA[n]).setUsage(T.DynamicDrawUsage));
      netz(stG, new T.ShaderMaterial({ uniforms: U, vertexShader: KOPF + STAUB_V, fragmentShader: KOPF + STAUB_F, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), false, 20);

      // --- Beton für das Ende
      const beton = netz(new T.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: "#8f8b84" }), true, 1); beton.visible = false; beton.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${KOPF}\nvarying vec3 vRel;`).replace("#include <project_vertex>", `#include <project_vertex>\n vRel = (modelMatrix * vec4(transformed, 1.)).xyz;`); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${KOPF}\n${RELIEF}\nvarying vec3 vRel;`).replace("#include <normal_fragment_maps>", `float r = length(vRel.xz) / uR, w = atan(vRel.z, vRel.x); float h = sin(r * 26. - uZeit * 7. + rausch2(vRel.xz / uR * 3.) * 5.) * .5 * (1. - r * .5) + rausch2(vRel.xz / uR * 9.); normal = relief(-vViewPosition, normal, h * uR, .02);`).replace("#include <fog_fragment>", `gl_FragColor.rgb *= .5 + .5 * exp(vRel.y / uR); gl_FragColor.rgb = dunst(gl_FragColor.rgb, vRel);`); };

      // ===== Zustand des Bildes
      let koerper = [], steine = [], latten = [], staub = [], gesicht = new Map(), dekoWeg = new Set(), R = .5, zeit = 0, ruettel = 0, W = 1, H = 1, kine = 0, kineZiel = 0, film = false, blick = [0, 0], fuell = 0, frei = 0, letzterStaub = 0, sp = null, leistung = { dpr: 0 };
      const M4 = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), OBEN = new T.Vector3(0, 1, 0), F = new T.Color(), hv = new T.Vector3();
      const hoehe = (x, z) => { const vb = sp.vb, r = Math.hypot(x, z) / vb; if (r <= 2.7) return 0; let a = klemm((r - 2.7) / 10.3, 0, 1); a = a * a * (3 - 2 * a); const wx = x + sp.x, wz = z + sp.z, lg = Math.log2(vb * 5); let n = 0, g = 0; for (let j = 0; j < 4; j++) { const l = Math.floor(lg) - 1 + j, k = Math.max(0, 1 - Math.abs(l - lg) * .62), u = 2 ** -l * TAU; n += k * (Math.sin(wx * u + l * 2.1) * Math.cos(wz * u * .83 + l) + .5 * Math.sin(wx * u * .47 - wz * u * .61 + l * 3)); g += k; } n /= g; let t = klemm((Math.abs(x) / (r * vb) - .04) / .56, 0, 1); t = mix(.04, 1, t * t * (3 - 2 * t)); return vb * a * (r * .1 + n * .85 + .35) * t; };
      function wolke(x, y, z, gr, { n = 1, vx = 0, vy = .4, vz = 0, streu = .3, a = .5, t = 1.1, f = [.74, .58, .4], fest = 0, wachs = 1.6 } = {}) { for (let i = 0; i < n && staub.length < MAXST; i++) staub.push({ x: x + rnd(-streu, streu) * gr, y: y + rnd(0, streu) * gr * .5, z: z + rnd(-streu, streu) * gr, vx: vx + rnd(-.4, .4) * gr, vy: vy * gr * rnd(.6, 1.3), vz: vz + rnd(-.4, .4) * gr, gr: gr * rnd(.7, 1.2), w: rnd(TAU), vw: rnd(-.5, .5), a: a * rnd(.7, 1.1), t: 0, l: t * rnd(.75, 1.25), f, k: Math.floor(rnd(4)), fest, wachs }); }
      const FARBE = { fels: ["#8d8478", "#a39a8c", "#756c60"], lehm: ["#8a5a34", "#a06a3c", "#6d4526"], asphalt: ["#6a6865", "#56544f"], holz: ["#8c6a48", "#6e4d30", "#a88560", "#5b3d24"], schiefer: ["#6f7480", "#565b66"], beton: ["#b5aea2", "#928c82", "#cbc4b6"], glas: ["#7fa3bd", "#4d6f88", "#a9c3d2"], putz: ["#d8cdb8", "#bfb39c"] };
      const wahl = (a) => a[Math.floor(Math.random() * a.length)];
      function stein(x, y, z, gr, art, vx = 0, vy = 0, vz = 0, im = 0) { if (steine.length < 420) steine.push({ x, y, z, vx, vy, vz, gr: gr * rnd(.5, 1.25), sx: rnd(.7, 1.3), sz: rnd(.7, 1.3), f: wahl(FARBE[art]), a: rnd(TAU), va: rnd(-9, 9), ax: rnd(TAU), t: 0, im }); }
      function latte(x, y, z, l, art, vx = 0, vy = 0, vz = 0) { if (latten.length < 260) { const platte = art !== "holz"; latten.push({ x, y, z, vx, vy, vz, sx: l * rnd(.5, 1), sy: l * (platte ? .06 : .09), sz: l * (platte ? rnd(.4, .7) : .13), f: wahl(FARBE[art]), a: rnd(TAU), va: rnd(-7, 7), ax: rnd(TAU), t: 0, im: 1 }); } }
      const seh = (o) => { let g = gesicht.get(o.s); if (!g) gesicht.set(o.s, g = { neig: 0, nx: 0, nz: 0, weg: 0, da: sp.t < .1 ? 1 : 0 }); g.zuletzt = zeit; return g; };

      // Ein Stück oder ein ganzes Ding löst sich und fällt ins Loch
      function fallen(o, art, stueck, warte, l, neig) {
        const hy = o.hy || 1;
        const x = o.x - sp.x, z = o.z - sp.z, q = new T.Quaternion().setFromAxisAngle(OBEN, o.dreh || 0); if (neig?.neig) q.premultiply(Q2.setFromAxisAngle(V.set(neig.nz, 0, -neig.nx), neig.neig)); let mx = x, mz = z, my = art.masse[1] * l * hy * .4; if (stueck >= 0) { hv.copy(art.saaten[stueck]).multiplyScalar(l); hv.y *= hy; hv.applyQuaternion(q); mx += hv.x; mz += hv.z; my = hv.y; }
        const a = Math.hypot(mx, mz) || 1; koerper.push({ art, stueck, l, hy, hoch: art.turm ? my : 0, x, y: 0, z, mx: mx - x, my, mz: mz - z, q, ax: -mz / a, az: mx / a, va: art.turm ? rnd(-.2, .7) : rnd(.7, 1.5) * (stueck >= 0 ? 1.5 : 1), drall: rnd(-1, 1) * (art.turm ? .5 : 1), vx: 0, vy: 0, vz: 0, warte, t: 0, t2: 0, tint: o.zufall ?? .3, kratzt: 0 });
      }
      let gebrochen = 0;
      const api = {
        bruch() { const n = gebrochen; gebrochen = 0; return n; }, // seit dem letzten Aufruf abgebrochene Schollen, für den Klang
        kamera: kam,
        neu(spiel, filmisch) { sp = spiel; koerper = []; steine = []; latten = []; staub = []; gesicht = new Map(); dekoWeg = new Set(); R = sp.d / 2; feld.s = 0; feld.stuecke = []; feld.erde.fill(0); fuell = 0; film = filmisch; kineZiel = filmisch ? 1 : 0; if (filmisch) kine = 1; // zu Beginn der Runde steigt die Kamera aus der Vorführung auf. film: die Vorführung steht quer etwas weiter weg, damit keine Tanne die Sicht nimmt
          ruettel = 0; blick = [0, 0]; },
        ereignis(typ, o, a, b, c) {
          if (typ === "friss") {
            const art = artVon(o), g = seh(o), l = KLASSEN[o.k].l * o.b / KLASSEN[o.k].b, x = o.x - sp.x, z = o.z - sp.z; ruettel = Math.max(ruettel, a > .55 ? a * .5 : 0);
            if (art.turm) { // Der Turm sackt von unten her weg, oben reisst er auseinander
              const h = art.masse[1] * l * (o.hy || 1); art.saaten.forEach((_, i) => fallen(o, art, i, Math.floor(i / 2) * .1 + rnd(.07), l, g)); truemmer(x, z, o.b, 34, h, ["beton", "beton", "glas"]); ruettel = Math.max(ruettel, 1.1);
              for (let i = 0; i < 14; i++) { const w = i / 14 * TAU + rnd(.3), c = Math.cos(w), s = Math.sin(w); wolke(x + c * o.b * .5, .06 * o.b, z + s * o.b * .5, o.b * .75, { vx: c * o.b * 1.5, vz: s * o.b * 1.5, vy: .35, a: .5, t: 1.9, streu: .25, wachs: 1.9, f: [.72, .64, .53] }); }
              for (let i = 0; i < 5; i++) wolke(x + rnd(-.2, .2) * o.b, h * (.15 + .16 * i), z + rnd(-.2, .2) * o.b, o.b * .6, { vy: -.6, a: .42, t: 1.3, streu: .3, f: [.74, .67, .57] });
            } else if (art.bruch) { for (let i = 0; i < STUECKE; i++) if (!(g.weg & (1 << i))) fallen(o, art, i, rnd(0, .16), l, g); truemmer(x, z, o.b, 16, o.b * .6, art.bau ? ["beton", "glas", "beton"] : undefined); } else { fallen(o, art, -1, 0, l, g); if (art.id === "tanne") for (let i = 0; i < 3; i++) stein(x + rnd(-.2, .2) * o.b, .1, z + rnd(-.2, .2) * o.b, o.b * .05, "lehm", 0, o.b * .5, 0, 1); }
            if (a > .35) wolke(x, .1 * o.b, z, o.b * .7, { n: art.bruch ? 6 : 2, a: art.bruch ? .55 : .35, streu: .5, t: art.bruch ? 1.6 : .9 });
          } else if (typ === "mischerWeg") { const art = arten[arten.length - 1], l = o.b * MISCHER_KLASSE.l, x = o.x - sp.x, z = o.z - sp.z; fallen({ x: o.x, z: o.z, dreh: Math.atan2(o.hx, o.hz), zufall: .3 }, art, -1, 0, l); wolke(x, 0, z, o.b, { n: a ? 10 : 5, a: .42, streu: .8, t: 1.2 }); for (let i = 0; i < (a ? 26 : 10); i++) { const w = rnd(TAU); stein(Math.cos(w) * R, .05 * R, Math.sin(w) * R, R * .07, "lehm", Math.cos(w) * R * rnd(.2, 1.4), R * rnd(1, a ? 4.5 : 2.5), Math.sin(w) * R * rnd(.2, 1.4)); } ruettel = Math.max(ruettel, a ? 1.6 : .8); }
          else if (typ === "zoom" || typ === "doppelt") { if (typ === "zoom") for (let i = 0; i < 18; i++) { const w = i / 18 * TAU, c = Math.cos(w), s = Math.sin(w); wolke(c * R * 1.05, 0, s * R * 1.05, R * .8, { vx: c * R * 1.6, vz: s * R * 1.6, vy: .5, a: .5, t: 1.2 }); } ruettel = Math.max(ruettel, .5); }
          else if (typ === "ende") { ruettel = 1.4; kineZiel = .55; }
        },
        groesse, zeichne, setzDpr(d) { leistung.dpr = d; groesse(); },
      };
      function truemmer(x, z, b, n, h = b * .6, arten = ["holz", "holz", "schiefer"]) { for (let i = 0; i < n; i++) { const w = rnd(TAU), r = rnd(.5) * b; latte(x + Math.cos(w) * r, rnd(.16, 1) * h, z + Math.sin(w) * r, b * rnd(.12, .34) * (h > b ? .6 : 1), wahl(arten), rnd(-.3, .3) * b, rnd(0, .8) * b, rnd(-.3, .3) * b); if (i % 2) stein(x + Math.cos(w) * r, rnd(.05, .3) * b, z + Math.sin(w) * r, b * .045, wahl(["putz", "fels"]), rnd(-.3, .3) * b, rnd(0, .5) * b, rnd(-.3, .3) * b, 1); } }
      function groesse() { W = leinwand.clientWidth || 1; H = leinwand.clientHeight || 1; const d = Math.min(leistung.dpr || 2, window.devicePixelRatio || 1); gl.setPixelRatio(d); gl.setSize(W, H, false); kam.aspect = W / H; }

      // still: alles weiterrechnen, was bricht und fällt, aber kein Bild malen
      function zeichne(dt, laeuft = true, still = false) {
        if (!sp) return; zeit += dt; const ddt = laeuft ? dt : 0, vb = sp.vb; R = mix(R, sp.d / 2, 1 - Math.exp(-9 * dt)); const vx = laeuft ? sp.v[0] : 0, vz = laeuft ? sp.v[1] : 0; ruettel *= Math.exp(-5.5 * dt);
        // --- Kamera
        kine = mix(kine, kineZiel, 1 - Math.exp(-1.7 * dt)); const hoch = W < H * .75, e = mix(hoch ? 44 : 43, hoch ? 22 : 18, kine) * Math.PI / 180, fov = hoch ? 66 : 58, unten = mix(hoch ? .3 : .34, hoch ? .12 : 0, kine), tf = Math.tan(fov * Math.PI / 360); kam.fov = fov; const breite = vb * Math.max(1, kam.aspect * 1.12) * mix(1, .82, kine) * (film && !hoch ? 1.28 : 1), ab = breite / (2 * tf * kam.aspect); blick = [mix(blick[0], sp.r[0] * vb * .1, 1 - Math.exp(-2.5 * dt)), mix(blick[1], sp.r[1] * vb * .1, 1 - Math.exp(-2.5 * dt))];
        const wack = ruhig ? 0 : ruettel * vb * .012, dx = Math.sin(zeit * 71) * wack, dy = Math.cos(zeit * 83) * wack, seit = kine * Math.sin(zeit * .12) * .22; kam.position.set(blick[0] + Math.sin(seit) * Math.cos(e) * ab + dx, Math.sin(e) * ab + dy, blick[1] + Math.cos(seit) * Math.cos(e) * ab); const n = e - Math.atan(unten * tf); kam.rotation.order = "YXZ"; kam.rotation.set(-n, seit, 0); kam.near = ab * .04; kam.far = vb * 80; kam.updateProjectionMatrix(); kam.updateMatrixWorld(); U.uKam.value.copy(kam.position);
        // --- Boden
        const neuRaster = feld.raster(sp, R); feld.schritt(sp, R, ddt || 1e-4, (typ, x, z, s) => {
          if (typ === "bricht") { gebrochen++; const a = Math.hypot(x, z) || 1, st = Math.abs(strassAb(sp.x + x, sp.z + z)) < 3.2 || stadtBei(sp.x + x, sp.z + z) > 0; for (let i = 0; i < 2; i++) stein(x + rnd(-.4, .4) * s, -.05 * s, z + rnd(-.4, .4) * s, s * .15, st && i ? "asphalt" : wahl(["lehm", "lehm", "fels"]), -x / a * R * .5, rnd(0, 1.2) * R, -z / a * R * .5, 1); if (Math.random() < .5) wolke(x * .97, -.15 * R, z * .97, s * 1.7, { vy: .5, a: .34, t: .9, f: [.7, .5, .32], fest: .75 }); }
          else if (Math.random() < .55) wolke(x, 0, z, s * 2.1, { vy: .28, a: .36, t: 1.5, f: [.72, .56, .4] });
        });
        U.uLoch.value.set(sp.x, sp.z); U.uLochM.value.set(((sp.x % 1024) + 1024) % 1024, ((sp.z % 1024) + 1024) % 1024); U.uR.value = R; U.uVB.value = vb; U.uS.value = feld.s; U.uQ0.value.set(feld.qx, feld.qz); U.uO.value.set(feld.mx, feld.mz); U.uZeit.value = zeit; tZust.needsUpdate = tRand.needsUpdate = true;
        for (const [n, anz] of [["position", feld.nV * 3], ["aRuhe", feld.nV * 2], ["aArt", feld.nV * 2]]) { const a = sg.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, anz); a.needsUpdate = true; } sg.index.clearUpdateRanges(); sg.index.addUpdateRange(0, feld.nI); sg.index.needsUpdate = true; sg.setDrawRange(0, feld.nI); grund.position.y = -2.05 * R; grund.scale.setScalar(R);
        // --- Sonne mit Schattenfenster, auf Schattenpunkte gerundet, damit nichts flimmert
        const sr = vb * (hoch ? 2.1 : 2.5), cz = -vb * .75, sc = sonne.shadow.camera; sc.left = sc.bottom = -sr; sc.right = sc.top = sr; sc.near = 0; sc.far = sr * 4; hv.crossVectors(OBEN, SONNE).normalize(); V.crossVectors(SONNE, hv); const tx = 2 * sr / 2048, wx = sp.x, wz = sp.z + cz, u1 = wx * hv.x + wz * hv.z, u2 = wx * V.x + wz * V.z, r1 = Math.round(u1 / tx) * tx - u1, r2 = Math.round(u2 / tx) * tx - u2; sonne.target.position.set(hv.x * r1 + V.x * r2, V.y * r2, cz + hv.z * r1 + V.z * r2); sonne.position.copy(sonne.target.position).addScaledVector(SONNE, sr * 2); sonne.shadow.normalBias = tx * 1.6; sc.updateProjectionMatrix();
        // --- Panorama steht weit hinten und geht mit der Kamera
        { const w = vb * 62, a = 2048 / 878, br = Math.max(w * 2 * tf * kam.aspect * 1.25, w * .95), h = br / a; pano.scale.set(br, h, 1); pano.position.set(kam.position.x - Math.sin(seit) * w * .3 - klemm(sp.x / 4000, -1, 1) * br * .06, kam.position.y + h * .2, kam.position.z - w); pano.rotation.y = 0; }
        // --- Dinge
        baeume.n = 0; zaunNetz.count = 0; for (const a of arten) { a.nah.n = a.fern.n = 0; if (a.bruch) a.bruch.n = 0; }
        const px = H / (2 * tf), cp = kam.position;
        const setz = (s, x, y, z, q, l, i, dicht, tint, hell = 1, hy = 1) => { if (s.n >= s.max) return; M4.compose(V.set(x, y, z), q, S.set(l, l * hy, l)); M4.toArray(s.m.instanceMatrix.array, s.n * 16); s.info.setXYZW(s.n++, i, dicht, tint, hell); };
        const sichtbar = (x, y, z, r) => { hv.set(x, y, z).applyMatrix4(kam.matrixWorldInverse); if (hv.z > r) return 0; const d = Math.max(-hv.z, .01), g = r * 1.3; if (Math.abs(hv.x) - g > d * tf * kam.aspect * 1.02 + r || Math.abs(hv.y) - g > d * tf * 1.02 + r) return 0; return px / Math.max(d, r * .3); };
        for (const o of sp.D.values()) {
          const x = o.x - sp.x, z = o.z - sp.z, k = KLASSEN[o.k], l0 = k.l * o.b / k.b, art = artVon(o), hy = o.hy || 1, h = art.masse[1] * l0 * hy, s = sichtbar(x, h * .4 + (Math.abs(z) + Math.abs(x) > 2.7 * vb ? hoehe(x, z) : 0), z, Math.max(l0, h) * .6); const a = Math.hypot(x, z), g = seh(o); g.da = s && z < -1.6 * vb ? Math.min(1, g.da + dt * 1.8) : 1; if (!s && a > R + o.b) continue; const l = l0 * (g.da < 1 ? 1 - (1 - g.da) ** 3 : 1);
          if (l * s < 3) continue; const y = hoehe(x, z);
          // Steht der Rand schon darunter, neigt es sich zum Loch
          const vq = vx * vx + vz * vz, tv = vq > 0 ? klemm((x * vx + z * vz) / vq, 0, .13) : 0, av = Math.hypot(x - vx * tv, z - vz * tv), ueber = klemm((R * 1.02 + o.b * .5 - av) / (o.b * .75), 0, 1), passt = o.b <= sp.d * 1.02, zn = ueber * ueber * (art.id === "tanne" ? .7 : passt ? .42 : .1) * (a > R * .2 ? 1 : 0); g.neig = mix(g.neig, zn, 1 - Math.exp(-(zn > g.neig ? 14 : 4) * dt)); if (ueber > 0) { g.nx = -x / (a || 1); g.nz = -z / (a || 1); if (!passt && Math.random() < dt * 9) { wolke(x + g.nx * o.b * .4, 0, z + g.nz * o.b * .4, R * .7, { a: .4 }); stein(x + g.nx * o.b * .35, .1 * R, z + g.nz * o.b * .35, R * .06, "fels", g.nx * R, R, g.nz * R, 1); } }
          const beben = !passt && ueber > .3 ? Math.sin(zeit * 47 + o.zufall * 9) * .012 : 0; Q.setFromAxisAngle(OBEN, o.dreh); if (g.neig > .002 || beben) Q.premultiply(Q2.setFromAxisAngle(V.set(g.nz, 0, -g.nx), g.neig + beben));
          if (KLASSEN[o.k].haus && !o.stadt && o.b > 6 && o.b < 30 && vb < 75) zaun(o, x, z);
          const hell = art.id === "traktor" ? 2.1 : art.id === "burg" ? 2.5 : art.bau ? 1.35 : art.id === "kirche" ? 1.7 : art.id === "schaf" || art.id === "postauto" ? .85 : 1.3, yy = y - ueber * (passt ? .05 * o.b : 0);
          if (art.bruch && !art.turm && o.b * .5 < sp.d) { // Haus: Was über der Kante hängt, bricht stückweise ab
            for (let i = 0; i < STUECKE - 1; i++) if (!(g.weg & (1 << i)) && a > R * .3) { hv.copy(art.saaten[i]).multiplyScalar(l); hv.y *= hy; hv.applyAxisAngle(OBEN, o.dreh); const sx = x + hv.x, sz = z + hv.z; if (Math.hypot(sx, sz) < R * .8) { g.weg |= 1 << i; fallen(o, art, i, rnd(0, .1), l, g); truemmer(sx, sz, o.b * .4, 9, o.b * .24, art.bau ? ["beton", "glas"] : undefined); wolke(sx, hv.y * .5, sz, o.b * .4, { n: 3, a: .5, streu: .6, t: 1.4 }); ruettel = Math.max(ruettel, .45); } }
            if (g.weg) { for (let i = 0; i < STUECKE; i++) if (!(g.weg & (1 << i))) setz(art.bruch, x, yy, z, Q, l, i, 1, o.zufall, hell, hy); continue; }
          }
          if (art.id === "tanne") { baum(x, yy, z, g.neig + beben, g.nx, g.nz, null, l, o.zufall, 1, 1.25); if (Math.hypot(x, z + vb * .75) < vb * 3.4) setz(art.fern, x, yy, z, Q, l, -1, 1, 0, 1); continue; }
          setz(l * s > 60 && art.nah.n < art.nah.max ? art.nah : art.fern, x, yy, z, Q, l, -1, 1, o.zufall, hell, hy);
        }
        if (zeit - frei > 2) { frei = zeit; for (const [s, g] of gesicht) if (zeit - g.zuletzt > 12) gesicht.delete(s); if (dekoWeg.size > 4000) dekoWeg.clear(); }
        zaunNetz.visible = zaunNetz.count > 0; zaunNetz.instanceMatrix.needsUpdate = true; if (zaunNetz.instanceColor) zaunNetz.instanceColor.needsUpdate = true;
        // Mischer
        const mi = arten[arten.length - 1]; for (const m of sp.M) {
          const x = m.x - sp.x, z = m.z - sp.z, l = m.b * MISCHER_KLASSE.l * Math.min(1, m.neu * 3), y = hoehe(x, z), fahrt = laeuft ? 1 : 0, yy = y + Math.abs(Math.sin(zeit * 13 + m.nr * 9)) * .012 * l * fahrt; Q.setFromAxisAngle(OBEN, Math.atan2(m.hx, m.hz)); Q.multiply(Q2.setFromAxisAngle(V.set(0, 0, 1), Math.sin(zeit * 9 + m.nr * 7) * .018 * fahrt)); if (!m.flieht) Q.multiply(Q2.setFromAxisAngle(V.set(1, 0, 0), .015 + Math.sin(zeit * 11) * .01));
          m.zeigt = sichtbar(x, .2 * l, z, l * .6); setz(l * px / cp.distanceTo(V.set(x, y, z)) > 55 ? mi.nah : mi.fern, x, yy, z, Q, l, -1, 1, .3, 1.2);
          if (laeuft && Math.random() < dt * 22 && m.zeigt) wolke(x - m.hx * l * .5, y, z - m.hz * l * .5, m.b * .5, { a: .42, t: 1.5, vy: .35, wachs: 2.2 });
        }
        for (const a of arten) for (const s of [a.nah, a.fern, a.bruch]) if (s) s.festN = s.n;
        // --- Fallende Körper: kippen über die Kante, stürzen, stossen an die Wand
        const gr = 8.5 * R; koerper = koerper.filter((k) => {
          if (k.art.id === "x") return false; k.t += ddt; if (k.t < k.warte) { k.x -= vx * ddt; k.z -= vz * ddt; } else { k.t2 += ddt; const mit = Math.exp(-6 * k.t2); k.x -= vx * ddt * mit; k.z -= vz * ddt * mit; k.vy -= gr * (k.hoch ? .5 : 1) * ddt * klemm(k.t2 * 7, .25, 1); k.y += k.vy * ddt; k.va = Math.min(k.hoch ? 2.4 : 5, k.va + ddt * (k.hoch ? 1.6 : 5)); const cx = k.x + k.mx, cz2 = k.z + k.mz, a = Math.hypot(cx, cz2) || 1, platz = Math.max(R * .12, R * .84 - k.l * (k.stueck >= 0 ? .2 : .36)); k.vx += -cx / a * R * 5 * ddt; k.vz += -cz2 / a * R * 5 * ddt; if (a < R * .25) { k.vx *= Math.exp(-6 * ddt); k.vz *= Math.exp(-6 * ddt); } k.x += k.vx * ddt; k.z += k.vz * ddt; if (a > platz && k.y + k.hoch < -.1 * R) { k.x -= cx / a * (a - platz) * 12 * ddt; k.z -= cz2 / a * (a - platz) * 12 * ddt; if (!k.kratzt && k.l > R * .4) { k.kratzt = 1; k.va = -k.va * .5; wolke(cx, k.y, cz2, R * .5, { n: 2, fest: 1, a: .5, f: [.62, .44, .28] }); for (let i = 0; i < 5; i++) stein(cx, k.y, cz2, R * .06, "fels", -cx / a * R * rnd(2), rnd(1.5) * R, -cz2 / a * R * rnd(2), 1); } } Q2.setFromAxisAngle(V.set(k.ax, 0, k.az), k.va * ddt); k.q.premultiply(Q2); k.q.multiply(Q2.setFromAxisAngle(OBEN, k.drall * ddt)); }
          if (k.y + k.hoch < -2.7 * R) return false; // Drehung um den Schwerpunkt, nicht um den Fuss
          if (!k.q0) k.q0 = k.q.clone(); hv.set(k.stueck >= 0 ? k.art.saaten[k.stueck].x : 0, k.stueck >= 0 ? k.art.saaten[k.stueck].y : k.art.masse[1] * .4, k.stueck >= 0 ? k.art.saaten[k.stueck].z : 0).multiplyScalar(k.l); hv.y *= k.hy; if (k.art.id === "tanne") { const m = V.set(0, k.my, 0).applyQuaternion(k.q); baum(k.x + k.mx - m.x, k.y + k.my - m.y, k.z + k.mz - m.z, 0, 0, 0, k.q, k.l, k.tint, 1, 1.25); return true; } const v0 = V.copy(hv).applyQuaternion(k.q0), ox = v0.x, oy = v0.y, oz = v0.z, v1 = V.copy(hv).applyQuaternion(k.q), s = k.stueck >= 0 ? k.art.bruch : k.l * px / cp.length() > 60 ? k.art.nah : k.art.fern, hell = k.art.id === "traktor" ? 2.1 : k.art.id === "kirche" || k.art.id === "burg" ? 1.7 : k.art.bau ? 1.35 : 1.12; setz(s, k.x + ox - v1.x, k.y + oy - v1.y, k.z + oz - v1.z, k.q, k.l, k.stueck, 1, k.tint, hell, k.hy); return true;
        });
        for (const s of [baeume, ...arten.flatMap((a) => [a.nah, a.fern, a.bruch])]) if (s) { s.m.count = s.n; s.m.visible = s.n > 0; if (s.n) { s.m.instanceMatrix.clearUpdateRanges(); s.m.instanceMatrix.addUpdateRange(0, s.n * 16); s.m.instanceMatrix.needsUpdate = true; s.info.clearUpdateRanges(); s.info.addUpdateRange(0, s.n * 4); s.info.needsUpdate = true; } }
        // --- Steine und Latten
        if (laeuft && Math.random() < dt * 9) { const w = rnd(TAU), r = feld.randBei(Math.cos(w), Math.sin(w)) * .97; stein(Math.cos(w) * r, -.05 * R, Math.sin(w) * r, R * rnd(.025, .07), wahl(["lehm", "fels"]), 0, 0, 0, 1); }
        const truemmerZug = (liste, netz) => { let n = 0; const aus = liste.filter((p) => {
          p.t += ddt; const a = Math.hypot(p.x, p.z) || 1, mit = p.im || a < R * .95 ? Math.exp(-5 * p.t) : 1; p.x += (p.vx - vx * mit) * ddt; p.z += (p.vz - vz * mit) * ddt; p.vy -= gr * ddt; p.y += p.vy * ddt; p.a += p.va * ddt;
          if (a > R * .96 && !(p.im && p.t < .3) && p.y < 0 && p.y > -.3 * R) { p.y = 0; p.liegt = (p.liegt || 0) + ddt; p.vy = Math.abs(p.vy) * .28; p.vx *= .5; p.vz *= .5; p.va *= .4; if (p.liegt > 1.6) return false; } else if (p.y < -.05 * R && a > R * .86) { const h = a - R * .86; p.x -= p.x / a * h; p.z -= p.z / a * h; p.vx = -p.x / a * R * .8; p.vz = -p.z / a * R * .8; p.va = -p.va * .8; }
          if (p.y < -2.6 * R || a > 3 * vb) return false; const g = p.gr || 1, zu = p.liegt ? klemm((1.6 - p.liegt) * 3, 0, 1) : 1; Q.setFromAxisAngle(V.set(Math.cos(p.ax), .3, Math.sin(p.ax)).normalize(), p.a); M4.compose(V.set(p.x, p.y, p.z), Q, p.gr ? S.set(g * p.sx * zu, g * zu, g * p.sz * zu) : S.set(p.sx * zu, p.sy * zu, p.sz * zu)); netz.setMatrixAt(n, M4); netz.setColorAt(n++, F.set(p.f).multiplyScalar(1.7)); return true; }); netz.count = n; netz.visible = n > 0; netz.instanceMatrix.needsUpdate = true; netz.instanceColor.needsUpdate = true; return aus; };
        steine = truemmerZug(steine, steinNetz); 
        // Findlinge auf der Wiese gehören zum selben Netz
        latten = truemmerZug(latten, lattenNetz); deko(px, sichtbar);
        // --- Staub
        if (laeuft && zeit - letzterStaub > .16) { letzterStaub = zeit; const w = rnd(TAU), r = rnd(.25, .7) * R; wolke(Math.cos(w) * r, -rnd(1.05, 1.7) * R, Math.sin(w) * r, R * .7, { vy: .3, a: .3, t: 2.1, f: [.42, .3, .2], fest: 1, wachs: 1 }); }
        let sn = 0; staub = staub.filter((p) => { p.t += ddt; const q = p.t / p.l; if (q >= 1) return false; const mit = p.fest ? (p.fest === 1 ? 0 : p.fest * Math.exp(-3 * p.t)) : 1, br = Math.exp(-1.8 * p.t); p.x += (p.vx * br - vx * mit) * ddt; p.z += (p.vz * br - vz * mit) * ddt; p.y += p.vy * br * ddt; p.w += p.vw * ddt; const g = p.gr * (1 + p.wachs * (1 - Math.exp(-2.2 * p.t))), a = p.a * Math.min(1, q * 9) * (1 - q) ** 1.3; stA.aPos.setXYZ(sn, p.x, p.y + g * .18, p.z); stA.aArt.setXYZW(sn, g, p.w, a, p.k + (p.y < -.02 * R || p.fest ? 4 : 0)); stA.aFarbe.setXYZW(sn++, p.f[0], p.f[1], p.f[2], 1); return true; }); stG.instanceCount = sn; for (const n in stA) { stA[n].clearUpdateRanges(); stA[n].addUpdateRange(0, sn * stA[n].itemSize); stA[n].needsUpdate = true; }
        // --- Beton
        if (sp.aus) { fuell = Math.min(1, fuell + dt * .75); beton.visible = true; beton.position.y = mix(-1.5, -.09, 1 - (1 - fuell) ** 2) * R; beton.scale.setScalar(R * 1.12); } else { beton.visible = false; fuell = 0; }
        if (!still) gl.render(szene, kam); return neuRaster;
      }
      // Ein Zaun läuft vor und neben dem Haus, die Felder fallen einzeln
      function zaun(o, x, z) {
        if (Math.abs(x) > vbZaun() || z < -2.6 * sp.vb) return; const c = Math.cos(o.dreh), s = Math.sin(o.dreh), n = Math.ceil(o.b * .62 / 1.2), ab = o.b * .72;
        for (let e = 0; e < 2; e++) for (let i = -n; i < n; i++) { if ((i * 7 + e * 3 + Math.floor(o.zufall * 50)) % 9 === 0) continue; const u = (i + .5) * 1.2 * 1.0, lx = e ? ab : u, lz = e ? u : ab, X = x + lx * c + lz * s, Z = z - lx * s + lz * c, k = o.s * 64 + e * 32 + i + 16, d = Math.hypot(X, Z); if (dekoWeg.has(k)) continue; if (d < R * .97) { dekoWeg.add(k); for (let j = 0; j < 2; j++) latte(X, .5, Z, 1.6, "holz", 0, R, 0); continue; }
          if (zaunNetz.count >= 420 || strassAb(X + sp.x, Z + sp.z) < 3.4) continue; Q.setFromAxisAngle(OBEN, o.dreh + (e ? Math.PI / 2 : 0) + Math.sin(i * 3.1 + o.zufall * 9) * .06); M4.compose(V.set(X, hoehe(X, Z), Z), Q, S.set(1.2, 1.05, 1.2)); zaunNetz.setMatrixAt(zaunNetz.count, M4); zaunNetz.setColorAt(zaunNetz.count++, F.set(FARBE.holz[(i + 40) % 3]).multiplyScalar(4.2)); }
      }
      const vbZaun = () => 1.5 * sp.vb;
      // Büsche, Gräser: in jedem Massstab gleich dicht, fest an ihrem Ort
      function deko(px, sichtbar) {
        buesche.n = 0; findlinge.count = 0; const neigung = -kam.rotation.x; const vb = sp.vb, lg = Math.log2(vb / 13), i0 = Math.floor(lg), f = lg - i0; const eins = (l, st) => { if (st < .04) return; const g = 2 ** l, nx = Math.ceil(vb * 1.25 / g), x0 = Math.floor(sp.x / g), z0 = Math.floor(sp.z / g), weitV = Math.ceil(vb * 3 / g), gross = klemm((l - .3) / 3.2, 0, 1); for (let j = -weitV; j <= Math.ceil(vb * .95 / g); j++) { const wx = Math.ceil(nx * (1 - j * g / vb * .32)); for (let i = -wx; i <= wx; i++) {
          const cx = x0 + i, cz = z0 + j; let h = Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ Math.imul(l + 50, 83492791); h = Math.imul(h ^ (h >>> 15), 1274126177); h ^= h >>> 13; const a = (h & 1023) / 1023, b = ((h >>> 10) & 1023) / 1023, c = ((h >>> 20) & 1023) / 1023; if (a > .42) continue; const X = (cx + b) * g, Z = (cz + c) * g, x = X - sp.x, z = Z - sp.z, d = Math.hypot(x, z), k = cx * 131071 + cz * 7 + l; if (d < R * 1.02) { if (!dekoWeg.has(k)) { dekoWeg.add(k); stein(x, .1 * g, z, g * .07, "lehm", 0, R * .6, 0, 1); } continue; } if (dekoWeg.has(k)) continue; if (Math.abs(strassAb(X, Z)) < 3.6 + g * .25 || stadtBei(X, Z, 7.5 + g * .3)) continue;
          const gr = g * mix(.35, .85, c) * st * klemm((3 * vb + z) / (vb * .5), 0, 1); if (gr < .01 || !sichtbar(x, gr * .4, z, gr)) continue; const t = (a * 97) % 1, tile = gross > t ? [4, 5, 4, 3][Math.floor(b * 4)] : [0, 1, 2, 3, 7, 0, 6, 2][Math.floor(b * 8)]; if (c < .16) { if (findlinge.count < 160) { Q.setFromAxisAngle(OBEN, b * 9); const f = gr * .3; M4.compose(V.set(x, hoehe(x, z) + f * .1, z), Q, S.set(f * (1 + b * .5), f * .8, f)); findlinge.setMatrixAt(findlinge.count, M4); findlinge.setColorAt(findlinge.count++, F.set(FARBE.fels[Math.floor(b * 3)]).multiplyScalar(1.9)); } continue; }
          if (buesche.n >= buesche.max) return; const kipp = Q.setFromAxisAngle(V.set(1, 0, 0), -neigung * .62); M4.compose(V.set(x, hoehe(x, z) - gr * .05, z), kipp, S.set(b < .5 ? gr : -gr, gr, gr)); M4.toArray(buesche.m.instanceMatrix.array, buesche.n * 16); buesche.info.setXYZW(buesche.n++, tile, 1, b, 1); } } }; eins(i0, 1 - f); eins(i0 + 1, 1); eins(i0 + 2, f); findlinge.visible = findlinge.count > 0; findlinge.instanceMatrix.needsUpdate = findlinge.instanceColor.needsUpdate = true; buesche.m.count = buesche.n; buesche.m.instanceMatrix.needsUpdate = true; buesche.info.needsUpdate = true;
      }
      groesse(); return api;
    }
    return { weltNeu };
  })();

  // ---------------------------------------------------------------------------
  // 6  Der Klang
  // ---------------------------------------------------------------------------
  const Klang = (() => {
    const { klemm, mix } = Regeln;
    // Ein tiefes Grollen und rutschendes Geröll laufen während der ganzen Runde und schwellen an, wenn am Rand viel abbricht.
    // Dazu kommen Einschläge: Holz bei Häusern, Stein bei Kirchen und Burgen, Blech bei Fahrzeugen, und immer wieder ein ferner Donner.
    const rnd = (a, b) => a + Math.random() * (b - a), HOLZ = new Set(["stadel", "chalet", "hof"]), STEIN = new Set(["kirche", "burg", "gipfel", "wohnblock", "buero", "hochhaus", "turm", "stadion"]), BLECH = { traktor: 1.5, auto: 1.45, postauto: 1.05 };

    // Zwei Aufnahmen laufen als Schleife: von wo an und wie lang (s)
    const AUFNAHMEN = { grollen: { von: .1, lang: 9.9 }, geroell: { von: .1, lang: 8.6 }, donner: {}, haus1: {}, haus2: {}, stein: {}, blech: {} };
    function klangNeu() {
      let ac = null, ein = null, aus = null, stumm = false, hall = null, rauschen = null, roh = null, puffer = {}, bett = null, regung = 0, stimmen = [], naechsterDonner = 6, letzterDonner = -9, haus = 0; const zuletzt = {};
      const k = { uhr: () => ac.currentTime }, wach = () => ac && ac.state === "running";
      // Fehlen die Aufnahmen, bleibt das Spiel spielbar und hat nur die gerechneten Töne.
      k.laden = () => (roh = roh || Object.fromEntries(Object.keys(AUFNAHMEN).map((n) => [n, hol(`k-${n}.mp3`).then((a) => a.arrayBuffer()).catch(() => null)])));
      const entpacken = () => Promise.all(Object.entries(k.laden()).map(async ([n, p]) => { const b = await p; if (b) try { puffer[n] = await ac.decodeAudioData(b.slice(0)); } catch { /* ohne diese */ } }));

      k.wecken = () => {
        const da = kids()?.audioKontext?.() || null; // die Tonausgabe der App: null, solange der Ton aus ist; sonst weckt der Ruf sie gleich
        if (da && !ac) { ac = da;
          // Ausgang: erst verdichten, dann weich begrenzen. So trägt der Bass, und nichts kann übersteuern
          const druck = ac.createDynamicsCompressor(), vor = ac.createGain(), weich = ac.createWaveShaper(), kurve = new Float32Array(1025); druck.threshold.value = -14; druck.knee.value = 12; druck.ratio.value = 3.5; druck.attack.value = .012; druck.release.value = .2;
          for (let i = 0; i < 1025; i++) kurve[i] = Math.tanh((i / 512 - 1) * 2.2) * .9; weich.curve = kurve; vor.gain.value = .36; ein = ac.createGain(); ein.gain.value = .8; aus = ac.createGain(); aus.gain.value = stumm ? 0 : 1; ein.connect(druck).connect(vor).connect(weich).connect(aus).connect(kids()?.ausgang?.() || ac.destination); // dahinter sitzt der Regler oben rechts
          // Ein dunkler Nachhall, wie aus einem tiefen Schacht
          const n = Math.round(ac.sampleRate * 1.7), b = ac.createBuffer(1, n, ac.sampleRate), p = b.getChannelData(0); let tief = 0; for (let i = 0; i < n; i++) { tief += (Math.random() * 2 - 1 - tief) * mix(.22, .05, i / n); p[i] = tief * Math.exp(-3.6 * i / n) * Math.min(1, i / 400); } hall = ac.createConvolver(); hall.buffer = b; const hg = ac.createGain(); hg.gain.value = .5; hall.connect(hg).connect(ein);
          rauschen = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const q = rauschen.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; entpacken(); }
      };
      // Pause und Hintergrund: alles still, ohne die Schleifen anzuhalten
      k.leise = (an) => { stumm = an; if (aus) aus.gain.setTargetAtTime(an ? 0 : 1, ac.currentTime, .05); };

      // --- Gerechnete Töne: der dumpfe Schlag unter jedem Bissen, ein Rauschen für Luft und Motor
      k.bums = (f = 90, d = .2, v = .4, f2 = 38) => { if (!wach()) return; const t = k.uhr(), o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ein); o.start(t); o.stop(t + d + .02); };
      k.rausch = (f, d, v, q = .8, f2 = f) => { if (!wach()) return; const t = k.uhr(), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = rauschen; s.loop = true; b.type = "bandpass"; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(ein); s.start(t, Math.random() * .8); s.stop(t + d + .02); };

      // Eine Aufnahme: hoehe < 1 klingt grösser und tiefer; dauer blendet früher aus
      function schlag(n, laut, hoehe = 1, { dauer = 0, nach = .3, abstand = .1 } = {}) {
        if (!wach() || !puffer[n] || laut < .03) return; const t = k.uhr(); if (t - (zuletzt[n] ?? -9) < abstand) return; stimmen = stimmen.filter((e) => e > t); if (stimmen.length > 5) return; zuletzt[n] = t;
        const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = puffer[n]; s.playbackRate.value = hoehe * rnd(.95, 1.05); const l = dauer || puffer[n].duration / s.playbackRate.value; g.gain.setValueAtTime(laut, t); if (dauer) { g.gain.setValueAtTime(laut, t + dauer * .35); g.gain.exponentialRampToValueAtTime(.001, t + dauer); } s.connect(g); g.connect(ein); if (nach) { const h = ac.createGain(); h.gain.value = nach; g.connect(h).connect(hall); } s.start(t); s.stop(t + l); stimmen.push(t + l * .6);
      }
      k.donner = (laut, hoehe = 1, abstand = 2.2) => { const t = ac ? k.uhr() : 0; if (t - letzterDonner < abstand) return; letzterDonner = t; naechsterDonner = t + rnd(10, 18); schlag("donner", laut, hoehe, { nach: .4 }); };

      // --- Ereignisse. q: wie knapp es hineinpasst (0 bis 1)
      k.friss = (id, q, b) => {
        k.bums(mix(120, 78, q), mix(.12, .32, q), mix(.12, .5, q), mix(52, 36, q)); regung = Math.min(1.2, regung + .1 + q * .35); const l = mix(.22, 1, q);
        if (HOLZ.has(id)) schlag((haus = 1 - haus) ? "haus1" : "haus2", l * .95, klemm(1.32 - b * .022, .8, 1.3)); else if (STEIN.has(id)) { schlag("stein", l, klemm(1.12 - b * .005, .78, 1.1)); if (q > .4) k.donner(l * .6, .9); }
        else if (BLECH[id]) schlag("blech", l * .6, BLECH[id], { abstand: .16 }); else if (id === "tanne") schlag("haus2", l * .5, 1.55, { dauer: .55, nach: .15, abstand: .2 });
      };
      k.mischerWeg = (jaeger) => { schlag("blech", 1, .82); regung = 1.2; if (jaeger) { k.bums(62, .65, .5, 150); k.donner(.85, .95, 0); } else k.bums(95, .35, .5, 36); };
      k.zoom = () => { k.donner(.8, .86); k.rausch(150, .8, .16, .6, 420); };
      k.doppelt = () => k.donner(.65, 1.02);
      k.mischer = () => k.rausch(120, .7, .16, 2.2, 78);
      k.ende = () => { k.bett(false); k.bums(82, .5, .6, 28); schlag("stein", .8, .8); k.rausch(240, .7, .3, .6, 70); };

      // --- Das Dauergrollen
      k.bett = (an) => {
        if (!ac) return; const t = k.uhr();
        if (!an) { if (bett) { const b = bett; bett = null; for (const s of b.spuren) { s.g.gain.cancelScheduledValues(t); s.g.gain.setTargetAtTime(0, t, .22); s.q.stop(t + 1.6); } } return; }
        if (bett || !puffer.grollen || !puffer.geroell) return; regung = 0; naechsterDonner = t + rnd(5, 9);
        const spur = (n, frequenz) => { const q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), d = AUFNAHMEN[n]; q.buffer = puffer[n]; q.loop = true; q.loopStart = d.von; q.loopEnd = d.von + d.lang; f.type = "lowpass"; f.frequency.value = frequenz; g.gain.value = 0; q.connect(f).connect(g).connect(ein); q.start(t, d.von + Math.random() * d.lang * .9); return { q, f, g }; };
        const a = spur("grollen", 900), b = spur("geroell", 1100); bett = { spuren: [a, b], grollen: a, geroell: b, welle: 0, ziel: 0, uhr: 0 };
      };
      // Jedes Bild: bricht = so viele Schollen sind seit dem letzten Bild abgebrochen, d = Durchmesser des Lochs, tempo 0 bis 1
      let geweckt = 0;
      k.takt = (dt, bricht, d, tempo, spielt) => {
        if (spielt && !stumm && !wach() && kids()?.audioEnabled?.() && performance.now() - geweckt > 400) { geweckt = performance.now(); k.wecken(); } // der Ton wurde eben erst eingeschaltet
        if (!wach()) return; if (spielt !== !!bett) k.bett(spielt); if (!bett) return; const t = k.uhr();
        regung = Math.min(1.2, regung * Math.exp(-1.5 * dt) + bricht * .0125); if ((bett.uhr -= dt) > 0) return; bett.uhr = .06;
        if (Math.random() < .035) bett.ziel = rnd(-.12, .2); bett.welle = mix(bett.welle, bett.ziel, .06); // rollt langsam auf und ab wie ein fernes Gewitter
        const r = Math.min(1, regung), gross = klemm(Math.log2(d / 8) / 3.3, 0, 1);
        bett.grollen.g.gain.setTargetAtTime((.2 + .1 * tempo + .5 * r + bett.welle) * mix(.9, 1.1, gross), t, .16); bett.grollen.q.playbackRate.setTargetAtTime(mix(1.16, .86, gross) + .05 * r, t, .4); bett.grollen.f.frequency.setTargetAtTime(mix(420, 1000, r), t, .2);
        bett.geroell.g.gain.setTargetAtTime(.1 + .68 * r, t, .14); bett.geroell.q.playbackRate.setTargetAtTime(mix(.98, .74, gross), t, .4); bett.geroell.f.frequency.setTargetAtTime(mix(760, 1600, r), t, .2);
        if (t > naechsterDonner) k.donner(rnd(.3, .5), rnd(.84, 1.04));
      };
      k.stand = () => ({ zustand: ac?.state, bett: !!bett, regung, stimmen: stimmen.length, puffer: Object.keys(puffer) });
      return k;
    }
    return { klangNeu };
  })();

  // ---------------------------------------------------------------------------
  // 7  Bedienung, Ablauf, Aufzeichnung, Zuschauen
  // ---------------------------------------------------------------------------
  const { KLASSEN, TAU, START, klemm, spielNeu } = Regeln;
  const finger0 = Boolean(matchMedia?.("(pointer: coarse)")?.matches);
  const platz = document.createElement("div"); platz.className = "loc-platz";
  platz.innerHTML = `<div class="loc-feld" data-zustand="laden">
    <canvas class="loc-bild" aria-label="Ein Loch im Boden verschlingt Wiesen, Dörfer und Städte"></canvas>
    <div class="loc-licht" aria-hidden="true"></div>
    <div class="loc-breite" aria-hidden="true"></div>
    <div class="loc-zahlen" aria-hidden="true"></div>
    <div class="loc-blende" aria-hidden="true"></div>
    <div class="loc-start">
      <div class="loc-titel" aria-hidden="true">Loch</div>
      <p class="loc-laden">Lädt …</p>
      <div class="loc-lade"><div class="loc-balken"></div></div>
      <p class="loc-regel">Zieh das Loch unter alles, was hineinpasst. Mit jedem Bissen wird es grösser, bis selbst die Wolkenkratzer fallen. Vor Betonmischern musst du fliehen, bis du breiter bist als sie.</p>
      <p class="cm-prompt loc-prompt">${finger0 ? "Mit dem Finger ziehen lenkt. Tippen, um zu beginnen." : "Die Maus oder die Pfeiltasten lenken. Klicken, um zu beginnen."}</p>
    </div>
    <div class="loc-pause"><div>${finger0 ? "Tippen" : "Klicken"} zum Weiterspielen</div></div>
  </div>`;
  const teilVon = {}, $ = (n) => (teilVon[n] = teilVon[n] || platz.querySelector(".loc-" + n));
  const buehne = $("feld"), flaeche = $("bild"), zeigen = (z) => { buehne.dataset.zustand = z; };
  const klang = Klang.klangNeu();
  const meter = (m) => (m < 10 ? m.toFixed(1).replace(".", ",") : Math.round(m)) + " m";

  // phase: laden, bereit (die Vorführung läuft), wartet (Multiplayer, Bilder fehlen noch), spiel, ende, zuschauen
  let shell = null, spiel = null, welt = null, bereit = false, phase = "laden", saat = 0, gegner = null, zuschauer = null, eilig = false, pausiert = false, halt = 0, schlussUhr = 0;
  const zufall = window.LernappZufall?.fuer?.("sinkhole") || { neu() {}, zahl: Math.random, halte() {} };
  const TOP_COUNT = 5, store = cloudApi ? cloudApi.register({ key: "lernapp.loch", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) }) : { read: () => null, update() {} };

  const gl2 = flaeche.getContext("webgl2", { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: "high-performance" });
  if (!gl2) { // ohne WebGL 2 gibt es nichts zu sehen: sagen, warum, und keine Runde beginnen
    $("laden").textContent = "Dieses Gerät kann die Grafik nicht zeigen (WebGL 2 fehlt)."; buehne.dataset.fehler = "";
    shell = shellApi.mount({ host, title: "Loch", area: "geschwindigkeit", accent: "#B5642A", accentDark: "#6E3813", clock: false, onRestart() {}, live: { los() { shell.showResult({ points: 0, detail: "Dieses Gerät kann die Grafik nicht zeigen" }); }, stopp() {}, zuschauen() {} } }); shell.play.append(platz); return;
  }

  // --- Eingabe -----------------------------------------------------------------
  // Finger: Es zählt die Richtung vom Aufsetzen aus, der Anker läuft nach; losgelassen
  // fährt das Loch weiter. Maus: Das Loch folgt dem Zeiger. Tasten: Pfeile oder WASD.
  let anker = null, maus = null, richtung = null, gedrueckt = false, auto = null; // auto: wer statt der Hand lenkt
  const tasten = new Set(), TASTE = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowup: "o", w: "o", arrowdown: "u", s: "u" };
  const loslassen = () => { anker = maus = richtung = null; gedrueckt = false; tasten.clear(); };
  // Was angefasst werden kann, gehört nicht dem Spiel: Knöpfe, die Tafel, der Tonregler
  const bedienfeld = (e) => e.target.closest?.("button, a, input, .cm-overlay, .gz-tafel, .gz-steuer, .gz-leiste, .ton-regler");
  const imSpiel = () => phase === "spiel" && !pausiert;
  function ziehen(e) {
    if (e.pointerType !== "touch") { maus = [e.clientX, e.clientY]; return; }
    if (!anker || anker.id !== e.pointerId) return;
    const dx = e.clientX - anker.x, dy = e.clientY - anker.y, l = Math.hypot(dx, dy);
    if (l > 6) { const y = dy * 1.2, m = Math.hypot(dx, y); richtung = [dx / m, y / m]; }
    if (l > 36) { anker.x = e.clientX - dx / l * 36; anker.y = e.clientY - dy / l * 36; }
  }
  host.addEventListener("pointerdown", (e) => {
    if (bedienfeld(e) || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (!imSpiel()) { gedrueckt = phase === "bereit" || phase === "spiel"; return; }
    if (e.pointerType === "touch") anker = { id: e.pointerId, x: e.clientX, y: e.clientY }; else maus = [e.clientX, e.clientY];
  });
  addEventListener("pointermove", (e) => { if (imSpiel()) ziehen(e); });
  // Losgehen erst beim Loslassen: Nur das gilt auf iPhone und iPad als Berührung,
  // die Ton erlaubt.
  addEventListener("pointerup", (e) => { if (anker?.id === e.pointerId) anker = null; if (gedrueckt) { gedrueckt = false; losOderWeiter(); } });
  addEventListener("pointercancel", (e) => { if (anker?.id === e.pointerId) anker = null; gedrueckt = false; });
  for (const t of ["touchstart", "touchmove", "gesturestart", "dblclick", "contextmenu"]) buehne.addEventListener(t, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener("blur", () => tasten.clear());
  document.addEventListener("keydown", (e) => {
    const k = TASTE[e.key.toLowerCase()], los = e.key === " " || e.key === "Enter"; if (!k && !los) return;
    if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement?.tagName === "INPUT" || (los && ["BUTTON", "A"].includes(document.activeElement?.tagName))) return;
    if (phase !== "bereit" && phase !== "spiel" && phase !== "wartet") return;
    e.preventDefault(); if (k) tasten.add(k); else if (!e.repeat) losOderWeiter();
  });
  document.addEventListener("keyup", (e) => tasten.delete(TASTE[e.key.toLowerCase()]));
  function losOderWeiter() { if (phase === "bereit" && !shell.live) losGehts(); else if (phase === "spiel" && pausiert) weiter(); }
  function ortLoch() { const k = welt.kamera, e = k.matrixWorldInverse.elements, p = k.projectionMatrix.elements, w = -e[14] || 1; return [(e[12] * p[0] / w * .5 + .5) * flaeche.clientWidth, (.5 - e[13] * p[5] / w * .5) * flaeche.clientHeight]; }
  function lenken() {
    const tx = tasten.has("r") - tasten.has("l"), ty = tasten.has("u") - tasten.has("o"); if (tx || ty) { maus = null; return (richtung = [tx, ty]); }
    if (maus) { const b = flaeche.getBoundingClientRect(), [x, y] = ortLoch(), dx = maus[0] - b.left - x, dy = (maus[1] - b.top - y) * 1.35; return Math.hypot(dx, dy) < 10 ? null : (richtung = [dx, dy]); }
    return richtung;
  }
  // Fährt allein: in der Vorführung und für die Prüfskripte. Zum besten Bissen in der Nähe (so nah, dass
  // ihn jedes Bildformat kennt), weg von Mischern.
  const bot = { uhr: 0, ziel: null };
  function selbst(dt) {
    const s = spiel; let x = 0, z = -1;
    if ((bot.uhr -= dt) < 0) {
      bot.uhr = s.demo ? 1.2 : .15; let best = 0; bot.ziel = null;
      for (const o of s.D.values()) { if (o.b > s.d * .97) continue; const a = Math.hypot(o.x - s.x, o.z - s.z); if (a > s.vb * .85) continue; const w = (o.b / s.d) ** 2 / (a / s.d + .6); if (w > best || (w === best && o.s < bot.ziel.s)) { best = w; bot.ziel = o; } }
      for (const m of s.M) if (m.flieht) { const a = Math.hypot(m.x - s.x, m.z - s.z), w = (m.frisch > 0 ? 4 : 1.3) / (a / s.d + .6); if (a < s.vb * .85 && w > best) { best = w; bot.ziel = m; } }
    }
    if (bot.ziel) { x = bot.ziel.x - s.x; z = bot.ziel.z - s.z; } const l = Math.hypot(x, z) || 1; x /= l; z /= l; if (bot.ziel && l < s.d * .05) { x = 0; z = -1; }
    for (const m of s.M) if (!m.flieht) { const dx = s.x - m.x, dz = s.z - m.z, a = Math.hypot(dx, dz) - m.b * .4 - s.d * .5, nah = s.vb * .6; if (a < nah) { const w = 4.4 * (1 - a / nah) / (a + m.b); x += dx * w; z += dz * w; } }
    return [x, z];
  }

  // --- Anzeigen ----------------------------------------------------------------
  let hPunkte = -1, hBreite = "", seite = 1;
  function zahl(text, gross, dx = 0, dy = -.09) { const b = document.createElement("b"); b.textContent = text; b.style.cssText = `left:${50 + dx}%;top:${(ortLoch()[1] / (flaeche.clientHeight || 1) + dy) * 100}%;font-size:${gross}px`; $("zahlen").append(b); setTimeout(() => b.remove(), 1000); }
  function melde(typ, a, b, c, d) {
    if (eilig || !welt) return; welt.ereignis(typ, a, b, c, d); if (spiel.demo) return;
    if (typ === "friss") { klang.friss(KLASSEN[a.k].id, b, a.b); if (c > 6) zahl("+" + c, 17 + c * 1.6, (seite = -seite) * (9 + Math.random() * 6)); }
    else if (typ === "mischerWeg") { klang.mischerWeg(b); if (b && phase === "spiel") halt = .1; zahl("+" + c, b ? 60 : 36, 0, -.13); }
    else if (typ === "zoom") klang.zoom();
    else if (typ === "doppelt") { klang.doppelt(); zahl("doppelt so gross +" + a, 24, 0, -.2); }
    else if (typ === "mischer") klang.mischer();
    else if (typ === "ende") klang.ende();
  }
  function anzeige() {
    if (phase !== "spiel" && phase !== "zuschauen") return;
    // Beim Zuschauen steht da, was der andere hatte – nicht, was der Nachbau zählt
    const p = phase === "zuschauen" && zuschauer?.lauf ? Math.round(zuschauer.lauf.wert(Math.min(zuschauer.zeit(), zuschauer.lauf.dauer))) : spiel.punkte;
    if (p !== hPunkte) { hPunkte = p; shell.setCount(p); }
    const b = meter(spiel.d) + " breit"; if (b !== hBreite) { hBreite = b; $("breite").textContent = b; }
  }
  // Harter Schnitt ins Dunkle, dann hell werden: So liegt zwischen Vorführung und Runde eine Grenze.
  function aufblenden() { const e = $("blende"); e.classList.add("zu"); void e.offsetWidth; e.classList.remove("zu"); }

  // --- Der feste Takt ------------------------------------------------------------
  // Gerechnet wird in Schritten von 8.25 ms, egal, wie oft das Gerät zeichnet. Die Hand
  // gilt je Probe (33 ms, geist.js) und kennt 128 Richtungen: Dieselbe Saat mit
  // derselben Hand gibt so überall denselben Lauf. Krümel, Staub und Kamera laufen im
  // Takt der Bilder.
  const DT_MS = 8.25, DT = DT_MS / 1000, PROBE = 33, JE = PROBE / DT_MS, NACHHALL = 1.9; // NACHHALL: so lange füllt der Beton das Loch, bis die Tafel kommt
  const HAND = [[0, 0], ...Array.from({ length: 128 }, (_, i) => [Math.cos(i / 128 * TAU), Math.sin(i / 128 * TAU)])];
  const alsHand = (r) => (r && (r[0] || r[1]) ? 1 + ((Math.round(Math.atan2(r[1], r[0]) / TAU * 128) + 128) % 128) : 0);
  let takte = 0, ms0 = 0, rest = 0, hand = 0; // ms0: so spät ging es los (nur im Multiplayer, wenn die Bilder noch luden)
  const ms = () => ms0 + takte * DT_MS;
  // Eine Probe: a, b der Ort in Dezimetern vom Start aus, c die Hand (0 bis 128),
  // dazu 129 × zubetoniert, dazu 258 × die Breite in 24 Stufen je Verdopplung.
  const STUFE = 24, WARTET = 258 * 300, spur = { a: 0, b: 0, c: 0 };
  const stufe = (d) => klemm(Math.round(Math.log2(d / START) * STUFE), 0, 299);
  function spurSetzen() { spur.a = Math.round((spiel.x - spiel.x0) * 10); spur.b = Math.round((spiel.z - spiel.z0) * 10); spur.c = hand + (spiel.aus ? 129 : 0) + 258 * stufe(spiel.d); }
  function eigenerTakt() {
    if (takte % JE === 0) hand = alsHand(auto ? auto(PROBE / 1000, selbst) : lenken());
    if (spiel.aus) schlussUhr += DT; else spiel.takt(DT, HAND[hand]); takte++;
    if (takte % JE === 0) { spurSetzen(); gegner?.takt(spiel.punkte, spur); if (schlussUhr >= NACHHALL) finish(); }
  }
  const halb = () => Math.max(1, (flaeche.clientWidth || 1) / (flaeche.clientHeight || 1) * 1.12) / 2;
  function neu(demo) { spiel = spielNeu({ demo, saat, halb: halb(), melde }); welt.neu(spiel, demo); bot.uhr = 0; bot.ziel = null; rest = 0; }
  // Vor dem Start: ein ruhiger Blick auf die Stadt, durch die ein grösseres Loch zieht –
  // nie der Anfang einer Runde, und jede Minute an einem anderen Ort.
  let vorUhr = 0;
  function vorfuehren() { neu(true); vorUhr = 0; zeigen("titel"); aufblenden(); }
  function beginnen() { takte = 0; ms0 = 0; hand = 0; halt = 0; schlussUhr = 0; hPunkte = -1; hBreite = ""; Object.assign(damals, { weg: 0, fehlt: 0, holt: false, geholt: 0 }); neu(false); zeigen("spiel"); aufblenden(); klang.wecken(); klang.leise(false); }

  // Ein Bild liegt meist zwischen zwei Takten: Gezeichnet wird, wo alles in diesem
  // Augenblick ist. Danach steht es wieder genau, wo es war.
  function malen(dt, laeuft) {
    const r = laeuft ? rest : 0, x = spiel.x, z = spiel.z, wo = spiel.M.map((m) => [m, m.x, m.z]);
    spiel.x += spiel.v[0] * r; spiel.z += spiel.v[1] * r; for (const m of spiel.M) { m.x += m.hx * (m.v || 0) * r; m.z += m.hz * (m.v || 0) * r; }
    welt.zeichne(dt, laeuft); spiel.x = x; spiel.z = z; for (const [m, mx, mz] of wo) { m.x = mx; m.z = mz; }
    klang.takt(dt, welt.bruch(), spiel.d, Math.min(1, Math.hypot(...spiel.r)), (phase === "spiel" || phase === "zuschauen") && !spiel.aus && !pausiert); anzeige();
  }

  // --- Zuschauen -----------------------------------------------------------------
  // damals: was die Aufzeichnung für die Probe sagt, die gerade läuft
  const damals = { aus: 0, stufe: 0, wartet: false, weg: 0, fehlt: 0, holt: false, geholt: 0 }; let gesehen = 0, warteAuf = false;
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return; if (!bereit) { warteAuf = true; return; }
    startRun(true); beginnen(); spiel.schau = true; phase = "zuschauen"; gesehen = 0; shell.setPhase("play"); zuschauer.los(); if (!frame) frame = requestAnimationFrame(bildlauf);
  }
  function zuschauenTakt(dt) {
    const lauf = zuschauer?.lauf; if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), fern = t - ms() > 700, schluss = performance.now() + 14; let n = 0; if (fern) eilig = true; // weit hinten: ohne Bild und Ton aufholen
    while (ms() + DT_MS <= t + 1e-6 && (n < 14 || (fern && performance.now() < schluss))) {
      if (takte % JE === 0) { const o = lauf.ort(Math.min(ms() + PROBE, lauf.dauer)), c = o ? Math.max(0, Math.round(o.c) || 0) : 0; damals.wartet = c >= WARTET; hand = c % 129; damals.aus = Math.floor(c / 129) % 2; damals.stufe = Math.floor(c / 258); }
      if (!damals.wartet && !spiel.aus) spiel.takt(DT, HAND[hand]); takte++; n++;
      if (takte % JE === 0 && !damals.wartet && !spiel.aus) { richten(lauf.ort(Math.min(ms(), lauf.dauer))); if (damals.aus) spiel.beenden(); }
    }
    if (eilig) { if (t - ms() > 700) { zuschauer.weiter(); return; } eilig = false; welt.neu(spiel, false); }
    rest = spiel.aus ? 0 : klemm((t - ms()) / 1000, 0, DT);
    const vor = klemm((t - gesehen) / 1000, 0, .05); gesehen = t; malen(spiel.aus ? dt : vor, !spiel.aus && vor > 0); zuschauer.weiter();
  }
  // Zurück auf die Spur von damals. Dieselbe Saat und dieselbe Hand geben denselben Lauf;
  // daneben liegt der Nachbau nur, wo die Hand dünner aufgezeichnet ist oder ein anderer
  // Browser in der letzten Stelle anders rundet.
  function richten(o) {
    if (!o) return; const s = spiel, dx = o.a / 10 + s.x0 - s.x, dz = o.b / 10 + s.z0 - s.z, ab = Math.hypot(dx, dz) / s.vb;
    // In der Datenbank stehen a und b oft nur alle paar Zehntel, dazwischen liegt eine Gerade: Daneben heisst, länger daneben.
    damals.weg = ab > .05 ? damals.weg + PROBE / 1000 : 0; if (damals.weg > .5) { if (!damals.holt) damals.geholt++; damals.holt = true; } else if (ab < .012) damals.holt = false;
    if (damals.holt) { const k = ab > 1 ? 1 : .15; s.x += dx * k; s.z += dz * k; }
    // Die Breite: Bleibt sie länger daneben, gilt die von damals
    if (Math.abs(damals.stufe - stufe(s.d)) < 2) { damals.fehlt = 0; return; } damals.fehlt += PROBE / 1000; if (damals.fehlt > .4) { damals.fehlt = 0; damals.geholt++; s.breite(START * 2 ** (damals.stufe / STUFE)); }
  }

  // --- Ablauf --------------------------------------------------------------------
  let frame = 0, letzte = 0, nachBis = 0, grafikWeg = false, langsam = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), scharf = false;
  const stopLoop = () => { cancelAnimationFrame(frame); frame = 0; letzte = 0; };
  // Ist das Gerät zu langsam, wird das Bild etwas gröber statt ruckelig.
  function gueteMessen(roh) {
    if (scharf) return; if (roh > .0215 && roh < .2) langsam += roh > .03 ? 2 : 1; else langsam = Math.max(0, langsam - .6);
    if (langsam > 45 && dpr > .8) { langsam = 0; dpr = Math.max(.8, dpr - .25); welt.setzDpr(dpr); }
  }
  function bildlauf(jetzt) {
    frame = requestAnimationFrame(bildlauf); if (!bereit || !spiel) return; const roh = letzte ? (jetzt - letzte) / 1000 : .016; letzte = jetzt; if (pausiert) return; gueteMessen(roh);
    const dt = klemm(roh, 0, .05);
    if (phase === "zuschauen") { zuschauenTakt(dt); return; }
    if (phase === "bereit" || phase === "laden") { vorUhr += dt; if (vorUhr > 60) { vorfuehren(); } rest += dt; const r = selbst(dt), l = Math.hypot(...r) || 1; while (rest >= DT) { rest -= DT; spiel.takt(DT, [r[0] / l, r[1] / l]); } malen(dt, true); return; }
    if (halt > 0) { halt -= dt; malen(0, false); return; } // ein Jäger ist gefressen: das Bild steht einen Augenblick
    if (phase === "spiel") { rest += dt; while (rest >= DT && phase === "spiel") { rest -= DT; eigenerTakt(); } }
    malen(dt, phase === "spiel" && !spiel.aus); if (phase === "ende" && jetzt > nachBis) stopLoop();
  }
  // Wer die App verlässt, soll danach nicht zubetoniert sein: Die Runde hält an und geht mit
  // einem Tippen weiter. Im Multiplayer läuft die Zeit für alle, dort nicht.
  function pause() { if (phase !== "spiel" || shell.live || pausiert) return; pausiert = true; loslassen(); zeigen("pause"); klang.leise(true); }
  function weiter() { if (!pausiert) return; pausiert = false; letzte = 0; zeigen("spiel"); klang.wecken(); klang.leise(false); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); klang.leise(true); } else { letzte = 0; if (!pausiert) klang.leise(false); } });

  // Die Runde beginnt mit dem ersten Tipp – oder im Multiplayer zum gemeinsamen Start
  // (game-shell.js, live.los). Sind die Bilder dann noch nicht da, sobald sie es sind.
  function losGehts() {
    if (phase === "laden" && shell.live) { phase = "wartet"; shell.setPhase("play"); gegner?.los(); warten(); return; } if (phase !== "bereit" && phase !== "wartet") return;
    const spaet = phase === "wartet"; phase = "spiel"; beginnen(); if (spaet) ms0 = Math.ceil((gegner?.zeit?.() || 0) / PROBE) * PROBE; else { shell.setPhase("play"); gegner?.los(); } kids()?.vibrate?.(8); if (!frame) frame = requestAnimationFrame(bildlauf);
  }
  function warten() { if (phase !== "wartet") return; if (bereit) { losGehts(); return; } spur.a = spur.b = 0; spur.c = WARTET; gegner?.takt(0, spur); setTimeout(warten, 30); }
  function startRun(ohneVorfuehrung = false) {
    stopLoop(); shell.closeOverlay(); if (grafikWeg) { location.reload(); return; }
    zufall.neu(); saat = Math.floor(zufall.zahl() * 4294967296); phase = bereit ? "bereit" : "laden"; shell.setPhase("intro"); loslassen(); eilig = pausiert = false; halt = 0; klang.leise(false);
    shell.setCount(0); gegner?.runde(); shell.clear(); shell.play.append(platz); $("zahlen").replaceChildren();
    if (!bereit || ohneVorfuehrung) return; welt.groesse(); vorfuehren(); frame = requestAnimationFrame(bildlauf);
  }
  function zaehleHoch(ziel) {
    const e = host.querySelector(".cm-result-score"); if (!e) return; if (kids()?.prefersReducedMotion?.() || ziel <= 1) { e.textContent = String(ziel); return; }
    const start = performance.now(); e.textContent = "0"; const lauf = (now) => { if (!e.isConnected) return; const k = klemm((now - start) / 900, 0, 1); e.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) requestAnimationFrame(lauf); }; requestAnimationFrame(lauf);
  }
  function finish() {
    if (phase !== "spiel" && phase !== "wartet") return; const gespielt = phase === "spiel", punkte = gespielt ? spiel.punkte : 0; phase = "ende"; loslassen(); pausiert = false; zeigen("ende"); nachBis = performance.now() + 20000;
    const geist = gegner?.ende(punkte) || null;
    store.update((alt) => ({ runs: (Number(alt.runs) || 0) + 1, scores: [...(alt.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({ label: "Deine Punkte", points: punkte, detail: gespielt ? [spiel.aus ? "Zubetoniert" : "", `Loch ${meter(spiel.d)} breit`, spiel.groesster ? `grösster Bissen: ${spiel.groesster}` : ""].filter(Boolean).join("\u00a0· ") : "", geist }); zaehleHoch(punkte);
  }

  shell = shellApi.mount({
    host, title: "Loch", area: "geschwindigkeit", accent: "#B5642A", accentDark: "#6E3813", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "sinkhole", fassung: "l1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "sinkhole", host, art: "tempo", fassung: "l1", zufall, uhr: ms }) || null;
  startRun();
  zuschauer?.laden?.then((da) => { if (da) zuschauenStarten(); });

  new ResizeObserver(() => { if (!bereit) return; welt.groesse(); if (spiel) spiel.halb = halb(); }).observe(buehne);
  addEventListener("pagehide", () => { stopLoop(); klang.leise(true); });
  addEventListener("pageshow", (e) => { if (e.persisted && !frame && bereit) { klang.leise(false); frame = requestAnimationFrame(bildlauf); } });
  // Die Grafikkarte gibt auf (meist, weil die App lange im Hintergrund war): Eine laufende
  // Runde zählt mit dem, was sie bis dahin hat; danach kommt die Seite frisch.
  flaeche.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); grafikWeg = true; stopLoop(); if (phase === "spiel") { finish(); return; } if (phase === "ende" || shell.live) return;
    let vorhin = 0; try { vorhin = +sessionStorage.getItem("loch.neu") || 0; sessionStorage.setItem("loch.neu", String(Date.now())); } catch { /* privat */ }
    if (Date.now() - vorhin > 60000) { const frisch = () => { if (!document.hidden) location.reload(); }; frisch(); document.addEventListener("visibilitychange", frisch); } else { bereit = false; phase = "laden"; zeigen("laden"); buehne.dataset.fehler = ""; $("laden").textContent = "Die Grafik ist ausgestiegen – bitte die Seite neu öffnen."; }
  });

  (async () => {
    klang.laden(); T = await import(new URL(ORT + "three.js" + STAND, document.baseURI).href);
    welt = await Bild.weltNeu(flaeche, gl2, (t) => { $("balken").style.transform = `scaleX(${t})`; });
    welt.setzDpr(dpr); neu(true); malen(1 / 60, false); bereit = true;
    if (warteAuf) { warteAuf = false; phase = "bereit"; zuschauenStarten(); } else if (phase === "laden") { phase = "bereit"; vorfuehren(); frame = requestAnimationFrame(bildlauf); }
  })().catch((e) => { console.error(e); buehne.dataset.fehler = ""; $("laden").textContent = "Das Laden hat nicht geklappt – bitte die Seite neu öffnen."; });

  // Der Anfang und die ersten Mischer als Text: für die Prüfung «dieselbe Welt»
  function kursText() {
    const aus = [], s = spielNeu({ saat, halb: 1, melde: (typ) => { if (typ === "mischer") { const m = s.M[s.M.length - 1]; aus.push(`${Math.round(m.x - s.x0)}/${Math.round(m.z - s.z0)}/${m.b.toFixed(1)}`); } } }); s.schau = true;
    for (let i = 0; i < 40 / DT; i++) s.takt(DT, HAND[0]); return [`${Math.round(s.x0)}/${Math.round(s.z0)}`, ...aus].join(" ");
  }
  // Für die Prüfskripte und die Vorführung
  window.LernappLoch = {
    damals, klang, losGehts, kursText, pause, weiter,
    get spiel() { return spiel; }, get welt() { return welt; }, get phase() { return phase; }, get bereit() { return bereit; }, get punkte() { return spiel?.punkte || 0; }, get ms() { return ms(); }, get saat() { return saat; }, get laeuft() { return Boolean(frame); }, get pausiert() { return pausiert; },
    halte: (s) => zufall.halte?.(s), autopilot(an = true, fahrer = selbst) { auto = an ? fahrer : null; },
    // Scharf bleiben, auch wenn der Rechner langsam zeichnet (Bilder für die Startseite)
    scharf(stufe = 2) { scharf = true; dpr = stufe; welt.setzDpr(dpr); },
    // Vorspulen, ohne zu zeichnen: so viele Sekunden, höchstens bis zum Ende
    vor(sekunden) { eilig = true; for (let i = 0; i < sekunden / DT && phase === "spiel" && !pausiert; i++) eigenerTakt(); eilig = false; welt.neu(spiel, false); anzeige(); },
    // Wie vor, aber mit allem, was dabei einstürzt: für das Bild der Startseite
    vorMitBild(sekunden) { for (let i = 0; i < sekunden / DT && phase === "spiel" && !pausiert; i++) { eigenerTakt(); if (i % JE === JE - 1) welt.zeichne(PROBE / 1000, true, true); } anzeige(); },
  };
})();
