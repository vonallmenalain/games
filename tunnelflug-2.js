/*
 * tunnelflug-2.js – Tunnelflug 2.
 * ---------------------------------------------------------------------------
 * Der Tunnelflug, jetzt von hinten gesehen: Eine Rakete fliegt durch sechs
 * Welten. Wer hält, gibt Schub, und sie steigt; wer loslässt, sinkt. Mehr
 * braucht es nicht – seitlich lenkt sie selbst der Strecke nach.
 *
 *   Balken    liegt quer über der Strecke: darüber oder darunter durch
 *   Drei      zwei Balken übereinander: oben, in der Mitte oder unten durch
 *   Platte    ein langer Balken, neben dem man ruhig bleiben muss
 *   Lift      Balken, die gleiten und still stehen, bevor man dort ist
 *   Tore      zwei Säulen, unten und oben, dazwischen die Lücke – nur ab und zu
 *   Kolben    schliesst sich, wenn man kommt – bis zu einer festen Lücke
 *   Röhre     am Ende jeder Welt, eng und gewunden; dahinter liegt die nächste
 *
 * Gezählt wird nur eines: wie weit sie kommt, in Metern. Das Tempo hängt an der
 * Strecke, nicht an der Uhr; Lücken werden enger, die Pausen kürzer. Gebaut wird
 * die Strecke aus dem Zufall (zufall.js), im Turnier für alle dieselbe.
 *
 * Aufbau dieser Datei:
 *
 *   kern      die Regeln, ohne ein einziges Bild: 120 Schritte je Sekunde, zwei
 *             Eingaben (halten, loslassen), Ereignisse heraus. Gerechnet wird in
 *             Metern: s nach vorn, h nach oben. Dazu der eingebaute Pilot
 *   BILD      WebGL2. Alles steht in Streckenmetern (x, y, s) auf der Karte und
 *             wird erst beim Zeichnen gebogen: Eine kleine Tabelle sagt, wo die
 *             Strecke in jedem Meter liegt und wohin sie zeigt (BAHN)
 *   Welten    wie Täler, Höhlen, Strassen und Säulen aussehen (LAND)
 *   Ablauf    Start, Ende, Zuschauen, Töne
 */
(() => {
  "use strict";
  // KERN-ANFANG (scripts/check-spiele.mjs und die Schwierigkeitsmessung lesen
  // bis KERN-ENDE und rechnen damit ohne Browser)
  const kern = (() => {
    const HZ = 120, DT = 1 / HZ;
    const TU = { START: 0, SCHLUSS: 1, AB: 2, AUF: 3 };
    // Nur Plus, Mal, Geteilt und Wurzel: So rechnet jedes Gerät denselben Flug.
    const K = {
      HZ, TU,
      FALL: 27, SCHUB: 29,     // so stark sinkt und steigt sie, m/s²
      VAUF: 15, VAB: 16.5,     // schneller steigt und sinkt sie nie
      DACH: 24,                // höher geht es im Freien nicht hinauf
      R: 0.42, VORN: 1.3, HINTEN: 1.05, SPITZ: 0.16, HECK: 0.36,
      START_H: 11,
      SCHWEBE: 1.6,            // so lange hält sie sich von selbst, wenn niemand drückt
      NEIGT: 0.86,
    };
    // Die sechs Welten: Länge, davon Röhre am Schluss, und was darin vorkommt
    // (Art und Gewicht). Liegendes überwiegt, Säulen gibt es nur zwischendurch.
    const WELTEN = [
      { lang: 640, rohr: 120, m: { balken: 7, drei: 4, tor: 1.6 } },
      { lang: 720, rohr: 170, m: { balken: 5, drei: 4.5, tor: 1.2 } },
      { lang: 820, rohr: 200, m: { balken: 4, drei: 3.5, platte: 1.6, kolben: 1.6, tor: 0.8 } },
      { lang: 900, rohr: 200, m: { balken: 3, drei: 3, lift: 4, platte: 1.2, schacht: 0.8, kolben: 0.7, tor: 0.7 } },
      { lang: 900, rohr: 230, m: { balken: 3, drei: 3, lift: 2.5, platte: 1.6, schacht: 1, kolben: 1.2, tor: 0.7 } },
      { lang: 1000, rohr: 280, m: { balken: 2.5, drei: 3.5, lift: 3.5, platte: 1.6, schacht: 1.4, kolben: 1.2 } },
    ];
    const RUNDE = WELTEN.reduce((a, w) => a + w.lang, 0);
    const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
    const weich = (t) => { const u = klemm(t, 0, 1); return u * u * (3 - 2 * u); };
    const tempo = (s) => 28 + 40 * (s / (s + 2300));
    // Die Lücke: am Anfang fast halb so hoch wie das Tal, später gerade das Dreifache der Rakete
    const luecke = (s) => 3 + 7.6 * (550 / (550 + s)) + (s < 500 ? 1.7 * (1 - s / 500) : 0);
    // Pause zwischen zwei Hindernissen, in Sekunden
    const pause = (s) => 0.6 + 1.4 * (600 / (600 + s));
    // Wie viel vom Können der Rakete die Strecke verlangt – nie alles
    const mut = (s) => 0.86 - 0.52 * (800 / (800 + s)) - (s < 400 ? 0.08 * (1 - s / 400) : 0);
    // So hoch kommt sie in der Zeit T, aus der Ruhe wieder in die Ruhe
    function kann(T) { const a = K.FALL, v = K.VAUF, t = 2 * v / a; return T < t ? a * T * T / 4 : v * T - v * v / a; }
    function wuerfel(saat) { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

    // -------------------------------------------------------------------------
    // Die Strecke
    // -------------------------------------------------------------------------
    // H Hindernisse, R Röhren, A Abschnitte, jede Liste der Reihe nach. Gebaut
    // wird immer eine ganze Welt auf einmal.
    //
    // Ein Hindernis hat ein oder zwei Balken (n; a bis b und c bis d) oder keinen,
    // dann zählt die Lücke lo bis hi. frei: wo man durchkommt, von unten nach oben.
    // wo: auf welchen Höhen man nach dem letzten Hindernis sein kann, je Weg eine –
    // das nächste muss von jeder aus zu schaffen sein. ruhe: wie viele Hindernisse
    // man auf jeder Höhe schon ohne einen Griff hinter sich hätte.
    const HOEHEN = K.DACH - 1;
    function neueWelt(zufall) {
      const W = { z: zufall, H: [], R: [], A: [], bis: 0, nr: 0, sVor: 0, wo: [K.START_H], ruhe: [] };
      for (let i = 0; i < HOEHEN; i += 1) W.ruhe.push(0); nachlegen(W, 1); return W;
    }
    function nachlegen(W, s) { while (W.bis < s) baueWelt(W); }
    const zwischen = (W, a, b) => a + (b - a) * W.z();
    function freiVon(h) {
      if (!h.n) return [[Math.max(0, h.lo), Math.min(K.DACH, h.hi)]];
      const l = []; if (h.a > 0) l.push([0, h.a]); if (h.n > 1) l.push([h.b, h.c]); const o = h.n > 1 ? h.d : h.b; if (o < K.DACH) l.push([o, K.DACH]); return l;
    }
    // Wo man in einem Weg fliegt: in engen genau in der Mitte, in weiten auch daneben
    const bahnen = (h, g) => h.frei.map(([u, o]) => { const r = Math.min((o - u) / 2, g / 2); return [u + r, o - r]; });
    const zu = (h, y) => !h.frei.some(([u, o]) => y > u + K.R && y < o - K.R);
    function hindernis(art, s0, lang, o) {
      const v = tempo(s0), h = { nr: 0, w: 0, s0, s1: s0 + lang, art, n: 0, lo: -9, hi: 99, a: 0, b: 0, c: 0, d: 0, weit: 0, hub: 0, d0: v * 0.42, dw: v * 1.25, ...o }; h.frei = freiVon(h); return h;
    }
    // Ein Rest, durch den keiner passt, wird zugemacht
    function balkenLage(l, g) { const o = { n: l.length, a: l[0][0], b: l[0][1] }; if (l.length > 1) { o.c = l[1][0]; o.d = l[1][1]; } if (o.a < g) o.a = -9; if (l.length > 1) { if (K.DACH - o.d < g) o.d = 99; } else if (K.DACH - o.b < g) o.b = 99; return o; }
    // Ein Vorschlag je Art. weit: so hoch oder tief kommt man bis dorthin
    const ART = {
      // Der Balken liegt da, wo man gerade herkommt: Man muss sich entscheiden.
      balken(W, s, g, weit, lang) {
        const y = W.wo[Math.floor(W.z() * W.wo.length)], eng = Math.min(g, 7.2), d = klemm((2 * weit - g) * zwischen(W, 0.75, 1.1), 2.2, (s < 400 ? 4.4 + s / 154 : 7) + 4 * s / (s + 1500)), m = W.z() < 0.5 ? y + zwischen(W, -0.4, 0.4) * d : zwischen(W, eng + d / 2, K.DACH - eng - d / 2), o = balkenLage([[m - d / 2, m + d / 2]], eng);
        return o.a < 0 && o.b > K.DACH ? null : hindernis("balken", s, lang || zwischen(W, 2.6, 4.2), o);
      },
      // Zwei Balken, drei Wege. Was an Höhe übrig bleibt, verteilt sich.
      drei(W, s, g, weit) {
        const eng = Math.min(g, 6.3), platz = K.DACH - 3 * eng, d = [0, 1].map(() => klemm(platz * zwischen(W, 0.34, 0.49), 1.7, 6.5)), rest = platz - d[0] - d[1]; if (rest < 0) return null;
        const x = W.z(), y = W.z() * (1 - x), u = eng + rest * x, m = eng + rest * y; return hindernis("drei", s, zwischen(W, 2.6, 3.8), { n: 2, a: u, b: u + d[0], c: u + d[0] + m, d: u + d[0] + m + d[1] });
      },
      platte(W, s, g, weit) { const h = ART.balken(W, s, g * 1.08, weit, tempo(s) * zwischen(W, 0.45, 0.8)); if (h) h.art = "platte"; return h; },
      lift(W, s, g, weit) { const h = W.z() < 0.5 ? ART.balken(W, s, g * 1.04, weit) : ART.drei(W, s, g * 1.04, weit); if (h) { h.art = "lift"; h.hub = zwischen(W, 3, 6) * (W.z() < 0.5 ? -1 : 1); } return h; },
      tor(W, s, g, weit, art = "tor", lang = 0, o = {}) {
        const y = W.wo[Math.floor(W.z() * W.wo.length)], m = klemm(y + (W.z() < 0.5 ? -1 : 1) * weit * zwischen(W, 0.45, 1), g / 2 + 1.1, K.DACH - 1.2 - g / 2);
        return hindernis(art, s, lang || zwischen(W, 2.6, 3.6), { lo: m - g / 2, hi: m + g / 2, ...o });
      },
      kolben: (W, s, g, weit) => ART.tor(W, s, g, weit, "kolben", 3.4, { weit: zwischen(W, 3, 5) }),
      // Eine lange Lücke: hinein, und dann ruhig bleiben
      schacht: (W, s, g, weit) => ART.tor(W, s, g * 1.1, weit, "schacht", tempo(s) * zwischen(W, 0.45, 0.8)),
    };
    // Welche Wege von allen Höhen aus zu schaffen sind; null, wenn einer fehlt
    function wege(W, h, g, weit) {
      const B = bahnen(h, g), neu = B.map(() => [1e9, 0]); let muss = 0;
      for (const y of W.wo) { let kurz = 1e9; B.forEach(([p, q], j) => { const z = klemm(y, p, q), d = Math.abs(z - y); if (d < kurz) kurz = d; if (d < neu[j][0]) neu[j] = [d, z]; }); if (kurz > weit) return null; muss += kurz / weit; }
      return { wo: neu.map((e) => e[1]), muss: muss / W.wo.length };
    }
    // Aus zwölf Vorschlägen der, der am besten im Weg liegt: dort, wo man gerade
    // herkommt, und dort, wo man bisher ohne einen Griff durchgekommen wäre – an
    // der Decke zuerst, wer nur hält, klebt dort.
    function setze(W, art, s) {
      for (let mal = 0; ; mal += 1) {
        const g = luecke(s), T = (s - W.sVor) / tempo((s + W.sVor) / 2), weit = Math.min(kann(T) * mut(s), 14); let best = null, wert = -1;
        for (let i = 0; i < 12; i += 1) {
          const h = ART[mal > 4 ? "balken" : art](W, s, g, weit), e = h && wege(W, h, g, weit); if (!e) continue; let x = W.z() * 1.2 + e.muss * 2.2 + (h.n && h.frei.length > 1 ? 1.9 : 0);
          for (const y of e.wo.length ? W.wo : []) if (zu(h, y)) x += 1.6; for (let y = 0; y < HOEHEN; y += 1) if (W.ruhe[y] && zu(h, y + 1)) x += W.ruhe[y] * W.ruhe[y] * 0.25; if (W.ruhe[HOEHEN - 1] && zu(h, HOEHEN)) x += 2.5;
          if (x > wert) { wert = x; best = [h, e]; }
        }
        if (!best) { s += tempo(s) * 0.12; continue; }
        const [h, e] = best; h.nr = W.H.length; h.w = W.nr % WELTEN.length; h.vor = [W.wo, W.ruhe, W.sVor]; W.H.push(h); W.wo = e.wo; W.ruhe = W.ruhe.map((n, y) => (zu(h, y + 1) ? 0 : n + 1)); W.sVor = h.s1; return h;
      }
    }
    // Das letzte wieder weg
    function nimm(W) { const h = W.H.pop(); [W.wo, W.ruhe, W.sVor] = h.vor; }
    function ziehe(W, m) { let sum = 0; const l = Object.entries(m); for (const [, g] of l) sum += g; let z = W.z() * sum; for (const [n, g] of l) { z -= g; if (z < 0) return n; } return l[0][0]; }
    function baueWelt(W) {
      const i = W.nr % WELTEN.length, w = WELTEN[i], s0 = W.bis, r1 = s0 + w.lang, r0 = r1 - w.rohr, A = { nr: W.nr, w: i, runde: Math.floor(W.nr / WELTEN.length), s0, r0, s1: r1 };
      W.A.push(A);
      // Die offene Strecke
      let s = s0 + (W.nr ? 62 + tempo(s0) * 0.5 : 112), war = "", sperre = 0; W.sVor = s0;
      const ende = r0 - tempo(r0) * 0.9, ab = W.H.length;
      while (s < ende - 6) {
        // Nie zwei Säulenpaare nacheinander, und drei Wege erst, wenn man sie kennt
        let art = ziehe(W, w.m); for (let i = 0; i < 6 && (art === war && art !== "balken" || (art === "tor" || art === "kolben" || art === "schacht") && sperre > 0 || art === "drei" && s < 300); i += 1) art = ziehe(W, w.m);
        if (!W.nr && W.H.length < 3) art = "balken"; if (art === "drei" && s < 300 || art === "tor" && sperre > 0) art = "balken";
        const h = setze(W, art, s); war = art; sperre = h.n ? sperre - 1 : 2; s = h.s1 + tempo(s) * pause(s) * zwischen(W, 0.92, 1.1);
      }
      // Was in die Röhre ragte oder zu spät käme, fällt weg: Ihr Mund muss von
      // jedem Weg aus zu erreichen sein.
      const mund = Math.min(luecke(r0) * 1.45, 11), mitte = () => klemm((Math.min(...W.wo) + Math.max(...W.wo)) / 2, mund / 2 + 1.6, K.DACH - mund / 2 - 2.5);
      while (W.H.length > ab && (W.sVor > ende || W.wo.some((y) => Math.abs(y - mitte()) > kann((r0 - W.sVor) / tempo(r0)) * mut(r0)))) nimm(W);
      // Die Röhre: Stützpunkte mit Mitte und Weite, dazwischen weich
      const kn = []; let g = mund, m = mitte(); s = r0; kn.push({ s, m, g }); let dir = m < 12 ? 1 : -1;
      while (true) {
        const T = 0.92 + 0.6 * (900 / (900 + s)) + 0.25 * W.z(), n = s + tempo(s) * T; if (n > r1 - 12) break;
        const eng = luecke(n) * (W.z() < 0.4 ? 1 : 1.14), d = Math.min(mut(n) * K.FALL * T * T / 6.4, 0.62 * K.VAUF * T / 1.5) * zwischen(W, 0.5, 1);
        if (W.z() < 0.28) dir = -dir; if (m + dir * d > K.DACH - eng / 2 - 1.5 || m + dir * d < eng / 2 + 1.5) dir = -dir;
        m = klemm(m + dir * d, eng / 2 + 1.2, K.DACH - eng / 2 - 1.2); s = n; kn.push({ s, m, g: eng }); dir = -dir;
      }
      { const l = kn[kn.length - 1]; kn.push({ s: r1, m: klemm(l.m, 7, 15), g: Math.min(12, l.g * 1.7) }); if (r1 - l.s < tempo(l.s) * 0.8) kn[kn.length - 1].m = l.m; }
      W.R.push({ nr: W.nr, w: i, s0: r0, s1: r1, kn }); W.wo = [kn[kn.length - 1].m]; W.ruhe = W.ruhe.map(() => 0); W.sVor = r1; W.bis = r1; W.nr += 1;
    }
    // Die Röhre an der Stelle s: Mitte und Weite
    function rohrBei(R, s, aus) {
      const k = R.kn; let i = 0; while (i < k.length - 2 && s > k[i + 1].s) i += 1;
      const a = k[i], b = k[i + 1], t = weich((s - a.s) / (b.s - a.s)); aus.m = a.m + (b.m - a.m) * t; aus.g = a.g + (b.g - a.g) * t; return aus;
    }
    // Wie weit ein Kolben noch offen, ein Lift noch weg ist, wenn die Rakete bei
    // s steht: 1 weit weg, 0 am Ziel
    const rest = (h, s) => weich((h.s0 - s - h.d0) / h.dw);
    function stellung(h, s, aus) {
      aus.lo = h.lo; aus.hi = h.hi; aus.a = h.a; aus.b = h.b; aus.c = h.c; aus.d = h.d; aus.r = 0;
      if (h.weit) { const r = rest(h, s) * h.weit; aus.lo -= r; aus.hi += r; } else if (h.hub) { const r = aus.r = rest(h, s) * h.hub; aus.a += r; aus.b += r; aus.c += r; aus.d += r; }
      return aus;
    }

    // -------------------------------------------------------------------------
    // Der Flug
    // -------------------------------------------------------------------------
    function neuerLauf(W) { return { W, tick: 0, s: 0, h: K.START_H, vy: 0, halten: false, frei: true, punkte: 0, hi: 0, ri: 0, ai: 0, imRohr: false, aus: false, grund: "", ereignis: [] }; }
    function tu(S, art) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { S.aus = true; S.grund = "zeit"; S.ereignis.push({ art: "aus", grund: "zeit" }); return true; }
      if (art === TU.AUF) { if (S.halten) return false; S.halten = true; S.frei = false; return true; }
      if (art === TU.AB) { if (!S.halten) return false; S.halten = false; return true; }
      return false;
    }
    const st = { lo: 0, hi: 0, a: 0, b: 0, c: 0, d: 0, r: 0 }, ro = { m: 0, g: 0 };
    // Dicke der Rakete an der Stelle u ihrer Achse (vorn plus)
    const dick = (u) => (u > 0 ? K.R + (K.SPITZ - K.R) * (u / K.VORN) * (u / K.VORN) : K.R + (K.HECK - K.R) * (-u / K.HINTEN));
    function trifft(S, h, u, n) { const y = S.h + u * n, r = dick(u); if (y - r < st.lo) return -1; if (y + r > st.hi) return 1; if (h && h.n && y + r > st.a && y - r < st.b) return y > (st.a + st.b) / 2 ? -1 : 1; if (h && h.n > 1 && y + r > st.c && y - r < st.d) return y > (st.c + st.d) / 2 ? -1 : 1; return 0; }
    function aus(S, grund, seite, u) { S.aus = true; S.grund = grund; S.ereignis.push({ art: "aus", grund, seite, u }); }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; const W = S.W, v = tempo(S.s);
      if (S.frei && S.tick < K.SCHWEBE * HZ) S.vy = 0; else { S.frei = false; S.vy += (S.halten ? K.SCHUB : -K.FALL) * DT; if (S.vy > K.VAUF) S.vy = K.VAUF; if (S.vy < -K.VAB) S.vy = -K.VAB; }
      S.s += v * DT; S.h += S.vy * DT; nachlegen(W, S.s + 700);
      if (S.h > K.DACH - K.R) { S.h = K.DACH - K.R; if (S.vy > 0) S.vy = 0; }
      const n = S.vy / v * K.NEIGT, s = S.s;
      // Der Boden
      for (let i = 0; i < 3; i += 1) { const u = i === 0 ? 0 : i === 1 ? K.VORN : -K.HINTEN; if (S.h + u * n - dick(u) < 0.05) { S.h = Math.max(S.h, 0.3); aus(S, "boden", -1, u); return; } }
      // Hindernisse
      while (S.hi < W.H.length && W.H[S.hi].s1 < s - K.HINTEN) { S.ereignis.push({ art: "durch", h: W.H[S.hi] }); S.hi += 1; }
      for (let i = S.hi; i < W.H.length; i += 1) {
        const h = W.H[i]; if (h.s0 > s + K.VORN) break; const u0 = klemm(h.s0 - s, -K.HINTEN, K.VORN), u1 = klemm(h.s1 - s, -K.HINTEN, K.VORN); stellung(h, s, st);
        const x = trifft(S, h, u0, n) || trifft(S, h, u1, n) || (u0 < 0 && u1 > 0 ? trifft(S, h, 0, n) : 0); if (x) { S.wo = h; aus(S, "tor", x, u0); return; }
      }
      // Die Röhre
      while (S.ri < W.R.length && W.R[S.ri].s1 < s - K.HINTEN) S.ri += 1; const R = W.R[S.ri];
      if (R && s + K.VORN > R.s0) {
        if (!S.imRohr && s > R.s0) { S.imRohr = true; S.ereignis.push({ art: "rohr", R }); }
        for (let i = 0; i < 3; i += 1) { const u = i === 0 ? K.VORN : i === 1 ? 0 : -K.HINTEN; if (s + u < R.s0 || s + u > R.s1) continue; rohrBei(R, s + u, ro); st.lo = ro.m - ro.g / 2; st.hi = ro.m + ro.g / 2; const x = trifft(S, null, u, n); if (x) { S.wo = R; aus(S, "wand", x, u); return; } }
      }
      while (S.ai < W.A.length - 1 && s >= W.A[S.ai].s1) { S.ai += 1; S.imRohr = false; S.ereignis.push({ art: "welt", A: W.A[S.ai] }); }
      S.punkte = Math.floor(s);
    }

    // -------------------------------------------------------------------------
    // Der eingebaute Pilot
    // -------------------------------------------------------------------------
    // Er sieht die nächste Lücke, zielt auf ihre Mitte und drückt so, dass er
    // dort zur Ruhe kommt. streu: wie sehr er sich in der Höhe verschätzt (m),
    // zitter: um wie viele Schritte er zu spät drückt oder loslässt, sicht: wie
    // weit er schaut (s), blind: wie oft ihm ein Hindernis zu spät auffällt
    const GUETE = {
      perfekt: { streu: 0, zitter: 0, sicht: 3, blind: 0 },
      stark: { streu: 0.5, zitter: 7, sicht: 1.5, blind: 0.01 },
      gut: { streu: 0.8, zitter: 11, sicht: 1.25, blind: 0.03 },
      mittel: { streu: 1.15, zitter: 16, sicht: 1.05, blind: 0.05 },
      neu: { streu: 1.7, zitter: 23, sicht: 0.9, blind: 0.09 },
    };
    function pilotNeu(o = {}) { const g = GUETE[o.guete] || GUETE.perfekt; return { ...g, ...o, z: wuerfel((o.saat || 1) * 9973 + 17), fehl: 0, fuer: null, ziel: K.START_H, will: false, warte: 0 }; }
    const norm = (P) => (P.z() + P.z() + P.z() + P.z() - 2) * 1.73;
    function pilot(S, P) {
      const W = S.W, v = tempo(S.s); let ziel = P.ziel, fuer = null, nah = 9;
      const R = W.R[S.ri]; let h = null; for (let i = S.hi; i < W.H.length; i += 1) { if (W.H[i].s1 > S.s - K.HINTEN) { h = W.H[i]; break; } }
      if (R && S.s + v * Math.max(0.5, P.sicht) > R.s0 && (!h || h.s0 > R.s0)) { rohrBei(R, klemm(S.s + v * 0.17, R.s0, R.s1), ro); ziel = ro.m; let i = 0; while (i < R.kn.length - 1 && R.kn[i].s <= S.s) i += 1; fuer = R.kn[i]; nah = 0; }
      else if (h && (h.s0 - S.s) / v < P.sicht) {
        nah = (h.s0 - S.s) / v; fuer = h;
        // Welcher Weg? Der nächste – und wer weit genug schaut, denkt schon ans übernächste
        if (P.fuer !== h) {
          const y = S.h + S.vy * 0.2, n = W.H.find((x) => x.nr === h.nr + 1), N = R && (!n || n.s0 > R.s0) ? [[R.kn[0].m, R.kn[0].m]] : n && (n.s0 - S.s) / v < P.sicht * 1.8 ? bahnen(n, luecke(n.s0)) : null; let best = 1e9;
          for (const [p, q] of bahnen(h, luecke(h.s0))) for (const x of N || [[y, y]]) { const z = klemm(klemm((x[0] + x[1]) / 2, x[0], x[1]), p, q), d = Math.abs(klemm(y, p, q) - y) + 9 * Math.max(0, Math.abs(klemm(y, p, q) - y) - kann(Math.max(0, nah - 0.1))) + 0.12 * Math.abs(z - y) + (N ? 0.7 * Math.abs(klemm(z, x[0], x[1]) - z) : 0); if (d < best) { best = d; P.weg = N ? z : klemm(y, p, q); } }
        }
        ziel = P.weg;
      } else if (h) ziel = klemm(S.h, 7, 16);
      if (fuer !== P.fuer) { P.fuer = fuer; P.fehl = norm(P) * P.streu * (fuer && fuer.g ? 0.6 : 1); if (P.z() < P.blind) P.warte = 30 + Math.floor(P.z() * 40); }
      P.ziel = ziel; if (P.warte > 0) { P.warte -= 1; return []; } if (S.frei && S.tick < K.SCHWEBE * HZ * 0.8) return [];
      // Je näher, desto genauer sieht man es
      const e = ziel + P.fehl * (0.45 + 0.55 * klemm(nah / 0.8, 0, 1)) - S.h, brems = S.vy * Math.abs(S.vy) / (2 * (S.vy > 0 ? K.FALL : K.SCHUB)), will = e - brems > (S.halten ? -0.05 : 0.05);
      if (will === S.halten) { P.soll = will; return []; }
      if (P.soll !== will) { P.soll = will; P.warte = Math.floor(P.z() * P.z() * P.zitter * 2); if (P.warte) return []; }
      return [{ art: will ? TU.AUF : TU.AB }];
    }
    return { K, TU, HZ, WELTEN, RUNDE, GUETE, tempo, luecke, pause, mut, kann, weich, klemm, neueWelt, nachlegen, neuerLauf, tu, schritt, pilot, pilotNeu, rohrBei, stellung, rest, wuerfel, dick };
  })();
  // KERN-ENDE

  const host = document.getElementById("tf2-stage");
  if (document.body.dataset.page !== "tunnelflug-2" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("rocketFlight");
  const TAU = Math.PI * 2;
  const { klemm, weich } = kern;
  const misch = (a, b, t) => a + (b - a) * t;
  const stufe = (a, b, x) => weich((x - a) / (b - a));
  // Ein fester Zufall fürs Bild: dieselbe Zahl gibt denselben Wert, und der
  // Zufall der Strecke bleibt unberührt.
  const streu = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const TOP_COUNT = 5, ENDE_MS = 1900;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.tunnelflug2", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = { phase: "lade", S: null, demo: null, punkte: 0, zeit: 0, rest: 0, halt: 0, endet: 0, echt: 0, fluss: 1, stumm: false, autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, grund: "" };
  let shell = null, feld = null, canvas = null, promptEl = null, ladeEl = null, ortEl = null, gegner = null, aufnahme = null, zuschauer = null;
  let stepTimer = null, frame = null, last = 0, bereit = false;
  const lauf = () => (state.demo ? state.demo.S : state.S);
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }

  // ---------------------------------------------------------------------------
  // Die Welten, wie sie aussehen
  // ---------------------------------------------------------------------------
  // Farben sind Licht, nicht Bildschirmwerte: 1 ist hell, 3 blendet. himmel:
  // Winkel, den das Bild einnimmt (Bogenmass), Horizont im Bild (0 oben),
  // Helligkeit. nebel: Dichte, Anteil Himmel. stoff je Schicht (Wand, Boden,
  // Block): Glanz, Leuchten, ab dieser Helligkeit, ab dieser Buntheit; mass:
  // so viele Meter deckt ein Bild ab. boden: 0 Fluss, 1 nasse Strasse, 2 Lava,
  // 3 Eis, 4 keiner
  const LAND = [
    {
      name: "dschungel", titel: "Dschungelfluss", himmel: [2.75, 0.535, 1.15], sonne: [-0.62, 0.42, 0.66], sonneF: [3.1, 2.55, 1.75], oben: [0.62, 0.86, 1.02], unten: [0.30, 0.34, 0.20], nebel: [0.0043, 1],
      rohr: [0.17, 0.13, 0.085], lampe: [3.4, 1.7, 0.55], stoff: [[0.05, 0, 1, 1], [0.03, 0, 1, 1], [0.08, 0, 1, 1]], mass: [9, 7, 5.2], boden: 0, wasser: [0.035, 0.12, 0.10], schein: 0.7, schatten: 1, ton: [1.02, 1.0, 0.95], belichtung: 1.0,
      staub: { zahl: 150, farbe: [1.0, 0.93, 0.6], gross: 0.028, fall: -0.15, wind: 0.5, licht: 0.75, lang: 0.3 },
    },
    {
      name: "kristall", titel: "Kristallgrotte", himmel: [2.75, 0.56, 0.95], sonne: [0.2, 0.9, 0.35], sonneF: [0.16, 0.18, 0.34], oben: [0.36, 0.30, 0.62], unten: [0.16, 0.20, 0.34], nebel: [0.0072, 0.9],
      rohr: [0.12, 0.10, 0.22], lampe: [0.5, 2.2, 3.0], stoff: [[0.22, 2.4, 0.42, 0.34], [0.2, 1.9, 0.42, 0.32], [0.65, 0.85, 0.42, 0.18]], mass: [10, 7, 5], boden: 0, wasser: [0.012, 0.034, 0.055], schein: 2.6, schatten: 0, ton: [1.0, 0.97, 1.06], belichtung: 1.25,
      staub: { zahl: 190, farbe: [0.6, 0.85, 1.5], gross: 0.03, fall: 0.12, wind: 0.2, licht: 1.4, lang: 0.25 },
    },
    {
      name: "eis", titel: "Polarlichtgletscher", himmel: [2.75, 0.70, 1.25], sonne: [0.5, 0.62, 0.4], sonneF: [0.62, 0.95, 1.0], oben: [0.34, 0.62, 0.66], unten: [0.24, 0.30, 0.44], nebel: [0.0044, 1],
      rohr: [0.10, 0.20, 0.27], lampe: [0.7, 2.3, 2.7], stoff: [[0.5, 0, 1, 1], [0.12, 0, 1, 1], [0.6, 0.5, 0.55, 0.3]], mass: [13, 11, 8], boden: 3, wasser: [0.03, 0.11, 0.16], schein: 2.2, schatten: 0.8, ton: [0.96, 1.02, 1.05], belichtung: 1.1,
      staub: { zahl: 380, farbe: [0.95, 1.05, 1.15], gross: 0.035, fall: 1.4, wind: 1.6, licht: 0.5, lang: 0.55 },
    },
    {
      name: "neon", titel: "Neonstadt", himmel: [2.75, 0.60, 1.2], sonne: [-0.3, 0.8, 0.4], sonneF: [0.16, 0.14, 0.32], oben: [0.42, 0.36, 0.70], unten: [0.46, 0.27, 0.46], nebel: [0.0050, 1],
      rohr: [0.11, 0.10, 0.17], lampe: [3.0, 0.55, 2.3], stoff: [[0.3, 2.7, 0.44, 0.0], [0.35, 2.0, 0.55, 0.25], [0.3, 2.6, 0.62, 0.32]], mass: [27, 12, 6.5], boden: 1, wasser: [0.02, 0.02, 0.03], schein: 4.2, schatten: 0, ton: [1.03, 0.97, 1.05], belichtung: 1.25,
      staub: { zahl: 420, farbe: [0.6, 0.72, 1.0], gross: 0.014, fall: 15, wind: 1.2, licht: 0.5, lang: 1 },
    },
    {
      name: "vulkan", titel: "Feuerberge", himmel: [2.75, 0.585, 1.1], sonne: [0.35, 0.35, 0.85], sonneF: [1.5, 0.62, 0.30], oben: [0.52, 0.24, 0.20], unten: [0.95, 0.30, 0.07], nebel: [0.0056, 0.95],
      rohr: [0.20, 0.08, 0.045], lampe: [3.6, 1.05, 0.18], stoff: [[0.12, 1.5, 0.40, 0.36], [0.1, 2.6, 0.4, 0.4], [0.16, 0, 1, 1]], mass: [10, 13, 6], boden: 2, wasser: [1, 0.3, 0.05], schein: 3.2, schatten: 0, ton: [1.06, 0.97, 0.92], belichtung: 1.1,
      staub: { zahl: 300, farbe: [3.0, 0.85, 0.16], gross: 0.022, fall: -1.7, wind: 1.4, licht: 1.1, lang: 0.3 },
    },
    {
      name: "orbit", titel: "Sternenwerft", himmel: [2.75, 0.52, 1.25], sonne: [-0.72, 0.5, 0.48], sonneF: [3.2, 2.9, 2.5], oben: [0.13, 0.15, 0.24], unten: [0.13, 0.12, 0.13], nebel: [0.0016, 1],
      rohr: [0.12, 0.15, 0.20], lampe: [1.3, 2.2, 3.0], stoff: [[0.4, 1.6, 0.6, 0.45], [0.35, 2.2, 0.5, 0.3], [0.4, 0, 1, 1]], mass: [15, 11, 8.5], boden: 4, wasser: [0, 0, 0], schein: 2.2, schatten: 1, ton: [1, 1, 1.02], belichtung: 1.05,
      staub: { zahl: 170, farbe: [0.9, 1.0, 1.3], gross: 0.016, fall: 0, wind: 0, licht: 1, lang: 0.8 },
    },
  ];
  // Wo jedes Bild im Bogen liegt (links, oben, rechts, unten), je Welt neun; die
  // letzte Zeile sind die Gäste am Streckenrand
  const BOGEN = {
    dschungel: [[0.0225,0.0303,0.376,0.3525],[0.4092,0.0342,0.6455,0.3486],[0.7178,0.0342,0.9502,0.3447],[0.0342,0.4209,0.3369,0.6689],[0.3701,0.4248,0.6611,0.6533],[0.7021,0.374,0.958,0.6572],[0.0459,0.6982,0.3174,0.9697],[0.3701,0.7607,0.6494,0.9619],[0.6826,0.7217,0.9658,0.9619]],
    kristall: [[0.0693,0.042,0.2705,0.3057],[0.3662,0.0576,0.6377,0.3057],[0.7529,0.042,0.9189,0.3096],[0.042,0.3779,0.2939,0.6377],[0.4014,0.3701,0.5947,0.6416],[0.7061,0.374,0.9619,0.6338],[0.0381,0.7021,0.2939,0.9697],[0.374,0.7021,0.626,0.9658],[0.7061,0.7295,0.9619,0.9541]],
    eis: [[0.0615,0.0186,0.2705,0.3174],[0.4287,0.0225,0.5713,0.3174],[0.7021,0.0225,0.9658,0.3174],[0.0381,0.3701,0.2939,0.6416],[0.3467,0.417,0.6494,0.6104],[0.6787,0.3857,0.9854,0.6338],[0.0381,0.7217,0.29,0.9619],[0.3506,0.7217,0.6299,0.9619],[0.6787,0.7373,0.9814,0.9424]],
    neon: [[0.0732,0.0303,0.2549,0.3135],[0.3662,0.0381,0.626,0.29],[0.71,0.0615,0.958,0.2744],[0.0186,0.4209,0.3135,0.5947],[0.3506,0.4326,0.6494,0.5986],[0.6865,0.4092,0.9814,0.6025],[0.0146,0.749,0.3174,0.9229],[0.4131,0.6943,0.5869,1.0],[0.7334,0.7021,0.9346,1.0]],
    vulkan: [[0.0225,0.0264,0.3213,0.3174],[0.3896,0.0654,0.6064,0.3174],[0.7178,0.042,0.9502,0.3096],[0.0498,0.4131,0.2822,0.6104],[0.3467,0.4053,0.6533,0.6299],[0.71,0.3896,0.958,0.626],[0.0342,0.7021,0.2939,0.9658],[0.3467,0.7178,0.6533,0.9619],[0.6748,0.7139,0.9932,0.9736]],
    orbit: [[0.0225,0.0537,0.3135,0.2861],[0.3545,0.0537,0.6455,0.2627],[0.7217,0.0342,0.9346,0.3135],[0.0459,0.3857,0.29,0.6182],[0.3779,0.3857,0.6182,0.6182],[0.7021,0.3857,0.9658,0.6221],[0.0732,0.6943,0.29,0.9697],[0.3779,0.7061,0.6299,0.9463],[0.7021,0.7061,0.9619,0.9619]],
    // 0 Brontosaurus, 1 und 2 Papagei, 3 Falter, 4 Fledermaus, 5 Mammut, 6 Flugsaurier, 7 Triceratops, 8 Stegosaurus, 9 Fuchs, 10 Tukan
    gaeste: [[0.2949,0.0034,0.5591,0.2783],[0.5659,0.0034,0.8174,0.2568],[0.0034,0.5269,0.2852,0.7261],[0.5967,0.5269,0.894,0.7017],[0.3101,0.7329,0.5977,0.8979],[0.2314,0.2871,0.519,0.5142],[0.5259,0.2871,0.8091,0.4912],[0.0034,0.7329,0.3032,0.9053],[0.292,0.5269,0.5898,0.7158],[0.0034,0.2871,0.2246,0.52],[0.0034,0.0034,0.2881,0.2803]],
  };
  // Breite geteilt durch Höhe
  const seite = (bogen, i) => { const b = BOGEN[bogen][i]; return (b[2] - b[0]) / (b[3] - b[1]); };

  // ---------------------------------------------------------------------------
  // Die Bahn: wo die Strecke in der Welt liegt
  // ---------------------------------------------------------------------------
  // Seitlich und in der Höhe ist sie nur Bild: Gerechnet wird geradeaus. psi ist
  // die Richtung, hang die Steigung; aufsummiert wird in Schritten von 8 Metern.
  const neueBahn = (W) => ({ SCHRITT: 8, x: [0], y: [0], z: [0], W, saat: W ? ((W.H[0]?.lo || 1) * 7.31 + (W.H[1]?.hi || 1) * 3.7) % 6.28 : 0 });
  let BAHN = neueBahn(null);
  const psiBei = (s) => 0.46 * Math.sin(s / 128 + BAHN.saat) + 0.21 * Math.sin(s / 61 + BAHN.saat * 2.3);
  const kruemmung = (s) => (0.46 / 128) * Math.cos(s / 128 + BAHN.saat) + (0.21 / 61) * Math.cos(s / 61 + BAHN.saat * 2.3);
  // Sanfte Hügel; gleich hinter jeder Röhre geht es ein Stück hinunter, damit
  // man die neue Welt von oben sieht
  function hangBei(s) {
    let h = 0.045 * Math.sin(s / 77 + BAHN.saat * 1.7) + 0.05 * Math.sin(s / 141 + BAHN.saat);
    const A = BAHN.W?.A; if (A) for (const a of A) { if (s < a.s0 - 20) break; if (a.nr && s < a.s0 + 190) h -= 0.26 * stufe(a.s0 - 12, a.s0 + 26, s) * (1 - stufe(a.s0 + 70, a.s0 + 170, s)); if (s > a.r0 && s < a.s1) h += 0.1 * stufe(a.r0, a.r0 + 40, s) * (1 - stufe(a.s1 - 50, a.s1 - 12, s)); }
    return h;
  }
  function bahnBis(i) { const B = BAHN, d = B.SCHRITT; while (B.x.length <= i) { const n = B.x.length - 1, s = (n + 0.5) * d, p = psiBei(s); B.x.push(B.x[n] + Math.sin(p) * d); B.z.push(B.z[n] + Math.cos(p) * d); B.y.push(B.y[n] + hangBei(s) * d); } }
  // Vor dem Start liegt die Strecke gerade
  function ortBei(s, aus) {
    const B = BAHN, t = s / B.SCHRITT; if (t < 0) { const p = psiBei(0); aus.x = Math.sin(p) * s; aus.y = 0; aus.z = Math.cos(p) * s; return aus; }
    const i = Math.floor(t), f = t - i; bahnBis(i + 1); aus.x = misch(B.x[i], B.x[i + 1], f); aus.y = misch(B.y[i], B.y[i + 1], f); aus.z = misch(B.z[i], B.z[i + 1], f); return aus;
  }

  // ---------------------------------------------------------------------------
  // Bilder laden
  // ---------------------------------------------------------------------------
  const ORT = "bilder/tunnelflug-2/", STAND = "?v=2"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist – sonst schneidet BOGEN aus dem alten Bild im Zwischenspeicher (pruefen.mjs wacht)
  const B = { gl: null, gross: false, weg: false, max: 4096, welt: [], gaeste: null, P: {}, handy: false };
  function holeBild(name, mal = 0) {
    return fetch(`${ORT}${name}.webp${STAND}`).then((a) => { if (!a.ok) throw new Error(`${name}: ${a.status}`); return a.blob(); }).then((b) => createImageBitmap(b, { premultiplyAlpha: name.includes("bilder") ? "premultiply" : "none" }))
      // Bei schlechtem Netz noch dreimal, mit längeren Pausen
      .catch((f) => { if (mal >= 3) throw f; return new Promise((ja) => window.setTimeout(ja, 500 * (mal + 1) ** 2)).then(() => holeBild(name, mal + 1)); });
  }
  // Für grosse Schirme die feine Fassung (-g); kommt sie nicht, tut es die kleine.
  const hole = (name) => (B.gross ? holeBild(`${name}-g`).catch(() => holeBild(name)) : holeBild(name));
  // Auf die Karte geht je Bild höchstens ein Stück: So ruckelt es nicht, wenn
  // die nächste Welt mitten im Flug kommt.
  const auftraege = [];
  const auftrag = (fn) => new Promise((ja) => auftraege.push(() => ja(fn())));
  const einAuftrag = () => { const a = auftraege.shift(); if (a) a(); };
  function ladeWelt(i) {
    const w = B.welt[i] ||= { da: false, laedt: null }; if (w.laedt) return w.laedt;
    const n = LAND[i].name, alt = B.stand;
    w.laedt = Promise.all([
      hole(`${n}-himmel`).then((b) => auftrag(() => { if (B.stand !== alt) return; w.himmel = textur(b, { spiegel: true }); b.close?.(); })),
      hole(`${n}-bilder`).then((b) => auftrag(() => { if (B.stand !== alt) return; w.bilder = textur(b, { vor: true }); b.close?.(); })),
      hole(`${n}-stoff`).then(async (b) => {
        const g = b.width; await auftrag(() => { if (B.stand === alt) w.stoff = lagen(g); });
        for (let k = 0; k < 3; k += 1) { const c = await createImageBitmap(b, 0, g * k, g, g); await auftrag(() => { if (B.stand !== alt) return; lage(w.stoff, k, c, g); c.close?.(); }); }
        await auftrag(() => { if (B.stand !== alt) return; const gl = B.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, w.stoff); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); }); b.close?.();
      }),
    ]).then(() => { w.da = B.stand === alt; return w.da; }).catch((f) => { console.warn(f); w.laedt = null; return false; });
    return w.laedt;
  }
  const ladeGaeste = () => { const alt = B.stand; return hole("gaeste-bilder").then((b) => auftrag(() => { if (B.stand !== alt) return; B.gaeste = textur(b, { vor: true }); b.close?.(); })).catch(() => null); };
  function wirfWelt(i) { const w = B.welt[i]; if (!w?.da) return; const gl = B.gl; for (const n of ["himmel", "bilder", "stoff"]) if (w[n]) gl.deleteTexture(w[n]); B.welt[i] = null; }

  // ---------------------------------------------------------------------------
  // WebGL2: Helfer
  // ---------------------------------------------------------------------------
  function programm(vs, fs, defs = "") {
    const gl = B.gl, p = gl.createProgram(), kopf = `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;\n${defs.split(" ").filter(Boolean).map((d) => `#define ${d}\n`).join("")}`;
    const s = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([art, q]) => { const x = gl.createShader(art); gl.shaderSource(x, kopf + q); gl.compileShader(x); gl.attachShader(p, x); return x; });
    gl.linkProgram(p); return { p, s, u: null, defs };
  }
  // Geprüft wird erst beim ersten Gebrauch: So übersetzt der Treiber alle zugleich.
  function nimm(P) {
    const gl = B.gl; gl.useProgram(P.p); if (P.u) return P;
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Programm ${P.defs}: ${P.s.map((x) => gl.getShaderInfoLog(x)).join(" ")} ${gl.getProgramInfoLog(P.p)}`);
    P.u = {}; for (let i = 0, n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS) || 0; i < n; i += 1) { const a = gl.getActiveUniform(P.p, i); P.u[a.name.replace("[0]", "")] = gl.getUniformLocation(P.p, a.name); }
    const fest = { uT: 0, uH: 1, uSchatten: 2, uWelle: 3, uSpiegel: 4, uB: 0, uQ: 0, uQ1: 1, uQ2: 2 }; for (const [n, e] of Object.entries(fest)) if (P.u[n]) gl.uniform1i(P.u[n], e);
    return P;
  }
  const an = (e, t, art = B.gl.TEXTURE_2D) => { B.gl.activeTexture(B.gl.TEXTURE0 + e); B.gl.bindTexture(art, t); };
  function anis(art) { const gl = B.gl, e = B.anis ??= gl.getExtension("EXT_texture_filter_anisotropic") || false; if (e) gl.texParameterf(art, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(B.handy ? 4 : 8, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); }
  function textur(quelle, { spiegel = false, rundum = false, vor = false } = {}) {
    const gl = B.gl, t = gl.createTexture(); an(7, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, vor); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (quelle.daten) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, quelle.w, quelle.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, quelle.daten); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, spiegel ? gl.MIRRORED_REPEAT : rundum ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, rundum ? gl.REPEAT : gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  function lagen(g) { const gl = B.gl, t = gl.createTexture(); an(7, t, gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(g)) + 1, gl.RGBA8, g, g, 3); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); anis(gl.TEXTURE_2D_ARRAY); return t; }
  function lage(t, k, b, g) { const gl = B.gl; an(7, t, gl.TEXTURE_2D_ARRAY); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, g, g, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); }
  function flaeche(w, h, { tiefe = false, mal = 0 } = {}) {
    const gl = B.gl, f = gl.createFramebuffer(), r = { f, w, h, mal, t: null, d: null, c: null }; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (mal) { r.c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, mal, gl.RGBA8, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, r.c); } else {
      r.t = gl.createTexture(); an(7, r.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.t, 0); }
    if (tiefe) { r.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r.d); if (mal) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, mal, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r.d); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return r;
  }
  function wegMit(r) { if (!r) return; const gl = B.gl; gl.deleteFramebuffer(r.f); if (r.t) gl.deleteTexture(r.t); if (r.c) gl.deleteRenderbuffer(r.c); if (r.d) gl.deleteRenderbuffer(r.d); }
  function schattenFlaeche(g) {
    const gl = B.gl, f = gl.createFramebuffer(), t = gl.createTexture(); an(7, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, g, g);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { f, t, w: g, h: g };
  }
  // Wellen und Rauschen, einmal gerechnet und kachelbar: Neigung x und y,
  // weiches Rauschen, feines Rauschen
  function wellenBild() {
    const g = 256, h = new Float32Array(g * g), f = new Float32Array(g * g), d = new Uint8Array(g * g * 4);
    const gitter = (n, saat) => { const r = new Float32Array(n * n); for (let i = 0; i < n * n; i += 1) r[i] = streu(i + saat * 97.3); return (x, y) => { const X = x / g * n, Y = y / g * n, i = Math.floor(X), j = Math.floor(Y), u = weich(X - i), v = weich(Y - j), a = r[(j % n) * n + i % n], b = r[(j % n) * n + (i + 1) % n], c = r[((j + 1) % n) * n + i % n], e = r[((j + 1) % n) * n + (i + 1) % n]; return misch(misch(a, b, u), misch(c, e, u), v); }; };
    const o = [[8, 0.5], [16, 0.28], [32, 0.14], [64, 0.08]].map(([n, k], i) => [gitter(n, i + 1), k]), q = [[24, 0.5], [48, 0.3], [96, 0.2]].map(([n, k], i) => [gitter(n, i + 9), k]);
    for (let y = 0; y < g; y += 1) for (let x = 0; x < g; x += 1) { let a = 0, b = 0; for (const [n, k] of o) a += n(x, y) * k; for (const [n, k] of q) b += n(x, y) * k; h[y * g + x] = a; f[y * g + x] = b; }
    for (let y = 0; y < g; y += 1) for (let x = 0; x < g; x += 1) { const i = y * g + x, dx = h[y * g + (x + 1) % g] - h[y * g + (x + g - 1) % g], dy = h[((y + 1) % g) * g + x] - h[((y + g - 1) % g) * g + x]; d[i * 4] = klemm(128 + dx * 900, 0, 255); d[i * 4 + 1] = klemm(128 + dy * 900, 0, 255); d[i * 4 + 2] = klemm((h[i] - 0.5) * 320 + 128, 0, 255); d[i * 4 + 3] = klemm((f[i] - 0.5) * 330 + 128, 0, 255); }
    return textur({ daten: d, w: g, h: g }, { rundum: true });
  }

  // ---------------------------------------------------------------------------
  // WebGL2: Programme
  // ---------------------------------------------------------------------------
  /*
   * Alle Ecken stehen in Streckenmetern: x nach rechts, y nach oben, s nach vorn.
   * uBahn sagt alle acht Meter, wo die Strecke liegt (von der Kamera aus) und
   * wohin sie zeigt; dazwischen wird gemischt. uSp = -1 zeichnet dieselbe Welt
   * am Boden gespiegelt – daraus wird die Spiegelung im Wasser.
   */
  const BAHN_N = 58;
  const VS_KOPF = `
uniform vec4 uBahn[${BAHN_N}]; uniform mat3 uK; uniform vec4 uP; uniform float uSp,uZeit,uAb;
vec3 biege(vec3 p,out vec2 dr){ float r=p.z/8.,t=clamp(r,0.,${BAHN_N - 1}.-.001); int i=int(t); vec4 m=mix(uBahn[i],uBahn[i+1],t-float(i)); dr=vec2(cos(m.w),sin(m.w)); return m.xyz+vec3(dr.x*p.x+dr.y*(r-t)*8.,p.y*uSp,-dr.y*p.x+dr.x*(r-t)*8.); }
vec4 bild(vec3 w){ vec3 v=w*uK; return vec4(v.x*uP.x,v.y*uP.y,v.z*uP.z+uP.w,v.z); }
`;
  // Licht, das zum Bild dazukommt: Es deckt so viel zu, wie es selbst hell ist –
  // so läuft es nie über Weiss hinaus.
  const LEUCHTE = `vec4 leuchte(vec3 c,float a){ vec3 q=sqrt(c/(1.+max(c.r,max(c.g,c.b))))*a; return vec4(q,max(q.r,max(q.g,q.b))); }
`;
  // Farben gehen als Wurzel und zusammengedrückt in acht Bit; hin und zurück.
  const FS_KOPF = `
uniform sampler2D uH; uniform vec4 uHim; uniform vec4 uNebel; uniform float uSp,uZeit;
vec4 pack(vec3 c){ c=max(c,0.); return vec4(sqrt(c/(1.+max(c.r,max(c.g,c.b)))),1.); }
vec3 hol(vec3 q){ q*=q; return q/max(1.-max(q.r,max(q.g,q.b)),.02); }
vec2 himmelOrt(vec3 d){ float az=atan(d.x,d.z)-uHim.x,el=asin(clamp(d.y/length(d),-1.,1.)); return vec2(.5+az/uHim.y,clamp(uHim.z-el/(uHim.y*.4286),.004,.996)); }
vec3 himmel(vec3 d,float l){ vec3 c=textureLod(uH,himmelOrt(d),l).rgb; c*=c; float h=max(c.r,max(c.g,c.b)); return c*uHim.w*(1.+2.2*smoothstep(.72,1.,h)); }
vec3 nebelF(vec3 d){ d.y=max(d.y,0.)*.4+.03; return himmel(normalize(d),5.5); }
`;
  const FS_LICHT = `
uniform vec3 uSonne,uSonneF,uObenF,uUntenF,uRohrF; uniform vec2 uRohr; uniform vec4 uLP[6]; uniform vec3 uLF[6]; uniform vec4 uKegel,uFlamme; uniform float uSchK,uRunde;
uniform sampler2DShadow uSchatten; uniform mat4 uLM;
float schatten(vec3 w,float n){ if(uSchK<=0.) return 1.; vec4 q=uLM*vec4(w,1.); vec3 p=q.xyz*.5+.5; if(p.x<.005||p.x>.995||p.y<.005||p.y>.995||p.z>.999) return 1.; p.z-=.0016+.003*(1.-n); float e=1./float(textureSize(uSchatten,0).x),s=0.; s+=texture(uSchatten,p+vec3(-.6,-.9,0.)*e); s+=texture(uSchatten,p+vec3(.9,-.6,0.)*e); s+=texture(uSchatten,p+vec3(.6,.9,0.)*e); s+=texture(uSchatten,p+vec3(-.9,.6,0.)*e); float r=max(abs(p.x-.5),abs(p.y-.5))*2.; return mix(1.,s*.25,uSchK*smoothstep(1.,.86,r)); }
float drin(float s){ return smoothstep(uRohr.x-1.,uRohr.x+13.,s)*(1.-smoothstep(uRohr.y-24.,uRohr.y-1.,s)); }
// Lampen, Triebwerk und Scheinwerfer: im Streckenmass, n im Streckenmass
vec3 lampen(vec3 p,vec3 n,float weich){ vec3 l=vec3(0.); for(int i=0;i<6;i++){ float r=uLP[i].w; if(r<=0.) continue; vec3 d=uLP[i].xyz-p; float q=dot(d,d),a=max(0.,1.-q/(r*r)); l+=uLF[i]*a*a*mix(max(dot(n,d)/sqrt(q+.02),0.),1.,weich); }
  { vec3 d=vec3(0.,uFlamme.x,uFlamme.y)-p; float q=dot(d,d); l+=vec3(1.,.46,.14)*uFlamme.z*mix(max(dot(n,d)/sqrt(q+.02),0.),1.,weich)/(1.+q*.22); }
  { float z=p.z-uKegel.y; if(z>.5&&uKegel.z>0.){ float y=p.y-uKegel.x-z*uKegel.w,r=.95+z*.052,q=(p.x*p.x+y*y)/(r*r); float k=exp(-q*1.25)+.22*exp(-q*.16); l+=vec3(1.,.95,.84)*uKegel.z*k*smoothstep(120.,30.,z)*(.25+.75*mix(max(-n.z,0.),1.,weich))*9./(9.+z*.13); } }
  return l; }
`;
  const VS_WELT = VS_KOPF + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aM; uniform float uHub; uniform mat4 uLM;
out vec3 vW,vT; out vec2 vU,vD; out vec3 vN; flat out float vL; out vec3 vM;
void main(){ vec3 p=aP; p.y+=uHub; p.z+=uAb; vT=p; vW=biege(p,vD); vU=aU; vN=aN.xyz; vL=floor(aM.x*255.+.5); vM=aM.yzw;
#ifdef SCHATTEN
  gl_Position=uLM*vec4(vW,1.);
#else
  gl_Position=bild(vW);
#endif
}`;
  const FS_LEER = "in vec3 vT; void main(){}";
  const FS_WELT = FS_KOPF + FS_LICHT + `
in vec3 vW,vT; in vec2 vU,vD; in vec3 vN; flat in float vL; in vec3 vM; uniform sampler2DArray uT; uniform vec4 uStoff[3]; uniform float uRelief; out vec4 aus;
vec3 welt(vec3 n){ return vec3(vD.x*n.x+vD.y*n.z,n.y,-vD.y*n.x+vD.x*n.z); } vec3 strecke(vec3 n){ return vec3(vD.x*n.x-vD.y*n.z,n.y,vD.y*n.x+vD.x*n.z); }
void main(){
  if(uSp<0.&&vT.y<-.04) discard;
  vec2 ux=dFdx(vU),uy=dFdy(vU); vec3 dx=dFdx(vW),dy=dFdy(vW); float dist=length(vW); vec3 V=-vW/dist; vec3 t=textureGrad(uT,vec3(vU,vL),ux,uy).rgb; vec4 st=uStoff[int(vL)]; float h0=dot(t,vec3(.333));
  // Grosse Flecken gegen das Muster, feine Körnung ganz nah
  float fl=dot(textureGrad(uT,vec3(vU*.137+.31,vL),ux*.137,uy*.137).rgb,vec3(.333)); t*=mix(.80,1.16,smoothstep(.18,.62,fl));
#ifndef EINFACH
  if(dist<24.){ float q=dot(textureGrad(uT,vec3(vU*4.3+.17,vL),ux*4.3,uy*4.3).rgb,vec3(.333)),m=max(dot(textureLod(uT,vec3(vU*4.3,vL),9.).rgb,vec3(.333)),.06); t*=mix(1.,clamp(q/m,.6,1.45),smoothstep(24.,5.,dist)*.5); }
#endif
  vec3 Nt=normalize(vN),N=welt(Nt),alb=t*t*mix(vec3(1.),vec3(.62,.80,.52),vM.z);
#ifndef EINFACH
  float nah=smoothstep(85.,10.,dist)*uRelief;
  if(nah>.01){ vec2 wx=ux*2.,wy=uy*2.; float hm=dot(textureGrad(uT,vec3(vU,vL),wx,wy).rgb,vec3(.333)),hx=clamp(dot(textureGrad(uT,vec3(vU+wx,vL),wx,wy).rgb,vec3(.333))-hm,-.13,.13)*.5,hy=clamp(dot(textureGrad(uT,vec3(vU+wy,vL),wx,wy).rgb,vec3(.333))-hm,-.13,.13)*.5; // zwei Bildpunkte weit, sonst flimmert es im Flug
    vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(hx*r1+hy*r2),m=abs(det)*N-nah*g; float ml=dot(m,m); if(ml>1e-16) N=m*inversesqrt(ml); Nt=strecke(N); }
#endif
  float D=drin(vT.z),ao=vM.y; float nl=max(dot(N,uSonne),0.); float sch=nl>0.&&D<1.?schatten(vW,nl):0.;
  vec3 licht=mix(mix(uUntenF,uObenF,N.y*.5+.5),uRohrF*(.7+.5*N.y*.5),D)*ao+uSonneF*nl*sch*(1.-D)+lampen(vT,Nt,.12);
  vec3 c=alb*licht;
  float hi=max(t.r,max(t.g,t.b)),bu=hi-min(t.r,min(t.g,t.b)); if(st.y>0.) c+=t*t*st.y*smoothstep(st.z,st.z+.3,hi)*smoothstep(st.w-.001,st.w+.22,bu);
  // Lampen: Das Moos wählt die Farbe – rosa, türkis, bernstein, weiss, rot, grün
  if(vM.x>.93){ float k=vM.z*5.; vec3 l=k<.5?vec3(3.4,.35,2.):k<1.5?vec3(.2,2.6,3.2):k<2.5?vec3(3.6,1.7,.4):k<3.5?vec3(1.7,2.4,3.4):k<4.5?vec3(3.8,.32,.12):vec3(.3,3.2,.9); c=l*(.55+h0*1.2); } else c+=t*t*vM.x*5.;
#ifndef EINFACH
  if(st.x>.0){ float f=pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); R.y=abs(R.y); c+=himmel(R,4.2)*(st.x*(.06+f))*mix(1.,.16,D)*(.35+.65*ao); c+=uSonneF*pow(max(dot(R,uSonne),0.),34.)*st.x*sch*(1.-D)*.8; }
#endif
  float f=1.-exp(-pow(dist*uNebel.x,1.4)); f*=mix(1.,.42,D); vec3 nf=mix(uRohrF*.55,nebelF(-V),uNebel.y)*mix(1.,.3,D); c=mix(c,nf*uNebel.z,clamp(f,0.,1.)); aus=pack(c);
}`;

  // Der Boden: Fluss, nasse Strasse, Lava oder Eis. aP.x quer, uv.x: Nähe zum Ufer
  const FS_BODEN = FS_KOPF + FS_LICHT + `
in vec3 vW,vT; in vec2 vU,vD; in vec3 vN; flat in float vL; in vec3 vM; uniform sampler2DArray uT; uniform sampler2D uSpiegel,uWelle; uniform vec3 uWasser; uniform vec2 uBild; uniform float uArt,uS0m,uSpAn,uMass; out vec4 aus;
void main(){
  float dist=length(vW); vec3 V=-vW/dist; vec2 q=vec2(vT.x,vT.z+uS0m); float D=drin(vT.z);
  vec3 c; float wl=smoothstep(140.,12.,dist);
  if(uArt==2.){ // Lava: zwei Schichten, die verschieden schnell fliessen
    vec4 w=texture(uWelle,q*.03125+vec2(0.,-uZeit*.02)); vec2 v=q/uMass; vec3 a=texture(uT,vec3(v+vec2(w.r*.12,-uZeit*.045+w.g*.12),1.)).rgb,b=texture(uT,vec3(v.yx*.6+vec2(-uZeit*.03,w.b*.15+.4),1.)).rgb; vec3 t=max(a*.86,b*.8); float g=smoothstep(.18,.95,t.r); c=vec3(2.9,.52,.05)*g*g*(1.15+.35*sin(uZeit*1.3+q.y*.11+w.b*6.))+vec3(2.2,1.3,.35)*smoothstep(.45,.9,t.g); c+=t*t*.25; c*=mix(1.,.5,vU.x*vU.x);
  } else {
    float gr=uArt==0.?1.:uArt==1.?.22:.16; vec2 fl=uArt==0.?vec2(0.,uZeit*1.5):vec2(0.);
    vec2 n=(texture(uWelle,(q+fl)*.125).rg-.5)*.9+(texture(uWelle,(q.yx*vec2(1.,-1.)+fl.yx*.6+7.)*.3).rg-.5)*.7; n+=(texture(uWelle,(q+fl*.5)*.05).rg-.5)*.6; n*=gr*mix(.45,1.,wl); vec3 N=normalize(vec3(n.x,1.,n.y)); vec3 Nw=vec3(vD.x*N.x+vD.y*N.z,N.y,-vD.y*N.x+vD.x*N.z);
    float nv=max(dot(Nw,V),.02),F=.04+.96*pow(1.-nv,5.); vec3 R=reflect(-V,Nw); R.y=abs(R.y)+.01; vec3 sp=himmel(R,uArt==0.?1.5:3.);
    if(uSpAn>.5){ vec2 u=gl_FragCoord.xy/uBild; u+=n*vec2(.045,.10)*(uArt==0.?1.:.8)*min(1.,14./dist+.25); u=clamp(u,.002,.998); vec3 m=hol(texture(uSpiegel,u).rgb); if(uArt!=0.){ float e=uArt==1.?.018:.008; m=(m+hol(texture(uSpiegel,clamp(u+vec2(0.,e),.002,.998)).rgb)+hol(texture(uSpiegel,clamp(u-vec2(0.,e*1.7),.002,.998)).rgb))*.333; } sp=m; }
    float sch=D<1.?schatten(vW,1.):0.; vec3 li=lampen(vT,vec3(0.,1.,0.),.35);
    if(uArt==0.){ float ufer=smoothstep(.55,1.,vU.x); vec4 w=texture(uWelle,(q+fl*.8)*.125+n*.05); float sch2=smoothstep(.62,.78,w.a*.55+w.b*.4+ufer*.28)*(.25+.75*ufer); vec3 tief=uWasser*(uObenF+uSonneF*.45*sch*(1.-D))+uWasser*2.2*ufer*(uObenF+uSonneF*.3*sch); c=mix(tief+li*uWasser*2.5,sp,clamp(F*1.15+.07,0.,1.)); c+=uSonneF*pow(max(dot(R,uSonne),0.),220.)*9.*sch*(1.-D); c+=sch2*.42*(uObenF+uSonneF*.5*sch*(1.-D)+li); }
    else { vec3 t=texture(uT,vec3(q/uMass,uArt==3.?2.:1.)).rgb; vec4 w=texture(uWelle,q*.0625); float nass=uArt==1.?smoothstep(.34,.62,w.b):.75; vec3 a=t*t*(uArt==1.?mix(1.,.45,nass):1.25); c=a*(uObenF+uSonneF*max(uSonne.y,0.)*sch*(1.-D)+li); float k=uArt==1.?mix(.10,.62,nass)*(.35+.65*F)+F*.3:.14+F*.8; c=mix(c,sp,clamp(k,0.,1.)); if(uArt==3.){ float sn=smoothstep(.52,.70,w.b+smoothstep(.72,1.,vU.x)*.4); vec3 s=texture(uT,vec3(q/uMass*1.3,1.)).rgb; c=mix(c,s*s*(uObenF*1.05+uSonneF*max(uSonne.y,0.)*sch+li),sn); } }
  }
  float f=1.-exp(-pow(dist*uNebel.x,1.4)); f*=mix(1.,.42,D); vec3 nf=mix(uRohrF*.55,nebelF(-V),uNebel.y)*mix(1.,.3,D); c=mix(c,nf*uNebel.z,clamp(f,0.,1.)); aus=pack(c);
}`;

  const VS_VOLL = "out vec2 vU; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vU=p*.5+.5; gl_Position=vec4(p,.99999,1.); }";
  const FS_HIMMEL = FS_KOPF + `
in vec2 vU; uniform mat3 uK; uniform vec4 uP; uniform vec4 uExtra; uniform sampler2D uWelle; uniform vec3 uTonW; out vec4 aus;
void main(){ vec2 p=(vU*2.-1.)/uP.xy; vec3 d=normalize(uK*vec3(p,1.)); d.y*=uSp; vec3 c=himmel(d,0.); float oben=smoothstep(.42,.72,d.y); if(oben>0.) c=mix(c,himmel(vec3(d.x,.45,d.z),4.),oben*.6);
  // Regenbogen über dem Dschungel
  if(uExtra.x>0.){ vec3 z=normalize(vec3(sin(uHim.x+.55),-.16,cos(uHim.x+.55))); float w=acos(clamp(dot(d,z),-1.,1.)),r=(w-.62)/.075; if(r>-.3&&r<1.3){ vec3 f=clamp(vec3(1.-abs(r-.86)*2.6,1.-abs(r-.52)*2.5,1.-abs(r-.18)*2.6),0.,1.)+vec3(clamp(1.-abs(r+.02)*5.,0.,1.)*.35,0.,0.); c+=f*uExtra.x*.36*smoothstep(-.02,.10,d.y)*smoothstep(.7,.3,d.y); } }
  // Das Polarlicht flackert
  if(uExtra.y>0.){ vec2 u=himmelOrt(d); float w=texture(uWelle,vec2(u.x*2.4+uZeit*.012,uZeit*.02)).b; c*=1.+uExtra.y*(w-.42)*smoothstep(.05,.3,d.y)*1.7; }
  c+=vec3(.75,.55,.9)*uExtra.z*smoothstep(-.1,.5,d.y); // Blitz
  aus=pack(c*uTonW); }`;

  // Pflanzen, Kristalle, Schilder: Bilder, die quer zur Strecke stehen
  const VS_BILD = VS_KOPF + `
layout(location=0) in vec4 aO; layout(location=1) in vec4 aG; layout(location=2) in vec4 aF; uniform vec4 uUV[12]; uniform mat4 uLM; /* Ort, Zahl · Breite Höhe Bild Art · Farbe Leuchten */
out vec3 vW,vT; out vec2 vU; out vec4 vF; out float vH;
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vec4 b=uUV[int(aG.z+.5)]; float fl=aG.x<0.?1.-e.x:e.x; vU=vec2(mix(b.x,b.z,fl),mix(b.w,b.y,e.y)); float bw=abs(aG.x); vec3 p=vec3((e.x-.5)*bw,0.,0.); float z=aO.w,y=e.y;
  float art=aG.w; if(art==1.) y=e.y-1.; if(art>=2.&&art<4.) y=e.y-.5; p.y=y*aG.y;
  if(art==0.){ p.x+=sin(uZeit*1.3+z*40.+p.y*.1)*aG.y*.018*e.y*e.y; } else if(art==1.){ p.x+=sin(uZeit*1.1+z*40.)*aG.y*.03*(1.-e.y); }
  else if(art==3.){ float k=abs(e.x-.5)*2.; p.y+=sin(uZeit*4.2+z*9.)*k*aG.y*.24; } // Flügelschlag aussen, siehe unten
  if(art==5.){ float w=sin(uZeit*1.9+z*20.)*.07; p.xy=vec2(p.x*cos(w)-p.y*sin(w),p.x*sin(w)+p.y*cos(w)); }
  vH=e.y; p+=vec3(aO.xy,aO.z+uAb); vT=p; vec2 dr; vW=biege(p,dr); vF=aF;
#ifdef SCHATTEN
  gl_Position=uLM*vec4(vW,1.);
#else
  gl_Position=bild(vW);
#endif
}`;
  const FS_BILD_S = "in vec2 vU; uniform sampler2D uB; void main(){ if(texture(uB,vU).a<.45) discard; }";
  const FS_BILD = FS_KOPF + FS_LICHT + `
in vec3 vW,vT; in vec2 vU; in vec4 vF; in float vH; uniform sampler2D uB; uniform float uHart; out vec4 aus;
void main(){ if(uSp<0.&&vT.y<0.) discard; vec4 t=texture(uB,vU); float a=t.a*1.12; if(uHart>.5){ if(a<.5) discard; a=1.; } else { a=clamp((a-.45)/max(fwidth(a),.02)+.5,0.,1.); if(a<.04) discard; }
  vec3 al=t.rgb/max(t.a,.02); al*=al*vF.rgb; float dist=length(vW); vec3 V=-vW/dist; float D=drin(vT.z); float sch=D<1.?schatten(vW,.6):0.; float ge=max(dot(-V,uSonne),0.);
  vec3 li=mix(mix(uUntenF,uObenF,.35+.5*vH)*(.55+.45*vH),uRohrF*1.4,D)+uSonneF*sch*(1.-D)*(.40+.35*ge*ge)+lampen(vT,vec3(0.,0.,-1.),.55); vec3 c=al*li+al*vF.w;
  float f=1.-exp(-pow(dist*uNebel.x,1.4)); f*=mix(1.,.42,D); vec3 nf=mix(uRohrF*.55,nebelF(-V),uNebel.y)*mix(1.,.3,D); c=mix(c,nf*uNebel.z,clamp(f,0.,1.)); aus=vec4(pack(c).rgb,a); }`;

  // Wasserfälle, Lavafälle, Lichtstrahlen, Leuchtbänder: Bahnen mit laufendem Rauschen
  const FS_FALL = FS_KOPF + FS_LICHT + LEUCHTE + `
in vec3 vW,vT; in vec2 vU,vD; in vec3 vN; flat in float vL; in vec3 vM; uniform sampler2D uWelle; out vec4 aus;
void main(){ if(uSp<0.&&vT.y<0.) discard; float dist=length(vW); vec3 V=-vW/dist; float x=vU.x*2.-1.; float r=1.-x*x; vec3 c; float a;
  if(vL<.5){ float n=texture(uWelle,vec2(vU.x*.5+vM.y,vU.y*.045+uZeit*.62)).a*.6+texture(uWelle,vec2(vU.x*1.4,vU.y*.09+uZeit*.9)).a*.5; a=smoothstep(.12,.75,n*r+vM.x*.5)*.9*smoothstep(0.,.25,r); c=(uObenF*.9+uSonneF*.34)*mix(.55,1.05,n)*mix(vec3(1.),vec3(.34,.62,.6),vM.z); a*=1.-.45*vM.z; }
  else if(vL<1.5){ float n=texture(uWelle,vec2(vU.x*.4+vM.y,vU.y*.03+uZeit*.16)).b; a=smoothstep(0.,.35,r); c=mix(vec3(.5,.05,.01),vec3(3.6,1.05,.14),smoothstep(.25,.8,n*r+.12)); }
  else { a=0.; float n=texture(uWelle,vec2(vU.x*.3+vM.y+uZeit*.01,.3)).b; c=mix(uSonneF,uObenF*2.2,step(2.5,vL))*r*r*.045*smoothstep(0.,.3,vM.x)*smoothstep(1.,.72,vM.x)*(.4+n); }
  float f=1.-exp(-pow(dist*uNebel.x,1.4)); vec3 nf=nebelF(-V); if(vL<1.5){ c=mix(c,nf*uNebel.z,clamp(f,0.,1.)); aus=vec4(pack(c).rgb*a,a); } else aus=leuchte(c,(1.-f)*smoothstep(3.,14.,dist)); }`;

  // Der Dunst im Ausgang einer Röhre: Er hat die Farbe, in der die nächste Welt
  // in der Ferne verschwindet. Lädt sie noch, steht dort ihr Licht.
  const VS_SCHLEIER = VS_KOPF + `
layout(location=0) in vec2 aP; out vec3 vW; void main(){ vec2 dr; vW=biege(vec3(aP,uAb),dr); gl_Position=bild(vW); }`;
  const FS_SCHLEIER = FS_KOPF + `
in vec3 vW; uniform vec3 uRohrF; uniform vec4 uFa; uniform float uDicht; out vec4 aus;
void main(){ vec3 c=mix(mix(uRohrF*.55,nebelF(normalize(vW)),uNebel.y),uFa.rgb,uFa.a)*uNebel.z; aus=vec4(pack(c).rgb*uDicht,uDicht); }`;
  // Staub, Schnee, Regen, Glut: stehen in der Luft und ziehen als Striche vorbei
  const VS_STAUB = VS_KOPF + `
uniform vec4 uSt,uSt2; uniform vec3 uKam; out vec2 vU; out float vA; /* gross fall wind lang · Fahrt je Blende, s-Versatz, Weite, Höhe */
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){ float n=float(gl_InstanceID)+1.; vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e; float L=64.; vec3 p=vec3((h(n)-.5)*uSt2.z,h(n*1.7)*uSt2.w,h(n*2.3)*L);
  p.x+=sin(uZeit*.7+n)*uSt.z*.6+uZeit*uSt.z*(h(n*3.1)-.3); p.y-=uZeit*uSt.y*(.7+.6*h(n*4.7)); p.x=mod(p.x-uKam.x+uSt2.z*.5,uSt2.z)-uSt2.z*.5+uKam.x; p.y=mod(p.y-uKam.y+uSt2.w*.5,uSt2.w)-uSt2.w*.5+uKam.y; p.z=mod(p.z-uSt2.y,L)+uKam.z+1.;
  vec2 dr; vec3 w=biege(p,dr),fw=vec3(dr.y,0.,dr.x); vec3 zug=fw*uSt2.x*uSt.w+vec3(0.,uSt.y*.012*uSt.w,0.); vec3 v=w; float d=max(length(v),.5); float g=max(uSt.x,d*.0011); vec3 q=normalize(cross(zug+vec3(0.,1e-4,0.),v)); w+=zug*e.y+normalize(zug+vec3(0.,1e-4,0.))*e.y*g+q*e.x*g; vA=smoothstep(2.,8.,p.z-uKam.z)*smoothstep(L,L*.6,p.z-uKam.z)*min(1.,uSt.x/g)*smoothstep(-.2,.6,p.y); gl_Position=bild(w); }`;
  const FS_STAUB = LEUCHTE + "in vec2 vU; in float vA; uniform vec4 uFa; out vec4 aus; void main(){ float r=1.-vU.x*vU.x,k=1.-vU.y*vU.y; float a=r*k*vA; vec3 c=uFa.rgb*a; aus=leuchte(c,uFa.w*min(1.,a*2.)); }";

  // Feuer, Funken, Rauch, Glühen: einzelne weiche Punkte, jedes Bild neu
  const VS_GLANZ = `layout(location=0) in vec4 aO; layout(location=1) in vec4 aF; layout(location=2) in vec4 aZ; uniform mat3 uK; uniform vec4 uP; uniform float uSp,uSpY; out vec2 vU; out vec4 vF; flat out float vA; flat out float vN; /* Ort Grösse · Farbe Deckung · Zug Art */
void main(){ vec2 e=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.-1.; vU=e; vF=aF; vA=aZ.w; vN=fract(float(gl_InstanceID)*.618); vec3 o=aO.xyz,g=aZ.xyz; if(uSp<0.){ o.y=uSpY-o.y; g.y=-g.y; } vec3 v=o*uK,z=g*uK; float l=length(z.xy); vec2 r=l>1e-4?z.xy/l:vec2(0.,1.); vec2 q=vec2(-r.y,r.x); v.xy+=r*e.y*(aO.w+l)+q*e.x*aO.w; gl_Position=vec4(v.x*uP.x,v.y*uP.y,v.z*uP.z+uP.w,v.z); }`;
  const FS_GLANZ = LEUCHTE + `in vec2 vU; in vec4 vF; flat in float vA; flat in float vN; uniform sampler2D uWelle; uniform float uZeit; out vec4 aus;
void main(){ float r=dot(vU,vU); if(r>1.) discard; float a=1.-r; if(vA<.5){ a*=a; aus=leuchte(vF.rgb*a,vF.a); }
  else if(vA<1.5){ float n=texture(uWelle,vU*.16+vN).b; a=smoothstep(.15,.95,a*(.55+n*.9))*vF.a; vec3 c=vF.rgb*(.7+.5*n-.25*vU.y); aus=vec4(sqrt(c/(1.+max(c.r,max(c.g,c.b))))*a,a); }
  else if(vA<2.5){ float n=texture(uWelle,vU*.22+vec2(vN,-uZeit*1.6)).b; a=smoothstep(.08,.8,a*(.35+n*1.25)); aus=leuchte(vF.rgb*a,vF.a); }
  else { float q=sqrt(r); a=smoothstep(.72,.93,q)*smoothstep(1.,.95,q); aus=leuchte(vF.rgb*a,vF.a); } }`;

  // Die Rakete: gerechnet, nicht gemalt. aM: Farbe · Metall Rauheit Leuchten Teil
  const VS_RAKETE = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec4 aM; uniform mat3 uK,uDr; uniform vec4 uP; uniform vec3 uOrt,uRuder; uniform float uSp,uSpY,uDehn; uniform mat4 uLM; out vec3 vN,vW,vO; out vec3 vC; out vec3 vM;
void main(){ vec3 p=aP,n=aN; if(aM.w>1.5&&aM.w<2.5){ float w=uRuder.x,c=cos(w),s=sin(w); vec2 q=p.yz-vec2(aC.w,-.72); p.yz=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(aC.w,-.72); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); } else if(aM.w>2.5){ float c=cos(uRuder.y),s=sin(uRuder.y); vec2 q=p.yz-vec2(0.,-.98); p.yz=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(0.,-.98); n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z); }
  p.z*=uDehn; p.xy*=2.-uDehn; vO=aP; vN=uDr*n; vec3 w=uDr*p; w.y*=1.; vW=uOrt+w; vC=aC.rgb; vM=aM.xyz;
#ifdef SCHATTEN
  gl_Position=uLM*vec4(vW,1.);
#else
  vec3 z=vW; if(uSp<0.) z.y=uSpY-z.y; vec3 v=z*uK; gl_Position=vec4(v.x*uP.x,v.y*uP.y,v.z*uP.z+uP.w,v.z);
#endif
}`;
  const FS_RAKETE = FS_KOPF + FS_LICHT + `
in vec3 vN,vW,vO,vC,vM; uniform vec4 uR; uniform vec3 uGlut; out vec4 aus; /* Höhe, s, drinnen, Russ */
void main(){ vec3 N=normalize(vN),V=normalize(-vW); if(dot(N,V)<0.) N=-N; vec3 b=vC*vC*(1.-.85*uR.w); float me=vM.x,ra=vM.y; vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.),f=pow(1.-nv,5.); float nl=max(dot(N,uSonne),0.); float sch=schatten(vW+N*.06,nl)*(1.-uR.z);
  vec3 F0=mix(vec3(.045),b,me),F=F0+(1.-F0)*f*(1.-ra*.6); vec3 um=himmel(vec3(R.x,R.y*.8+.08,R.z),1.+ra*5.5)*mix(1.,.22,uR.z)+uRohrF*uR.z*(.6+R.y*.6); vec3 p=vec3(0.,uR.x,uR.y)+vec3(0.,vO.y,vO.z);
  vec3 dif=mix(uUntenF,uObenF,N.y*.5+.5)*mix(1.,.25,uR.z)+uRohrF*uR.z*1.3+uSonneF*nl*sch; vec3 la=vec3(0.); for(int i=0;i<6;i++){ float r=uLP[i].w; if(r<=0.) continue; vec3 d=uLP[i].xyz-p; float q=dot(d,d),a=max(0.,1.-q/(r*r)); la+=uLF[i]*a*a*(.3+.7*max(dot(N,normalize(d)),0.)); }
  vec3 h=normalize(uSonne+V); float sp=pow(max(dot(N,h),0.),mix(260.,14.,ra))*mix(5.,.5,ra); vec3 c=b*(1.-me)*(dif+la)+um*F*.85+uSonneF*sp*sch*F*3.+la*b*me*.5; c+=b*vec3(1.,.42,.12)*uGlut.x*smoothstep(-.55,-1.3,vO.z)*.28*(.35+.65*max(dot(N,V),0.)); c+=vC*vC*vM.z*uGlut.y; aus=pack(c); }`;

  const FS_HELL = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; vec3 hol(vec3 q){ q*=q; return q/max(1.-max(q.r,max(q.g,q.b)),.03); } void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ vec3 c=hol(texture(uQ,vU+uE*(vec2(i&1,i>>1)*2.-1.)).rgb); float m=max(c.r,max(c.g,c.b)); s+=c*max(m-1.05,0.)/max(m,.01); } s*.25; s=min(s*.25,vec3(9.)); aus=vec4(sqrt(s/9.),1.); }";
  const FS_WISCH = "in vec2 vU; uniform sampler2D uQ; uniform vec2 uE; out vec4 aus; vec3 g(vec2 u){ vec3 c=texture(uQ,u).rgb; return c*c; } void main(){ vec3 s=g(vU)*.227; s+=(g(vU+uE*1.385)+g(vU-uE*1.385))*.316; s+=(g(vU+uE*3.231)+g(vU-uE*3.231))*.0703; aus=vec4(sqrt(s),1.); }";
  const FS_SCHLUSS = `in vec2 vU; uniform sampler2D uQ,uQ1,uQ2; uniform vec4 uSog,uBlende,uGrad; uniform vec3 uTonW; uniform float uZeit; out vec4 aus;
vec3 hol(vec3 q){ q*=q; return q/max(1.-max(q.r,max(q.g,q.b)),.02); } vec3 g(sampler2D s,vec2 u){ vec3 c=texture(s,u).rgb; return c*c*9.; }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 z=vU-uSog.yz; float r=length(z*vec2(uSog.w,1.)); vec2 st=z*uSog.x*smoothstep(.34,1.05,r); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 c;
  if(uSog.x>.0005){ c=vec3(0.); for(int i=0;i<6;i++) c+=hol(texture(uQ,vU-st*(float(i)+j)/6.).rgb); c/=6.; } else c=hol(texture(uQ,vU).rgb);
  c+=g(uQ1,vU)*.42+g(uQ2,vU)*.5; c*=uTonW*uGrad.x; c=mix(c,c*.35+uBlende.rgb,uBlende.a); c=aces(c*.82); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uGrad.y); c=sqrt(c); c=mix(c,c*c*(3.-2.*c),.22); c*=1.-uGrad.z*smoothstep(.45,1.25,r*1.35); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uZeit)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.012; aus=vec4(c,1.); }`;

  function grafikBauen() {
    B.stand = (B.stand || 0) + 1; B.anis = undefined; B.P = {
      welt: programm(VS_WELT, FS_WELT), weltE: programm(VS_WELT, FS_WELT, "EINFACH"), weltS: programm(VS_WELT, FS_LEER, "SCHATTEN"), boden: programm(VS_WELT, FS_BODEN), fall: programm(VS_WELT, FS_FALL),
      himmel: programm(VS_VOLL, FS_HIMMEL), bild: programm(VS_BILD, FS_BILD), bildS: programm(VS_BILD, FS_BILD_S, "SCHATTEN"), staub: programm(VS_STAUB, FS_STAUB), schleier: programm(VS_SCHLEIER, FS_SCHLEIER), glanz: programm(VS_GLANZ, FS_GLANZ),
      rakete: programm(VS_RAKETE, FS_RAKETE), raketeS: programm(VS_RAKETE, "void main(){}", "SCHATTEN"), hell: programm(VS_VOLL, FS_HELL), wisch: programm(VS_VOLL, FS_WISCH), schluss: programm(VS_VOLL, FS_SCHLUSS),
    };
    const gl = B.gl; B.leer = gl.createVertexArray(); B.welle = wellenBild(); B.sch = schattenFlaeche(B.handy ? 1024 : 2048); B.welt = []; B.gaeste = null; B.Z = null; raketeBauen(); glanzBauen(); schleierBauen(); landVerloren();
  }

  // ---------------------------------------------------------------------------
  // Netze
  // ---------------------------------------------------------------------------
  // Eine Ecke sind 28 Byte: Ort, Bildstelle, Richtung, dann Schicht, Leuchten,
  // Schatten in Ecken (1 frei) und Moos. Leuchten 1 heisst Lampe: Dann wählt das
  // Moos die Farbe (LEUCHT im Programm).
  class Netz {
    constructor() { this.f = []; this.b = []; this.i = []; this.n = 0; }
    p(x, y, s, u, v, nx, ny, ns, la, ao = 1, glut = 0, moos = 0) {
      this.f.push(x, y, s, u, v); const l = 127 / (Math.hypot(nx, ny, ns) || 1);
      this.b.push(Math.round(nx * l) & 255, Math.round(ny * l) & 255, Math.round(ns * l) & 255, 0, la, Math.round(klemm(glut, 0, 1) * 255), Math.round(klemm(ao, 0, 1) * 255), Math.round(klemm(moos, 0, 1) * 255)); return this.n++;
    }
    d(a, b, c) { this.i.push(a, b, c); }
    q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  }
  function netzAufKarte(N, alt = null) {
    const gl = B.gl, n = N.n, buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), b = new Uint8Array(buf);
    for (let i = 0; i < n; i += 1) { const o = i * 7, j = i * 5; f[o] = N.f[j]; f[o + 1] = N.f[j + 1]; f[o + 2] = N.f[j + 2]; f[o + 3] = N.f[j + 3]; f[o + 4] = N.f[j + 4]; for (let k = 0; k < 8; k += 1) b[i * 28 + 20 + k] = N.b[i * 8 + k]; }
    const a = alt || { vao: gl.createVertexArray(), vb: gl.createBuffer(), ib: gl.createBuffer() }; gl.bindVertexArray(a.vao); gl.bindBuffer(gl.ARRAY_BUFFER, a.vb); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 28, 20); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, a.ib); const gross = n > 65535; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gross ? new Uint32Array(N.i) : new Uint16Array(N.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    a.n = N.i.length; a.art = gross ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; a.byte = gross ? 4 : 2; return a;
  }
  function netzWeg(a) { if (!a) return; const gl = B.gl; gl.deleteVertexArray(a.vao); gl.deleteBuffer(a.vb); gl.deleteBuffer(a.ib); }

  // Rauschen für Felsen: -1 bis 1, fortlaufend, immer dasselbe
  const RT = new Float32Array(1024); for (let i = 0; i < 1024; i += 1) RT[i] = streu(i * 1.37 + 5) * 2 - 1;
  function rau(x, y = 0) { const i = Math.floor(x), j = Math.floor(y), u = weich(x - i), v = weich(y - j), h = (a, b) => RT[(a * 57 + b * 131 + 40960) & 1023]; return misch(misch(h(i, j), h(i + 1, j), u), misch(h(i, j + 1), h(i + 1, j + 1), u), v); }
  const rau3 = (x, y) => rau(x, y) * 0.6 + rau(x * 2.1 + 9, y * 2.1 + 3) * 0.28 + rau(x * 4.3 + 1, y * 4.3 + 17) * 0.14;

  // Ein Band aus Reihen: punkte[r][c] = [x, y, s, ao, moos]; richtung sagt, auf
  // welche Seite es schaut. u läuft der Kette nach, v der Strecke nach.
  function band(N, reihen, la, mass, richtung, s0) {
    const R = reihen.length, C = reihen[0].length, v0 = (s0 / mass) % 64, ab = N.n; const laenge = new Float32Array(C); { const m = reihen[R >> 1]; for (let c = 1; c < C; c += 1) laenge[c] = laenge[c - 1] + Math.hypot(m[c][0] - m[c - 1][0], m[c][1] - m[c - 1][1], m[c][2] - m[c - 1][2]); }
    for (let r = 0; r < R; r += 1) for (let c = 0; c < C; c += 1) {
      const p = reihen[r][c], a = reihen[r][Math.min(C - 1, c + 1)], b = reihen[r][Math.max(0, c - 1)], e = reihen[Math.min(R - 1, r + 1)][c], g = reihen[Math.max(0, r - 1)][c];
      const ax = a[0] - b[0], ay = a[1] - b[1], as = a[2] - b[2], ex = e[0] - g[0], ey = e[1] - g[1], es = e[2] - g[2];
      N.p(p[0], p[1], p[2], laenge[c] / mass, p[2] / mass + v0, (ay * es - as * ey) * richtung, (as * ex - ax * es) * richtung, (ax * ey - ay * ex) * richtung, la, p[3] ?? 1, p[5] || 0, p[4] || 0);
    }
    for (let r = 0; r < R - 1; r += 1) for (let c = 0; c < C - 1; c += 1) { const a = ab + r * C + c; N.q(a, a + 1, a + C + 1, a + C); }
  }
  // Ein Block mit gebrochenen Kanten
  const ECK = []; for (let i = 0; i < 8; i += 1) ECK.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
  function quader(N, x0, x1, y0, y1, s0, s1, la, mass, o = {}) {
    const m = [(x0 + x1) / 2, (y0 + y1) / 2, (s0 + s1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (s1 - s0) / 2], c = Math.min(o.fase ?? 0.18, h[0] * 0.6, h[1] * 0.6, h[2] * 0.6), ao = o.ao ?? 1, ab = o.aoU ?? ao, gl = o.glut || 0, mo = o.moos || 0, du = o.du || 0, dv = o.dv || 0;
    const uv = (achse, p) => (achse === 0 ? [p[2] / mass + du, -p[1] / mass + dv] : achse === 1 ? [p[0] / mass + du, p[2] / mass + dv] : [p[0] / mass + du, -p[1] / mass + dv]);
    const ort = (e, achse) => [0, 1, 2].map((k) => m[k] + e[k] * (h[k] - (k === achse ? 0 : c)));
    const setz = (p, achse, n) => { const t = uv(achse, p); return N.p(p[0], p[1], p[2], t[0], t[1], n[0], n[1], n[2], la, p[1] < m[1] ? ab : ao, gl, mo); };
    for (let k = 0; k < 3; k += 1) for (const g of [-1, 1]) { if (o.ohne && o.ohne.includes(k * 2 + (g > 0 ? 1 : 0))) continue; const a = (k + 1) % 3, b = (k + 2) % 3, n = [0, 0, 0]; n[k] = g; const l = []; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const e = [0, 0, 0]; e[k] = g; e[a] = i; e[b] = j; l.push(setz(ort(e, k), k, n)); } N.q(l[0], l[1], l[2], l[3]); }
    if (c < 0.02) return;
    for (let k = 0; k < 3; k += 1) { const a = (k + 1) % 3, b = (k + 2) % 3; for (const i of [-1, 1]) for (const j of [-1, 1]) { const n = [0, 0, 0]; n[a] = i; n[b] = j; const l = []; for (const [t, ach] of [[-1, a], [1, a], [1, b], [-1, b]]) { const e = [0, 0, 0]; e[k] = t; e[a] = i; e[b] = j; l.push(setz(ort(e, ach), a, n)); } N.q(l[0], l[1], l[2], l[3]); } }
    for (const e of ECK) N.d(setz(ort(e, 0), 0, e), setz(ort(e, 1), 0, e), setz(ort(e, 2), 0, e));
  }
  // Eine Säule mit n Seiten von y0 nach y1 (auch abwärts), oben mit Spitze
  function prisma(N, cx, cs, r, n, y0, y1, la, mass, o = {}) {
    const dir = y1 > y0 ? 1 : -1, sp = Math.min(o.spitze ?? 0, Math.abs(y1 - y0) * 0.6), ym = y1 - dir * sp, dreh = o.dreh || 0, nx = o.nx || 0, ns = o.ns || 0, unten = o.unten ?? 1, gl = o.glut || 0, u0 = o.du || 0, l = Math.abs(y1 - y0);
    const pt = (i, y, f) => { const w = dreh + i / n * TAU, t = (y - y0) / (y1 - y0 || 1); return [cx + Math.cos(w) * r * f + nx * l * t, y, cs + Math.sin(w) * r * f + ns * l * t]; };
    const ox = (o.schief || 0) * r, zx = cx + nx * l + ox, zs = cs + ns * l;
    for (let i = 0; i < n; i += 1) {
      const w = dreh + (i + 0.5) / n * TAU, a = pt(i, y0, unten), b = pt(i + 1, y0, unten), c = pt(i + 1, ym, 1), d = pt(i, ym, 1), nn = [Math.cos(w), 0.05 * dir, Math.sin(w)], br = 2 * r * Math.sin(Math.PI / n) / mass, ua = u0 + i * br;
      const q = [a, b, c, d].map((p, k) => N.p(p[0], p[1], p[2], ua + (k === 1 || k === 2 ? br : 0), -p[1] / mass, nn[0], nn[1], nn[2], la, k < 2 ? o.aoU ?? 0.5 : 1, gl, 0)); N.q(q[0], q[1], q[2], q[3]);
      if (sp > 0.01) { const e = [zx, y1, zs], k = sp / Math.hypot(sp, r), t = [d, c, e].map((p, j) => N.p(p[0], p[1], p[2], ua + (j === 1 ? br : j === 2 ? br / 2 : 0), -p[1] / mass, nn[0] * k, dir * r / Math.hypot(sp, r), nn[2] * k, la, 1, gl, 0)); N.d(t[0], t[1], t[2]); }
    }
    if (sp <= 0.01) { const m = N.p(zx - ox, y1, zs, cx / mass, cs / mass, 0, dir, 0, la, 1, gl, 0); let vor = -1, erst = -1; for (let i = 0; i <= n; i += 1) { const p = pt(i, y1, 1), k = N.p(p[0], p[1], p[2], p[0] / mass, p[2] / mass, 0, dir, 0, la, 1, gl, 0); if (vor >= 0) N.d(m, vor, k); vor = k; if (erst < 0) erst = k; } }
  }
  // Ein Bogen aus Fels oder Eis quer über die Strecke, von (x0, y0) nach (x1, y1)
  function bogen(N, s, x0, y0, x1, y1, hoch, dick, la, mass, nr, o = {}) {
    const R = []; const n = 14, k = 9; for (let i = 0; i <= n; i += 1) { const t = i / n, x = misch(x0, x1, t), y = misch(y0, y1, t) + hoch * 4 * t * (1 - t), r = [], d = dick * (1 + 0.5 * (2 * t - 1) ** 2); for (let c = 0; c <= k; c += 1) { const w = c / k * TAU, q = d * (1 + 0.32 * rau3(t * 9 + nr * 3.1, Math.cos(w) * 1.4 + nr) + 0.1 * Math.cos(w * 2)); r.push([x + rau(t * 5 + nr) * 0.8, y + Math.sin(w) * q, s + Math.cos(w) * q * (o.breit || 1.3), Math.sin(w) > 0.4 ? 1 : 0.7, Math.sin(w) > 0.3 ? o.moos || 0 : 0]); } R.push(r); }
    const ab = N.n; band(N, R, la, mass, -1, 0); umStoff(N, ab, R, mass, nr);
  }
  // Für Bögen und Brücken: Der Stoff läuft um sie herum, nicht an ihnen entlang
  function umStoff(N, ab, R, mass, nr) { let lang = nr * 0.37, f = ab * 5; for (let i = 0; i < R.length; i += 1) { if (i) lang += Math.hypot(R[i][0][0] - R[i - 1][0][0], R[i][0][1] - R[i - 1][0][1]) / mass; let l = nr * 0.61; for (let c = 0; c < R[i].length; c += 1, f += 5) { if (c) l += Math.hypot(R[i][c][1] - R[i][c - 1][1], R[i][c][2] - R[i][c - 1][2]) / mass; N.f[f + 3] = lang; N.f[f + 4] = -l; } } }
  // Lampe: ein leuchtendes Kästchen. farbe 0 rosa, .2 türkis, .4 bernstein, .6 weissblau, .8 rot, 1 grün
  const leuchte = (N, x0, x1, y0, y1, s0, s1, farbe) => quader(N, x0, x1, y0, y1, s0, s1, 2, 3, { fase: 0, glut: 1, moos: farbe });

  // ---------------------------------------------------------------------------
  // Die Röhre
  // ---------------------------------------------------------------------------
  const RINGN = 30, roB = { m: 0, g: 0 };
  const hoch = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  const halbBreit = (g, w) => Math.max(g * 0.5 * 1.12, 2.9) + (w === 5 || w === 3 ? 0.4 : 0.9);
  // Punkt i auf dem Ring: oben und unten in der Mitte flach und genau so hoch,
  // wie die Regeln es sagen; seitlich rau
  function ringPunkt(i, m, g, w, s, mehr = 0) {
    const a = -Math.PI / 2 + i / RINGN * TAU, c = Math.cos(a), si = Math.sin(a), hy = g / 2 + 0.1 + mehr, hx = halbBreit(g, w) + mehr, eck = w === 5 || w === 3 ? 0.5 : 0.78; let x = hx * hoch(c, eck), y = hy * hoch(si, eck * 0.8);
    if (w !== 5 && w !== 3) { const k = klemm(Math.abs(x) / 2.2 - 0.3, 0, 1), r = 1 + k * 0.26 * (0.7 + rau3(s * 0.21 + (c > 0 ? 40 : 0), si * 2.1 + 5)); x *= r; y *= 1 + (r - 1) * 0.6; }
    return [x, m + y];
  }
  const ROHR_FARBE = [[0.4, 0.4], [0.2, 0], [0.6, 0.2], [0, 0.2], [0.8, 0.4], [0.6, 0.4]];
  const ROHR_LICHT = [[[3.4, 1.7, 0.55], [3.4, 1.7, 0.55]], [[0.35, 2.3, 3.0], [2.6, 0.5, 2.9]], [[0.9, 2.3, 3.2], [0.3, 2.6, 1.9]], [[3.3, 0.45, 2.1], [0.35, 2.2, 3.1]], [[3.8, 0.9, 0.14], [3.4, 1.5, 0.3]], [[1.6, 2.2, 3.2], [3.0, 1.6, 0.6]]];
  function reif(N, R, w, s, breit, dick, la, glut = 0, farbe = 0) {
    kern.rohrBei(R, s, roB); const M = LAND[w].mass[la] || 5, inn = [], aus = [];
    for (let i = 0; i <= RINGN; i += 1) { inn.push(ringPunkt(i, roB.m, roB.g, 5, s, -0.1)); aus.push(ringPunkt(i, roB.m, roB.g, 5, s, dick)); }
    const off = R.ab, s0 = s - off - breit / 2, s1 = s0 + breit; let u = 0; for (let i = 0; i < RINGN; i += 1) {
      const a = inn[i], b = inn[i + 1], A = aus[i], Z = aus[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) / M, nx = -(b[1] - a[1]), ny = b[0] - a[0], n = Math.hypot(nx, ny) || 1, nX = nx / n, nY = ny / n, dv = dick / M, P = (p, S, v, uu, ax, ay, as) => N.p(p[0], p[1], S, uu, v, ax, ay, as, la, 0.9, glut, farbe);
      N.q(P(a, s0, 0, u, nX, nY, 0), P(b, s0, 0, u + l, nX, nY, 0), P(b, s1, breit / M, u + l, nX, nY, 0), P(a, s1, breit / M, u, nX, nY, 0)); N.q(P(A, s0, -dv, u, 0, 0, -1), P(Z, s0, -dv, u + l, 0, 0, -1), P(b, s0, 0, u + l, 0, 0, -1), P(a, s0, 0, u, 0, 0, -1)); u += l; }
  }
  function baueRohr(St, R, a, b) {
    const N = St.N, w = St.w, L = LAND[w], n = Math.max(2, Math.ceil((b - a) / 1.6)), reihen = []; R.ab = St.s0;
    for (let r = 0; r <= n; r += 1) { const s = misch(a, b, r / n); kern.rohrBei(R, s, roB); const z = []; for (let i = 0; i <= RINGN; i += 1) { const p = ringPunkt(i, roB.m, roB.g, w, s); z.push([p[0], p[1], s - St.s0, 0.75 + 0.25 * rau(s * 0.3, i), 0]); } reihen.push(z); }
    const boden = w === 0 ? 0 : w === 3 ? 1 : w === 5 ? 1 : 0; const ab = N.n; band(N, reihen, boden, L.mass[boden], -1, St.s0);
    // Der Stoff geht genau auf, damit man am Boden keine Naht sieht
    { const um = N.f[(ab + RINGN) * 5 + 3], k = Math.max(1, Math.round(um)) / um; for (let i = ab; i < N.n; i += 1) N.f[i * 5 + 3] *= k; }
    // Rippen, und dazwischen Licht: Fackeln, Leuchtkristalle oder Neonringe
    const sch = w === 3 || w === 5 ? 12 : 14, D = (k) => halbBreit(roB.g, k);
    for (let s = Math.ceil(a / sch) * sch; s < b; s += sch) { const k = Math.round(s / sch); if (s > R.s0 + 3 && s < R.s1 - 4 && (w === 0 ? k % 3 === 0 : w === 3 || w === 5 || k % 2 === 0)) reif(N, R, w, s, w === 0 ? 1.5 : 0.9, 0.7, 2); }
    if (b > R.s1 - 0.5) reif(N, R, w, R.s1 - 0.9, 1.8, 1.4, 2);
    for (let s = (Math.ceil(a / sch - 0.5) + 0.5) * sch; s < b; s += sch) {
      if (s < R.s0 + 2 || s > R.s1 - 2) continue; const k = Math.floor(s / sch), sg = k % 2 ? 1 : -1, f = ROHR_FARBE[w][k & 1], li = ROHR_LICHT[w][k & 1], S = s - St.s0; kern.rohrBei(R, s, roB); const hx = D(w), y = roB.m + roB.g * 0.12;
      if (w === 3 || w === 5) reif(N, R, w, s, 0.22, 0.25, 2, 1, f);
      else if (w === 1 || w === 2) for (let j = 0; j < 7; j += 1) { const u = streu(k * 7 + j), h = 0.7 + u * 1.1; prisma(N, sg * (hx * 1.02 + 0.1), S + (j - 3) * 0.3, 0.15 + 0.12 * u, 6, y - 0.6 + (u - 0.5) * 0.7, y - 0.6 + (j % 3 ? h : -h * 0.7), 2, 2.2, { spitze: 0.35, nx: -sg * (0.25 + 0.5 * u), ns: (j - 3) * 0.12, dreh: u * 3, glut: 0.62, du: u }); }
      else { const x = sg * hx * 0.93; quader(N, Math.min(x, x + sg * 0.9), Math.max(x, x + sg * 0.9), y - 0.42, y - 0.2, S - 0.12, S + 0.12, 2, 3, { fase: 0.03 }); quader(N, x - 0.17, x + 0.17, y - 0.5, y - 0.08, S - 0.17, S + 0.17, 2, 3, { fase: 0.05 }); St.flammen.push({ x, y, s }); }
      St.lampen.push({ x: sg * hx * 0.55, y, s, r: 15, f: li, flacker: w === 0 || w === 4 ? 1 : 0 });
    }
  }
  // Der Berg mit dem Loch, durch das es in die Röhre geht; in der Stadt und in
  // der Werft eine Wand
  function baueMund(St, R) {
    const N = St.N, w = St.w, s = R.s0, L = LAND[w], glatt = w === 3 || w === 5, la = w === 3 ? 2 : 0, M = L.mass[la] * (w === 3 ? 1.6 : 1); kern.rohrBei(R, s, roB); const m = roB.m, g = roB.g, reihen = []; R.ab = St.s0;
    // Oben zackig, wie ein Berg im Dunst; nach hinten geneigt
    const T = glatt ? [0, 0.04, 0.12, 0.3, 0.6, 1] : [0, 0.012, 0.03, 0.06, 0.1, 0.16, 0.24, 0.34, 0.46, 0.6, 0.76, 0.9, 1], P = []; for (let i = 0; i <= RINGN; i += 1) { P.push(ringPunkt(i, m, g, w, s)); if (!glatt && i < RINGN) { const a = ringPunkt(i, m, g, w, s), b = ringPunkt(i + 1, m, g, w, s); P.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); } }
    for (const t of T) reihen.push(P.map((p) => {
      const dx = p[0], dy = p[1] - m, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; let x, y, z = 0; if (glatt) { const weit = Math.min(60 / Math.max(Math.abs(ux), 0.02), (uy > 0 ? 58 - m : m + 6) / Math.max(Math.abs(uy), 0.02)), q = l + (weit - l) * t; x = ux * q; y = m + uy * q; }
      else { const wi = Math.atan2(uy, ux), za = 0.8 + 0.22 * rau(wi * 2.6 + R.nr * 5.3, 3) + 0.13 * rau(wi * 8.3, R.nr + 1) + 0.06 * rau(wi * 21, 7), wx = 74 * za, wy = uy > 0 ? 50 * za : 40, q = l + (1 / Math.hypot(ux / wx, uy / wy) - l) * t; x = ux * q; y = m + uy * q; const nah = Math.min(1, t * 30); z = -nah * (1.4 + 3.2 * (0.5 + rau3(x * 0.12 + R.nr * 3, y * 0.12))) + t * t * 46 + rau3(x * 0.05, y * 0.05 + R.nr) * 9 * t; if (y < 4) z -= (4 - y) * 0.6 * nah; }
      return [x, y, s - St.s0 + z, 0.5 + 0.5 * Math.min(1, t * 9), !glatt && w === 0 ? klemm(rau(x * 0.12, y * 0.14) * 1.5, 0, 1) : 0];
    }));
    const ab = N.n; band(N, reihen, la, M, 1, 0); // u der Kette nach passt hier nicht: Bildstelle aus dem Ort
    for (let i = ab; i < N.n; i += 1) { N.f[i * 5 + 3] = N.f[i * 5] / M; N.f[i * 5 + 4] = -(N.f[i * 5 + 1] - N.f[i * 5 + 2] * 0.7) / M; if (glatt) { N.b[i * 8] = 0; N.b[i * 8 + 1] = 0; N.b[i * 8 + 2] = 129; } }
    reif(N, R, w, s - 0.4, 1.8, 1.3, 2); if (glatt || w === 1) reif(N, R, w, s - 1.45, 0.25, 0.3, 2, 1, ROHR_FARBE[w][0]);
    St.lampen.push({ x: 0, y: m + g * 0.5 + 2, s: s - 5, r: 20, f: ROHR_LICHT[w][0], flacker: 0 });
  }

  // ---------------------------------------------------------------------------
  // Die offenen Strecken
  // ---------------------------------------------------------------------------
  // bild(St, bogenbild, x, y, s, hoehe, art, licht, toenung): Bilder quer zur Strecke
  // Vor einem Tier am Ufer wächst nichts, was es verdeckt
  const verdeckt = (x, s) => LANDK.gaeste.some((g) => g.platz && s > g.s - 17 && s < g.s + 1.5 && Math.abs(x - g.platz * (1 - (g.s - s) / 50)) < 2.6 + g.h * 0.42);
  function bildDazu(St, i, x, y, s, h, art = 0, licht = 0, f = null, spiegel = false) { if (art === 0 && y < 4 && verdeckt(x, s)) return; const b = h * seite(LAND[St.w].name, i); St.B.push(x, y, s - St.s0, streu(s * 3.7 + x), spiegel ? -b : b, h, i, art, f ? f[0] : 1, f ? f[1] : 1, f ? f[2] : 1, licht); }
  function reihenBis(St, schritt, kette) { const n = Math.max(2, Math.ceil(St.lang / schritt)), R = []; for (let r = 0; r <= n; r += 1) { const s = St.s0 + St.lang * r / n; R.push(kette(s).map((p) => { p.splice(2, 0, s - St.s0); return p; })); } return R; }
  function ebene(St, halb, y = 0) { const N = St.Bo, n = Math.ceil(St.lang / 4), C = 9; const ab = N.n; for (let r = 0; r <= n; r += 1) for (let c = 0; c <= C; c += 1) { const t = c / C * 2 - 1; N.p(t * halb, y, St.lang * r / n, Math.abs(t), 0, 0, 1, 0, 1); } for (let r = 0; r < n; r += 1) for (let c = 0; c < C; c += 1) { const a = ab + r * (C + 1) + c; N.q(a, a + 1, a + C + 2, a + C + 1); } }
  // Ein Fall: Er folgt dem Fels hinunter und läuft über das Ufer ins Wasser.
  // weg: [x, y] von oben nach unten, r halbe Breite
  function fallDazu(St, art, g, s, weg, r, saat) {
    const N = St.Fa, C = 8, ab = N.n; let v = 0; const Z = weg.length;
    for (let z = 0; z < Z; z += 1) { const p = weg[z], q = weg[Math.min(Z - 1, z + 1)], o = weg[Math.max(0, z - 1)], tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1; let nx = ty / tl, ny = -tx / tl; if (nx * -g + ny * 0.6 < 0) { nx = -nx; ny = -ny; } if (z) v += Math.hypot(p[0] - o[0], p[1] - o[1]) * (z < Z - 1 ? 0.5 : 1); const w = r * (0.8 + 0.5 * z / Z + 0.12 * Math.sin(z * 2 + saat * 9));
      for (let c = 0; c <= C; c += 1) { const k = c / C * 2 - 1, b = (1 - k * k) * r * 0.34 + 0.25; N.p(p[0] + nx * b, p[1] + ny * b, s - St.s0 + k * w, c / C, v, nx, ny, 0, art, saat, 0, klemm((z - Z + 5) / 3, 0, 1)); } }
    for (let z = 0; z < Z - 1; z += 1) for (let c = 0; c < C; c += 1) { const a = ab + z * (C + 1) + c; N.q(a, a + 1, a + C + 2, a + C + 1); }
    const l = weg[Z - 1]; St.gischt.push({ x: l[0], y: 0, s, r: r * 1.2, art });
  }
  function fallWeg(g, H, fels, ufer, oben) { const l = [[g * (fels(H) + 2.6), H + oben]]; for (let y = H; y > 3.4; y -= Math.max(2, H / 9)) l.push([g * (fels(y) - 0.2), y]); l.push([g * (ufer + 7), 2.6], [g * (ufer + 4.6), 1.75], [g * (ufer + 2.2), 1.0], [g * (ufer + 0.4), 0.42], [g * (ufer - 1.2), -0.1]); return l; }
  // Ein Lichtstrahl: flache Bahn quer zur Strecke
  function strahlDazu(St, art, x, y0, y1, s, b0, b1, schief, saat) { const N = St.Fa, a = N.p(x - b0, y0, s - St.s0, 0, 0, 0, 0, -1, art, saat, 0), b = N.p(x + b0, y0, s - St.s0, 1, 0, 0, 0, -1, art, saat, 0), c = N.p(x + schief + b1, y1, s - St.s0, 1, 1, 0, 0, -1, art, saat, 1), d = N.p(x + schief - b1, y1, s - St.s0, 0, 1, 0, 0, -1, art, saat, 1); N.q(a, b, c, d); }

  const GELAENDE = [
    // --- Dschungelfluss ------------------------------------------------------
    (St) => {
      const N = St.N, ufer = (s, g) => 9.6 + 2.1 * rau(s * 0.021 + g * 7.3) + 0.7 * rau(s * 0.09 + g * 3), rand = (s, g) => 30 + 14 * rau(s * 0.017 + g * 3.7 + 9), fels = (s, y, g) => ufer(s, g) + 8.4 + y * 0.13 + 3.1 * rau3(s * 0.085 + g * 11, y * 0.10) + 1.1 * rau(s * 0.4, y * 0.42 + g);
      for (const g of [-1, 1]) {
        band(N, reihenBis(St, 2.6, (s) => { const b = ufer(s, g), z = (k) => 0.7 * rau(s * 0.16 + k * 5, g * 9 + k); return [[g * (b - 3.4), -1.7], [g * (b - 0.9), -0.45], [g * (b + 0.5), 0.35 + z(1) * 0.3], [g * (b + 2.6), 1.1 + z(2) * 0.7], [g * (b + 5.4), 2.0 + z(3)], [g * (b + 8.2), 3.2 + z(4)], [g * (b + 11.5), 4.4]].map((p, i) => [p[0], p[1], i < 2 ? 0.5 : i > 4 ? 0.62 : 1]); }), 1, LAND[0].mass[1], -g, St.s0);
        band(N, reihenBis(St, 1.8, (s) => { const H = rand(s, g), l = []; for (let i = 0; i <= 13; i += 1) { const y = 1.8 + (H - 1.8) * i / 13; l.push([g * fels(s, y, g), y, 0.45 + 0.55 * Math.min(1, i / 5), klemm(rau(s * 0.13, y * 0.2) * 1.4, 0, 1)]); } return l; }), 0, LAND[0].mass[0], -g, St.s0);
        band(N, reihenBis(St, 5, (s) => { const H = rand(s, g), x = fels(s, H, g); return [[g * (x - 0.35), H - 0.5], [g * (x + 1.5), H + 0.7], [g * (x + 9), H + 2.5 + rau(s * 0.06) * 2], [g * (x + 34), H + 7]]; }), 1, LAND[0].mass[1], -g, St.s0);
        const z = (k) => streu(St.nr * 31.7 + k * 7.13 + g * 3.3);
        for (let i = 0; i < 6; i += 1) { const s = St.s0 + (i + z(i)) * St.lang / 6, b = ufer(s, g), r = z(i + 20), hell = 0.78 + 0.3 * z(i + 40), f = [hell, hell, hell * 0.95]; if (r < 0.42) bildDazu(St, 2, g * (b + 1.6 + 3.2 * z(i + 30)), 0.7, s, 8.5 + 5 * z(i + 50), 0, 0, f, z(i) > 0.5); else if (r < 0.66) bildDazu(St, 1, g * (b + 4.5 + 3 * z(i + 30)), 1.4, s, 11 + 6 * z(i + 50), 0, 0, f, z(i) > 0.5); else if (r < 0.84) bildDazu(St, 0, g * (b + 6.4), 1.5, s, 13 + 5 * z(i + 50), 0, 0, f, z(i) > 0.5); else bildDazu(St, 5, g * (b + 2 + z(i + 30)), 0.6, s, 4.6 + 2 * z(i + 50), 0, 0, f); }
        for (let i = 0; i < 8; i += 1) { const s = St.s0 + (i + z(i + 60)) * St.lang / 8, b = ufer(s, g), r = z(i + 70); bildDazu(St, r < 0.3 ? 3 : r < 0.5 ? 4 : r < 0.7 ? 8 : r < 0.88 ? 3 : 7, g * (b + 0.4 + 2.6 * z(i + 80)), 0.1, s, r > 0.88 ? 2.2 + z(i) * 1.4 : 2.0 + 1.5 * z(i + 90), r > 0.88 ? 4 : 0, 0, null, z(i) > 0.5); }
        for (let i = 0; i < 4; i += 1) { const s = St.s0 + (i + z(i + 100)) * St.lang / 4, H = rand(s, g); bildDazu(St, z(i + 110) < 0.5 ? 0 : 1, g * (fels(s, H, g) + 2.5), H - 0.2, s, 10 + 7 * z(i + 120), 0, 0, [0.85, 0.9, 0.85]); if (z(i + 130) < 0.7) bildDazu(St, 6, g * (fels(s, H * 0.8, g) - 0.8), H * (0.7 + 0.3 * z(i + 140)), s, 8 + 6 * z(i + 150), 1); }
        if (z(200) < 0.42) { const s = St.s0 + St.lang * (0.3 + 0.4 * z(201)), H = rand(s, g); fallDazu(St, 0, g, s, fallWeg(g, H, (y) => fels(s, y, g), ufer(s, g), 1.2), 2.2 + 1.8 * z(202), z(203)); }
      }
      if (St.nr % 4 === 2) { const s = St.s0 + St.lang * 0.5, a = 29 + 4 * streu(St.nr); bogen(N, s, -24, a - 3, 24, a - 1, 5, 2.3, 0, LAND[0].mass[0], St.nr, { moos: 0.8 }); for (let i = 0; i < 4; i += 1) bildDazu(St, 6, -11 + i * 7, a + 0.6, s - 1.5 - 0.07 * i, 6 + 3 * streu(St.nr + i), 1); }
      if (St.nr % 3 === 0) strahlDazu(St, 2, -16, 46, 0, St.s0 + 12, 2.5, 6, 15, streu(St.nr));
      ebene(St, 13.5);
    },
    // --- Kristallgrotte ------------------------------------------------------
    (St) => {
      const N = St.N, ufer = (s, g) => 8.4 + 1.7 * rau(s * 0.024 + g * 5.1) + 0.6 * rau(s * 0.11 + g), decke = (s) => 34 + 3.5 * rau(s * 0.02 + 40);
      for (const g of [-1, 1]) {
        band(N, reihenBis(St, 2.4, (s) => { const b = ufer(s, g), z = (k) => rau(s * 0.2 + k * 5, g * 9 + k); return [[g * (b - 3), -1.8], [g * (b - 0.6), -0.4], [g * (b + 0.8), 0.5 + z(1) * 0.3], [g * (b + 3.4), 1.4 + z(2) * 0.7], [g * (b + 6.4), 2.6 + z(3)], [g * (b + 9.5), 4.5]].map((p, i) => [p[0], p[1], i < 2 ? 0.5 : i > 3 ? 0.6 : 1]); }), 1, LAND[1].mass[1], -g, St.s0);
        band(N, reihenBis(St, 1.9, (s) => { const b = ufer(s, g) + 8.4, D = decke(s), l = []; for (let i = 0; i <= 18; i += 1) { const t = i / 18, a = t * Math.PI / 2, k = 2.6 * rau3(s * 0.09 + g * 13, t * 5) + 0.9 * rau(s * 0.36 + g, t * 17); let x = b * Math.pow(Math.cos(a), 0.62), y = 2 + (D - 2) * Math.pow(Math.sin(a), 0.92); x += k * Math.min(1, x / 4); if (t > 0.55) y -= stufe(0.55, 0.8, t) * Math.max(0, rau(s * 0.32 + 7, x * 0.32) - 0.12) * 8; l.push([g * Math.max(0, x), Math.max(y, i < 9 ? 0 : 26.2 + 0.03 * i), 0.5 + 0.5 * Math.min(1, i / 4)]); } l[18][0] = 0; return l; }), 0, LAND[1].mass[0], -g, St.s0);
        const z = (k) => streu(St.nr * 29.3 + k * 5.71 + g * 2.9);
        for (let i = 0; i < 3; i += 1) { const s = St.s0 + (i + 0.2 + 0.6 * z(i)) * St.lang / 3, b = ufer(s, g), x = g * (b + 1.8 + 3 * z(i + 9)), rosa = z(i + 13) < 0.45, n = 5 + Math.floor(z(i + 3) * 4), gr = 0.75 + 0.8 * z(i + 5); for (let j = 0; j < n; j += 1) { const w = j * 2.4, r = j ? 1.1 * gr : 0; prisma(N, x + Math.cos(w) * r, s - St.s0 + Math.sin(w) * r, (j ? 0.35 : 0.62) * gr, 6, 0, (j ? 1.7 + 2.2 * z(j + i * 7) : 5.6) * gr, 2, 5, { spitze: 0.8 * gr, nx: Math.cos(w) * 0.32 * (j ? 1 : 0), ns: Math.sin(w) * 0.3 * (j ? 1 : 0), dreh: z(j) * 3, glut: 0.09, du: z(j) }); } if (i !== 1 || z(77) < 0.5) St.lampen.push({ x: x - g * 1.5, y: 2.8 * gr, s, r: 17, f: rosa ? [2.5, 0.5, 2.7] : [0.35, 2.1, 2.7], flacker: 0 }); }
        for (let i = 0; i < 7; i += 1) { const s = St.s0 + (i + z(i + 60)) * St.lang / 7, b = ufer(s, g), r = z(i + 70); bildDazu(St, r < 0.22 ? 0 : r < 0.4 ? 1 : r < 0.52 ? 2 : r < 0.68 ? 3 : r < 0.84 ? 4 : 5, g * (b + 0.7 + 4.4 * z(i + 80)), 0.4, s, r < 0.52 ? 2.6 + 3 * z(i + 90) : 1.8 + 2.4 * z(i + 90), r >= 0.84 ? 0 : 4, 0.8, null, z(i) > 0.5); }
        for (let i = 0; i < 3; i += 1) { const s = St.s0 + (i + z(i + 100)) * St.lang / 3; bildDazu(St, z(i + 110) < 0.5 ? 6 : 7, g * (4 + 9 * z(i + 120)), 31.5, s, 5 + 3.5 * z(i + 130), 1, 0.9); }
      }
      for (let i = 0; i < 2; i += 1) { const x = (streu(St.nr * 3 + i) - 0.5) * 22, s = St.s0 + streu(St.nr + i * 9) * St.lang; prisma(N, x, s - St.s0, 1.4, 7, 38, 27.4 + 3 * streu(i + St.nr), 0, 6, { spitze: 5, unten: 1.8 }); }
      if (St.nr % 3 === 1) { strahlDazu(St, 3, (streu(St.nr) - 0.5) * 14, 40, 0, St.s0 + 20, 1.2, 4, 5, streu(St.nr)); }
      ebene(St, 12);
    },
    // --- Polarlichtgletscher -------------------------------------------------
    (St) => {
      const N = St.N, ufer = (s, g) => 9.2 + 1.8 * rau(s * 0.022 + g * 4.4), rand = (s, g) => 19 + 11 * rau(s * 0.021 + g * 6.1), fels = (s, y, g, H) => ufer(s, g) + 10.5 + 2.8 * rau3(s * 0.07 + g * 3, y * 0.09) - 2.4 * stufe(0.6, 1, y / H) + 0.5 * rau(s * 0.5, y * 0.3);
      for (const g of [-1, 1]) {
        band(N, reihenBis(St, 2.8, (s) => { const b = ufer(s, g), z = (k) => rau(s * 0.13 + k * 5, g * 9 + k); return [[g * (b - 1.5), -0.35], [g * (b + 0.6), 0.12], [g * (b + 2.6), 0.75 + z(1) * 0.4], [g * (b + 5.4), 1.7 + z(2) * 0.8], [g * (b + 8.6), 3.1 + z(3)], [g * (b + 13), 5.5]].map((p, i) => [p[0], p[1], i > 3 ? 0.7 : 1]); }), 1, LAND[2].mass[1], -g, St.s0);
        band(N, reihenBis(St, 1.9, (s) => { const H = rand(s, g), l = []; for (let i = 0; i <= 11; i += 1) { const y = 1.6 + (H - 1.6) * i / 11; l.push([g * fels(s, y, g, H), y, 0.5 + 0.5 * Math.min(1, i / 4)]); } return l; }), 0, LAND[2].mass[0], -g, St.s0);
        band(N, reihenBis(St, 4, (s) => { const H = rand(s, g), x = fels(s, H, g, H); return [[g * (x - 0.5), H - 0.5], [g * (x + 0.2), H + 0.8], [g * (x + 6), H + 2.4 + rau(s * 0.07)], [g * (x + 38), H + 9]]; }), 1, LAND[2].mass[1], -g, St.s0);
        const z = (k) => streu(St.nr * 37.1 + k * 6.31 + g * 4.7);
        for (let i = 0; i < 6; i += 1) { const s = St.s0 + (i + z(i)) * St.lang / 6, b = ufer(s, g), r = z(i + 20); if (r < 0.7) bildDazu(St, r < 0.35 ? 0 : r < 0.5 ? 1 : 2, g * (b + 3 + 5 * z(i + 30)), 0.8, s, 7 + 6 * z(i + 50), 0, 0, null, z(i) > 0.5); else bildDazu(St, r < 0.85 ? 3 : 4, g * (b + 1.4 + 3 * z(i + 30)), 0.1, s, 2.4 + 2.6 * z(i + 50), 4, r < 0.85 ? 0.25 : 0); }
        for (let i = 0; i < 3; i += 1) { const s = St.s0 + (i + z(i + 100)) * St.lang / 3, H = rand(s, g); bildDazu(St, z(i + 110) < 0.5 ? 0 : 1, g * (fels(s, H, g, H) + 3), H + 0.6, s, 7 + 5 * z(i + 120)); bildDazu(St, 6, g * (fels(s, H, g, H) - 0.9), H + 0.3, s + 2, 4 + 3 * z(i + 130), 1); }
        for (let i = 0; i < 2; i += 1) { const s = St.s0 + z(i + 160) * St.lang, b = ufer(s, g), r = 0.8 + z(i + 170); for (let j = 0; j < 4; j += 1) prisma(N, g * (b + 1.5 + j * 0.8 * r), s - St.s0 + (z(j + i * 5) - 0.5) * 3, 0.55 * r, 5, -0.4, (2.2 + 3.4 * z(j + i * 9)) * r, 2, 6, { spitze: 1.6 * r, nx: g * 0.18 * (z(j) - 0.3), ns: (z(j + 3) - 0.5) * 0.4, dreh: z(j) * 3 }); }
      }
      if (St.nr % 4 === 1) { const a = 29 + 3 * streu(St.nr); bogen(N, St.s0 + St.lang * 0.5, -26, 5, 26, 7, a - 6, 2.6, 0, LAND[2].mass[0], St.nr, { breit: 1.6 }); for (let i = 0; i < 3; i += 1) bildDazu(St, 6, -6 + i * 6, a - 1.8 - (i % 2 ? 0 : 1.2), St.s0 + St.lang * 0.5 - 1.8, 4, 1); }
      ebene(St, 12.5);
    },
    // --- Neonstadt -----------------------------------------------------------
    (St) => {
      const N = St.N, M = LAND[3].mass;
      for (const g of [-1, 1]) {
        quader(N, g > 0 ? 10.5 : -15.5, g > 0 ? 15.5 : -10.5, -1, 0.32, 0, St.lang, 1, M[1], { fase: 0.1, du: 0.2, dv: (St.s0 / M[1]) % 1 }); let s = 0, i = 0;
        const z = (k) => streu(St.nr * 23.9 + k * 4.37 + g * 8.1);
        while (s < St.lang - 1) {
          let l = 11 + 13 * z(i); if (St.lang - s - l < 9) l = St.lang - s; const x0 = 13.4 + 2.6 * z(i + 10), H = z(i + 20) < 0.3 ? 14 + 10 * z(i + 30) : 26 + 44 * z(i + 30), X = (a, b) => (g > 0 ? [a, b] : [-b, -a]), o = { fase: 0.12, du: z(i) * 5, dv: z(i + 3) * 5, aoU: 0.7, ohne: [2] };
          quader(N, ...X(x0, x0 + 17), 0, H, s + 0.25, s + l - 0.25, 0, M[0], o); quader(N, ...X(x0 - 0.35, x0 + 17), 0, 4.6, s + 0.1, s + l - 0.1, 2, M[2], { fase: 0.1, du: z(i + 1) });
          if (H > 30 && z(i + 40) < 0.6) quader(N, ...X(x0 + 2, x0 + 13), H, H + 6 + 9 * z(i + 41), s + 2, s + l - 2, 0, M[0], o); quader(N, ...X(x0 - 0.5, x0 + 17), H, H + 0.8, s + 0.1, s + l - 0.1, 1, M[1], { fase: 0.15 });
          // Leuchtröhren an der Kante, Schilder quer über den Gehsteig
          const f = [0, 0.2, 0.4, 0, 0.2][Math.floor(z(i + 50) * 5)]; if (z(i + 51) < 0.55) leuchte(N, ...X(x0 - 0.12, x0 + 0.02), 4.9, Math.min(H, 34), s + 0.3, s + 0.42, f); if (z(i + 52) < 0.5) leuchte(N, ...X(x0 - 0.48, x0 - 0.36), 4.5, 4.66, s + 0.6, s + l - 0.6, f);
          if (z(i + 53) < 0.85) { const a = Math.floor(z(i + 54) * 3), h = 4.5 + 4.5 * z(i + 55), y = 6 + Math.min(H - 12, 15) * z(i + 56), S = St.s0 + s + 1.2; bildDazu(St, a, g * (x0 - h * seite("neon", a) * 0.5 - 0.2), Math.max(y, 5.4), S, h, 4, 2.6, null, g > 0); St.lampen.push({ x: g * (x0 - 3.5), y: Math.max(y, 5.4) + h / 2, s: S - 1.5, r: 18, f: [[3, 0.8, 0.5], [0.5, 2.4, 2.7], [2.8, 0.5, 2.8]][a], flacker: 0 }); }
          if (H < 34 && z(i + 57) < 0.7) bildDazu(St, z(i + 58) < 0.5 ? 7 : 8, g * (x0 + 6), H + 0.6, St.s0 + s + l / 2, 9 + 4 * z(i + 59), 4, 0.7);
          s += l; i += 1;
        }
        for (let j = 0; j < 2; j += 1) { const l = 16 + 8 * z(j + 80), S = j * St.lang / 2; quader(N, ...(g > 0 ? [38 + 6 * z(j + 81), 62] : [-62, -38 - 6 * z(j + 81)]), -2, 45 + 55 * z(j + 82), S + 1, S + l, 0, M[0] * 1.2, { fase: 0, du: z(j), dv: z(j + 2) }); }
        for (let j = 0; j < 4; j += 1) { const S = (j + 0.5) * St.lang / 4; quader(N, g * 11.1 - 0.07, g * 11.1 + 0.07, 0.3, 5.4, S - 0.07, S + 0.07, 2, 3, { fase: 0 }); leuchte(N, g * 10.4 - 0.7, g * 10.4 + 0.7, 5.35, 5.5, S - 0.12, S + 0.12, j % 2 ? 0.6 : 0.4); }
      }
      if (St.nr % 2 === 0) { const y = 27.5 + 5 * streu(St.nr), S = St.lang * 0.45; quader(N, -16, 16, y, y + 4.2, S, S + 4.6, 0, M[0] * 0.55, { fase: 0.2, du: streu(St.nr) }); quader(N, -16, 16, y - 0.7, y, S - 0.3, S + 4.9, 2, M[2]); leuchte(N, -15, 15, y - 0.86, y - 0.72, S + 0.4, S + 0.55, streu(St.nr + 3) < 0.5 ? 0 : 0.2); }
      if (St.nr % 3 === 0) strahlDazu(St, 3, -30, 0, 120, St.s0 + 30, 0.8, 9, -24, 0.3);
      ebene(St, 11.5);
    },
    // --- Feuerberge ----------------------------------------------------------
    (St) => {
      const N = St.N, ufer = (s, g) => 8.8 + 1.9 * rau(s * 0.026 + g * 6.6) + 0.5 * rau(s * 0.12 + g), rand = (s, g) => 20 + 12 * rau(s * 0.027 + g * 2.1) + 3.5 * rau(s * 0.13 + g), fels = (s, y, g) => ufer(s, g) + 8.8 + y * 0.16 + 3.4 * rau3(s * 0.1 + g * 7, y * 0.12) + 0.9 * rau(s * 0.5, y * 0.5);
      for (const g of [-1, 1]) {
        band(N, reihenBis(St, 2.2, (s) => { const b = ufer(s, g), z = (k) => rau(s * 0.24 + k * 5, g * 9 + k); return [[g * (b - 1.6), -0.9], [g * (b - 0.2), -0.1 + 0.2 * z(5)], [g * (b + 1), 0.75 + z(1) * 0.5], [g * (b + 3.6), 1.6 + z(2) * 0.9], [g * (b + 6.6), 2.7 + z(3)], [g * (b + 10), 4.6]].map((p, i) => [p[0], p[1], i > 3 ? 0.65 : 1]); }), 0, LAND[4].mass[0], -g, St.s0);
        band(N, reihenBis(St, 1.8, (s) => { const H = rand(s, g), l = []; for (let i = 0; i <= 11; i += 1) { const y = 1.8 + (H - 1.8) * i / 11; l.push([g * fels(s, y, g), y, 0.55 + 0.45 * Math.min(1, i / 4)]); } l.push([g * (fels(s, H, g) + 9), H - 3, 1], [g * (fels(s, H, g) + 40), H - 8, 1]); return l; }), 0, LAND[4].mass[0], -g, St.s0);
        const z = (k) => streu(St.nr * 41.3 + k * 5.17 + g * 6.1);
        for (let i = 0; i < 4; i += 1) { const s = St.s0 + (i + 0.5 * z(i)) * St.lang / 4, b = ufer(s, g), n = 5 + Math.floor(3 * z(i + 7)); for (let j = 0; j < n; j += 1) { const x = b + 0.6 + (j % 3) * 1.5 + 0.7 * (j > 2 ? 1 : 0), r = 0.86; prisma(N, g * x, s - St.s0 + Math.floor(j / 3) * 1.45 + (j % 2) * 0.72, r, 6, -0.6, 0.9 + (x - b) * 0.75 + 2.4 * z(i * 9 + j), 2, 6, { dreh: 0.26, du: z(j) }); } }
        for (let i = 0; i < 4; i += 1) { const s = St.s0 + (i + z(i + 60)) * St.lang / 4, b = ufer(s, g), r = z(i + 70); bildDazu(St, r < 0.3 ? 0 : r < 0.45 ? 1 : r < 0.62 ? 2 : r < 0.78 ? 3 : r < 0.9 ? 4 : 5, g * (b + 3.6 + 3 * z(i + 80)), 1.3, s, r < 0.3 ? 7 + 4 * z(i) : 3 + 3 * z(i + 90), 4, 0.5, null, z(i) > 0.5); }
        for (let i = 0; i < 2; i += 1) { const s = St.s0 + (i + z(i + 100)) * St.lang / 2, H = rand(s, g); bildDazu(St, z(i + 110) < 0.5 ? 2 : 0, g * (fels(s, H, g) + 3), H - 1, s, 7 + 6 * z(i + 120), 4, 0.6); }
        if (z(200) < 0.55) { const s = St.s0 + St.lang * (0.3 + 0.4 * z(201)), H = rand(s, g); fallDazu(St, 1, g, s, fallWeg(g, H, (y) => fels(s, y, g), ufer(s, g), 0.3), 1.4 + 1.3 * z(202), z(203)); St.lampen.push({ x: g * (ufer(s, g) + 3), y: 7, s, r: 22, f: [3.6, 0.9, 0.12], flacker: 1 }); }
      }
      if (St.nr % 4 === 3) { const a = 30 + 4 * streu(St.nr); bogen(N, St.s0 + St.lang * 0.5, -26, 4, 26, 6, a - 5, 2.4, 0, LAND[4].mass[0], St.nr); }
      ebene(St, 11.5, -0.02);
    },
    // --- Sternenwerft --------------------------------------------------------
    (St) => {
      const N = St.N, M = LAND[5].mass; const v = (St.s0 / M[1]) % 1;
      quader(N, -13, 13, -2, 0, 0, St.lang, 1, M[1], { fase: 0, dv: v });
      for (const g of [-1, 1]) {
        const z = (k) => streu(St.nr * 19.7 + k * 3.91 + g * 5.5), X = (a, b) => (g > 0 ? [a, b] : [-b, -a]); let s = 0, i = 0;
        while (s < St.lang - 1) { let l = 9 + 12 * z(i); if (St.lang - s - l < 7) l = St.lang - s; const x0 = 12.2 + 1.6 * z(i + 10), H = 15 + 11 * z(i + 20); quader(N, ...X(x0, 44), -1, H, s + 0.06, s + l - 0.06, 0, M[0], { fase: 0.3, du: z(i), dv: z(i + 2), aoU: 0.6 }); if (z(i + 30) < 0.6) quader(N, ...X(x0 - 0.9, x0 + 4), 3 + 6 * z(i + 31), 5 + 6 * z(i + 31) + 4 * z(i + 32), s + 1, s + l - 1, 2, M[2], { fase: 0.3, du: z(i + 4) });
          for (let j = 0; j < 7; j += 1) { const a = 0.5 + 2.2 * z(i * 7 + j + 40), h = 0.4 + 1.9 * z(i * 7 + j + 50), y = 0.4 + (H - 3) * z(i * 7 + j + 60), S = s + 0.8 + (l - 3.2) * z(i * 7 + j + 70), t = 0.25 + 0.9 * z(i * 7 + j + 80); quader(N, ...X(x0 - t - 0.02 * j, x0 + 1), y, y + h + 0.02 * j, S, S + a, z(j + i) < 0.7 ? 0 : 1, M[0] * 0.6, { fase: 0.08, du: z(j), dv: z(j + 9) }); }
          for (let j = 0; j < 3; j += 1) { const y = H, S = s + l * z(i * 5 + j + 90), x = x0 + 1 + 22 * z(i * 5 + j + 95), a = 1.5 + 4 * z(j + i + 97); quader(N, ...X(x, x + a), y - 0.2 - 0.03 * j, y + 0.6 + 3 * z(j + i + 98), S, S + a, 0, M[0] * 0.7, { fase: 0.15 }); }
          if (z(i + 33) < 0.35) bildDazu(St, 2, g * (x0 + 5), H - 0.2, St.s0 + s + l / 2, 9, 4, 0); s += l; i += 1; }
        for (let j = 0; j < 5; j += 1) { const S = (j + 0.5) * St.lang / 5; leuchte(N, g * 9.6 - 0.12, g * 9.6 + 0.12, 0, 0.14, S - 1.3, S + 1.3, j % 5 === 0 ? 0.4 : 0.6); }
        St.lampen.push({ x: g * 9, y: 3, s: St.s0 + St.lang * (g > 0 ? 0.3 : 0.8), r: 15, f: g > 0 ? [0.8, 1.4, 2.2] : [2.4, 1.2, 0.4], flacker: 0 });
        for (let j = 0; j < 5; j += 1) { const a = 0.8 + 2.4 * z(j + 130), S = St.lang * z(j + 140); quader(N, ...X(9.9 + 0.04 * j, 9.9 + a), -0.2, 0.4 + 1.6 * z(j + 150), S, Math.min(St.lang, S + a * 1.5), z(j) < 0.6 ? 0 : 2, M[0] * 0.5, { fase: 0.1, du: z(j) }); }
      }
      if (St.nr % 2 === 1) { const y = 26.5 + 4 * streu(St.nr), S = St.lang * 0.5; quader(N, -15, 15, y, y + 2.2, S, S + 2.4, 0, M[0] * 0.8, { fase: 0.25 }); for (const k of [-1, 0, 1]) quader(N, k * 9 - 0.6, k * 9 + 0.6, y - 0.8, y, S - 0.3, S + 2.7, 2, M[2]); }
      for (let i = 0; i < 2; i += 1) { const k = St.nr * 2 + i, a = streu(k * 3.3), g = i ? 1 : -1; if (a < 0.6) bildDazu(St, a < 0.3 ? 3 : 4, g * (24 + 50 * streu(k * 1.7)), 26 + 34 * streu(k * 2.9), St.s0 + St.lang * streu(k), 6 + 12 * streu(k * 5.1), 5, 0); else if (a < 0.72) bildDazu(St, 0, g * (22 + 24 * streu(k * 1.7)), 28 + 16 * streu(k * 2.9), St.s0 + 10, 9, 5, 0); }
    },
  ];

  // ---------------------------------------------------------------------------
  // Hindernisse
  // ---------------------------------------------------------------------------
  // Jedes hat drei Teile: unten, oben und was fest steht. Unten und oben werden
  // beim Zeichnen verschoben (Kolben, Lift). Was man sieht, ist, was zählt: Die
  // Kanten liegen genau dort, wo die Regeln sie haben. Und nie liegen zwei Flächen
  // in derselben Ebene übereinander, sonst flackern sie: Eine endet immer früher.
  const TOR = [
    // Tempel: Säulen aus gemeisselten Blöcken, gehalten von einem Portal
    { teil(N, h, y0, y1, dir) { const M = 5.2, d = h.s1 - h.s0, e = dir > 0 ? y1 : y1; const a = Math.min(y0, y1), b = Math.max(y0, y1), l = 1.15; quader(N, -2.55, 2.55, dir > 0 ? a : a + 0.3, dir > 0 ? Math.max(a, b - l) : b, 0.18, d - 0.18, 2, M, { fase: 0.16, aoU: dir > 0 ? 0.6 : 0.9, du: h.nr * 0.37, ohne: [] }); quader(N, -3.05, 3.05, dir > 0 ? e - l : e, dir > 0 ? e : e + l, -0.12, d + 0.12, 2, M, { fase: 0.24, du: h.nr * 0.61, moos: dir > 0 ? 0.35 : 0 }); if (dir > 0) quader(N, -3.4, 3.4, -2, 0.7, -0.5, d + 0.5, 2, M, { fase: 0.3, moos: 0.5 }); },
      fest(N, h) { const d = h.s1 - h.s0; for (const g of [-1, 1]) { quader(N, g * 7.6 - 1.25, g * 7.6 + 1.25, -2, 25.4, 0.1, d - 0.1, 2, 5.2, { fase: 0.2, aoU: 0.6, du: g }); quader(N, g * 7.6 - 1.6, g * 7.6 + 1.6, -2, 1.5, -0.4, d + 0.4, 2, 5.2, { fase: 0.25, moos: 0.6 }); quader(N, g * 7.6 - 1.7, g * 7.6 + 1.7, 23.9, 25.2, -0.3, d + 0.3, 2, 5.2, { fase: 0.2 }); } quader(N, -10.2, 10.2, 25.2, 28.2, -0.2, d + 0.2, 2, 5.2, { fase: 0.25, moos: 0.3, du: h.nr * 0.2 }); quader(N, -8.6, 8.6, 28.2, 29.6, 0.1, d - 0.1, 2, 5.2, { fase: 0.25, moos: 0.6 }); },
      oben: 25.6, bilder(St, h, dazu) { for (let i = 0; i < 4; i += 1) dazu(6, -9 + i * 6 + streu(h.nr + i) * 1.4, 25.4, h.s0 - 0.3 - 0.06 * i, 3.5 + 3.5 * streu(h.nr * 3 + i), 1, 0); dazu(3, -5, 29.4, h.s0 + 1, 3, 0, 0); dazu(4, 4.4, 29.4, h.s0 + 1, 2.8, 0, 0); } },
    // Kristalle: ein Strauss von unten, einer von oben
    { teil(N, h, y0, y1, dir) { const d = h.s1 - h.s0, m = d / 2, z = (k) => streu(h.nr * 7.7 + k * 3.1 + (dir > 0 ? 0 : 50)); prisma(N, 0, m, 1.45, 6, y0, y1, 2, 5, { spitze: 0.42, dreh: 0.52, unten: 1.25, glut: 0.05, du: z(1) }); for (let j = 0; j < 10; j += 1) { const w = j / 10 * TAU + z(j) * 0.4, r = 1.35 + 0.9 * z(j + 9), l = Math.abs(y1 - y0) * (0.97 - 0.1 * (r - 1.3) - 0.42 * z(j + 20) * (j % 3 ? 1 : 0.25)), rr = 0.5 + 0.5 * z(j + 30); prisma(N, Math.cos(w) * r * 1.25, m + Math.sin(w) * Math.min(r, d * 0.42), rr, 6, y0, y0 + dir * l, 2, 5, { spitze: 0.9 * rr, dreh: z(j) * 3, nx: Math.cos(w) * 0.05, unten: 1.3, glut: 0.05, du: z(j + 3) }); } for (let j = 0; j < 7; j += 1) { const w = j / 7 * TAU, l = 2 + 3 * z(j + 40); prisma(N, Math.cos(w) * 2.4, m + Math.sin(w) * 2, 0.5, 6, y0, y0 + dir * l, 2, 5, { spitze: 0.8, nx: Math.cos(w) * 0.45, ns: Math.sin(w) * 0.3, glut: 0.09 }); } },
      fest() {}, oben: 36, licht: [1.6, 0.7, 2.8] },
    // Eis: gebrochene Blöcke unten, oben ein Zapfenvorhang
    { teil(N, h, y0, y1, dir) { const d = h.s1 - h.s0, z = (k) => streu(h.nr * 5.3 + k * 2.7); if (dir > 0) { let y = y0; const n = Math.max(1, Math.round((y1 - y0) / 4)); for (let i = 0; i < n; i += 1) { const t = misch(y0, y1, (i + 1) / n), b = 3.0 - 0.35 * z(i) + (i === n - 1 ? 0.15 : 0); quader(N, -b + (z(i + 5) - 0.5) * 0.4, b, y, t, 0.1 * z(i + 7), d - 0.1 * z(i + 8), 2, 7, { fase: 0.42, du: z(i), dv: z(i + 3), aoU: 0.7 }); y = t; } quader(N, -4.2, -2.2, y0, misch(y0, y1, 0.55), 0.4, d + 0.4, 2, 7, { fase: 0.4 }); quader(N, 2.3, 4.1, y0, misch(y0, y1, 0.4), -0.3, d - 0.4, 2, 7, { fase: 0.4 }); }
      else { quader(N, -3.1, 3.1, y1 + 1.5, y0, 0.1, d - 0.1, 2, 7, { fase: 0.45, du: z(1) }); for (let i = 0; i < 5; i += 1) for (let j = 0; j < 3; j += 1) { const x = -2.4 + i * 1.2 + (j % 2) * 0.25, tief = Math.abs(x) < 1.5 ? 1 : 0.62 + 0.38 * z(i * 3 + j); prisma(N, x, d * (0.2 + 0.3 * j), 0.52, 6, y1 + 1.8, y1 + 1.5 - 1.5 * tief, 2, 5, { spitze: 1.7, dreh: z(i + j) }); } } },
      fest(N, h) { const d = h.s1 - h.s0; bogen(N, d / 2, -25, 5, 25, 5, 21.5, 2.7, 0, 13, h.nr, { breit: 1.2 }); }, oben: 28 },
    // Stadt: Stahlträger, unten auf dem Damm, oben an der Kranbahn
    { teil(N, h, y0, y1, dir) { const d = h.s1 - h.s0, M = 6.5, l = 1.5, a = Math.min(y0, y1), b = Math.max(y0, y1); quader(N, -2.4, 2.4, dir > 0 ? a : a + l, dir > 0 ? b - l : b, 0.25, d - 0.25, 2, M, { fase: 0.14, du: h.nr * 0.31, dv: h.nr * 0.17, aoU: 0.8 }); quader(N, -3, 3, dir > 0 ? b - l : a, dir > 0 ? b : a + l, -0.1, d + 0.1, 2, M * 0.8, { fase: 0.2, du: h.nr * 0.4 }); for (const g of [-1, 1]) quader(N, g * 2.75 - 0.3, g * 2.75 + 0.3, dir > 0 ? a : a + 0.1, dir > 0 ? b - 0.1 : b, 0.6, d - 0.6, 1, 6, { fase: 0.08 }); const e = dir > 0 ? b - 0.36 : a + 0.22, f = h.nr % 2 ? 0 : 0.2; leuchte(N, -2.7, 2.7, e, e + 0.14, -0.17, -0.08, f); for (const g of [-1, 1]) leuchte(N, g * 3.04 - 0.05, g * 3.04 + 0.05, e, e + 0.14, 0.2, d - 0.2, f); },
      fest(N, h) { const d = h.s1 - h.s0; quader(N, -16, 16, 25.8, 28.4, 0.2, d - 0.2, 2, 6.5, { fase: 0.2 }); quader(N, -16, 16, 28.4, 29, -0.3, d + 0.3, 1, 8, { fase: 0.1 }); leuchte(N, -12, -5, 26.9, 27.05, 0.06, 0.2, h.nr % 2 ? 0 : 0.2); leuchte(N, 5, 12, 26.9, 27.05, 0.06, 0.2, h.nr % 2 ? 0 : 0.2); }, oben: 26.2 },
    // Basalt: Bündel von Säulen, oben an einer Felsbrücke
    { teil(N, h, y0, y1, dir) { const d = h.s1 - h.s0, z = (k) => streu(h.nr * 3.9 + k * 2.3 + (dir > 0 ? 0 : 70)); let k = 0; for (let j = 0; j < 4; j += 1) for (let i = -3; i <= 3; i += 1) { const x = i * 0.98 + (j % 2) * 0.49, s = 0.42 + j * (d - 0.84) / 3; k += 1; if (Math.abs(x) > 3.3) continue; const nah = Math.abs(x) < 1.6, l = Math.abs(y1 - y0) - (nah ? stufig(i, j) : 0.3 + 2.6 * z(k) * (Math.abs(x) - 1)); prisma(N, x, s, 0.585, 6, y0, y0 + dir * l, 2, 6, { dreh: Math.PI / 6, du: z(k), aoU: 0.6 }); } },
      fest(N, h) { const d = h.s1 - h.s0; bogen(N, d / 2, -26, 4, 26, 4, 23, 2.8, 0, 10, h.nr, { breit: 1.15 }); }, oben: 28 },
    // Werft: Schottflügel zwischen zwei Führungstürmen
    { teil(N, h, y0, y1, dir) { const d = h.s1 - h.s0, a = Math.min(y0, y1), b = Math.max(y0, y1), l = 1.6; quader(N, -6.1, 6.1, dir > 0 ? a : a + l * 0.7, dir > 0 ? b - l * 0.7 : b, 0.45, d - 0.45, 2, 8.5, { fase: 0.2, dv: (dir > 0 ? b : a) / 8.5, aoU: 0.8 }); quader(N, -6.1, 6.1, dir > 0 ? b - l : a, dir > 0 ? b : a + l, 0.05, d - 0.05, 1, 5, { fase: 0.32, du: h.nr * 0.3 }); },
      fest(N, h) { const d = h.s1 - h.s0; for (const g of [-1, 1]) { quader(N, g * 7.6 - 1.7, g * 7.6 + 1.7, -1, 27.5, -0.5, d + 0.5, 0, 9, { fase: 0.35, du: h.nr * 0.27 + g }); quader(N, g * 6.6 - 0.75, g * 6.6 + 0.75, 24.4, 26.6, -0.8, d + 0.8, 2, 8.5, { fase: 0.2 }); leuchte(N, g * 7.6 - 0.14, g * 7.6 + 0.14, 3, 22, -0.56, -0.5, 0.6); } quader(N, -9.8, 9.8, 26.6, 29.2, -0.3, d + 0.3, 0, 9, { fase: 0.35 }); }, oben: 27 },
  ];
  // Säulen Kante an Kante: Keine endet genau so hoch wie ihre Nachbarin
  const stufig = (i, j) => 0.022 * ((i + 2 * j) & 3);
  // Lange Lücken («Schacht»): zwei Baukörper übereinander, je Welt in ihrem Stoff
  function schachtTeil(N, h, y0, y1, dir) {
    const w = h.w, l = h.s1 - h.s0, a = Math.min(y0, y1), b = Math.max(y0, y1), M = LAND[w].mass;
    if (w === 3) { quader(N, -7.2, 7.2, dir > 0 ? a : a + 1.4, dir > 0 ? b - 1.4 : b, 0.3, l - 0.3, 0, M[0] * 0.8, { fase: 0.1, du: h.nr * 0.3, dv: h.nr * 0.2 }); quader(N, -7.6, 7.6, dir > 0 ? b - 1.4 : a, dir > 0 ? b : a + 1.4, 0, l, 2, M[2], { fase: 0.2 }); for (const g of [-1, 1]) leuchte(N, g * 7.62 - 0.05, g * 7.62 + 0.05, (dir > 0 ? b - 0.8 : a + 0.7), (dir > 0 ? b - 0.65 : a + 0.85), 0.4, l - 0.4, dir > 0 ? 0.2 : 0); }
    else if (w === 5) { quader(N, -6.8, 6.8, dir > 0 ? a : a + 1.2, dir > 0 ? b - 1.2 : b, 0.4, l - 0.4, 0, M[0], { fase: 0.3, du: h.nr * 0.3 }); const n = Math.max(1, Math.round(l / 7)); for (let i = 0; i < n; i += 1) quader(N, -7.2, 7.2, dir > 0 ? b - 1.2 : a, dir > 0 ? b : a + 1.2, l * i / n + 0.05, l * (i + 1) / n - 0.05, 2, M[2], { fase: 0.22, du: i * 0.4 }); }
    else { const n = Math.max(3, Math.round(l / 1.15)); for (let j = 0; j <= n; j += 1) for (let i = -4; i <= 4; i += 1) { const x = i * 1.15 + (j % 2) * 0.57, k = streu(h.nr * 3 + i * 7 + j * 1.3), nah = Math.abs(x) < 1.8; prisma(N, x, 0.6 + j * (l - 1.2) / n, 0.69, 6, dir > 0 ? Math.max(a, b - 9) : Math.min(b, a + 9), dir > 0 ? b - (nah ? stufig(i, j) : 0.2 + 1.8 * k) : a + (nah ? stufig(i, j) : 0.2 + 1.8 * k), 2, 6, { dreh: Math.PI / 6, du: k }); } if (b - a > 9) quader(N, -4.6, 4.6, dir > 0 ? a : a + 8.6, dir > 0 ? b - 8.6 : b, 0.3, l - 0.3, 0, M[0], { fase: 0.4 }); }
  }
  // Balken liegen quer über der Strecke, je Welt in ihrem Stoff. Reicht einer bis
  // zum Boden, ist er eine Mauer, reicht er bis oben, hängt er herab.
  function balkenTeil(N, h, a, b, j) {
    const w = h.w, d = h.s1 - h.s0, M = LAND[w].mass, m = (a + b) / 2, steht = a < 0, haengt = b > 30, hoch = b - a, z = (k) => streu(h.nr * 6.1 + j * 31.7 + k * 2.9), lang = d > 8, sn = lang ? Math.max(3, Math.round(d / 3.4)) : 1;
    if (w === 0) {
      if (natur(h)) bruecke(N, a, b, d, h.nr + j * 40, { moos: 1 });
      else {
        // Behauener Stein mit einem Sims an jeder Kante, an der man vorbeifliegt
        quader(N, -12.4, 12.4, a + (steht ? 0 : 0.3), b - (haengt ? 0 : 0.3), 0.22, d - 0.22, 2, M[2], { fase: 0.16, aoU: steht ? 0.55 : 0.9, du: z(1), dv: z(2) });
        const l = Math.min(0.95, hoch * 0.34); for (let i = -2; i <= 2; i += 1) { const x = i * 5, k = 0.06 * z(i + 9); if (!haengt) quader(N, x - 2.48, x + 2.48, b - l, b, -0.12 + k, d + 0.12 - k, 2, M[2], { fase: 0.2, du: z(i + 3), moos: 0.4 }); if (!steht) quader(N, x - 2.48, x + 2.48, a, a + l, -0.1 + k, d + 0.1 - k, 2, M[2], { fase: 0.2, du: z(i + 5) }); }
        if (steht) quader(N, -13, 13, -2, 0.8, -0.6, d + 0.6, 2, M[2], { fase: 0.3, moos: 0.6 });
      }
    } else if (w === 1) {
      // Der Balken selbst ist ein einziger Kristallstock: hell vor der dunklen Grotte
      const n = lang ? sn : 1; for (let i = -8; i <= 8; i += 1) for (let q = 0; q < n; q += 1) { const x = i * 4.7, k = i === 0 ? 0 : 0.35, v = 0.5 * z(i + 15 + q * 3); quader(N, x - 2.4, x + 2.4 - 0.04 * (i & 1), a + (steht ? 0 : 0.12 + k * z(i + 4 + q)), b - (haengt ? 0 : 0.12 + k * z(i + 24 + q)), 0.2 + (q ? 0 : v), d * (q + 1) / n - 0.2, 2, 6, { fase: 0.45, glut: 0.05, du: z(i + 1 + q), dv: z(2 + i) }); }
      // Kristalle wachsen aus jeder freien Kante und aus der Stirn
      for (const g of [-1, 1]) if (g < 0 ? !steht : !haengt) for (let i = -8; i <= 8; i += 1) for (let q = 0; q < sn; q += 1) { const x = i * 1.3 + (q % 2) * 0.6, r = 0.5 + 0.32 * z(i * 3 + g + q * 7), nah = Math.abs(x) < 2.4, e = g > 0 ? b : a, tief = Math.min(hoch * 0.5, 2.6); prisma(N, x, d * (q + 0.3 + 0.4 * z(i + 30 + g * 9 + q)) / sn, r, 6, e - g * tief, nah ? e : e + g * (1.1 * z(i + 40 + g * 20 + q) - 0.1), 2, 5, { spitze: 0.35, dreh: 0.12 + 0.26 * z(i + 60 + g), glut: 0.09, nx: nah ? 0 : (z(i + 50 + g) - 0.5) * 0.35 }); }
      const u = steht ? Math.max(a, 0.5) : a, o = haengt ? Math.min(b, 26) : b, reihen = Math.max(1, Math.round((o - u) / 4)); for (let q = 0; q < reihen; q += 1) for (let i = -6; i <= 6; i += 1) { const l1 = Math.min((o - u) / reihen, 4), y0 = misch(u, o, (q + 0.5) / reihen) + (z(i + 70 + q * 3) - 0.5) * l1 * 0.3, auf = z(i + 90 + q * 23) < 0.5 ? 1 : -1, l = l1 * (0.18 + 0.2 * z(i + 100 + q * 19)), r = 0.3 + 0.34 * z(i + 110 + q * 5), x = i * 1.9 + (z(i + 80 + q * 13) - 0.5) * 1.4; prisma(N, x, 0.5, r, 6, y0 - auf * l * 0.35, y0 + auf * l, 2, 5, { spitze: r * 1.7, ns: -0.5 - 0.5 * z(i + 120 + q), nx: (z(i + 130 + q) - 0.5) * 0.9, glut: 0.14 }); }
    } else if (w === 2) {
      const n = Math.max(1, Math.round(hoch / 3.3)); for (let q = 0; q < n; q += 1) for (let i = 0; i < 11; i += 1) { const x = -25.8 + i * 4.7 + (q % 2) * 2.35, mitte = x < 1.4 && x + 4.6 > -1.4, k = z(i + q * 17), u = misch(a, b, q / n), o = misch(a, b, (q + 1) / n); quader(N, x, x + 4.62, u + (q || mitte ? 0 : 0.35 * k), o - (q < n - 1 ? 0 : haengt ? 0 : 0.14 + 0.28 * z(i + 9 + q)), 0.3 * z(i + 3 + q * 7), d - 0.3 * z(i + 5 + q * 11), 2, 7, { fase: 0.36, du: k, dv: z(i + q) }); }
      // Schnee liegt obenauf und deckt das Eis ganz zu, unten hängen Zapfen neben der Bahn
      if (!haengt) for (let i = -2; i <= 2; i += 1) quader(N, i * 9.4 - 4.7, i * 9.4 + 4.7, b - 0.5, b + (i ? 0.16 * z(i + 40) : 0), -0.14 - 0.1 * z(i + 44), d + 0.14, 1, 11, { fase: 0.2, du: z(i + 48) });
      if (!steht) for (let i = 0; i < 16; i += 1) { const x = (i % 2 ? 1 : -1) * (2.6 + 0.75 * i * 0.9 + z(i) * 0.5), l = 0.5 + 1.1 * z(i + 60); prisma(N, x, 0.4 + 0.5 * z(i + 70), 0.26, 6, a + 0.5, a - l, 2, 5, { spitze: l * 0.9 }); }
    } else if (w === 3) {
      // Eine Brücke zwischen den Häusern, mit Fenstern; ist sie dünn, ein Stahlträger
      const dick = hoch > 3.4, l = Math.min(0.62, hoch * 0.3); quader(N, -17, 17, a + (steht ? 0 : l * 0.9), b - (haengt ? 0 : l * 0.9), 0.25, d - 0.25, 1, M[1] * 0.75, { fase: 0.12, du: z(1), dv: z(2) }); if (dick) { const u = steht ? 0.6 : a + l + 0.5, o = haengt ? 27 : b - l - 0.5, n = Math.max(1, Math.round((o - u) / 3.1)); for (let q = 0; q < n; q += 1) for (let i = -3; i <= 2; i += 1) { const y = misch(u, o, (q + 0.5) / n), hh = Math.min(1.05, (o - u) / n * 0.36), x = i * 6.4 + 3.2; quader(N, Math.max(-16.8, x - 2.7), Math.min(16.8, x + 2.7), y - hh, y + hh, 0.12, 0.5, 0, M[0] * 0.8, { fase: 0.05, du: z(i + q * 7), dv: z(q + 3) }); } }
      for (const g of [-1, 1]) if (g < 0 ? !steht : !haengt) { const u = g > 0 ? b - l : a; quader(N, -17.2, 17.2, u, u + l, 0, d, 2, M[2], { fase: 0.12, du: z(4 + g) }); const f = (h.nr + j) % 2 ? 0 : 0.2, y = g > 0 ? b - l - 0.13 : a + l + 0.02; leuchte(N, -15, 15, y, y + 0.12, 0.08, 0.2, f); }
      if (dick) for (let i = -2; i <= 2; i += 1) quader(N, i * 6.4 - 0.32, i * 6.4 + 0.32, a + (steht ? 0 : 0.05), b - (haengt ? 0 : 0.05), 0.04, d - 0.04, 1, 6, { fase: 0.1 });
    } else if (w === 4) {
      quader(N, -20, 20, a + (steht ? 0 : 0.1), b - (haengt ? 0 : 0.1), 0.4, d - 0.4, 0, 8, { fase: 0.4 });
      for (let i = 0; i < 25; i += 1) for (let g = 0; g <= (lang ? sn : 1); g += 1) { const x = -13 + i * 1.08 + (g % 2 && lang ? 0.54 : 0), nah = Math.abs(x) < 1.6, k = 0.45 * z(i + g * 30), kurz = nah ? stufig(i, g) : Math.abs(k - 0.1) < 0.03 ? 0.14 : k, u = g === 0 ? a : Math.max(a, b - 2.5), y = 0.5 + g * (d - 1) / (lang ? sn : 1); if (haengt) prisma(N, x, y, 0.62, 6, b, a + kurz, 2, 6, { dreh: 0, du: z(i) }); else prisma(N, x, y, 0.62, 6, lang ? u : a, b - kurz, 2, 6, { dreh: 0, du: z(i) }); }
    } else {
      quader(N, -15, 15, a + (steht ? 0 : 0.3), b - (haengt ? 0 : 0.3), 0.4, d - 0.4, 0, 9, { fase: 0.3, du: z(1), dv: z(2) });
      const l = Math.min(1.3, hoch * 0.42); if (hoch > 3) for (const g of [-1, 1]) { if (g < 0 ? !steht : !haengt) for (let q = 0; q < sn; q += 1) for (let i = -2; i <= 2; i += 1) quader(N, i * 5.9 - 2.8, i * 5.9 + 2.8, g > 0 ? b - l : a, g > 0 ? b : a + l, d * q / sn, d * (q + 1) / sn - (lang ? 0.08 : 0), 2, 8.5, { fase: 0.28, du: z(i + 5 + q) }); }
      else for (let i = -2; i <= 2; i += 1) quader(N, i * 5.9 - 2.4, i * 5.9 + 2.4, a, b, 0, d, 2, 8.5, { fase: 0.3, du: z(i + 5) });
      for (const g of [-1, 1]) leuchte(N, g * 9.6 - 1, g * 9.6 + 1, m - 0.08, m + 0.08, 0.3, 0.42, 0.4);
    }
  }
  // Jede dritte Mauer im Dschungel ist gewachsen, die andern sind gebaut
  const natur = (h) => h.w === 0 && (h.n > 1 ? h.nr % 2 : h.nr % 3 === 1);
  // Eine Felsbrücke: in der Mitte gerade, wo man fliegt, nach aussen wird sie dicker
  function bruecke(N, a, b, d, nr, o) {
    const R = [], n = 34, k = 14, st = a < 0, ha = b > 30; for (let i = 0; i <= n; i += 1) {
      const x = -24 + 48 * i / n, u = Math.max(0, Math.abs(x) - 2.4), y0 = st ? a : a - 0.016 * u * u - 0.9 * rau(x * 0.6 + nr * 3.1) * Math.min(1, u / 2), y1 = ha ? b : b + 0.004 * u * u + 0.7 * rau(x * 0.7 + nr * 5.3) * Math.min(1, u / 2), r = [];
      for (let c = 0; c <= k; c += 1) { const w = c / k * TAU, co = Math.cos(w), si = Math.sin(w), e = 1 - 0.1 * Math.abs(rau3(x * 0.5 + si * 2, co * 1.3 + nr)), q = 0.5 + 0.7 * Math.abs(rau3(x * 0.35 + nr, co * 2 + si * 2.7)) * Math.min(1, u / 3), zs = Math.sign(co) * Math.sqrt(Math.abs(co)), zy = Math.sign(si) * Math.sqrt(Math.abs(si)); r.push([x, (y0 + y1) / 2 + zy * (y1 - y0) / 2 * (Math.abs(zy) > 0.8 ? 1 - 0.02 * (1 - e) : e), d / 2 + zs * (d / 2 + (zs < 0 ? q * 0.5 : 0)) * e, si > 0.4 ? 1 : 0.72, si > 0.6 ? o.moos : 0]); } R.push(r);
    }
    const ab = N.n; band(N, R, 0, 7, -1, 0); umStoff(N, ab, R, 8, nr);
  }
  // Woran Balken hängen, die nicht bis in die Wände reichen, und woran sie gleiten
  const pfeilerHoch = (h) => Math.max(...[h.b, h.n > 1 ? h.d : 0].map((y) => (y > 30 ? 25 : y)));
  function balkenHalt(N, h) {
    const d = h.s1 - h.s0, l = Math.min(d, 4), oben = pfeilerHoch(h);
    if (h.w === 0 && !natur(h)) for (const g of [-1, 1]) { quader(N, g * 11.6 - 1.35, g * 11.6 + 1.35, -2, oben + 1.4, -0.45, l + 0.45, 2, 5.2, { fase: 0.22, aoU: 0.6, du: g + h.nr * 0.3 }); quader(N, g * 11.6 - 1.75, g * 11.6 + 1.75, oben + 1.2, oben + 2.3, -0.8, l + 0.8, 2, 5.2, { fase: 0.25, moos: 0.6 }); quader(N, g * 11.6 - 1.8, g * 11.6 + 1.8, -2, 1.6, -0.9, l + 0.9, 2, 5.2, { fase: 0.25, moos: 0.6 }); }
    else if (h.w === 3 && h.hub) for (const g of [-1, 1]) { quader(N, g * 15.4 - 0.8, g * 15.4 + 0.8, -2, 29, -0.7, -0.05, 2, 6.5, { fase: 0.12 }); leuchte(N, g * 14.5 - 0.06, g * 14.5 + 0.06, 2, 27, -0.6, -0.5, 0.6); }
    else if (h.w === 5) for (const g of [-1, 1]) { quader(N, g * 15.6 - 1.6, g * 15.6 + 1.6, -1, 28, -0.5, l + 0.5, 0, 9, { fase: 0.35, du: h.nr * 0.27 + g }); leuchte(N, g * 14.8 - 0.12, g * 14.8 + 0.12, 3, 25, -0.58, -0.5, h.hub ? 0.4 : 0.6); }
  }
  // Farn und Blüten auf dem Sims, Lianen vor der Stirn – alles neben der Bahn
  function balkenBilder(h, dazu) {
    if (h.w !== 0) return; for (const [a, b] of [[h.a, h.b], [h.c, h.d]].slice(0, h.n)) {
      const z = (k) => streu(h.nr * 4.3 + b + k * 2.1); if (b < 24) for (let i = 0; i < 5; i += 1) { const g = i % 2 ? 1 : -1, x = g * (3.6 + 1.9 * i * 0.9 + z(i)); dazu([3, 4, 3, 8, 3][i], x, b - 0.15, h.s0 + 0.5 + z(i + 5), 1.7 + 1.5 * z(i + 9), 0, 0); }
      const o = Math.min(b, 26), l = o - Math.max(a, 0); for (let i = 0; i < 6; i += 1) { const g = i % 2 ? 1 : -1, hh = Math.min(l * 0.82, 2 + 2.6 * z(i + 20)), x = g * (2.9 + 1.55 * i + z(i + 25)); dazu(6, x, o - 0.02, h.s0 - 0.62 - 0.07 * i, hh, 1, 0); }
    }
  }
  // Wo ein Balken gezeichnet anfängt und aufhört: Steht er oder hängt er, geht er weiter
  const balkenVon = (h, a) => (a < 0 ? -2.5 - Math.abs(h.hub) : a), balkenBis = (h, b) => (b > 24 ? 30.5 + Math.abs(h.hub) : b);
  function torNetz(h) {
    const N = new Netz(), T = TOR[h.w], r = {}, zus = h.weit ? h.weit + 1 : 0; let ab = 0; const zu = (n) => { r[n] = [ab, N.i.length - ab]; ab = N.i.length; };
    if (h.n) { balkenTeil(N, h, balkenVon(h, h.a), balkenBis(h, h.b), 0); zu("unten"); if (h.n > 1) balkenTeil(N, h, balkenVon(h, h.c), balkenBis(h, h.d), 1); zu("oben"); balkenHalt(N, h); zu("fest"); }
    else if (h.art === "schacht") { schachtTeil(N, h, -1.5, h.lo, 1); zu("unten"); schachtTeil(N, h, Math.max(27, h.hi + 4), h.hi, -1); zu("oben"); zu("fest"); }
    else { T.teil(N, h, -2 - zus, h.lo, 1); zu("unten"); T.teil(N, h, T.oben + zus, h.hi, -1); zu("oben"); T.fest(N, h); zu("fest"); }
    return { N, r };
  }
  function baueTor(h) { const { N, r } = torNetz(h), a = netzAufKarte(N); a.r = r; a.h = h; return a; }
  // Für die Prüfung: Wo schneidet, was gezeichnet wird, die Ebene x? Je Teil
  // die Höhe und die Strecke von und bis
  function kanten(h, x) {
    const { N, r } = torNetz(h), aus = {};
    for (const [n, [ab, zahl]] of Object.entries(r)) {
      const e = [99, -99, 99, -99]; let z = 0;
      for (let i = ab; i < ab + zahl; i += 3) for (let j = 0; j < 3; j += 1) { const a = N.i[i + j] * 5, b = N.i[i + (j + 1) % 3] * 5, u = N.f[a] - x, v = N.f[b] - x; if (u * v > 0 || u === v) continue; const t = u / (u - v), y = misch(N.f[a + 1], N.f[b + 1], t), s = misch(N.f[a + 2], N.f[b + 2], t); z += 1; e[0] = Math.min(e[0], y); e[1] = Math.max(e[1], y); e[2] = Math.min(e[2], s); e[3] = Math.max(e[3], s); }
      if (z) aus[n] = e;
    }
    return aus;
  }

  // ---------------------------------------------------------------------------
  // Stücke der Strecke: bauen, bereithalten, wegwerfen
  // ---------------------------------------------------------------------------
  const STUECK = 40, SICHT = 400;
  const neuesLand = (W) => ({ W, bahn: neueBahn(W), stuecke: new Map(), plan: [], bisA: 0, tore: new Map(), gaeste: [], fertig: false, zahl: 0 });
  let LANDK = neuesLand(null);
  // Vor dem Start gibt es zwei Strecken: die, auf der das Spiel sich vorführt,
  // und die, auf der es losgeht; die zweite wird schon gebaut.
  const landWaehlen = (L) => { LANDK = L; BAHN = L.bahn; };
  function landWeg(L) { if (B.gl) { for (const s of L.stuecke.values()) stueckWeg(s); for (const t of L.tore.values()) netzWeg(t); } L.stuecke.clear(); L.tore.clear(); L.plan = []; L.bisA = 0; L.gaeste = []; L.zahl = 0; L.fertig = false; }
  function stueckWeg(s) { const gl = B.gl; netzWeg(s.netz); netzWeg(s.boden); netzWeg(s.fall); if (s.bilder) { gl.deleteVertexArray(s.bilder.vao); gl.deleteBuffer(s.bilder.vb); } }
  // Der Plan: jede Welt in gleich lange Stücke, die Röhre für sich
  function planen(bis) {
    const W = LANDK.W; while (LANDK.bisA < W.A.length && W.A[LANDK.bisA].s0 < bis) {
      const A = W.A[LANDK.bisA], teile = [[A.s0, A.r0, true], [A.r0, A.s1, false]]; if (!LANDK.bisA) teile.unshift([-80, 0, true]);
      for (const [a, b, offen] of teile) { const n = Math.max(1, Math.round((b - a) / STUECK)); for (let i = 0; i < n; i += 1) LANDK.plan.push({ nr: (LANDK.zahl += 1) + 2, A, w: A.w, s0: a + (b - a) * i / n, s1: a + (b - a) * (i + 1) / n, offen, R: W.R[LANDK.bisA], mund: offen && i === n - 1 && b === A.r0 }); }
      gaesteFuer(A); LANDK.bisA += 1;
    }
  }
  function baueStueck(P) {
    const St = { nr: P.nr, w: P.w, A: P.A, s0: P.s0, s1: P.s1, lang: P.s1 - P.s0, offen: P.offen, N: new Netz(), Bo: new Netz(), Fa: new Netz(), B: [], lampen: [], gischt: [], flammen: [] };
    if (P.offen) { GELAENDE[P.w](St); if (P.mund) baueMund(St, P.R); } else baueRohr(St, P.R, P.s0, P.s1);
    if (P.offen) for (const h of LANDK.W.H) if (h.s0 >= P.s0 && h.s0 < P.s1) { const dazu = (i, x, y, s, g, art, li) => bildDazu(St, i, x, y, s, g, art, li); if (h.n) balkenBilder(h, dazu); else if (h.art === "tor") TOR[P.w].bilder?.(St, h, dazu); }
    const r = { nr: P.nr, w: P.w, A: P.A, s0: P.s0, s1: P.s1, offen: P.offen, lampen: St.lampen, gischt: St.gischt, flammen: St.flammen, netz: netzAufKarte(St.N), boden: St.Bo.n ? netzAufKarte(St.Bo) : null, fall: St.Fa.n ? netzAufKarte(St.Fa) : null, bilder: null };
    if (St.B.length) r.bilder = bilderAufKarte(new Float32Array(St.B)); return r;
  }
  function bilderAufKarte(d, alt = null) {
    const gl = B.gl, a = alt || { vao: gl.createVertexArray(), vb: gl.createBuffer() }; gl.bindVertexArray(a.vao); gl.bindBuffer(gl.ARRAY_BUFFER, a.vb); gl.bufferData(gl.ARRAY_BUFFER, d, alt ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (let i = 0; i < 3; i += 1) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); a.n = d.length / 12; return a;
  }
  // Baut, was in Sicht kommt, höchstens so viele Stücke, wie zeit erlaubt
  function landTakt(s, mal = 1) {
    const W = LANDK.W; if (!W || !B.gl || B.weg) return true; const alles = mal > 4; kern.nachlegen(W, s + SICHT + 60); planen(s + SICHT); let fertig = true;
    for (const P of LANDK.plan) { if (P.s0 > s + SICHT) break; if (P.s1 < s - 14 || LANDK.stuecke.has(P.nr)) continue; if (mal <= 0) { fertig = false; break; } LANDK.stuecke.set(P.nr, baueStueck(P)); mal -= 1; }
    for (const [nr, st] of LANDK.stuecke) if (st.s1 < s - 16) { stueckWeg(st); LANDK.stuecke.delete(nr); }
    while (LANDK.plan.length && LANDK.plan[0].s1 < s - 60) LANDK.plan.shift();
    let n = alles ? 60 : 1; for (const h of W.H) { if (h.s1 < s - 14) { const t = LANDK.tore.get(h.nr); if (t) { netzWeg(t); LANDK.tore.delete(h.nr); } continue; } if (h.s0 > s + SICHT - 60) break; if (LANDK.tore.has(h.nr)) continue; if (n <= 0) { fertig = false; break; } LANDK.tore.set(h.nr, baueTor(h)); n -= 1; }
    LANDK.fertig = fertig; return fertig;
  }

  // ---------------------------------------------------------------------------
  // Gäste am Streckenrand
  // ---------------------------------------------------------------------------
  // Nur fürs Auge: Sie stehen oder fliegen neben der Strecke, nie im Weg.
  // bogen: g = Gästebogen, w = Bogen der Welt; ort(t, s) gibt x, y, s
  function gaesteFuer(A) {
    const L = LANDK.gaeste, w = A.w, l = A.r0 - A.s0, z = (k) => streu(A.nr * 17.3 + k * 5.9 + BAHN.saat), da = (o) => { const n = { w, nr: A.nr, saat: z(L.length), licht: 0, art: 2, ...o }; if (n.art > 3 && w < 3) { const q = n.ort(0, 60); if (q[1] < 2) n.platz = q[0]; } L.push(n); };
    const g = z(1) < 0.5 ? -1 : 1;
    // Es gibt nur, was in die Welt gehört
    if (w === 0) {
      da({ bogen: "g", bild: 0, h: 15, s: A.s0 + l * (0.34 + 0.1 * z(2)), art: 4, ort: (t) => [-g * 13.2, -0.9 + Math.sin(t * 0.8) * 0.12, 0] });
      da({ bogen: "g", bild: 7, h: 7.4, s: A.s0 + l * (0.6 + 0.08 * z(3)), art: 4, ort: () => [g * 10.8, 0.1, 0], spiegel: g > 0 });
      da({ bogen: "g", bild: 8, h: 8.4, s: A.s0 + l * (0.82 + 0.08 * z(4)), art: 4, ort: () => [-g * 11.4, 0.1, 0], spiegel: g > 0 });
      for (let i = 0; i < 2; i += 1) da({ bogen: "g", bild: 6, h: 6.5, s: A.s0 + l * (0.5 + 0.28 * i), ort: (t, d) => { const u = klemm(1.25 - d / 130, 0, 2); return [(i ? -1 : 1) * (38 - 58 * u), 30 - 3 * u + Math.sin(t * 0.9 + i) * 0.8, 22]; }, spiegel: !i });
      for (let k = 0; k < 2; k += 1) for (let i = 0; i < 7; i += 1) da({ bogen: "g", bild: 1, flug: 2, h: 1.9, s: A.s0 + l * (0.12 + 0.42 * k + 0.1 * z(5 + k)), ort: (t, d) => { const u = klemm(1.2 - d / 95, 0, 2.2), q = k ? -1 : 1; return [q * (24 - 46 * u) + (i % 3) * 2.4, 13 + 6 * u + (i % 2) * 2.2 + Math.sin(t * 2 + i) * 0.5, (i - 3) * 2.6]; }, spiegel: k > 0 });
      // Tukane sitzen auf den Pfeilern der Tempel
      let n = 0; for (const h of LANDK.W.H) if (h.s0 > A.s0 && h.s0 < A.r0 && h.n && !natur(h) && (n += 1) % 2) { const q = z(n + 40) < 0.5 ? -1 : 1, y = pfeilerHoch(h) + 1.95; da({ bogen: "g", bild: 10, h: 2.7, s: h.s0 + 1, art: 5, ort: () => [q * 11.4, y, 0], spiegel: q < 0 }); }
    } else if (w === 1) {
      for (let k = 0; k < 9; k += 1) da({ bogen: "g", bild: 3, falter: 1, h: 1.2 + 0.9 * z(k + 5), s: A.s0 + l * (0.12 + 0.09 * k + 0.05 * z(k)), licht: 0.4, ort: (t) => [(k % 2 ? 1 : -1) * (6.4 + 4 * z(k + 20)) + Math.sin(t * 1.3 + k * 2) * 0.9, 6 + 12 * z(k + 30) + Math.sin(t * 1.9 + k) * 1.1, Math.sin(t * 0.8 + k) * 1.5] });
      for (let k = 0; k < 2; k += 1) for (let i = 0; i < 8; i += 1) da({ bogen: "g", bild: 4, falter: 2, h: 1.15 + 0.4 * z(i + 50), s: A.s0 + l * (0.24 + 0.4 * k + 0.1 * z(8 + k)), licht: 0.55, ort: (t, d) => { const u = klemm(1.25 - d / 90, 0, 2.2), q = k ? -1 : 1; return [q * (21 - 40 * u) + (i % 4) * 2.1 + Math.sin(t * 3 + i * 2) * 0.6, 20 - 3 * u + (i % 3) * 1.9 + Math.sin(t * 4.1 + i) * 0.6, (i - 4) * 2.4]; }, spiegel: k > 0 });
    } else if (w === 2) {
      da({ bogen: "g", bild: 5, h: 8.6, s: A.s0 + l * (0.42 + 0.1 * z(2)), art: 4, licht: 0.1, ort: () => [g * 12.6, 0.1, 0], spiegel: g > 0 }); da({ bogen: "g", bild: 5, h: 5, s: A.s0 + l * (0.44 + 0.1 * z(2)), art: 4, licht: 0.1, ort: () => [g * 10.6, 0.1, 0], spiegel: g > 0 });
      da({ bogen: "g", bild: 9, h: 2.4, s: A.s0 + l * (0.3 + 0.06 * z(6)), art: 5, licht: 0.1, ort: () => [-g * 8, 0.1, 0], spiegel: g > 0 }); da({ bogen: "g", bild: 9, h: 2.2, s: A.s0 + l * (0.88 + 0.05 * z(7)), art: 5, licht: 0.1, ort: () => [-g * 8.6, 0.1, 0], spiegel: g > 0 });
      da({ bogen: "w", bild: 7, h: 3.8, s: A.s0 + l * (0.66 + 0.08 * z(4)), art: 4, ort: () => [-g * 10.6, 0.2, 0] }); da({ bogen: "w", bild: 8, h: 4.2, s: A.s0 + l * (0.8 + 0.06 * z(5)), art: 4, ort: () => [g * 11.6, 0.4, 0] });
    } else if (w === 3) {
      da({ bogen: "w", bild: 6, h: 11, s: A.s0 + l * 0.35, art: 2, licht: 0.9, ort: (t, d) => [g * (22 - 0.05 * d), 33 + Math.sin(t * 0.5), 60 - 0.35 * (150 - d)] });
      for (let k = 0; k < 5; k += 1) da({ bogen: "w", bild: 5, h: 1.5, s: A.s0 + l * (0.1 + 0.18 * k), art: 2, licht: 0.5, ort: (t) => [(k % 2 ? 1 : -1) * (6.6 + 2 * z(k)), 12 + 9 * z(k + 7) + Math.sin(t * 2.2 + k) * 0.5, Math.sin(t * 0.6 + k) * 4] });
    } else if (w === 4) {
      da({ bogen: "w", bild: 8, h: 13, s: A.s0 + l * (0.3 + 0.1 * z(2)), art: 3, licht: 0.4, ort: (t, d) => [g * (7 + 0.09 * d) + Math.sin(t * 0.9) * 2, 26 - 0.02 * d + Math.sin(t * 1.4) * 1.5, -0.4 * (120 - d)] });
      da({ bogen: "w", bild: 6, h: 7.5, s: A.s0 + l * (0.52 + 0.08 * z(3)), art: 4, licht: 0.35, ort: () => [-g * 12.6, 0.9, 0] }); da({ bogen: "w", bild: 7, h: 9, s: A.s0 + l * (0.78 + 0.06 * z(4)), art: 4, licht: 0.35, ort: () => [g * 13.4, 0.9, 0] });
    } else {
      da({ bogen: "w", bild: 6, h: 3.4, s: A.s0 + l * (0.14 + 0.08 * z(3)), art: 5, licht: 0.15, ort: (t) => [-g * 8.6, 13 + Math.sin(t * 0.7) * 1.2, 0] });
      da({ bogen: "w", bild: 1, h: 7, s: A.s0 + l * 0.55, art: 2, licht: 0.1, ort: (t, d) => [g * (46 - 0.42 * (170 - d)), 31 + 0.03 * d, 30] }); for (let k = 0; k < 3; k += 1) da({ bogen: "w", bild: 5, h: 3.4, s: A.s0 + l * (0.22 + 0.27 * k), art: 5, licht: 0.3, ort: (t) => [(k % 2 ? -1 : 1) * (9.6 + z(k)), 9 + 8 * z(k + 4) + Math.sin(t * 0.5 + k), 0] });
    }
  }

  // ---------------------------------------------------------------------------
  // Die Rakete
  // ---------------------------------------------------------------------------
  // Nase bei z = 1.3, Heck bei -1.05, Halbmesser 0.42 – genau so rechnen die
  // Regeln. Teile: 1 Rumpf, 2 Flossen (kippen), 3 Düse (schwenkt).
  const RAK = { vao: null, n: 0, stueck: [] };
  const RF = { creme: [0.95, 0.92, 0.85], rot: [0.94, 0.21, 0.08], petrol: [0.05, 0.50, 0.53], chrom: [0.86, 0.87, 0.90], dunkel: [0.16, 0.16, 0.18], glas: [0.10, 0.34, 0.42], gold: [0.95, 0.70, 0.32], weiss: [1, 1, 1], glut: [1, 0.55, 0.22] };
  function raketeBauen() {
    const V = [], I = []; let n = 0; const st = []; let i0 = 0;
    const p = (x, y, z, a, b, c, f, me, ra, li, teil, dreh = 0) => { V.push(x, y, z, a, b, c, f[0], f[1], f[2], dreh, me, ra, li, teil); return n++; };
    const zu = (name, m) => { st.push({ name, ab: i0, n: I.length - i0, m }); i0 = I.length; };
    // Drehkörper aus [z, r, Farbe, Metall, Rauheit, Leuchten]; gleiche z machen eine Kante
    const dreh = (l, teil, mx = 0, my = 0, k = 40) => {
      for (let i = 0; i < l.length - 1; i += 1) { const a = l[i], b = l[i + 1]; if (a[0] === b[0] && a[1] === b[1]) continue; const nor = (j) => { const u = l[Math.max(0, j - 1)], w = l[Math.min(l.length - 1, j + 1)], q = l[j]; let dz = 0, dr = 0; for (const [x, y] of [[u, q], [q, w]]) { const z = y[0] - x[0], r = y[1] - x[1], e = Math.hypot(z, r); if (e < 1e-6) continue; const s0z = b[0] - a[0], s0r = b[1] - a[1], e0 = Math.hypot(s0z, s0r); if ((z * s0z + r * s0r) / e / e0 > 0.72) { dz += z / e; dr += r / e; } } return [dr, -dz]; };
        const na = nor(i), nb = nor(i + 1); let va = -1, vb = -1; for (let j = 0; j <= k; j += 1) { const w = j / k * TAU, c = Math.cos(w), s = Math.sin(w), f = b[2] || a[2], q = [b[3] ?? 0, b[4] ?? 0.35, b[5] ?? 0], sg = -1; const u = p(mx + c * a[1], my + s * a[1], a[0], c * na[1] * sg * -1, s * na[1] * sg * -1, na[0] * -1 * -1, f, ...q, teil), v = p(mx + c * b[1], my + s * b[1], b[0], c * nb[1] * sg * -1, s * nb[1] * sg * -1, nb[0], f, ...q, teil); if (j) I.push(va, vb, v, va, v, u); va = u; vb = v; } }
    };
    const { creme, rot, petrol, chrom, dunkel, glas, gold, glut } = RF;
    // Von vorn nach hinten: z fällt, die Richtung zeigt nach aussen
    dreh([[1.42, 0.0, chrom, 1, 0.2], [1.40, 0.018, chrom, 1, 0.2], [1.27, 0.022, chrom, 1, 0.2], [1.27, 0.05, rot, 0, 0.22], [1.2, 0.125, rot, 0, 0.22], [1.08, 0.198, rot, 0, 0.22], [0.92, 0.268, rot, 0, 0.22], [0.76, 0.32, rot, 0, 0.22]], 1); zu("nase", [0, 0, 1]);
    dreh([[0.76, 0.327, chrom, 1, 0.18], [0.72, 0.338, chrom, 1, 0.18], [0.72, 0.33, creme, 0, 0.28], [0.55, 0.366, creme, 0, 0.28], [0.35, 0.394, creme, 0, 0.28], [0.12, 0.413, creme, 0, 0.28], [-0.12, 0.42, creme, 0, 0.28], [-0.28, 0.418, creme, 0, 0.28], [-0.28, 0.424, petrol, 0, 0.25], [-0.44, 0.416, petrol, 0, 0.25], [-0.44, 0.41, creme, 0, 0.28], [-0.49, 0.407, creme, 0, 0.28], [-0.49, 0.413, petrol, 0, 0.25], [-0.53, 0.41, petrol, 0, 0.25], [-0.53, 0.404, creme, 0, 0.28], [-0.72, 0.386, creme, 0, 0.28], [-0.88, 0.366, creme, 0, 0.28], [-0.88, 0.374, chrom, 1, 0.22], [-1.0, 0.35, chrom, 1, 0.22], [-1.05, 0.33, chrom, 1, 0.25], [-1.05, 0.27, dunkel, 0.6, 0.6], [-0.99, 0.23, dunkel, 0.6, 0.7], [-0.99, 0.0, dunkel, 0.6, 0.7]], 1);
    // Kanzel oben, Bullaugen an den Seiten
    { const z0 = 0.34, y0 = 0.345; for (let i = 0; i < 9; i += 1) for (let j = 0; j < 20; j += 1) { const e = (a, b) => { const u = a / 9 * Math.PI / 2, w = b / 20 * TAU, x = Math.cos(w) * Math.cos(u), z = Math.sin(w) * Math.cos(u), y = Math.sin(u); return p(x * 0.2, y0 + y * 0.17, z0 + z * 0.33, x / 0.2, y / 0.17, z / 0.33, glas, 0.1, 0.03, 0.12, 1); }; const a = e(i, j), b = e(i, j + 1), c = e(i + 1, j + 1), d = e(i + 1, j); I.push(a, b, c, a, c, d); } for (let j = 0; j < 24; j += 1) { const e = (b, r, y) => { const w = b / 24 * TAU; return p(Math.cos(w) * 0.2 * r, y0 + y, z0 + Math.sin(w) * 0.33 * r, Math.cos(w), 0.8, Math.sin(w), chrom, 1, 0.2, 0, 1); }; const a = e(j, 1.16, 0.015), b = e(j + 1, 1.16, 0.015), c = e(j + 1, 0.98, 0.05), d = e(j, 0.98, 0.05); I.push(a, b, c, a, c, d); } }
    for (const g of [-1, 1]) for (const z of [0.42, 0.12]) for (const [r, f, me, ra, li, x] of [[0.098, chrom, 1, 0.2, 0, 0.005], [0.066, glas, 0.1, 0.05, 1.6, 0.012]]) { const w0 = 0.12, m = p(g * (Math.cos(w0) * (z > 0.3 ? 0.386 : 0.413) + x), Math.sin(w0) * 0.4, z, g, 0.12, 0, f, me, ra, li, 1); let vor = -1; for (let j = 0; j <= 18; j += 1) { const w = j / 18 * TAU, y = Math.sin(w0) * 0.4 + Math.sin(w) * r, zz = z + Math.cos(w) * r, R = z > 0.3 ? 0.386 : 0.413, k = p(g * (Math.sqrt(Math.max(0, R * R - y * y)) + x), y, zz, g, y * 1.6, 0, f, me, ra, li, 1); if (vor >= 0) I.push(m, vor, k); vor = k; } }
    zu("rumpf", [0, 0, 0]);
    // Vier Flossen über Kreuz, mit dicker Wurzel und Leuchten an den Spitzen
    for (let k = 0; k < 4; k += 1) {
      const w = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(w), s = Math.sin(w), y0 = s * 0.5, l = [[0.34, -0.22, 0.05], [0.52, -0.52, 0.04], [0.72, -0.86, 0.028], [0.8, -1.12, 0.02], [0.79, -1.3, 0.014], [0.66, -1.24, 0.02], [0.5, -1.06, 0.034], [0.33, -0.98, 0.05]];
      const f2 = () => rot; const seite2 = (g) => { const mitte = p(c * 0.54 - s * 0.045 * g, s * 0.54 + c * 0.045 * g, -0.86, -s * g, c * g, 0, rot, 0, 0.25, 0, 2, y0); const r = l.map((q) => p(c * q[0] - s * q[2] * g, s * q[0] + c * q[2] * g, q[1], -s * g + c * 0.25, c * g + s * 0.25, q[1] > -0.8 ? 0.2 : -0.1, f2(q[0]), 0, 0.25, 0, 2, y0)); for (let j = 0; j < l.length; j += 1) I.push(mitte, r[j], r[(j + 1) % l.length]); }; seite2(1); seite2(-1);
      for (let j = 0; j < l.length; j += 1) { const a = l[j], b = l[(j + 1) % l.length], dr = b[0] - a[0], dz = b[1] - a[1], nr = -dz, nz = dr, sg = j < 4 ? 1 : 1, e = (q, g) => p(c * q[0] - s * q[2] * g, s * q[0] + c * q[2] * g, q[1], c * nr * sg, s * nr * sg, nz * sg, chrom, 0.8, 0.3, 0, 2, y0), A = e(a, 1), Z = e(a, -1), C = e(b, -1), D = e(b, 1); I.push(A, Z, C, A, C, D); }
      { const x = c * 0.8, y = s * 0.8, f = k === 0 || k === 3 ? [0.3, 1, 0.5] : [1, 0.25, 0.2]; for (let j = 0; j < 6; j += 1) { const a0 = j / 6 * TAU, a1 = (j + 1) / 6 * TAU, e = (a, z, r) => p(x + Math.cos(a) * r, y + Math.sin(a) * r, z, Math.cos(a), Math.sin(a), 0, f, 0, 0.4, 5, 2, y0), A = e(a0, -1.10, 0.022), Z = e(a1, -1.10, 0.022), C = e(a1, -1.32, 0.018), D = e(a0, -1.32, 0.018); I.push(A, Z, C, A, C, D); } }
      zu(`flosse${k}`, [c * 0.55, s * 0.55, -0.85]);
    }
    // Düse: aussen Chrom, innen glühend
    dreh([[-0.95, 0.12, chrom, 1, 0.25], [-1.04, 0.135, chrom, 1, 0.25], [-1.04, 0.17, gold, 1, 0.3], [-1.08, 0.17, gold, 1, 0.3], [-1.08, 0.14, chrom, 1, 0.22], [-1.16, 0.185, chrom, 1, 0.22], [-1.26, 0.235, chrom, 1, 0.22], [-1.36, 0.262, chrom, 1, 0.22], [-1.36, 0.24, dunkel, 0.5, 0.5, 0.4], [-1.24, 0.21, glut, 0, 0.8, 1], [-1.12, 0.14, glut, 0, 0.8, 2.6], [-1.08, 0.0, glut, 0, 0.8, 4]], 3); zu("duese", [0, 0, -1.1]);
    const gl = B.gl; RAK.vao = gl.createVertexArray(); gl.bindVertexArray(RAK.vao); const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([i, k, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 56, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW); gl.bindVertexArray(null); RAK.n = I.length; RAK.stueck = st;
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Feuer, Funken, Rauch
  // ---------------------------------------------------------------------------
  const MAXG = 900, GLD = new Float32Array(MAXG * 12); let glZahl = 0, GLB = null;
  function glanzBauen() { GLB = bilderAufKarte(GLD, null); B.gaesteB = [bilderAufKarte(new Float32Array(12)), bilderAufKarte(new Float32Array(12)), bilderAufKarte(new Float32Array(12))]; }
  const ow = { x: 0, y: 0, z: 0, c: 1, s: 0 };
  // Ort (x, h, s) der Strecke, gesehen von der Kamera aus
  function zuWelt(x, h, s, aus = ow) { ortBei(s, aus); const p = psiBei(Math.max(0, s)), c = Math.cos(p), n = Math.sin(p); aus.x += c * x - CAM.x; aus.y += h - CAM.y; aus.z += -n * x - CAM.z; aus.c = c; aus.s = n; return aus; }
  function punkt(x, h, s, g, f, a, art, vx = 0, vh = 0, vs = 0) {
    if (glZahl >= MAXG) return; const w = zuWelt(x, h, s), o = glZahl * 12; glZahl += 1; GLD[o] = w.x; GLD[o + 1] = w.y; GLD[o + 2] = w.z; GLD[o + 3] = g; GLD[o + 4] = f[0]; GLD[o + 5] = f[1]; GLD[o + 6] = f[2]; GLD[o + 7] = a; GLD[o + 8] = w.c * vx + w.s * vs; GLD[o + 9] = vh; GLD[o + 10] = -w.s * vx + w.c * vs; GLD[o + 11] = art;
  }
  const TEILE = []; for (let i = 0; i < 420; i += 1) TEILE.push({ leben: 0 }); let teilNr = 0;
  // art: 0 Glühen, 1 Rauch, 2 Flamme, 3 Ring; g0 → g1 Grösse, zug bremst, last zieht hinunter
  function neuTeil(x, h, s, vx, vh, vs, dauer, g0, g1, f, art = 0, o = {}) { const t = TEILE[teilNr]; teilNr = (teilNr + 1) % TEILE.length; Object.assign(t, { x, h, s, vx, vh, vs, dauer, leben: dauer, g0, g1, f, art, a: 1, zug: 0, last: 0, lang: 0, ab: null }, o); }
  function teileTakt(dt) {
    for (const t of TEILE) { if (t.leben <= 0) continue; t.leben -= dt; const k = Math.exp(-t.zug * dt); t.vx *= k; t.vh = t.vh * k - t.last * dt; t.vs *= k; t.x += t.vx * dt; t.h += t.vh * dt; t.s += t.vs * dt; if (t.h < 0.05 && t.last > 0) { t.h = 0.05; t.vh *= -0.35; t.vx *= 0.6; t.vs *= 0.6; } }
  }
  const fz = [0, 0, 0];
  function teileMalen() {
    for (const t of TEILE) { if (t.leben <= 0) continue; const k = 1 - t.leben / t.dauer, g = misch(t.g0, t.g1, 1 - (1 - k) * (1 - k)), auf = Math.min(1, k * 9), a = t.a * auf * (1 - k) * (t.art === 1 ? 1 : 1 + 0.3 * (1 - k)); fz[0] = t.f[0]; fz[1] = t.f[1]; fz[2] = t.f[2]; if (t.ab) for (let i = 0; i < 3; i += 1) fz[i] = misch(t.f[i], t.ab[i], Math.min(1, k * 1.4)); punkt(t.x, t.h, t.s, g, fz, a, t.art, t.vx * t.lang, t.vh * t.lang, t.vs * t.lang); }
  }

  // ---------------------------------------------------------------------------
  // Ausschnitt und Kamera
  // ---------------------------------------------------------------------------
  const L = { W: 0, H: 0, dpr: 1, hoch: false, fov: 1, schirm: 1 };
  const guete = { stufe: 1, mittel: 1 / 60, zaeh: 0, einfach: false };
  function messen(zwingen = false) {
    if (!feld || !canvas) return; const r = feld.getBoundingClientRect(), W = Math.max(40, r.width), H = Math.max(40, r.height); let dpr = Math.min(window.devicePixelRatio || 1, 3); const grenze = B.handy ? 2.6e6 : 8.4e6; dpr = Math.min(dpr, Math.sqrt(grenze / (W * H)));
    if (!zwingen && W === L.W && H === L.H && dpr === L.dpr) return; const pw = Math.round(W * dpr), ph = Math.round(H * dpr); Object.assign(L, { W, H, dpr, hoch: H > W }); L.fov = L.hoch ? 1.16 : klemm(1.5 - 0.42 * (W / H - 1), 0.88, 1.1); if (canvas.width !== pw) canvas.width = pw; if (canvas.height !== ph) canvas.height = ph;
  }
  function flaechen() {
    const w = Math.max(64, Math.round(canvas.width * guete.stufe)), h = Math.max(64, Math.round(canvas.height * guete.stufe)), Z = B.Z; if (Z && Z.w === w && Z.h === h) return Z;
    if (Z) for (const f of [Z.bild, Z.glatt, Z.spiegel, Z.a, Z.b, Z.c, Z.d]) wegMit(f); const gl = B.gl, mal = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), q = (t) => [Math.max(8, Math.round(w / t)), Math.max(8, Math.round(h / t))], sp = B.handy ? 2.6 : 2;
    B.Z = { w, h, mal, bild: flaeche(w, h, { tiefe: true, mal }), glatt: flaeche(w, h), spiegel: flaeche(...q(sp), { tiefe: true }), a: flaeche(...q(4)), b: flaeche(...q(4)), c: flaeche(...q(14)), d: flaeche(...q(14)) }; return B.Z;
  }
  const CAM = { x: 0, y: 0, z: 0, s: 0, h: 11, hs: 11, vh: 0, gier: 0, nick: 0, roll: 0, neu: true, K: new Float32Array(9), P: new Float32Array(4), bahn: new Float32Array(BAHN_N * 4), basis: 0, ruck: 0, hell: 1 };
  // Wo die Rakete gerade ist; zwischen zwei Rechenschritten wird gemischt
  const RK = { s: 0, h: 11, vy: 0, v: 28, nick: 0, roll: 0, rolle: 0, schub: 0, dehn: 1, weg: 0, ruder: 0, Dr: new Float32Array(9), x: 0, y: 0, z: 0, spur: [], spurN: 0 };
  function spurDazu(s, h) { RK.spur.push(s, h); if (RK.spur.length > 480) RK.spur.splice(0, 160); }
  function spurBei(s, sonst) { const p = RK.spur; for (let i = p.length - 2; i >= 2; i -= 2) if (p[i - 2] <= s) { const a = p[i - 2], b = p[i]; return b > a ? misch(p[i - 1], p[i + 1], klemm((s - a) / (b - a), 0, 1)) : p[i + 1]; } return p.length ? p[1] : sonst; }
  const sz = { lo: 0, hi: 0, a: 0, b: 0, c: 0, d: 0, r: 0 }, rz = { m: 0, g: 0 };
  // Der freie Raum für die Kamera: Sie fliegt selbst durch jede Lücke
  function freiRaum(S, sc, h, aus) {
    aus[0] = 0.7; aus[1] = 60; const W = S.W;
    for (let i = Math.max(0, S.hi - 3); i < W.H.length; i += 1) { const g = W.H[i]; if (g.s0 > sc + 14) break; if (g.s1 < sc - 3) continue; kern.stellung(g, S.s, sz); const d = g.s0 > sc ? g.s0 - sc : sc > g.s1 ? sc - g.s1 : 0, k = Math.max(0, d - 1.5) * 0.55; if (g.n) for (let j = 0; j < g.n; j += 1) { const a = j ? sz.c : sz.a, b = j ? sz.d : sz.b; if (a < 0 || b < K.DACH && h > (a + b) / 2) aus[0] = Math.max(aus[0], b + 0.35 - k); else aus[1] = Math.min(aus[1], a - 0.35 + k); } else { aus[0] = Math.max(aus[0], sz.lo + 0.35 - k); aus[1] = Math.min(aus[1], sz.hi - 0.35 + k); } }
    for (let i = Math.max(0, S.ri - 1); i <= S.ri; i += 1) { const R = W.R[i]; if (!R || R.s0 > sc + 14 || R.s1 < sc) continue; const k = Math.max(0, R.s0 - sc - 1.5) * 0.55; kern.rohrBei(R, klemm(sc, R.s0, R.s1), rz); aus[0] = Math.max(aus[0], rz.m - rz.g / 2 + 0.45 - k); aus[1] = Math.min(aus[1], rz.m + rz.g / 2 - 0.45 + k); }
    return aus;
  }
  const fr = [0, 0], oA = { x: 0, y: 0, z: 0 }, oB = { x: 0, y: 0, z: 0 };
  function kameraTakt(S, dt) {
    const abstand = (L.hoch ? 8.9 : 7.8) + 0.012 * RK.v * 1; let sz0 = RK.s - abstand; if (S.aus && !CAM.neu) { CAM.nach = (CAM.nach || 0) + dt; sz0 += 2.4 * (1 - Math.exp(-CAM.nach * 5)); } else CAM.nach = 0;
    CAM.s = sz0; const alt = spurBei(CAM.s, RK.h), ziel0 = misch(alt, RK.h, 0.5); freiRaum(S, CAM.s, alt, fr); const eng = klemm((fr[1] - fr[0] - 3) / 9, 0, 1), ziel = ziel0 + misch(0.95, 1.65, eng);
    CAM.hs = CAM.neu ? ziel : CAM.hs + (ziel - CAM.hs) * (1 - Math.exp(-dt * 13)); CAM.h = klemm(CAM.hs, fr[0], Math.max(fr[0], fr[1])); CAM.hs = misch(CAM.hs, CAM.h, 0.5);
    const kr = kruemmung(Math.max(0, CAM.s + 18)), rollZ = klemm(-kr * 17, -0.16, 0.16); CAM.roll = CAM.neu ? rollZ : CAM.roll + (rollZ - CAM.roll) * (1 - Math.exp(-dt * 3)); CAM.quer = klemm(-kr * 90, -0.6, 0.6);
    const a = ortBei(CAM.s, oA), psi = psiBei(Math.max(0, CAM.s)); CAM.x = a.x + Math.cos(psi) * CAM.quer; CAM.y = a.y + CAM.h; CAM.z = a.z - Math.sin(psi) * CAM.quer; const b = ortBei(CAM.s + 25, oB), dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y; CAM.gier = Math.atan2(dx, dz);
    const nz = Math.atan2(dy, 25) * 0.85 - (L.hoch ? 0.045 : 0.075) + klemm((RK.h - CAM.h + 1.4) * 0.024, -0.09, 0.09); CAM.nick = CAM.neu ? nz : CAM.nick + (nz - CAM.nick) * (1 - Math.exp(-dt * 9)); dunstTakt(S, dt); CAM.neu = false;
    let g = CAM.gier, n = CAM.nick, r = CAM.roll; if (CAM.ruck > 0.001) { const t = state.echt || state.zeit, k = CAM.ruck; g += Math.sin(t * 61) * 0.017 * k; n += Math.sin(t * 73 + 1) * 0.02 * k; r += Math.sin(t * 47 + 2) * 0.03 * k; }
    const cg = Math.cos(g), sg = Math.sin(g), cn = Math.cos(n), sn = Math.sin(n), cr = Math.cos(r), sr = Math.sin(r), K9 = CAM.K; const rx = cg, rzz = -sg, ux = -sn * sg, uy = cn, uz = -sn * cg;
    K9[0] = rx * cr + ux * sr; K9[1] = uy * sr; K9[2] = rzz * cr + uz * sr; K9[3] = ux * cr - rx * sr; K9[4] = uy * cr; K9[5] = uz * cr - rzz * sr; K9[6] = cn * sg; K9[7] = sn; K9[8] = cn * cg;
    const fov = L.fov + 0.13 * klemm((RK.v - 28) / 30, 0, 1), py = 1 / Math.tan(fov / 2), nah = 0.16, fern = 900; CAM.P[1] = py; CAM.P[0] = py * L.H / L.W; CAM.P[2] = (fern + nah) / (fern - nah); CAM.P[3] = -2 * fern * nah / (fern - nah);
    // Die Tabelle, nach der die Karte die Strecke biegt
    CAM.basis = Math.floor((CAM.s - 18) / 8) * 8; for (let i = 0; i < BAHN_N; i += 1) { const s = CAM.basis + i * 8, o = ortBei(s, oB); CAM.bahn[i * 4] = o.x - CAM.x; CAM.bahn[i * 4 + 1] = o.y - CAM.y; CAM.bahn[i * 4 + 2] = o.z - CAM.z; CAM.bahn[i * 4 + 3] = psiBei(Math.max(0, s)); }
  }
  // Lage der Rakete im Raum
  function lageVon(psi, nick, roll, D) { const cp = Math.cos(psi), sp = Math.sin(psi), cn = Math.cos(nick), sn = Math.sin(nick), cr = Math.cos(roll), sr = Math.sin(roll), ux = -sn * sp, uy = cn, uz = -sn * cp; D[0] = cp * cr + ux * sr; D[1] = uy * sr; D[2] = -sp * cr + uz * sr; D[3] = ux * cr - cp * sr; D[4] = uy * cr; D[5] = uz * cr + sp * sr; D[6] = cn * sp; D[7] = sn; D[8] = cn * cp; return D; }
  function raketeTakt(S, dt) {
    const f = S.aus ? 0 : state.demo ? state.demo.rest : state.rest; RK.v = kern.tempo(S.s); RK.s = S.s + RK.v * f / HZ; RK.vy = S.vy; RK.h = S.h + S.vy * f / HZ; if (!S.aus) spurDazu(RK.s, RK.h);
    const schub = S.aus ? 0 : S.halten ? 1 : S.frei ? 0.45 : 0.16, war = RK.schub; RK.schub += (schub - RK.schub) * (1 - Math.exp(-dt * (schub > RK.schub ? 22 : 9)));
    const nz = S.vy / RK.v * K.NEIGT, kr = kruemmung(Math.max(0, RK.s)); RK.nick += (nz - RK.nick) * (1 - Math.exp(-dt * 26)); const rz2 = klemm(-kr * 62, -0.55, 0.55) + Math.sin(state.zeit * 1.7) * 0.03; RK.roll += (rz2 - RK.roll) * (1 - Math.exp(-dt * 4)); RK.ruder += (((S.halten ? 1 : -0.7) * 0.22) - RK.ruder) * (1 - Math.exp(-dt * 14)); RK.dehn += (1 + (RK.schub - war) * 0.9 - RK.dehn) * (1 - Math.exp(-dt * 18));
    if (RK.rolle > 0) RK.rolle = Math.max(0, RK.rolle - dt / 0.95); const dr = RK.rolle > 0 ? TAU * (1 - weich(1 - RK.rolle)) : 0; lageVon(psiBei(Math.max(0, RK.s)) + kr * 3, RK.nick, RK.roll + dr, RK.Dr);
  }

  // ---------------------------------------------------------------------------
  // Licht: jede Welt, und jede Runde in einer andern Stimmung
  // ---------------------------------------------------------------------------
  const STIMMUNG = [null, { ton: [1.12, 0.93, 0.80], hell: 0.92, sonne: [1.25, 0.72, 0.42] }, { ton: [0.78, 0.90, 1.18], hell: 0.62, sonne: [0.45, 0.62, 1.1] }, { ton: [1.08, 0.86, 1.10], hell: 0.8, sonne: [1.15, 0.6, 1.0] }];
  const UMF = []; // je Welt und Runde ausgerechnet
  function umfeld(w, runde) {
    const k = w + 6 * (runde ? 1 + (runde - 1) % 3 : 0); if (UMF[k]) return UMF[k]; const l = LAND[w], m = STIMMUNG[runde ? 1 + (runde - 1) % 3 : 0], n = Math.hypot(...l.sonne), f = (v, t, h) => v.map((x, i) => x * (t ? t[i] : 1) * (h ?? 1)), mass = l.stoff.flat();
    UMF[k] = { w, l, sonne: l.sonne.map((x) => x / n), sonneF: f(l.sonneF, m?.sonne, m ? 0.9 : 1), oben: f(l.oben, m?.ton, m?.hell), unten: f(l.unten, m?.ton, m?.hell), him: [0, l.himmel[0], l.himmel[1], l.himmel[2] * (m ? m.hell : 1)], ton: f(l.ton, m?.ton, l.belichtung), stoff: new Float32Array(mass), nebelH: 1, blitz: 0 }; return UMF[k];
  }
  const lampenAlle = [], LP = new Float32Array(24), LF = new Float32Array(18), rohrU = [0, 0];
  function lampenFuer(s0, s1) {
    const l = []; for (const p of lampenAlle) if (p.s + p.r > s0 && p.s - p.r < s1) l.push(p); if (l.length > 6) { l.sort((a, b) => Math.abs(a.s - RK.s) - Math.abs(b.s - RK.s)); l.length = 6; }
    LP.fill(0); LF.fill(0); l.forEach((p, i) => { LP[i * 4] = p.x; LP[i * 4 + 1] = p.y; LP[i * 4 + 2] = p.s - CAM.basis; LP[i * 4 + 3] = p.r; const k = p.flacker ? 0.8 + 0.25 * Math.sin(state.zeit * 11 + p.s) * Math.sin(state.zeit * 7.3 + p.s * 2) : 1; LF[i * 3] = p.f[0] * k; LF[i * 3 + 1] = p.f[1] * k; LF[i * 3 + 2] = p.f[2] * k; });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const D = { sp: 1, spY: 0, schK: 0, LM: new Float32Array(16), flamme: [0, 0, 0, 0], kegel: [0, 0, 0, 0], ziel: null };
  const texVon = (w) => (B.welt[w]?.da ? B.welt[w] : B.welt.find((x) => x?.da));
  // Was jedes Programm braucht, einmal je Bild
  function kopf(P) {
    const gl = B.gl, u = nimm(P).u; gl.uniform4fv(u.uBahn ?? null, CAM.bahn); gl.uniformMatrix3fv(u.uK ?? null, false, CAM.K); gl.uniform4fv(u.uP ?? null, CAM.P); gl.uniform1f(u.uSp ?? null, D.sp); gl.uniform1f(u.uSpY ?? null, D.spY); gl.uniform1f(u.uZeit ?? null, state.zeit % 3600); gl.uniform1f(u.uHub ?? null, 0); gl.uniform1f(u.uAb ?? null, 0);
    gl.uniformMatrix4fv(u.uLM ?? null, false, D.LM); gl.uniform4fv(u.uFlamme ?? null, D.flamme); gl.uniform4fv(u.uKegel ?? null, D.kegel); return u;
  }
  function umfeldAn(u, U, A, offen = false) {
    const gl = B.gl, l = U.l, T = texVon(U.w); an(1, T.himmel); gl.uniform4fv(u.uHim ?? null, U.him); gl.uniform4f(u.uNebel ?? null, l.nebel[0], l.nebel[1], 1 + U.blitz, 0); gl.uniform3fv(u.uSonne ?? null, U.sonne); gl.uniform3fv(u.uSonneF ?? null, U.sonneF); gl.uniform3fv(u.uObenF ?? null, U.oben); gl.uniform3fv(u.uUntenF ?? null, U.unten); gl.uniform3fv(u.uRohrF ?? null, LAND[A.w].rohr); if (offen) gl.uniform2f(u.uRohr ?? null, 1e6, 1e6 + 99); else gl.uniform2f(u.uRohr ?? null, A.r0 - CAM.basis, A.s1 - CAM.basis); gl.uniform1f(u.uSchK ?? null, D.sp > 0 && D.schAn === U.w ? l.schatten : 0); return T;
  }
  function lampenAn(u) { B.gl.uniform4fv(u.uLP ?? null, LP); B.gl.uniform3fv(u.uLF ?? null, LF); }
  const male = (a, ab = 0, n = a.n) => { if (n > 0) { const gl = B.gl; gl.bindVertexArray(a.vao); gl.drawElements(gl.TRIANGLES, n, a.art, ab * a.byte); } };
  // Die Stücke in Sicht, vorn zuerst
  function sichtbar(bis) {
    const l = []; for (const s of LANDK.stuecke.values()) { if (s.s1 < CAM.s - 6 || s.s0 > CAM.s + bis) continue;
      // Die nächste Welt sieht man erst, wenn sich der Dunst im Ausgang lichtet
      if (s.offen && s.A.nr > 0 && CAM.s < s.A.s0 - DUNST[0]) continue; l.push(s); }
    return l.sort((a, b) => a.s0 - b.s0);
  }
  const toreVon = (st) => { const l = []; for (const t of LANDK.tore.values()) if (t.h.s0 >= st.s0 && t.h.s0 < st.s1) l.push(t); return l; };
  function torMalen(u, t, S) {
    const gl = B.gl, h = t.h; gl.uniform1f(u.uAb ?? null, h.s0 - CAM.basis); if (!h.weit && !h.hub) { male(t); return; }
    kern.stellung(h, S.aus ? S.s : RK.s, sz); if (t.r.fest[1]) male(t, t.r.fest[0], t.r.fest[1]); gl.uniform1f(u.uHub ?? null, h.n ? sz.r : sz.lo - h.lo); male(t, t.r.unten[0], t.r.unten[1]); gl.uniform1f(u.uHub ?? null, h.n ? sz.r : sz.hi - h.hi); male(t, t.r.oben[0], t.r.oben[1]); gl.uniform1f(u.uHub ?? null, 0);
  }
  function weltMalen(l, S, einfach) {
    const gl = B.gl; let P = null, u = null, w = null; for (const st of l) {
      const fern = einfach || (guete.einfach && st.s0 > CAM.s + 60) || st.s0 > CAM.s + 190, Q = fern ? B.P.weltE : B.P.welt; if (Q !== P) { P = Q; u = kopf(P); w = null; gl.uniform1f(u.uRelief ?? null, 1); }
      // Zum Ausgang einer Röhre scheint schon die nächste Welt herein
      const N = !st.offen && st.s1 > st.A.s1 - 25 && LANDK.W.A[st.A.nr + 1] || st.A, key = st.A.nr * 3 + (st.offen ? 0 : N === st.A ? 1 : 2); if (w !== key) { w = key; umfeldAn(u, umfeld(N.w, N.runde), st.A, st.offen); an(0, texVon(st.w).stoff, gl.TEXTURE_2D_ARRAY); gl.uniform4fv(u.uStoff ?? null, LAND[st.w].stoffF ||= new Float32Array(LAND[st.w].stoff.flat())); }
      lampenFuer(st.s0, st.s1); lampenAn(u); gl.uniform1f(u.uAb ?? null, st.s0 - CAM.basis); male(st.netz); for (const t of toreVon(st)) torMalen(u, t, S);
    }
  }
  const uvVon = {}; const uvF = (n) => (uvVon[n] ||= new Float32Array(BOGEN[n].flat()));
  function bilderMalen(l, S, hart) {
    const gl = B.gl, u = kopf(B.P.bild); gl.uniform1f(u.uHart ?? null, hart ? 1 : 0); let w = null;
    for (const st of l) { if (!st.bilder) continue; const T = texVon(st.w); if (w !== st.A) { w = st.A; umfeldAn(u, umfeld(st.w, st.A.runde), st.A, true); an(0, T.bilder); gl.uniform4fv(u.uUV, uvF(LAND[st.w].name)); } lampenFuer(st.s0, st.s1); lampenAn(u); gl.uniform1f(u.uAb, st.s0 - CAM.basis); gl.bindVertexArray(st.bilder.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.bilder.n); }
    if (!B.gaeste) return; const A = LANDK.W.A[0]; void A; const fach = [[], [], []], welten = new Set(l.filter((x) => x.offen).map((x) => x.A.nr)); let wA = -1, wB = -1;
    for (const g of LANDK.gaeste) { const d = g.s - CAM.s; if (d < -90 || d > 330 || !welten.has(g.nr)) continue; const o = g.ort(state.zeit, g.s - RK.s), s = g.s + o[2]; if (s < CAM.s + 0.5 || s > CAM.s + 390) continue; let b = g.bild; if (g.flug) b = Math.sin(state.zeit * 15 + g.saat * 9) > 0 ? 1 : 2; const n = g.bogen === "g" ? "gaeste" : LAND[g.w].name, br = g.h * seite(n, b) * (g.falter ? 0.5 + 0.5 * Math.abs(Math.sin(state.zeit * (g.falter > 1 ? 13 : 6) + g.saat * 9)) : 1); let q = 0; if (g.bogen === "w") { if (wA < 0 || wA === g.nr) { wA = g.nr; q = 1; } else { wB = g.nr; q = 2; } } fach[q].push(o[0], o[1], s - CAM.basis, g.saat, g.spiegel ? -br : br, g.h, b, g.art, 1, 1, 1, g.licht || 0); }
    fach.forEach((f, i) => { if (!f.length) return; const A2 = LANDK.W.A[i === 1 ? wA : i === 2 ? wB : l[0].A.nr], T = texVon(A2.w); umfeldAn(u, umfeld(A2.w, A2.runde), A2); lampenFuer(CAM.s + 10, CAM.s + 80); lampenAn(u); an(0, i ? T.bilder : B.gaeste); gl.uniform4fv(u.uUV, uvF(i ? LAND[A2.w].name : "gaeste")); gl.uniform1f(u.uAb, 0); const p = bilderAufKarte(new Float32Array(f), B.gaesteB[i]); gl.bindVertexArray(p.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, p.n); });
  }
  function raketeMalen(P, U, A) {
    const gl = B.gl, u = kopf(P); if (U) { umfeldAn(u, U, A); lampenFuer(RK.s - 3, RK.s + 3); lampenAn(u); } const drin = stufe(A.r0 - 2, A.r0 + 9, RK.s) * (1 - stufe(A.s1 - 14, A.s1, RK.s));
    gl.uniform4f(u.uR ?? null, RK.h, RK.s - CAM.basis, drin, WRACK ? 0.45 : 0); gl.uniform3f(u.uGlut ?? null, WRACK ? 0 : 1.2 + 2.4 * RK.schub, WRACK ? 0.25 : 0.5 + 0.8 * RK.schub, 0); gl.uniform1f(u.uDehn ?? null, WRACK ? 1 : RK.dehn); gl.uniform3f(u.uRuder ?? null, WRACK ? 0 : RK.ruder, WRACK ? 0 : -RK.ruder * 1.1, 0); gl.bindVertexArray(RAK.vao);
    if (!WRACK) { const w = zuWelt(0, RK.h, RK.s); gl.uniform3f(u.uOrt ?? null, w.x, w.y, w.z); gl.uniformMatrix3fv(u.uDr ?? null, false, RK.Dr); gl.drawElements(gl.TRIANGLES, RAK.n, gl.UNSIGNED_SHORT, 0); return; }
    for (const t of WRACK) { const w = zuWelt(t.x, t.h, t.s), D9 = t.D, m = t.st.m; gl.uniformMatrix3fv(u.uDr ?? null, false, D9); gl.uniform3f(u.uOrt ?? null, w.x - (D9[0] * m[0] + D9[3] * m[1] + D9[6] * m[2]), w.y - (D9[1] * m[0] + D9[4] * m[1] + D9[7] * m[2]), w.z - (D9[2] * m[0] + D9[5] * m[1] + D9[8] * m[2])); gl.drawElements(gl.TRIANGLES, t.st.n, gl.UNSIGNED_SHORT, t.st.ab * 2); }
  }
  function himmelMalen(U) { const gl = B.gl, P = B.P.himmel, u = kopf(P), T = texVon(U.w); an(1, T.himmel); an(3, B.welle); gl.uniform4fv(u.uHim, U.him); gl.uniform4f(u.uExtra ?? null, U.w === 0 ? 1 : 0, U.w === 2 ? 1 : 0, U.blitz, 0); gl.uniform3f(u.uTonW ?? null, 1, 1, 1); gl.depthFunc(gl.LEQUAL); gl.bindVertexArray(B.leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS); }
  function bodenMalen(l, spiegelt) {
    const gl = B.gl, u = kopf(B.P.boden); let w = null; gl.uniform2f(u.uBild ?? null, D.ziel.w, D.ziel.h); gl.uniform1f(u.uSpAn ?? null, spiegelt ? 1 : 0); gl.uniform1f(u.uS0m ?? null, CAM.basis); an(3, B.welle);
    for (const st of l) { if (!st.boden) continue; const land = LAND[st.w]; if (w !== st.A) { w = st.A; const T = umfeldAn(u, umfeld(st.w, st.A.runde), st.A); an(0, T.stoff, gl.TEXTURE_2D_ARRAY); gl.uniform1f(u.uArt, land.boden); gl.uniform3fv(u.uWasser ?? null, land.wasser); gl.uniform1f(u.uMass ?? null, land.mass[1]); } lampenFuer(st.s0, st.s1); lampenAn(u); gl.uniform1f(u.uAb, st.s0 - CAM.basis); male(st.boden); }
  }
  function faelleMalen(l) { const gl = B.gl; let u = null, w = null; for (const st of l) { if (!st.fall) continue; if (!u) { u = kopf(B.P.fall); an(3, B.welle); } if (w !== st.A) { w = st.A; umfeldAn(u, umfeld(st.w, st.A.runde), st.A, true); } gl.uniform1f(u.uAb, st.s0 - CAM.basis); male(st.fall); } }
  function staubMalen(U, A) {
    const st = U.l.staub, gl = B.gl, u = kopf(B.P.staub), hier = 1 - stufe(A.r0 - 30, A.r0 + 25, CAM.s) + stufe(A.s1 - 60, A.s1 - 4, CAM.s), n = Math.round(st.zahl * hier * (guete.einfach ? 0.6 : 1)); if (n < 1) return;
    gl.uniform4f(u.uSt, st.gross, st.fall, st.wind, st.lang); gl.uniform4f(u.uSt2, state.endet ? 0.01 : RK.v / 46, CAM.s % 64, 34, 26); gl.uniform3f(u.uKam, 0, CAM.h, CAM.s - CAM.basis); gl.uniform4f(u.uFa, ...st.farbe, st.licht); gl.bindVertexArray(B.leer); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
  }
  // Der Ausgang der Röhre: Von weitem leuchtet er in der Farbe der nächsten Welt
  // und deckt alles zu; auf den letzten Metern (DUNST) lichtet er sich. Dahinter
  // wechseln Himmel und Land, ohne dass man es sieht.
  const DUNST = [100, 40], DU = { a: 1, m: 0, s: 1e9, key: "", vao: null, vb: null, d: new Float32Array((RINGN + 2) * 2) };
  function schleierBauen() { const gl = B.gl; DU.key = ""; DU.vao = gl.createVertexArray(); DU.vb = gl.createBuffer(); gl.bindVertexArray(DU.vao); gl.bindBuffer(gl.ARRAY_BUFFER, DU.vb); gl.bufferData(gl.ARRAY_BUFFER, DU.d.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
  function dunstTakt(S, dt) {
    const A = S.W.A[S.ai], N = S.W.A[S.ai + 1], d = A.s1 - CAM.s, da = !N || Boolean(B.welt[N.w]?.da), ziel = da || d < 25 ? weich((d - DUNST[1]) / (DUNST[0] - DUNST[1])) : 1;
    DU.a = CAM.neu ? ziel : Math.max(ziel, DU.a - dt * 2); DU.m = CAM.neu || d > 400 ? (da ? 0 : 1) : klemm(DU.m + (da ? -dt : dt) * 2, 0, 1);
  }
  // Er hängt am Ende dessen, was von der Röhre schon dasteht
  function dunstOrt(l, A) {
    DU.s = 1e9; let s = 0; for (const st of l) if (!st.offen && st.A === A) s = Math.max(s, st.s1); if (!s || DU.a < 0.004) return; DU.s = s - 0.15; const key = `${A.nr} ${s} ${BAHN.saat}`; if (key === DU.key) return; DU.key = key;
    kern.rohrBei(LANDK.W.R[A.nr], DU.s, roB); const d = DU.d; d[0] = 0; d[1] = roB.m; for (let i = 0; i <= RINGN; i += 1) { const p = ringPunkt(i, roB.m, roB.g, A.w, DU.s, 0.15); d[i * 2 + 2] = p[0]; d[i * 2 + 3] = p[1]; } const gl = B.gl; gl.bindBuffer(gl.ARRAY_BUFFER, DU.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
  }
  function dunstMalen(N) {
    if (DU.s > 1e8 || DU.s < CAM.s) return; const gl = B.gl, u = kopf(B.P.schleier), U = umfeld(N.w, N.runde), l = U.l; an(1, texVon(N.w).himmel); gl.uniform4fv(u.uHim ?? null, U.him); gl.uniform4f(u.uNebel ?? null, l.nebel[0], l.nebel[1], 1, 0); gl.uniform3fv(u.uRohrF ?? null, l.rohr); gl.uniform4f(u.uFa ?? null, U.oben[0], U.oben[1], U.oben[2], DU.m); gl.uniform1f(u.uDicht ?? null, DU.a); gl.uniform1f(u.uAb ?? null, DU.s - CAM.basis); gl.bindVertexArray(DU.vao); gl.drawArrays(gl.TRIANGLE_FAN, 0, RINGN + 2);
  }
  function glanzMalen() { if (!glZahl) return; const gl = B.gl; const u = kopf(B.P.glanz); an(3, B.welle); void u; gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, glZahl); }
  // Der Feuerstrahl: von der Düse nach hinten, bei Schub lang und hell
  const WEISSGELB = [3.4, 2.5, 1.35], ORANGE = [2.6, 0.95, 0.2], ROTGLUT = [1.3, 0.22, 0.05], BLAU = [0.35, 0.7, 2.2];
  function strahlMalen(l) {
    glZahl = 0; const z = state.zeit;
    for (const st of l) for (const g of st.gischt) { const d = g.s - CAM.s; if (d < 2 || d > 190) continue; for (let i = 0; i < 5; i += 1) { const k = (z * (g.art ? 0.35 : 0.6) + i / 5 + streu(g.s + i)) % 1, w = streu(g.s * 3 + i) * TAU; punkt(g.x + Math.cos(w) * g.r * (0.6 + k), g.y + 0.3 + k * (g.art ? 3.2 : 2), g.s + Math.sin(w) * g.r * (0.6 + k), g.r * (0.6 + k * 1.1), g.art ? [1.5, 0.35, 0.05] : [0.85, 0.95, 1.0], (g.s > DU.s ? 1 - DU.a : 1) * (1 - k) * Math.min(1, k * 6) * (g.art ? 0.25 : 0.34), g.art ? 0 : 1); } }
    for (const st of l) for (const g of st.flammen) { const d = g.s - CAM.s; if (d < 1 || d > 120) continue; punkt(g.x, g.y + 0.25, g.s, 0.85, [1.2, 0.42, 0.08], 0.34, 0); for (let i = 0; i < 4; i += 1) { const k = (z * 1.5 + i / 4 + g.s) % 1; punkt(g.x + Math.sin(z * 9 + i * 2 + g.s) * 0.05, g.y + k * 0.75, g.s, 0.24 * (1 - k * 0.6), k < 0.35 ? WEISSGELB : ORANGE, 0.75 * (1 - k), 2, 0, 0.1, 0); } }
    if (!WRACK) {
      const D9 = RK.Dr, kippt = -RK.ruder * 1.1, L0 = (0.55 + 2.1 * RK.schub) * (0.93 + 0.07 * Math.sin(z * 71)), psi = psiBei(Math.max(0, RK.s)), c = Math.cos(psi), s = Math.sin(psi), y0 = Math.sin(kippt), z0 = -Math.cos(kippt); const w = [D9[3] * y0 + D9[6] * z0, D9[4] * y0 + D9[7] * z0, D9[5] * y0 + D9[8] * z0], q = [w[0] * c - w[2] * s, w[1], w[0] * s + w[2] * c];
      const o = [D9[6] * -1.2, D9[7] * -1.2, D9[8] * -1.2], n = [o[0] * c - o[2] * s, RK.h + o[1], RK.s + o[0] * s + o[2] * c]; D.duese = n;
      punkt(n[0] + q[0] * 0.2, n[1] + q[1] * 0.2, n[2] + q[2] * 0.2, 0.5 + 0.4 * RK.schub, [1.0, 0.3, 0.06], 0.14 + 0.12 * RK.schub, 0);
      const N = 15; for (let i = 0; i < N; i += 1) { const t = i / (N - 1), r = (0.205 + 0.05 * Math.sin(z * 53 + i * 2)) * (1 - 0.74 * t) * (0.75 + 0.35 * RK.schub), k = L0 * t, f = t < 0.32 ? WEISSGELB : t < 0.68 ? ORANGE : ROTGLUT, wa = 0.05 * t; punkt(n[0] + q[0] * k + Math.sin(z * 37 + i) * wa, n[1] + q[1] * k + Math.cos(z * 41 + i) * wa, n[2] + q[2] * k, r, f, 0.3 * (1 - t * 0.4), 2, q[0] * 0.16 * L0, q[1] * 0.16 * L0, q[2] * 0.16 * L0); }
      punkt(n[0] + q[0] * 0.06, n[1] + q[1] * 0.06, n[2] + q[2] * 0.06, 0.2, BLAU, 0.5, 0); if (RK.schub > 0.5) for (let i = 1; i < 4; i += 1) punkt(n[0] + q[0] * 0.33 * i, n[1] + q[1] * 0.33 * i, n[2] + q[2] * 0.33 * i, 0.12 - 0.015 * i, WEISSGELB, 0.6 * (RK.schub - 0.3), 0);
    }
    teileMalen(); if (glZahl) { const gl = B.gl; gl.bindVertexArray(GLB.vao); gl.bindBuffer(gl.ARRAY_BUFFER, GLB.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, GLD, 0, glZahl * 12); }
  }
  // Die Sonne schaut auf ein Stück Strecke vor der Rakete
  function schattenMalen(l, S, U) {
    D.schAn = -1; if (!U.l.schatten) return; const gl = B.gl, so = U.sonne, W = 46, T = 90, mitte = ortBei(RK.s + 30, oA), mx = mitte.x - CAM.x, my = mitte.y - CAM.y + 9, mz = mitte.z - CAM.z; let rx = so[2], rzz = -so[0]; const n = Math.hypot(rx, rzz) || 1; rx /= n; rzz /= n; const ux = so[1] * rzz, uy = so[2] * rx - so[0] * rzz, uz = -so[1] * rx;
    // Auf ganze Bildpunkte gerückt, damit die Kanten nicht flimmern
    const e = 2 * W / B.sch.w, wx = mitte.x, wy = mitte.y + 9, wz = mitte.z, a = rx * wx + rzz * wz, b = ux * wx + uy * wy + uz * wz, da = Math.round(a / e) * e - a, db = Math.round(b / e) * e - b, M = D.LM;
    M[0] = rx / W; M[4] = 0; M[8] = rzz / W; M[12] = -(rx * mx + rzz * mz + da) / W; M[1] = ux / W; M[5] = uy / W; M[9] = uz / W; M[13] = -(ux * mx + uy * my + uz * mz + db) / W; M[2] = -so[0] / T; M[6] = -so[1] / T; M[10] = -so[2] / T; M[14] = (so[0] * mx + so[1] * my + so[2] * mz) / T; M[3] = M[7] = M[11] = 0; M[15] = 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, B.sch.f); gl.viewport(0, 0, B.sch.w, B.sch.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); const nah = l.filter((x) => x.w === U.w && x.offen && x.s0 < RK.s + 92 && x.s1 > RK.s - 26); let u = kopf(B.P.weltS); for (const st of nah) { gl.uniform1f(u.uAb, st.s0 - CAM.basis); male(st.netz); for (const t of toreVon(st)) torMalen(u, t, S); }
    u = kopf(B.P.bildS); const X = texVon(U.w); an(0, X.bilder); gl.uniform4fv(u.uUV, uvF(U.l.name)); for (const st of nah) if (st.bilder) { gl.uniform1f(u.uAb, st.s0 - CAM.basis); gl.bindVertexArray(st.bilder.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, st.bilder.n); }
    raketeMalen(B.P.raketeS, null, LANDK.W.A[S.ai]); gl.disable(gl.POLYGON_OFFSET_FILL); D.schAn = U.w;
  }
  const SOG = [0, 0.5, 0.5, 1];
  function zeichnen() {
    const gl = B.gl, S = lauf(); if (!gl || B.weg || !S || !bereit || !LANDK.W) return; const Z = flaechen(), A = LANDK.W.A[S.ai], im = CAM.s > A.r0 + 4 && LANDK.W.A[S.ai + 1], AH = im ? LANDK.W.A[S.ai + 1] : A, NA = LANDK.W.A[S.ai + 1] || A, UA = umfeld(A.w, A.runde), UH = umfeld(AH.w, AH.runde), UN = umfeld(NA.w, NA.runde), U = RK.s > (A.r0 + A.s1) / 2 ? UN : UA, ueber = klemm((RK.s - A.s1 + 34) / 34, 0, 1), sicht = sichtbar(SICHT); if (!sicht.length) return;
    U.blitz = UH.blitz = 0; dunstOrt(sicht, A); if (A.w === 4 && !im) U.blitz = Math.pow(Math.max(0, Math.sin(state.zeit * 0.83) * Math.sin(state.zeit * 2.31 + 1)), 24) * (Math.sin(state.zeit * 47) > -0.2 ? 1.2 : 0.2);
    lampenAlle.length = 0; for (const s of sicht) for (const p of s.lampen) lampenAlle.push(p); D.flamme = WRACK ? [WRACKO.h, WRACKO.s - CAM.basis, WRACKO.licht, 0] : [RK.h - 0.1, RK.s - 1.5 - CAM.basis, (0.55 + 1.1 * RK.schub) * (0.92 + 0.08 * Math.sin(state.zeit * 63)), 0];
    D.kegel = [RK.h, RK.s + 1.2 - CAM.basis, WRACK ? 0 : misch(UA.l.schein, UN.l.schein, ueber), RK.vy / RK.v * 0.7]; strahlMalen(sicht);
    an(2, B.sch.t); an(3, B.welle); an(4, null); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); D.sp = 1; an(2, null); schattenMalen(sicht, S, U); an(2, B.sch.t);
    // Was sich im Boden spiegelt
    const nass = sicht.find((x) => x.offen && x.boden), spiegelt = Boolean(nass) && [0, 1, 3].includes(LAND[nass.w].boden) && nass.s0 < CAM.s + 90 && !guete.ohneSpiegel; if (spiegelt) {
      D.sp = -1; { const o = ortBei(RK.s, oA); D.spY = 2 * (o.y - CAM.y); } D.ziel = Z.spiegel; gl.bindFramebuffer(gl.FRAMEBUFFER, Z.spiegel.f); gl.viewport(0, 0, Z.spiegel.w, Z.spiegel.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const nah = sicht.filter((x) => x.s0 < CAM.s + (B.handy ? 130 : 220)); weltMalen(nah, S, true); bilderMalen(nah, S, true); raketeMalen(B.P.rakete, U, A); himmelMalen(UH); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); dunstMalen(NA); gl.bindVertexArray(GLB.vao); glanzMalen(); gl.depthMask(true); gl.disable(gl.BLEND); D.sp = 1;
    }
    an(4, Z.spiegel.t); D.ziel = Z.bild; gl.bindFramebuffer(gl.FRAMEBUFFER, Z.bild.f); gl.viewport(0, 0, Z.w, Z.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    raketeMalen(B.P.rakete, U, A); weltMalen(sicht, S, false); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); bilderMalen(sicht, S, false); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); bodenMalen(sicht, spiegelt); himmelMalen(UH);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); faelleMalen(sicht); dunstMalen(NA); staubMalen(U, A); gl.bindVertexArray(GLB.vao); glanzMalen(); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.bild.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, Z.glatt.f); gl.blitFramebuffer(0, 0, Z.w, Z.h, 0, 0, Z.w, Z.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    // Überstrahlen, Tempo am Rand, Farbe
    gl.bindVertexArray(B.leer); const zug = (P, ziel, quelle, x, y) => { const u = nimm(P).u; an(0, quelle.t); gl.bindFramebuffer(gl.FRAMEBUFFER, ziel.f); gl.viewport(0, 0, ziel.w, ziel.h); gl.uniform2f(u.uE ?? null, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    zug(B.P.hell, Z.a, Z.glatt, 1 / Z.w, 1 / Z.h); zug(B.P.wisch, Z.b, Z.a, 1 / Z.a.w, 0); zug(B.P.wisch, Z.a, Z.b, 0, 1 / Z.a.h); zug(B.P.wisch, Z.d, Z.a, 1.4 / Z.a.w, 1.4 / Z.a.h); zug(B.P.wisch, Z.c, Z.d, 1.3 / Z.d.w, 0); zug(B.P.wisch, Z.d, Z.c, 0, 1.3 / Z.d.h); zug(B.P.wisch, Z.c, Z.d, 2.6 / Z.d.w, 0); zug(B.P.wisch, Z.d, Z.c, 0, 2.6 / Z.d.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); const u = nimm(B.P.schluss).u; an(0, Z.glatt.t); an(1, Z.a.t); an(2, Z.d.t); const f = zuWelt(0, RK.h, RK.s + 60), k = CAM.K, vz = f.x * k[6] + f.y * k[7] + f.z * k[8]; SOG[1] = klemm(0.5 + 0.5 * CAM.P[0] * (f.x * k[0] + f.y * k[1] + f.z * k[2]) / vz, 0.2, 0.8); SOG[2] = klemm(0.5 + 0.5 * CAM.P[1] * (f.x * k[3] + f.y * k[4] + f.z * k[5]) / vz, 0.25, 0.75); SOG[3] = L.W / L.H; SOG[0] = ruhig() || state.endet ? 0 : 0.004 + 0.016 * klemm((RK.v - 28) / 28, 0, 1) + 0.035 * RK.rolle; const a = 1 - Math.pow(1 - ueber, 2);
    gl.uniform4fv(u.uSog, SOG); gl.uniform4f(u.uBlende, state.blende[0], state.blende[1], state.blende[2], state.blende[3]); gl.uniform4f(u.uGrad, CAM.hell, 1.1, 0.3, 0); gl.uniform3f(u.uTonW, misch(UA.ton[0], UN.ton[0], a), misch(UA.ton[1], UN.ton[1], a), misch(UA.ton[2], UN.ton[2], a)); gl.uniform1f(u.uZeit ?? null, state.zeit % 60); gl.drawArrays(gl.TRIANGLES, 0, 3); an(4, null);
  }

  // ---------------------------------------------------------------------------
  // Der Absturz
  // ---------------------------------------------------------------------------
  let WRACK = null; const WRACKO = { h: 0, s: 0, licht: 0 };
  function zerlegen(S, e) {
    const s = S.s + (e.u > 0 ? 0.4 : 0), h = S.h, z = Math.random, U = LAND[LANDK.W.A[S.ai].w]; WRACK = []; Object.assign(WRACKO, { h, s: s - 0.8, licht: 34 });
    for (const st of RAK.stueck) { const m = st.m, D9 = RK.Dr, vorn = m[2] > 0.5 ? 1 : 0; WRACK.push({ st, D: Float32Array.from(D9), x: D9[0] * m[0] + D9[3] * m[1], h: h + D9[1] * m[0] + D9[4] * m[1] + D9[7] * m[2], s: s + m[2] * 0.8, vx: m[0] * 9 + (z() - 0.5) * 7, vh: 4 + m[1] * 8 + z() * 7 + (e.seite < 0 ? 3 : e.seite > 0 ? -5 : 0), vs: -3 - z() * 8 - vorn * 3 + S.vy * 0, dx: (z() - 0.5) * 15, dy: (z() - 0.5) * 15, dz: (z() - 0.5) * 12 }); }
    for (let i = 0; i < 30; i += 1) { const w = z() * TAU, v = 2 + z() * 8; neuTeil((z() - 0.5) * 0.7, h + (z() - 0.5) * 0.7, s - z() * 0.9, Math.cos(w) * v, Math.sin(w) * v, -v * 0.6 * z(), 0.6 + 0.8 * z(), 0.35, 1.3 + z() * 1.7, i % 4 ? [2.6, 1.15, 0.3] : WEISSGELB, 2, { ab: [1.1, 0.16, 0.03], zug: 3.4, a: 0.4 }); }
    for (let i = 0; i < 18; i += 1) { const w = z() * TAU, v = 2 + z() * 7; neuTeil((z() - 0.5), h + (z() - 0.5), s - z(), Math.cos(w) * v, Math.sin(w) * v + 1.6, -v * 0.8 * z(), 1.1 + z() * 0.9, 0.4, 1.3 + z() * 1.3, z() < 0.5 ? [0.16, 0.145, 0.14] : [0.3, 0.27, 0.25], 1, { zug: 2.4, a: 0.3, last: -0.9 }); }
    for (let i = 0; i < 90; i += 1) { const w = z() * TAU, v = 6 + z() * 22; neuTeil(0, h, s - 0.5, Math.cos(w) * v, Math.sin(w) * v + 3, -v * (z() * 0.9 - 0.1), 0.5 + z() * 0.9, 0.035 + 0.03 * z(), 0.012, z() < 0.6 ? [4, 2.2, 0.8] : [4, 1.1, 0.25], 0, { last: 19, zug: 0.9, lang: 0.022 }); }
    // Splitter von dem, was getroffen wurde
    const sf = U.lampe.map((x) => 0.25 + x * 0.16); for (let i = 0; i < 26; i += 1) { const w = z() * TAU, v = 3 + z() * 9; neuTeil(Math.cos(w) * 0.4, h + Math.sin(w) * 0.4, s, Math.cos(w) * v, Math.sin(w) * v + 2, -v * z(), 0.8 + z() * 0.8, 0.05 + z() * 0.08, 0.04, sf, 0, { last: 17, zug: 0.6, a: 0.8 }); }
    neuTeil(0, h, s - 0.5, 0, 0, 0, 0.5, 0.4, 6.5, [2.0, 1.1, 0.6], 3, { a: 0.35 }); neuTeil(0, h, s - 0.6, 0, 0, 0, 0.18, 1.8, 3.6, [4, 2.6, 1.4], 0, { a: 0.7 });
  }
  function wrackTakt(dt) {
    if (!WRACK) return; WRACKO.licht *= Math.exp(-dt * 4.2);
    for (const t of WRACK) { t.vh -= 17 * dt; t.x += t.vx * dt; t.h += t.vh * dt; t.s += t.vs * dt; const D9 = t.D, w = Math.hypot(t.dx, t.dy, t.dz) * dt; if (w > 1e-5) { const k = [t.dx, t.dy, t.dz].map((x) => x * dt / w), c = Math.cos(w), s = Math.sin(w); for (let i = 0; i < 3; i += 1) { const a = D9[i * 3], b = D9[i * 3 + 1], d = D9[i * 3 + 2], p = (k[0] * a + k[1] * b + k[2] * d) * (1 - c); D9[i * 3] = a * c + (k[1] * d - k[2] * b) * s + k[0] * p; D9[i * 3 + 1] = b * c + (k[2] * a - k[0] * d) * s + k[1] * p; D9[i * 3 + 2] = d * c + (k[0] * b - k[1] * a) * s + k[2] * p; } }
      if (t.h < 0.4) { t.h = 0.4; t.vh = Math.abs(t.vh) * 0.35; t.vx *= 0.6; t.vs *= 0.6; t.dx *= 0.5; t.dy *= 0.5; } if (Math.random() < dt * 16 && Math.abs(t.vh) > 1.5) neuTeil(t.x, t.h, t.s, 0, 0.6, 0, 0.7, 0.13, 0.5, [0.14, 0.12, 0.12], 1, { a: 0.4, zug: 1 }); }
  }

  // ---------------------------------------------------------------------------
  // Was der Flug meldet
  // ---------------------------------------------------------------------------
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };
  let ortUhr = 0;
  function ortZeigen(name) { if (!ortEl || state.demo) return; ortEl.textContent = name; ortEl.dataset.an = "ja"; window.clearTimeout(ortUhr); ortUhr = window.setTimeout(() => { if (ortEl) ortEl.dataset.an = "nein"; }, 2100); }
  function ereignisse(S) {
    if (!S.ereignis.length) return; const l = S.ereignis.splice(0);
    for (const e of l) {
      if (e.art === "aus") { schluss(S, e); continue; } if (state.stumm) continue;
      if (e.art === "durch") ton("rakete.zisch", { laut: 0.26 + 0.12 * klemm((kern.tempo(S.s) - 28) / 25, 0, 1), hoehe: 0.9 + 0.25 * klemm((kern.tempo(S.s) - 28) / 30, 0, 1) }, 90);
      else if (e.art === "rohr") ton("rakete.zisch", { laut: 0.5, hoehe: 0.7 }, 0);
      // Aus der Röhre ins Freie: eine Rolle, und das Licht blendet kurz
      else if (e.art === "welt") { RK.rolle = ruhig() ? 0 : 1; CAM.hell = ruhig() ? 1.1 : 1.75; ortZeigen(LAND[e.A.w].titel); ton("rakete.welt", { laut: 0.62 }, 0); }
    }
  }
  function schluss(S, e) {
    if (state.demo || state.endet) return; state.endet = state.zeit || 1e-3; state.echt = 0; state.grund = e.grund; state.dauer = S.tick / HZ; gehalten.clear(); if (state.stumm) return;
    if (ortEl) ortEl.dataset.an = "nein"; if (e.grund !== "zeit") { raketeTakt(S, 0); zerlegen(S, e); if (!ruhig()) { CAM.ruck = 1.7; state.halt = 0.05; } zittern([40, 30, 90]); ton("rakete.crash", { laut: 0.95 }, 0); }
    if (state.phase === "zuschauen") return; clearStep(); stepTimer = window.setTimeout(finish, e.grund === "zeit" ? 60 : ENDE_MS);
  }

  // --- Kulissen ---------------------------------------------------------------
  // Musik, Triebwerk, Luft in der Röhre und was jede Welt für sich klingt. In der
  // Röhre klingt die Musik dumpf, davor und danach offen.
  const UMGEBUNG = ["rakete.dschungel", "rakete.grotte", "rakete.eis", "rakete.stadt", "rakete.vulkan", "rakete.orbit"], UMLAUT = [0.42, 0.4, 0.4, 0.36, 0.5, 0.35];
  let kl = null;
  function kulissenAn() { kulissenAus(); const k = klang(); if (!k?.kulisse) return; kl = { fest: { antrieb: k.kulisse("rakete.antrieb", { laut: 0.2 }), roehre: k.kulisse("rakete.roehre", { laut: 0 }) }, musik: null, musikId: "", welt: null, w: -1 }; }
  function kulissenAus() { if (!kl) return; for (const k of [...Object.values(kl.fest), kl.musik, kl.welt]) k?.stop?.(); kl = null; }
  function kulissenTakt(S) {
    if (!kl) return; const k = klang(), A = S.W.A[S.ai], still = state.endet ? Math.max(0, state.fluss) : 1, drin = stufe(A.r0 - 6, A.r0 + 14, S.s) * (1 - stufe(A.s1 - 14, A.s1, S.s)), id = A.w < 3 ? "rakete.musik" : "rakete.nacht";
    if (kl.musikId !== id) { kl.musik?.stop?.(); kl.musikId = id; kl.musik = k.kulisse(id, { laut: 0.1 }); } if (kl.w !== A.w) { kl.welt?.stop?.(); kl.w = A.w; kl.welt = k.kulisse(UMGEBUNG[A.w], { laut: 0 }); }
    kl.musik?.setze?.(state.endet ? 0.12 * still : 0.96 - 0.62 * drin); kl.musik?.laut?.(state.endet ? 0.26 * still : 0.62 + 0.1 * drin); kl.welt?.laut?.(UMLAUT[A.w] * (1 - drin * 0.8) * still); const l = kl.fest; l.roehre?.laut?.(0.7 * drin * still);
    l.antrieb?.setze?.(klemm(0.18 + 0.5 * RK.schub + 0.25 * klemm((RK.v - 28) / 30, 0, 1), 0, 1)); l.antrieb?.laut?.(state.endet ? 0 : 0.28 + 0.62 * RK.schub);
  }

  // ---------------------------------------------------------------------------
  // Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Aufgezeichnet wird, was die Hand tut. Ein Zug ist
   *   a   der Schritt, in dem er wirkt
   *   b   was: 0 Start, 1 Schluss, 2 loslassen, 3 halten; im Multiplayer dazu,
   *       8-fach, wie viele Schritte vorher der vorige Zug war – dort werden
   *       Züge, die innert 40 ms kommen, zu einem
   *   c   die laufende Nummer (unter 4096), im Multiplayer dazu, 4096-fach,
   *       der vorige Zug
   */
  let liveMs = -9;
  function meldeZug(art) {
    if (state.phase !== "spiel" || state.stumm) return;
    const T = state.S.tick, nr = Math.min(4095, state.zugNr), vor = state.zugVor; state.zugNr += 1; state.zugVor = { tick: T, art };
    aufnahme?.zug(state.S.punkte, { a: T, b: art, c: nr });
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const ort = { a: T, b: art + 8 * (vor ? Math.min(65535, T - vor.tick) : 0), c: nr + 4096 * (vor ? vor.art : 0) }, ms = performance.now(), punkte = state.S.punkte; if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, ort), 3); else { liveMs = ms; live.zug(punkte, ort); }
  }
  function nachTat(S) { ereignisse(S); if (!state.demo && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }
  function handle(art) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art); if (ok) meldeZug(art); nachTat(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Halten und loslassen
  // ---------------------------------------------------------------------------
  // Überall auf dem Bild, mit jedem Finger und jeder Taste: Solange irgendetwas
  // drückt, steigt sie.
  const gehalten = new Set();
  const wirken = () => handle(gehalten.size ? TU.AUF : TU.AB);
  function druck(id) { if (gehalten.has(id)) return; gehalten.add(id); wirken(); }
  function los(id) { if (gehalten.delete(id)) wirken(); }
  function loslassen() { if (gehalten.size) { gehalten.clear(); wirken(); } }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return; if (event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (shell.live || !bereit) return; losGehts(); } if (state.phase !== "spiel" || state.endet) return;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    druck(`f${event.pointerId}`);
  });
  window.addEventListener("pointerup", (event) => los(`f${event.pointerId}`));
  window.addEventListener("pointercancel", (event) => los(`f${event.pointerId}`));
  window.addEventListener("blur", loslassen);
  document.addEventListener("visibilitychange", () => { if (document.hidden) loslassen(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTE = new Set(["Space", "Enter", "ArrowUp", "KeyW"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTE.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return; const tag = document.activeElement?.tagName; if (tag === "INPUT" || tag === "TEXTAREA" || ((tag === "BUTTON" || tag === "A") && (event.code === "Space" || event.code === "Enter"))) return;
    if (event.repeat) { if (state.phase === "spiel") event.preventDefault(); return; }
    if (state.phase === "bereit" && !shell.live && bereit) { event.preventDefault(); losGehts(); } if (state.phase === "spiel") { event.preventDefault(); druck(event.code); }
  });
  document.addEventListener("keyup", (event) => { if (TASTE.has(event.code)) los(event.code); });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function schritte(S, P) { if (P) for (const e of kern.pilot(S, P)) { if (kern.tu(S, e.art) && !state.demo) meldeZug(e.art); } kern.schritt(S); if (S.ereignis.length || S.punkte !== state.punkte) nachTat(S); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) { state.rest -= 1; schritte(S, state.autopilot); }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor, auf einer eigenen Strecke – nie vom Anfang an, sonst
  // meint man, die eigene Runde laufe schon. Still vorgespult: Zu sehen ist er erst in der zweiten Welt.
  const DEMO_SAATEN = [5, 7, 9, 12], DEMO_S = 32; let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length), demoLand = null, startLand = null;
  const demoDa = () => Boolean(B.welt[1]?.da);
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), P = kern.pilotNeu({ guete: "perfekt", saat });
    for (let n = 0; n < 9000 && !S.aus && !(S.W.A[S.ai].w === 1 && S.s > S.W.A[S.ai].s0 + 60); n += 1) { for (const e of kern.pilot(S, P)) kern.tu(S, e.art); kern.schritt(S); }
    S.ereignis.length = 0; if (demoLand) landWeg(demoLand); demoLand = neuesLand(S.W); state.demo = { S, P, rest: 0, bis: S.tick + DEMO_S * HZ };
    landWaehlen(demoLand); bildNeu(S); landTakt(RK.s - 9, 99); state.blende = [0, 0, 0, 1]; ladeEl?.remove(); ladeEl = null;
  }
  function demoTakt(dt) {
    if (!bereit) return; if (!state.demo && !demoDa()) { landWaehlen(startLand); return; } if (!state.demo || state.demo.S.aus || state.demo.S.tick > state.demo.bis) demoNeu();
    const X = state.demo; X.rest = Math.min(X.rest + dt * HZ, 12); while (X.rest >= 1 && !X.S.aus) { X.rest -= 1; schritte(X.S, X.P); }
    // Nebenbei entsteht schon die Strecke, auf der es losgeht
    if (startLand && !startLand.fertig) { landWaehlen(startLand); landTakt(0, 1); landWaehlen(demoLand); }
  }
  // Alles, was nur zum Bild gehört, auf Anfang
  function bildNeu(S) {
    WRACK = null; for (const t of TEILE) t.leben = 0; Object.assign(state, { halt: 0, fluss: 1, echt: 0 }); Object.assign(RK, { nick: 0, roll: 0, rolle: 0, schub: 0.4, dehn: 1, ruder: 0, spur: [] }); Object.assign(CAM, { neu: true, ruck: 0, hell: 1 }); if (ortEl) ortEl.dataset.an = "nein"; raketeTakt(S, 0);
  }
  let funken = 0;
  function nebenbei(dt, roh) {
    const S = lauf(); if (!S || !bereit) return; raketeTakt(S, dt); kameraTakt(S, dt); CAM.ruck *= Math.exp(-roh * 3.6); CAM.hell += (1 - CAM.hell) * (1 - Math.exp(-dt * 2.4)); state.blende[3] = Math.max(0, state.blende[3] - roh * 2.8);
    if (!WRACK && D.duese) { funken += dt * (6 + 34 * RK.schub); while (funken > 1) { funken -= 1; const n = D.duese, z = Math.random; neuTeil(n[0] + (z() - 0.5) * 0.2, n[1] + (z() - 0.5) * 0.2, n[2] - 0.2, (z() - 0.5) * 3, (z() - 0.5) * 3 - 1, RK.v * 0.72 - 4 * z(), 0.28 + 0.3 * z(), 0.022, 0.008, [3.6, 1.5, 0.4], 0, { last: 5, lang: 0.012 }); } }
    teileTakt(dt); wrackTakt(dt); landTakt(CAM.s, 1); kulissenTakt(S); weltenTakt(S);
  }
  // Die Bilder der nächsten Welt kommen, während man noch durch diese fliegt
  let ladeWarte = 0;
  function weltenTakt(S) {
    const w = S.W.A[S.ai].w, n = (w + 1) % 6; if (!B.gl || B.weg) return; if (!B.welt[w]?.da && !B.welt[w]?.laedt) ladeWelt(w); else if (!B.welt[n]?.laedt && performance.now() > ladeWarte) { ladeWarte = performance.now() + 4000; ladeWelt(n); }
    if (S.s > S.W.A[S.ai].s0 + 60) for (let i = 1; i < 6; i += 1) if (i !== w && i !== n && B.welt[i]?.da) wirfWelt(i);
  }
  // Hat die Grafikkarte ihr Gedächtnis verloren, wartet das Spiel, bis das Bild
  // wieder da ist.
  const blind = () => Boolean(B.gl) && (B.weg || !bereit);
  function takt(dt) {
    const roh = dt; if (state.halt > 0) { const h = Math.min(state.halt, dt); state.halt -= h; dt -= h * 0.94; }
    // Nach dem Aufprall erst zäh, dann kommt alles zur Ruhe
    if (state.endet) { state.echt += roh; state.fluss = ruhig() ? 1 - weich(state.echt / 0.8) : misch(0.3, 1, weich((state.echt - 0.1) / 0.35)) * (1 - weich((state.echt - 1.25) / 0.6)); dt *= state.fluss; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet && !blind()) spielTakt(dt);
    nebenbei(dt, roh);
  }
  // Wird das Bild zäh, wird es gröber gerechnet – nie das Spiel langsamer.
  const STUFEN = [1, 0.85, 0.7, 0.55]; let grob = 0;
  function gueteTakt(dt) {
    if (document.hidden || dt > 0.09 || dt <= 0 || !bereit || state.festeGuete) return; guete.mittel += (dt - guete.mittel) * 0.05; if (state.phase === "ende") return;
    if (guete.mittel > 1 / 47) { guete.zaeh += dt; if (guete.zaeh > 1.2 && grob < STUFEN.length - 1) { grob += 1; guete.stufe = STUFEN[grob]; guete.einfach = grob > 1; guete.ohneSpiegel = grob > 2; guete.zaeh = 0; guete.mittel = 1 / 60; } } else guete.zaeh = Math.max(0, guete.zaeh - dt);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const roh = (now - last) / 1000, dt = klemm(roh, 0, 0.1); last = now; gueteTakt(roh); messen(); einAuftrag(); if (!bereit) { einAuftrag(); einAuftrag(); } takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und aus denselben Griffen entsteht derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const b = Math.max(0, Math.round(z.b || 0)), c = Math.max(0, Math.round(z.c || 0)), nr = c % 4096, art = b % 8, vor = Math.floor(c / 4096), dt = Math.floor(b / 8), l = [];
    if (nr > zugErwartet && nr > 0 && dt > 0) l.push({ nr: nr - 1, art: vor, a: z.a - dt, t: z.t });
    if (nr >= zugErwartet) { l.push({ nr, art, a: z.a, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) kern.tu(S, e.art); nachTat(S); } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachTat(state.S); }
  function gerechnet() { state.stumm = false; state.punkte = state.S.punkte; shell.setCount(state.punkte); bildNeu(state.S); landTakt(RK.s - 9, 99); }
  function neuAufbauen() { const bis = state.S.tick; state.stumm = true; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); landWeg(startLand); gerechnet(); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    if (spaet) { zugListe.sort((x, y) => x.nr - y.nr); neuAufbauen(); }
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher (120 Schritte je Sekunde): Kommt ein Zug spät oder geht er verloren, bringt ihn erst der nächste mit –
    // mit weniger Abstand müsste von vorn gerechnet werden, und das Bild spränge.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 132 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    // Vorgespult: Bis kurz davor wird ohne Bild und Ton gerechnet.
    if (ziel - state.S.tick > 200) { state.stumm = true; for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); gerechnet(); }
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    if (!state.S.aus) zuegeAnwenden(); state.rest = state.S.aus ? 0 : klemm(genau - state.S.tick, 0, 1);
    if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    if (!bereit) { ersteBilder?.then(zuschauenStarten); return; }
    startRun(); streckeWaehlen(); state.phase = "zuschauen"; bildNeu(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "tf2-platz"); feld = shell.el("div", "tf2-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "tf2-canvas"; canvas.setAttribute("aria-hidden", "true"); grafikAn(); }
    ortEl = shell.el("p", "tf2-ort"); ortEl.setAttribute("aria-hidden", "true"); feld.append(canvas, ortEl); platz.append(feld); return platz;
  }
  function landVerloren() { demoLand = null; const W = state.S?.W; if (W) { startLand = neuesLand(W); landWaehlen(startLand); } else landWaehlen(neuesLand(null)); if (state.demo) state.demo = null; }
  function grafikAn() {
    let gl = null; if (!/[?&]ohnegl\b/.test(window.location.search)) { try { gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); } catch { gl = null; } }
    const klein = Math.min(window.innerWidth, window.innerHeight), dpr = window.devicePixelRatio || 1; B.handy = klein < 620; B.gross = !B.handy && klein * dpr > 1050; B.gl = gl; if (!gl) return;
    try { B.max = gl.getParameter(gl.MAX_TEXTURE_SIZE); if (B.max < 5120) B.gross = false; grafikBauen(); } catch (fehler) { console.warn(fehler); B.gl = null; return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); B.weg = true; B.stand += 1; if (state.phase === "spiel" && !state.endet) { clearStep(); stepTimer = window.setTimeout(() => { if (blind() && state.phase === "spiel") finish(); }, 8000); /* Kommt es nicht wieder, ist Schluss. */ } });
    canvas.addEventListener("webglcontextrestored", () => { B.weg = false; bereit = false; auftraege.length = 0; try { grafikBauen(); messen(true); } catch (fehler) { console.warn(fehler); return; } ladeErste().then((da) => { bereit = da; if (!da) return; if (state.phase === "spiel" && !state.endet) clearStep(); if (state.phase !== "bereit") landTakt(CAM.s, 99); }); });
  }

  // Von der Vorführung auf die eigene Strecke
  function streckeWaehlen() { state.demo = null; if (demoLand) { landWeg(demoLand); demoLand = null; } landWaehlen(startLand); if (!startLand.fertig) landTakt(0, 99); state.blende = [0, 0, 0, 1]; }
  function losGehts() {
    if (state.phase !== "bereit") return;
    ladeEl?.remove(); ladeEl = null; streckeWaehlen(); state.phase = "spiel"; state.rest = 0; gehalten.clear(); bildNeu(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); ortZeigen(LAND[0].titel); zittern(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl())); if (startLand) landWeg(startLand); startLand = neuesLand(state.S.W);
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, rest: 0, zugNr: 0, zugVor: null, stumm: false }); if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    gehalten.clear(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt tf2-prompt", "Halten: Die Rakete steigt. Loslassen: Sie sinkt.");
    shell.play.append(promptEl, buildPlatz());
    if (!B.gl) { promptEl.hidden = true; ladeEl = shell.el("div", "tf2-laden"); ladeEl.append(shell.el("p", "tf2-fehlt", "Tunnelflug 2 braucht 3D-Grafik (WebGL 2). In diesem Browser ist sie nicht verfügbar.")); feld.append(ladeEl); return; }
    if (!bereit || !demoDa()) { ladeEl = shell.el("div", "tf2-laden"); if (fehlt) fehltZeigen(); else ladeEl.append(shell.el("div", "tf2-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = !bereit; }
    messen(true); if (bereit && demoDa()) demoNeu();
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeAnteil = 0, ersteBilder = null, fehlt = false;
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  function fehltZeigen() { ladeEl.textContent = ""; const p = shell.el("p", "tf2-fehlt", "Die Bilder laden gerade nicht. Prüf die Verbindung und tipp hier, um es nochmals zu versuchen."); ladeEl.append(p); p.addEventListener("pointerdown", (event) => { event.stopPropagation(); if (!fehlt) return; fehlt = false; ladeEl.textContent = ""; ladeEl.append(shell.el("div", "tf2-balken")); ladeStand(0); ersteBilder = ladeErste().then(geladen); }); }
  function ladeErste() { let da = 0; const l = [ladeWelt(0), ladeGaeste()]; l.forEach((p) => p.then(() => { da += 1; ladeStand(da / l.length); })); return Promise.all(l).then((x) => Boolean(x[0])); }
  function geladen(gut) {
    if (!gut) { fehlt = true; if (ladeEl) fehltZeigen(); return; }
    // Ab jetzt startet ein Tipp die Runde; die Vorführung (demoTakt) beginnt, sobald die zweite Welt da ist.
    bereit = true; if (promptEl) promptEl.hidden = false; messen(true); ladeWelt(1);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 300 + ziel * 0.6), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); };
    window.requestAnimationFrame(weiter);
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep(); stopLoop(); kulissenAus(); if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { if (kern.tu(state.S, TU.SCHLUSS)) meldeZug(TU.SCHLUSS); state.grund = "zeit"; state.dauer = state.S.tick / HZ; }
    state.phase = "ende"; const S = state.S, punkte = S.punkte; state.punkte = punkte; shell.setCount(punkte);
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Meter", points: punkte,
      detail: [LAND[S.W.A[S.ai].w].titel, `${Math.round(kern.tempo(S.s) * 3.6)} km/h`, `${Math.round(state.dauer || S.tick / HZ)} s`].join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  state.blende = [0, 0, 0, 0];
  shell = shellApi.mount({
    host, title: "Tunnelflug 2", area: "konzentration", accent: "#ff7a45", accentDark: "#8a2f16", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "rocketFlight", fassung: "z2", zufall, zuege: true, einheit: "Meter", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "rocketFlight", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun();
  if (B.gl) { ersteBilder = ladeErste().then(geladen); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); }); }

  window.addEventListener("resize", () => messen(true));
  window.addEventListener("orientationchange", () => messen(true));
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Strecke als Text: die ersten Hindernisse – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = state.S.W; while (W.H.length < n) kern.nachlegen(W, W.bis + 1); return W.H.slice(0, n).map((h) => `${h.art} ${h.w} ${h.s0} ${h.n} ${h.lo} ${h.hi} ${h.a} ${h.b} ${h.c} ${h.d} ${h.weit} ${h.hub}`).join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappTunnelflug2 = {
    K, TU, kern, state, L, B, LAND, guete, takt, zeichnen, losGehts, kursText, messen, handle, druck, los, gehalten, RK, CAM, stopLoop: () => stopLoop(),
    bereit: () => bereit, fehlt: () => fehlt, land: () => LANDK, wrack: () => WRACK, einAuftrag, weltDa: (w) => Boolean(B.welt[w]?.da), ladeWelt,
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => { const gl = B.gl; if (!gl) return 0; const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; },
    kanten, torNetz, balkenBilder, dunst: () => DU.a,
    // Der eingebaute Pilot spielt (true, ein Name aus kern.GUETE oder { … }) oder die Hand (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
