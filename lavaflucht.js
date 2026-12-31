/*
 * lavaflucht.js – Lavaflucht
 * ---------------------------------------------------------------------------
 * Ein Maulwurf gräbt sich in die Tiefe, hinter ihm fliesst die Lava durch genau
 * den Gang, den er gräbt. Erde, Lava, Wasser und Gas sind ein Feld aus Zellen:
 * Gerade hinunter schiesst die Lava schneller, als er gräbt, um die Ecke wird sie
 * langsam, Wasser macht sie zu Stein, und durch Decken frisst sie sich mit der
 * Zeit hindurch. Sie wird stetig schneller; nach spätestens zwei Minuten hat sie
 * jeden. Wer hinunter und wieder hinauf gräbt, baut ein Becken: Dort staut sie
 * sich und erstarrt an der Kante eine Weile. Punkte: 1 je Meter Tiefe, 25 je Gold,
 * 60 je Edelstein, 5 je zwei Zellen, die sie im Becken steigt. Acht Schichten mit je einer neuen Sache (Garten, Lehm mit Wasser, alte Mine,
 * Saurierfriedhof, Kristallhöhlen, Gas, See, Fels mit Brocken), danach gemischt.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 */
(() => {
  "use strict";

  // KERN-ANFANG (die Prüfungen lesen den Kern von hier bis KERN-ENDE und
  // rechnen damit ohne Browser)
  const kern = (() => {
    // 16,5 ms: Zwei Schritte sind genau eine Probe der Aufzeichnung (33 ms).
    const TAKT_MS = 16.5, HZ = 1000 / TAKT_MS, DT = TAKT_MS / 1000, EIN = 2;
    const PI = 3.141592653589793, TAU = 2 * PI;
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    const wurzel = Math.sqrt;
    const laenge = (x, y) => Math.sqrt(x * x + y * y);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Der Winkel eines Pfeils (wie atan2), auf etwa 0,0001 genau, überall gleich.
    function winkel(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y; if (ax + ay === 0) return 0;
      const q = ax > ay ? ay / ax : ax / ay, s = q * q;
      let w = q * (0.99997726 + s * (-0.33262347 + s * (0.19354346 + s * (-0.11643287 + s * (0.05265332 - 0.01172120 * s)))));
      if (ay > ax) w = PI / 2 - w; if (x < 0) w = PI - w; return y < 0 ? -w : w;
    }
    // Der Unterschied zweier Winkel, −PI bis PI
    const dreh = (a, b) => { const d = a - b; return d - TAU * Math.floor(d / TAU + 0.5); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // -----------------------------------------------------------------------
    // Die Erde ist ein Feld aus Zellen, 72 breit und nach unten endlos. Im
    // Speicher liegt ein Ring von 512 Zeilen; oben fällt weg, was der Lava
    // gehört, unten wächst Schicht um Schicht nach.
    // -----------------------------------------------------------------------
    const B = 72, R = 512, RM = R - 1;
    const ERDE = 0, LUFT = 1, FELS = 2, LAVA = 3, WASSER = 4, STEIN = 5, KNOCHEN = 6, GAS = 7, FEUER = 8, BROCKEN = 9, KRISTALL = 10, RAND = 11;
    //                 ERDE LUFT FELS LAVA WASS STEIN KNO GAS FEU BRO KRI RAND
    const FEST = [1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1], HART = [0, 0, 1, 0, 0, 0.7, 1, 0, 0, 0, 0.9, 0], NASS = [0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0];
    const K = {
      TAKT_MS, EIN, B, R, METER: 4, RICHTUNGEN: 64,
      TEMPO: 24, LAUF: 1.25, BREMSE: 0.17, DREH: 13, GRAB: 3.45, GREIF: 5.2,
      GOLD: 25, EDEL: 60, BECKEN: 7, STUFE: 2, STAU: 5, STEIGT: 0.12, HAELT: 550, LAEUFT: 0.3, HOLT: 1.25, KLIMMT: 0.07, AUSBRUCH: 0.3, FLIESST: 1.0, VORSPRUNG: 104, BR: 3.35, WACKEL: 0.5,
      // Schichten, von oben: Garten, Lehm, Mine, Fossilien, Kristall, Gas, See, Fels
      HOEHE: [130, 136, 153, 156, 140, 152, 150, 214],
      ZELLE: { ERDE, LUFT, FELS, LAVA, WASSER, STEIN, KNOCHEN, GAS, FEUER, BROCKEN, KRISTALL, RAND }, FEST,
    };
    // Wie schnell die Lava einen Gang hinunterschiesst (Zellen je Sekunde),
    // und wie gierig sie sich nach unten durch die Erde frisst. Beides steigt
    // stetig und hört nie auf: Um die Ecke läuft sie rund ein Drittel davon,
    // nach gut einer Minute also so schnell, wie er gräbt, danach schneller.
    const lavaTempo = (t) => { const u = Math.max(0, t - 15), e = Math.max(0, t - 95); return 33 + 0.2 * t + (0.5 + 0.00016 * u * u) * u + 0.3 * e * e; };
    const lavaFrass = (t) => 0.01 + 0.0003 * t;
    // Wie viele Takte die Kruste auf einem vollen Becken hält: Je heisser die Lava, desto kürzer.
    const krusteHaelt = (t) => K.HAELT * clamp(1.2 - t / 110, 0.1, 1);
    // Wo der Rasen beginnt: rechts steigt er zum Vulkan an.
    const rasen = (x) => { const u = Math.max(0, x - 40) / 31; return 16 - Math.floor(9 * u * u + 0.5); };

    const zelle = (S, x, y) => (x < 0 || x >= B ? RAND : y < S.oben ? LUFT : S.w[(y & RM) * B + x]);
    function setz(S, x, y, v) {
      if (x < 0 || x >= B || y < S.oben) return; const r = y & RM, i = r * B + x, a = S.w[i]; if (a === v) return;
      if (a === LAVA) S.fl[r] -= 1; else if (NASS[a]) S.na[r] -= 1;
      if (v === LAVA) { S.fl[r] += 1; if (y > S.lu) S.lu = y; } else if (NASS[v]) { S.na[r] += 1; if (y > S.nu) S.nu = y; }
      S.w[i] = v; S.pr[i] = 0;
      // Fürs Bild: welche Kacheln (4 × 4 Zellen) neu zu malen sind, samt den Nachbarn, die den Rand mitzeichnen
      if (FEST[a] || FEST[v]) { const k = S.kachel, l = Math.max(0, x - 2) >> 2, m = Math.min(B - 1, x + 2) >> 2, o = (((y - 2) & RM) >> 2) * 18, u = (((y + 2) & RM) >> 2) * 18; k[o + l] += 1; if (m !== l) k[o + m] += 1; if (u !== o) { k[u + l] += 1; if (m !== l) k[u + m] += 1; } }
    }
    // Ein Klecks mit welligem Rand; nur: wird nur dort gesetzt, wo das ist
    function klecks(S, cx, cy, a, b, v, nur = -1) {
      const p = S.z() * TAU, q = S.z() * TAU;
      for (let y = Math.floor(cy - b - 3); y <= cy + b + 3; y += 1) for (let x = Math.floor(cx - a - 3); x <= cx + a + 3; x += 1) {
        if (y >= S.bis || x < 0 || x >= B) continue; const dx = (x - cx) / a, dy = (y - cy) / b, d = dx * dx + dy * dy; if (d > 1.7) continue;
        const u = winkel(dy, dx); if (d < 1 + 0.17 * sinus(u * 3 + p) + 0.1 * sinus(u * 5 + q) && (nur < 0 || zelle(S, x, y) === nur)) setz(S, x, y, v);
      }
    }
    // Ein Strich mit runden Enden, der dicker oder dünner werden darf
    function strich(S, x0, y0, x1, y1, r0, r1, v, nur = -1) {
      const l = laenge(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l)); for (let i = 0; i <= n; i += 1) {
        const f = i / n, cx = lerp(x0, x1, f), cy = lerp(y0, y1, f), r = lerp(r0, r1, f);
        for (let y = Math.floor(cy - r); y <= cy + r + 1; y += 1) for (let x = Math.floor(cx - r); x <= cx + r + 1; x += 1) if (y < S.bis && (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r && (nur < 0 || zelle(S, x, y) === nur)) setz(S, x, y, v);
      }
    }
    const wahl = (S, a, b) => a + (b - a) * S.z();
    function schatz(S, x, y, edel) { S.schaetze.push({ x: clamp(x, 5, B - 6), y, edel: Boolean(edel), weg: 0, nr: S.schatzNr += 1 }); }
    // Gold, wo noch Erde ist, und mit Abstand zum nächsten Stück
    function goldIn(S, y0, y1, edel) {
      for (let n = 0; n < 14; n += 1) { const x = Math.round(wahl(S, 6, B - 7)), y = Math.round(wahl(S, y0, y1)); if (zelle(S, x, y) !== ERDE || S.schaetze.some((g) => laenge(g.x - x, g.y - y) < 13)) continue; schatz(S, x, y, edel); return true; }
      return false;
    }
    function brockenIn(S, x, y) {
      for (let b = -4; b <= 4; b += 1) for (let a = -4; a <= 4; a += 1) if (zelle(S, x + a, y + b) !== ERDE) return false;
      const q = { x, y, px: x, py: y, v: 0, lage: 0, zeit: 0, glut: 0, roll: 0, proll: 0, nr: S.brockenNr += 1 }; S.brocken.push(q); brockenSetz(S, q, BROCKEN); return true;
    }
    function brockenSetz(S, q, v) { const r = K.BR, cx = Math.round(q.x), cy = Math.round(q.y); for (let b = -4; b <= 4; b += 1) for (let a = -4; a <= 4; a += 1) if (a * a + b * b <= r * r) { const c = zelle(S, cx + a, cy + b); if (v === BROCKEN ? c !== RAND : c === BROCKEN) setz(S, cx + a, cy + b, v); } }

    // Die Schichten. y0: erste Zeile, h: Höhe, k: wie hart (ab der zweiten Runde über 0)
    function schichtNeu(S) {
      const nr = S.lagen.length; let art = nr;
      if (nr > 7) { do art = 1 + Math.floor(S.z() * 7); while (art === S.lagen[nr - 1].art || art === S.lagen[nr - 2].art); }
      const y0 = S.bis, h = K.HOEHE[art], k = nr < 8 ? 0 : 0.5 + (nr - 8) * 0.25, y1 = y0 + h; S.lagen.push({ nr, art, y: y0, h }); if (S.lagen.length > 6) S.alt = S.lagen.length - 6;
      S.bis = y1; for (let y = y0; y < y1; y += 1) { const r = y & RM; S.fl[r] = 0; S.na[r] = 0; for (let x = 0; x < B; x += 1) { S.w[r * B + x] = ERDE; S.pr[r * B + x] = 0; S.ri[r * B + x] = x & 1 ? 1 : -1; } for (let x = 0; x < 18; x += 1) S.kachel[(r >> 2) * 18 + x] += 1; }
      const fels = (m, a0, a1, b0, b1) => { const n = Math.floor(m); for (let i = 0; i < n; i += 1) klecks(S, wahl(S, 3, B - 4), y0 + 8 + (h - 14) * (i + S.z() * 0.9) / n, wahl(S, a0, a1), wahl(S, b0, b1), FELS, ERDE); };
      const gold = (n, edel) => { for (let i = 0; i < n; i += 1) goldIn(S, y0 + 4 + (h - 8) * i / n, y0 + 4 + (h - 8) * (i + 1) / n, edel); };
      const deko = (was, x, y, o = {}) => S.deko.push({ was, x, y, s: S.z(), ...o });
      if (art === 0) {
        for (let x = 0; x < B; x += 1) for (let y = 0; y < rasen(x); y += 1) setz(S, x, y, LUFT);
        for (let y = 10; y < 25; y += 1) for (let x = 33; x <= 39; x += 1) if (y < 22 || (x - 36) * (x - 36) + (y - 21) * (y - 21) < 12) setz(S, x, y, LUFT);
        for (let i = 0; i < 6; i += 1) { const x = 5 + i * 12 + S.z() * 5; if (Math.abs(x - 36) > 7) deko("wurzel", x, rasen(Math.round(x)), { l: wahl(S, 14, 30) }); }
        // Das erste Gold liegt nah am Weg, das zweite schon seitlich.
        schatz(S, 36 + (S.z() < 0.5 ? -9 : 9), 52); schatz(S, S.z() < 0.5 ? 12 : 60, 74);
        for (let i = 0; i < 4; i += 1) klecks(S, i % 2 ? wahl(S, 4, 22) : wahl(S, 50, 68), 34 + i * 15 + S.z() * 6, wahl(S, 4, 7), wahl(S, 2.6, 3.8), FELS, ERDE);
        klecks(S, wahl(S, 30, 42), 78 + S.z() * 5, wahl(S, 7, 9), wahl(S, 3, 4), FELS, ERDE); for (let i = 0; i < 5; i += 1) klecks(S, 8 + i * 14 + S.z() * 6, 98 + S.z() * 24, wahl(S, 5, 7.5), wahl(S, 2.8, 4), FELS, ERDE);
        goldIn(S, 90, 106); goldIn(S, 108, 126);
        deko("knochen", wahl(S, 8, 26), 46); deko("wurm", wahl(S, 46, 64), 40); deko("topf", wahl(S, 48, 62), 62); deko("knochen", wahl(S, 40, 60), 84);
      } else if (art === 1) {
        for (let i = 0; i < 3; i += 1) klecks(S, i % 2 ? wahl(S, 12, 32) : wahl(S, 40, 60), y0 + 20 + i * 41 + S.z() * 10, wahl(S, 7.5, 11), wahl(S, 3.8, 5.4), WASSER, ERDE);
        fels(13 + k * 3, 5, 9, 2.8, 4.2); gold(5); deko("krug", wahl(S, 8, 64), y0 + 34); deko("krug", wahl(S, 8, 64), y0 + 88);
      } else if (art === 2) {
        let vx = 0; for (let i = 0; i < 3; i += 1) {
          const y = y0 + 20 + i * 47, links = (i + (S.schatzNr & 1)) % 2 === 0, a = links ? 3 : 18, b = links ? 53 : 68;
          for (let x = a; x <= b; x += 1) for (let c = 0; c < 8; c += 1) setz(S, x, y + c, LUFT);
          if (i && S.z() < 0.75) { for (let c = y - 39; c < y; c += 1) for (let x = -3; x <= 3; x += 1) setz(S, vx + x, c, LUFT); deko("leiter", vx, y - 39, { l: 47 }); }
          vx = Math.round(wahl(S, 24, 47)); for (let x = a + 5; x < b - 2; x += 13) deko("balken", x, y, { l: 8 }); deko("schiene", a, y + 7, { l: b - a });
          if (i === 1 || (k && i === 2)) { const x = links ? b - 7 : a + 7; deko("lore", x, y + 7); schatz(S, x - 2.2, y + 2); schatz(S, x + 2.2, y + 2); schatz(S, x, y + 1); } else { schatz(S, links ? a + 4 : b - 4, y + 5); }
          if (i < 2) goldIn(S, y + 13, y + 42); deko("lampe", (a + b) / 2, y);
        }
        fels(12 + k * 3, 5, 8, 2.8, 4.2); for (let i = 0; i < 2; i += 1) for (let n = 0; n < 8; n += 1) if (brockenIn(S, Math.round(wahl(S, 8, B - 9)), y0 + 38 + i * 47 + Math.round(S.z() * 18))) break;
      } else if (art === 3) {
        // Ein ganzes Gerippe: Rückgrat, Rippen, Schädel. Dazwischen passt ein Maulwurf durch.
        const s = S.z() < 0.5 ? 1 : -1, mx = B / 2, y = y0 + 26, X = (u) => mx + s * u; let vor = null;
        for (let u = -33; u <= 20; u += 1) { const yy = y + 5 * sinus((u + 33) / 53 * PI) * -1 + (u + 33) * 0.06; if (vor) strich(S, X(vor[0]), vor[1], X(u), yy, 1.9, 1.9, KNOCHEN); vor = [u, yy]; }
        for (let i = 0; i < 4; i += 1) { const u = -21 + i * 11.5, yy = y - 4, l = 24 - Math.abs(i - 1.4) * 4; strich(S, X(u), yy, X(u - 4.5), yy + l * 0.5, 1.7, 1.6, KNOCHEN); strich(S, X(u - 4.5), yy + l * 0.5, X(u - 1.5), yy + l, 1.6, 1.2, KNOCHEN); }
        klecks(S, X(27), y + 4, 7, 5.2, KNOCHEN); strich(S, X(24), y + 10, X(34), y + 12, 1.6, 1.3, KNOCHEN); klecks(S, X(28), y + 2.5, 1.9, 1.9, ERDE);
        schatz(S, X(-14), y + 12); schatz(S, X(8.5), y + 12); schatz(S, X(-2), y + 22, k > 0);
        for (let i = 0; i < 2; i += 1) { const yy = y0 + 86 + i * 32, l = (i & 1) === 0; strich(S, l ? 0 : B - 1, yy + wahl(S, -2, 2), l ? wahl(S, 26, 42) : wahl(S, 30, 46), yy + wahl(S, 2, 6), 2.1, 1.7, KNOCHEN); }
        for (let i = 0; i < 3; i += 1) goldIn(S, y0 + 64 + i * 28, y0 + 90 + i * 28); fels(7 + k * 3, 4, 7, 2.6, 4); for (let i = 0; i < 2; i += 1) for (let n = 0; n < 8; n += 1) if (brockenIn(S, Math.round(wahl(S, 8, B - 9)), y0 + 90 + i * 34 + Math.round(S.z() * 14))) break;
        deko("ammonit", wahl(S, 10, 60), y0 + 64); deko("ammonit", wahl(S, 10, 60), y0 + 118); deko("fisch", wahl(S, 14, 58), y0 + 100);
      } else if (art === 4) {
        for (let i = 0; i < 2; i += 1) {
          const l = (i + (S.schatzNr & 1)) % 2 === 0, cx = l ? wahl(S, 20, 27) : wahl(S, 45, 52), cy = y0 + 34 + i * 66, a = wahl(S, 16, 20), b = wahl(S, 9, 11.5); klecks(S, cx, cy, a, b, LUFT);
          for (let n = 0; n < 5; n += 1) { const u = (n - 2) * a * 0.38 + wahl(S, -1.5, 1.5), unten = (n + i) % 2 === 0, fy = unten ? cy + b * 0.95 : cy - b * 0.95; strich(S, cx + u, fy + (unten ? 2 : -2), cx + u + wahl(S, -4, 4), fy + (unten ? -1 : 1) * wahl(S, 6, 9.5), 2.4, 0.7, KRISTALL); }
          schatz(S, cx + (l ? -a + 2 : a - 2), cy + 1, true); if (i !== 1 || k) schatz(S, cx, cy + b + 7, true); goldIn(S, cy + 16, cy + 26);
        }
        fels(11 + k * 3, 5, 9, 2.8, 4.4); gold(3);
      } else if (art === 5) {
        const nGas = 6 + Math.floor(k); for (let i = 0; i < nGas; i += 1) { const x = wahl(S, 8, B - 9), y = y0 + 12 + (h - 24) * (i + S.z() * 0.6) / nGas; klecks(S, x, y, wahl(S, 5.5, 8.5), wahl(S, 4, 6), GAS, ERDE); if (i % 2 === 0) { const gx = clamp(x + (x < B / 2 ? 14 : -14), 6, B - 7), gy = Math.round(y + 2); if (zelle(S, Math.round(gx), gy) === ERDE) schatz(S, gx, gy, i % 4 === 2); } if (i % 3 === 0) deko("warnung", clamp(x + (x < B / 2 ? 13 : -13), 7, B - 8), y - 5); }
        fels(11 + k * 2, 5, 8.5, 2.8, 4.2); gold(4);
      } else if (art === 6) {
        const p = S.z() * TAU, ix = S.z() < 0.5 ? 20 : 52; for (let x = 0; x < B; x += 1) { const o = y0 + 16 + Math.round(3 * sinus(x * 0.16 + p) + 2 * sinus(x * 0.41 + p)), u = y0 + 60 + Math.round(4 * sinus(x * 0.1 + p * 2) + 2 * sinus(x * 0.3)); for (let y = o; y < u; y += 1) setz(S, x, y, y < y0 + 30 ? LUFT : WASSER); }
        klecks(S, ix, y0 + 36, 9, 9, ERDE); schatz(S, ix, y0 + 25, true); for (let i = 0; i < 3; i += 1) schatz(S, 12 + i * 24 + wahl(S, -5, 5), y0 + 52); fels(9 + k * 2, 5, 8, 2.6, 4); goldIn(S, y0 + 72, y0 + 86); goldIn(S, y0 + 96, y0 + 130);
        for (let i = 0; i < 4; i += 1) deko("fischli", wahl(S, 8, 64), y0 + 40 + S.z() * 12);
      } else {
        fels(15 + k * 2, 6, 11, 3, 5); const nBro = 12 + Math.floor(k * 2); for (let i = 0; i < nBro; i += 1) for (let n = 0; n < 6; n += 1) if (brockenIn(S, Math.round(wahl(S, 6, B - 7)), Math.round(y0 + 10 + (h - 20) * (i + S.z()) / nBro))) break;
        gold(6); gold(2, true);
      }
      // Wer schon alles gesehen hat, trifft die Dinge gemischt.
      if (k) { for (let i = 0; i < 2 + k; i += 1) brockenIn(S, Math.round(wahl(S, 6, B - 7)), Math.round(wahl(S, y0 + 10, y1 - 10))); if (art !== 5) for (let i = 0; i < 1 + k; i += 1) klecks(S, wahl(S, 8, B - 9), wahl(S, y0 + 10, y1 - 14), wahl(S, 4.5, 6.5), wahl(S, 3.5, 5), GAS, ERDE); if (art !== 1 && art !== 6) klecks(S, wahl(S, 12, 60), wahl(S, y0 + 20, y1 - 30), wahl(S, 7, 9), wahl(S, 3.6, 4.8), WASSER, ERDE); }
      // Der freie Weg: ein Streifen ohne harten Stein, der sich durch jede Schicht
      // schlängelt. Eine Sackgasse gibt es nirgends.
      for (let y = y0; y < y1; y += 1) {
        if (y % 24 === 0) S.wegZiel = wahl(S, 9, B - 10); S.wegX += clamp((S.wegZiel - S.wegX) * 0.08, -0.7, 0.7); const gx = Math.round(S.wegX);
        for (let x = gx - 5; x <= gx + 5; x += 1) { const v = zelle(S, x, y); if (v === FELS || v === KNOCHEN || v === KRISTALL) setz(S, x, y, ERDE); }
      }
      // Gold steckt nie in hartem Stein.
      for (const g of S.schaetze) if (g.y >= y0) for (let y = -3; y <= 3; y += 1) for (let x = -3; x <= 3; x += 1) { const v = zelle(S, Math.round(g.x) + x, Math.round(g.y) + y); if (v === FELS) setz(S, Math.round(g.x) + x, Math.round(g.y) + y, ERDE); }
    }

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, t: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        w: new Uint8Array(B * R), pr: new Uint16Array(B * R), ri: new Int8Array(B * R), fl: new Int16Array(R), na: new Int16Array(R), kachel: new Uint16Array(18 * 128),
        oben: 0, bis: 0, lu: 0, nu: 0, rs: 1, simL: 0, simN: 0, quell: new Uint8Array(B),
        lagen: [], alt: 0, lage: 0, schaetze: [], schatzNr: 0, brocken: [], brockenNr: 0, deko: [], wegX: 36, wegZiel: 36,
        x: 36, y: 20, px: 36, py: 20, w0: PI / 2, pw: PI / 2, soll: PI / 2, v: 0, hart: 0, imWasser: false, tiefst: 20, meter: 0, gold: 0, edel: 0,
        spur: [], spurAb: 0, vorn: -1, fern: 0, sperre: 0, ein: 0, abstand: 999, klemmt: 0, zischt: 0, brennt: 0,
        becken: [], beckenNr: 0, krusten: [], bau: null, grund0: 20, stau: 0, voll0: 0, frisch: false,
      };
      schichtNeu(S); schichtNeu(S); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Lava und Wasser geben Stein.
    // Das Wasser ringsum verdampft
    // zum Teil: Ein See löscht die Lava nicht für immer.
    function erstarre(S, x, y, x2, y2) {
      setz(S, x, y, STEIN); setz(S, x2, y2, STEIN);
      for (let b = -2; b <= 2; b += 1) for (let a = -2; a <= 2; a += 1) if (zelle(S, x2 + a, y2 + b) === WASSER && S.z() < 0.4) setz(S, x2 + a, y2 + b, LUFT);
      S.zischt += 1; if (S.zischt === 1) S.ereignis.push({ art: "zisch", x, y }); }
    function zuende(S, x, y) { setz(S, x, y, FEUER); S.pr[(y & RM) * B + x] = 10; S.brennt += 1; }

    // Wo ist die Lava in seinem Gang? vorn: der jüngste Punkt des Wegs, den sie
    // im Bild erreicht hat. Liegt sie weiter zurück, als das Feld reicht, läuft
    // sie dort nur noch als Zahl (fern) den Weg entlang, so schnell, wie sie es
    // auch im Feld täte, mindestens aber so schnell wie er: Geschenkt wird ihm
    // nichts, gewinnen kann er dort nur, was er ihr mit Becken abtrotzt.
    function vorneSuchen(S) {
      const n = S.spur.length; S.vorn = -1; S.ein = 0;
      for (let i = n - 1; i >= 0; i -= 1) { const p = S.spur[i]; if (p.y < S.oben) { S.ein = i + 1; break; } if (zelle(S, Math.round(p.x), Math.round(p.y)) === LAVA) { S.vorn = i; break; } }
      if (S.vorn >= 0) S.fern = S.spurAb + S.vorn; else if (!S.oben) S.fern = 0;
      S.abstand = S.t > K.FLIESST && n ? (n - 1 + S.spurAb - S.fern) * 2 : 999;
    }
    function fernTakt(S) {
      if (S.sperre > 0) S.sperre -= 1; if (S.vorn >= 0 || !S.oben) return; const i = Math.floor(S.fern) - S.spurAb, p = S.spur[S.ein];
      if (i >= S.ein) { if (p) for (let x = Math.max(0, Math.round(p.x) - 4); x <= Math.min(B - 1, Math.round(p.x) + 4); x += 1) S.quell[x] = 1; return; }
      if (S.sperre > 0) return; if (i < 0) { S.fern = S.spurAb; return; } const q = S.spur[i + 1]; if (!q) return; const f = (q.y - S.spur[i].y) / laenge(q.x - S.spur[i].x, q.y - S.spur[i].y);
      S.fern += (f < -0.25 ? K.KLIMMT / -f : Math.max(f > 0.93 ? 1 : K.LAEUFT, K.TEMPO * K.HOLT / S.takte)) / 2;
    }

    // Ein Takt der Lava, von unten nach oben. Jede Zelle fällt; liegt sie auf,
    // läuft sie schräg oder zur Seite; steht sie, drückt sie.
    function lavaTakt(S) {
      const { w, pr, ri, fl } = S;
      if (S.oben < 24) { for (let x = B - 3; x < B; x += 1) for (let y = rasen(x) - 4; y < rasen(x); y += 1) if (y >= S.oben && zelle(S, x, y) === LUFT) setz(S, x, y, LAVA); }
      // Am oberen Rand läuft nach, was darüber schon floss.
      if (S.oben) for (let x = 0; x < B; x += 1) if (S.quell[x] && zelle(S, x, S.oben) === LUFT) setz(S, x, S.oben, LAVA);
      const rs = S.rs = -S.rs, frass = S.frass, z = S.z; let tiefste = 0;
      for (let y = S.lu; y >= S.oben; y -= 1) {
        const r = y & RM; let rest = fl[r]; if (!rest) continue; if (!tiefste) tiefste = y;
        const o = r * B, u = ((y + 1) & RM) * B, a = ((y - 1) & RM) * B, dach = y > S.oben;
        for (let n = 0; n < B && rest > 0; n += 1) {
          const x = rs > 0 ? n : B - 1 - n, i = o + x; if (w[i] !== LAVA) continue; rest -= 1;
          const b = w[u + x], l = x > 0 ? w[i - 1] : RAND, q = x < B - 1 ? w[i + 1] : RAND, d = dach ? w[a + x] : LAVA;
          // Einzelne Tropfen, die dem Strom weit vorauseilen, kühlen ab: Es zählt der Strom.
          if (d !== LAVA && l !== LAVA && q !== LAVA && b !== LAVA && z() < 0.08) { setz(S, x, y, LUFT); continue; }
          if (b === LUFT) { setz(S, x, y, LUFT); setz(S, x, y + 1, LAVA); if (!tiefste || y + 1 > tiefste) tiefste = y + 1; continue; }
          if (b !== LAVA || l !== LAVA || q !== LAVA) {
            if (b === WASSER) { erstarre(S, x, y, x, y + 1); continue; } if (l === WASSER) { erstarre(S, x, y, x - 1, y); continue; } if (q === WASSER) { erstarre(S, x, y, x + 1, y); continue; }
            if (b === GAS) zuende(S, x, y + 1); if (l === GAS) zuende(S, x - 1, y); if (q === GAS) zuende(S, x + 1, y); if (d === GAS) zuende(S, x, y - 1);
            const s = ri[i] || 1, wurf = z(), neben = s > 0 ? q : l;
            if (neben === LUFT) {
              if (w[u + x + s] === LUFT && wurf < 0.56) { setz(S, x, y, LUFT); setz(S, x + s, y + 1, LAVA); ri[u + x + s] = s; if (y + 1 > tiefste) tiefste = y + 1; continue; }
              if (wurf < 0.47) { setz(S, x, y, LUFT); setz(S, x + s, y, LAVA); ri[i + s] = s; if (s === rs) n += 1; continue; }
            } else if (wurf < 0.6) ri[i] = -s;
            if (b === ERDE) { if (wurf > 1 - frass) setz(S, x, y + 1, LAVA); } else if (b === STEIN) { if (wurf > 0.93 && !inKruste(S, y + 1)) setz(S, x, y + 1, LAVA); } else if (b === FELS || b === KNOCHEN || b === KRISTALL) { if (wurf > 0.992) setz(S, x, y + 1, LAVA); }
            if (wurf > 0.9 && wurf < 0.925 && !inKruste(S, y)) { if (l === STEIN) setz(S, x - 1, y, LAVA); else if (q === STEIN) setz(S, x + 1, y, LAVA); }
          }
          // Druck: Steht die Lava anderswo höher, steigt sie hier, auch über einen Buckel.
          let p = dach ? (d === LAVA ? pr[a + x] + 8 : 0) : 60; if (l === LAVA && pr[i - 1] - 1 > p) p = pr[i - 1] - 1; if (q === LAVA && pr[i + 1] - 1 > p) p = pr[i + 1] - 1; if (b === LAVA && pr[u + x] - 9 > p) p = pr[u + x] - 9;
          pr[i] = p > 9000 ? 9000 : p; if (p >= 14 && d === LUFT && z() < K.STEIGT) setz(S, x, y - 1, LAVA);
        }
      }
      // Was sich eben nach unten durchgefressen hat, fliesst beim nächsten Mal mit.
      S.lu = Math.max(tiefste, S.oben); if (fl[(S.lu + 1) & RM]) S.lu += 1;
    }
    // Wasser fällt, Gas steigt, Feuer frisst sich durchs Gas.
    function nassTakt(S) {
      const { w, pr, ri, na } = S, rs = S.rs, z = S.z; let tiefste = 0; S.brennt = 0;
      for (let y = S.nu; y >= S.oben; y -= 1) {
        const r = y & RM; let rest = na[r]; if (!rest) continue; if (!tiefste) tiefste = y; const o = r * B, u = ((y + 1) & RM) * B;
        for (let n = 0; n < B && rest > 0; n += 1) {
          const x = rs > 0 ? n : B - 1 - n, i = o + x, v = w[i]; if (!NASS[v]) continue; rest -= 1; if (v === GAS) continue;
          if (v === FEUER) {
            if (pr[i] === 10) for (let k = 0; k < 4; k += 1) { const nx = x + (k === 0) - (k === 1), ny = y + (k === 2) - (k === 3), c = zelle(S, nx, ny); if (c === GAS) zuende(S, nx, ny); else if (c === ERDE && z() < 0.45) setz(S, nx, ny, LUFT); }
            if (pr[i] <= 1) setz(S, x, y, LUFT); else pr[i] -= 1; continue;
          }
          const b = w[u + x]; if (b === LUFT || b === GAS) { setz(S, x, y, b); setz(S, x, y + 1, WASSER); pr[u + x] = 1; if (y + 1 > tiefste) tiefste = y + 1; continue; }
          const l = x > 0 ? w[i - 1] : RAND, q = x < B - 1 ? w[i + 1] : RAND; if (b === WASSER && l === WASSER && q === WASSER) continue;
          if (b === LAVA) { erstarre(S, x, y, x, y + 1); continue; } if (l === LAVA) { erstarre(S, x, y, x - 1, y); continue; } if (q === LAVA) { erstarre(S, x, y, x + 1, y); continue; }
          const s = ri[i] || 1, neben = s > 0 ? q : l;
          if (neben === LUFT) { if (w[u + x + s] === LUFT) { setz(S, x, y, LUFT); setz(S, x + s, y + 1, WASSER); ri[u + x + s] = s; pr[u + x + s] = 1; if (y + 1 > tiefste) tiefste = y + 1; } else { setz(S, x, y, LUFT); setz(S, x + s, y, WASSER); ri[i + s] = s; pr[i + s] = 1; if (s === rs) n += 1; } }
          else { ri[i] = -s; if (pr[i] === 1 && z() < 0.012) setz(S, x, y, LUFT); }
        }
      }
      // Gas, von oben nach unten: Es steigt durch die Gänge der Lava entgegen.
      for (let y = Math.max(S.oben + 1, 1); y <= S.nu; y += 1) {
        const r = y & RM; let rest = na[r]; if (!rest) continue; const o = r * B, a = ((y - 1) & RM) * B;
        for (let n = 0; n < B && rest > 0; n += 1) {
          const x = rs > 0 ? n : B - 1 - n, i = o + x, v = w[i]; if (!NASS[v]) continue; rest -= 1; if (v !== GAS) continue;
          if (w[a + x] === LUFT) { setz(S, x, y, LUFT); setz(S, x, y - 1, GAS); continue; }
          const s = ri[i] || 1, neben = zelle(S, x + s, y); if (neben === LUFT && z() < 0.5) { setz(S, x, y, LUFT); setz(S, x + s, y, GAS); ri[i + s] = s; if (s === rs) n += 1; } else if (neben !== GAS) ri[i] = -s;
        }
      }
      S.nu = Math.max(tiefste, S.oben); if (S.brennt > 10) S.ereignis.push({ art: "knall", n: S.brennt });
    }

    // Felsbrocken: Fehlt der Boden, wackeln sie kurz und fallen dann durch den Gang.
    function brockenFrei(S, cx, cy) { const r = K.BR; for (let b = -4; b <= 4; b += 1) for (let a = -4; a <= 4; a += 1) if (a * a + b * b <= r * r && FEST[zelle(S, cx + a, cy + b)]) return false; return true; }
    function brockenTakt(S) {
      for (let n = S.brocken.length - 1; n >= 0; n -= 1) {
        const q = S.brocken[n]; q.px = q.x; q.py = q.y; q.proll = q.roll; if (q.y < S.oben + 6) { brockenSetz(S, q, LAVA); S.brocken.splice(n, 1); continue; } if (q.y > S.y + 90) continue;
        const cx = Math.round(q.x), cy = Math.round(q.y);
        if (q.lage === 0) {
          if ((S.tick + n) % 4) continue; let halt = 0, heiss = 0; for (let a = -2; a <= 2; a += 1) { const v = zelle(S, cx + a, cy + (Math.abs(a) === 2 ? 3 : 4)); if (FEST[v]) halt += 1; if (v === LAVA) heiss = 1; }
          for (let b = -4; b <= 4; b += 2) if (zelle(S, cx - 4, cy + b) === LAVA || zelle(S, cx + 4, cy + b) === LAVA || zelle(S, cx + (b >> 1), cy - 4) === LAVA) heiss = 1;
          if (heiss) { q.glut += 4 * DT * S.takte / 40; if (q.glut > 5) { brockenSetz(S, q, LAVA); S.brocken.splice(n, 1); continue; } }
          if (halt < 1) { q.lage = 1; q.zeit = 0; S.ereignis.push({ art: "wackelt", x: q.x, y: q.y }); }
        } else if (q.lage === 1) { q.zeit += DT; if (q.zeit >= K.WACKEL) { q.lage = 2; q.v = 8; } }
        else {
          q.v = Math.min(q.v + 70 * DT, 34); let weg = q.v * DT; brockenSetz(S, q, LUFT);
          q.rest = (q.rest || 0) + weg; let liegt = false, x = cx, y = cy;
          while (q.rest >= 1) { q.rest -= 1; if (brockenFrei(S, x, y + 1)) y += 1; else { const s = q.dir || (S.z() < 0.5 ? 1 : -1); if (brockenFrei(S, x + s, y + 1)) { x += s; y += 1; q.dir = s; } else if (brockenFrei(S, x - s, y + 1)) { x -= s; y += 1; q.dir = -s; } else { liegt = true; break; } q.roll += (q.dir || 1) * 0.3; } }
          q.x = x; q.y = y; if (liegt) { q.rest = 0; q.lage = 0; S.ereignis.push({ art: "rumms", x, y, v: q.v }); q.v = 0; } brockenSetz(S, q, BROCKEN);
          if (!liegt && laenge(S.x - q.x, S.y - q.y) < K.BR + 2.3 && S.y > q.y - 1) { S.opfer = q; ende(S, "brocken"); return; }
        }
      }
    }

    // Der Maulwurf: immer am Graben, in die Richtung, in die man zieht.
    function maulwurf(S, H) {
      S.px = S.x; S.py = S.y; S.pw = S.w0; if (H.c) S.soll = (H.a % K.RICHTUNGEN) * TAU / K.RICHTUNGEN;
      S.w0 += clamp(dreh(S.soll, S.w0), -K.DREH * DT, K.DREH * DT); const cx = cosinus(S.w0), cy = sinus(S.w0), vx = S.x + cx * 1.1, vy = S.y + cy * 1.1, g = K.GRAB;
      let hart = 0, luft = 0, erde = 0, nass = 0;
      const x0 = Math.floor(vx - g), y0 = Math.floor(vy - g); for (let y = y0; y <= y0 + 8; y += 1) for (let x = x0; x <= x0 + 8; x += 1) { const dx = x - vx, dy = y - vy; if (dx * dx + dy * dy > g * g) continue; const v = zelle(S, x, y); if (HART[v]) hart += HART[v]; else if (v === ERDE) erde += 1; else if (v === LUFT || v === GAS) luft += 1; else if (v === WASSER) nass += 1; }
      S.hart = clamp(hart / 3.2, 0, 1); S.imWasser = nass > 12; S.frisch = erde + hart > 6; const frei = hart + erde < 1.5 && luft > 20;
      const soll = K.TEMPO * (frei ? K.LAUF : 1) * lerp(1, K.BREMSE, S.hart); S.v += clamp(soll - S.v, -200 * DT, 90 * DT);
      let x = S.x + cx * S.v * DT, y = S.y + cy * S.v * DT;
      for (const q of S.brocken) { const dx = x - q.x, dy = y - q.y, d = laenge(dx, dy), m = K.BR + 2.5; if (d < m && d > 0.01 && q.lage !== 2) { x = q.x + dx / d * m; y = q.y + dy / d * m; } }
      const sx = S.x, sy = S.y; S.x = clamp(x, 3.6, B - 4.6); S.y = Math.max(y, rasen(Math.round(S.x)) + 2.5, S.oben + 5);
      // Klemmt er zwischen Brocken, zerbröselt nach einer halben Sekunde der nächste.
      S.klemmt = laenge(S.x - sx, S.y - sy) < S.v * DT * 0.35 ? S.klemmt + DT : 0;
      if (S.klemmt > 0.5) { S.klemmt = 0; let nah = null; for (const q of S.brocken) if (!nah || laenge(q.x - S.x, q.y - S.y) < laenge(nah.x - S.x, nah.y - S.y)) nah = q; if (nah && laenge(nah.x - S.x, nah.y - S.y) < 8) { brockenSetz(S, nah, LUFT); S.brocken.splice(S.brocken.indexOf(nah), 1); S.ereignis.push({ art: "bricht", x: nah.x, y: nah.y }); } }
      // Der Gang
      const r = g * g; for (let yy = Math.floor(S.y - g); yy <= S.y + g + 1; yy += 1) for (let xx = Math.floor(S.x - g); xx <= S.x + g + 1; xx += 1) { const dx = xx - S.x, dy = yy - S.y; if (dx * dx + dy * dy > r) continue; const v = zelle(S, xx, yy); if (v === ERDE || v === FELS || v === STEIN || v === KNOCHEN || v === KRISTALL) setz(S, xx, yy, LUFT); }
      const e = S.spur[S.spur.length - 1]; if (!e || laenge(S.x - e.x, S.y - e.y) >= 2) { S.spur.push({ x: S.x, y: S.y }); if (S.spur.length > 1500) { S.spur.shift(); S.spurAb += 1; } }
    }

    // Becken: Geht der Gang hinunter und wieder hinauf, muss sich die Lava dort
    // erst stauen, bis sie an die Kante kommt. Gemerkt wird der Weg hinauf, alle
    // zwei Zellen ein Punkt, und nur, wo er frisch gräbt. Jeder Punkt, den die
    // Lava erreicht, zählt; ist das Becken voll, erstarrt sie an der Kante, und
    // die Kruste hält, bis sie von unten durchgeschmolzen ist.
    function beckenBauen(S) {
      const b = S.bau;
      if (!b) {
        if (S.y >= S.grund0) S.grund0 = S.y; else if (S.grund0 - S.y > K.BECKEN) {
          let i = S.spur.length - 1, k = S.grund0; const p = []; while (i > 0 && S.spur[i].y < S.grund0 - 2.2) i -= 1;
          for (; i < S.spur.length; i += 1) { const q = S.spur[i]; if (q.y <= k - K.STUFE) { k = q.y; p.push({ x: Math.round(q.x), y: Math.round(q.y), i: S.spurAb + i }); } }
          S.bau = { nr: S.beckenNr += 1, y: S.grund0, kante: S.y, x: S.x, p, n: 0 }; S.becken.push(S.bau);
        }
        return;
      }
      // Über die Kante: Die Lava läuft dort dem Boden nach, dreieinhalb Zellen tiefer als er.
      if (S.y > b.kante + 3) { while (b.p.length && b.p[b.p.length - 1].y < b.kante + 4) b.p.pop(); S.bau = null; S.grund0 = S.y; return; }
      while (S.y < b.kante - K.STUFE) { b.kante -= K.STUFE; if (S.frisch) { b.x = S.x; b.p.push({ x: Math.round(S.x), y: Math.round(b.kante), i: S.spurAb + S.spur.length - 1 }); } }
    }
    function beckenFuellen(S) {
      for (let n = S.becken.length - 1; n >= 0; n -= 1) {
        const b = S.becken[n]; let neu = 0; while (b.n < b.p.length - (b === S.bau ? 3 : 0)) { const q = b.p[b.n]; if (q.y > S.oben ? zelle(S, q.x, q.y) !== LAVA : S.fern < q.i) break; b.n += 1; neu += K.STAU; }
        const voll = b !== S.bau && b.n >= b.p.length, q = b.p[b.n - 1];
        if (neu && q) { S.punkte += neu; S.stau += neu; S.ereignis.push({ art: "becken", nr: b.nr, x: q.x, y: q.y, p: neu, summe: b.n * K.STAU, voll }); }
        if (voll) { S.becken.splice(n, 1); if (b.n > 1 && q) { S.sperre = krusteHaelt(S.t); S.voll0 += 1; if (q.y > S.oben + 6) kruste(S, q.x, q.y); } }
      }
    }
    // Die Kruste: vier Zeilen Stein quer durch den Gang, von (x, y) aus, so weit
    // er offen ist. Sie glüht von unten durch, eine Zeile nach der anderen.
    function kruste(S, x, y) {
      const z = []; for (let b = 3; b >= 0; b -= 1) { const l = []; for (const s of [1, -1]) for (let a = s > 0 ? 0 : 1; a < 14; a += 1) { const v = zelle(S, x + a * s, y + b); if ((v !== LAVA && v !== LUFT) || laenge(x + a * s - S.x, y + b - S.y) < 6) break; l.push(x + a * s); } z.push(l); }
      if (!z.some((l) => l.length)) return; const k = { x, y, z, t: 0, n: 0, h: krusteHaelt(S.t) }; z.forEach((l, i) => { for (const c of l) setz(S, c, y + 3 - i, STEIN); }); for (let b = 1; b < 7; b += 1) for (const c of z[3]) if (zelle(S, c, y - b) === LAVA) setz(S, c, y - b, STEIN); S.krusten.push(k); S.ereignis.push({ art: "kruste", x, y: y + 1 });
    }
    // Eine Kruste schmilzt nur nach ihrer eigenen Uhr, nicht am erstbesten Tropfen.
    function inKruste(S, y) { for (const k of S.krusten) if (y >= k.y && y < k.y + 4) return true; return false; }
    function krustenTakt(S) {
      for (let n = S.krusten.length - 1; n >= 0; n -= 1) {
        const k = S.krusten[n]; k.t += 1; while (k.n < 4 && k.t >= k.h * (k.n + 1) / 4) { const y = k.y + 3 - k.n; for (const x of k.z[k.n]) if (zelle(S, x, y) === STEIN) setz(S, x, y, LAVA); k.n += 1; }
        if (k.n > 3 || k.y < S.oben - 3) S.krusten.splice(n, 1);
      }
    }

    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; S.t = S.tick * DT; maulwurf(S, H); beckenBauen(S);
      if (S.y > S.tiefst) S.tiefst = S.y; const m = Math.floor((S.tiefst - 20) / K.METER); if (m > S.meter) { S.punkte += m - S.meter; S.meter = m; }
      for (let i = S.schaetze.length - 1; i >= 0; i -= 1) {
        const g = S.schaetze[i]; if (g.y < S.oben) { S.schaetze.splice(i, 1); continue; } if (g.y > S.y + 12) continue;
        if (laenge(g.x - S.x, g.y - S.y) < K.GREIF) { const p = g.edel ? K.EDEL : K.GOLD; S.punkte += p; if (g.edel) S.edel += 1; else S.gold += 1; S.schaetze.splice(i, 1); S.ereignis.push({ art: "schatz", x: g.x, y: g.y, edel: g.edel, p }); }
        else if (zelle(S, Math.round(g.x), Math.round(g.y)) === LAVA) { S.schaetze.splice(i, 1); S.ereignis.push({ art: "schmilzt", x: g.x, y: g.y, edel: g.edel }); }
      }
      while (S.lage + 1 < S.lagen.length && S.y >= S.lagen[S.lage + 1].y) { S.lage += 1; S.ereignis.push({ art: "schicht", nr: S.lage, was: S.lagen[S.lage].art }); }
      brockenTakt(S); if (S.aus) return;
      // Oben fällt weg, was weit zurückliegt; steht dort Lava, drückt sie weiter von oben herein.
      const oben = Math.max(0, Math.floor(S.tiefst) - K.VORSPRUNG); while (S.oben < oben) { const o = (S.oben & RM) * B; for (let x = 0; x < B; x += 1) S.quell[x] = S.w[o + x] === LAVA ? 1 : 0; S.oben += 1; }
      while (S.deko.length && S.deko[0].y < S.oben - 40) S.deko.shift();
      if (S.bis < S.tiefst + 130) schichtNeu(S);
      S.zischt = 0; S.takte = lavaTempo(S.t); S.frass = lavaFrass(S.t);
      if (S.t > K.AUSBRUCH && S.t - DT <= K.AUSBRUCH) S.ereignis.push({ art: "ausbruch" });
      if (S.t > K.FLIESST) { S.simL += S.takte * DT; while (S.simL >= 1) { S.simL -= 1; lavaTakt(S); fernTakt(S); krustenTakt(S); } }
      S.simN += 46 * DT; while (S.simN >= 1) { S.simN -= 1; nassTakt(S); }
      // Wie weit ist die Lava im eigenen Gang noch weg (in Zellen)?
      if (S.tick % 4 === 0) { vorneSuchen(S); beckenFuellen(S); }
      // Erwischt?
      let heiss = 0, brennt = 0; const mx = Math.round(S.x), my = Math.round(S.y); for (let y = -2; y <= 2; y += 1) for (let x = -2; x <= 2; x += 1) if (x * x + y * y < 5) { const v = zelle(S, mx + x, my + y); if (v === LAVA) heiss += 1; else if (v === FEUER) brennt += 1; }
      if (heiss > 2) ende(S, "lava"); else if (brennt > 1) ende(S, "gas");
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht. Die letzte Zahl fasst das ganze Zellfeld zusammen.
    function abdruck(S) { let p = 2166136261; const w = S.w; for (let i = 0; i < w.length; i += 1) p = Math.imul(p ^ w[i], 16777619); return [S.tick, S.punkte, Math.round(S.x * 1e6), Math.round(S.y * 1e6), S.meter, S.gold, S.edel, S.oben, p >>> 0]; }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. Er schaut sich die Erde vor
    // sich in Feldern von drei Zellen an, rechnet aus, wie lange er wohin
    // braucht, und nimmt, was sich lohnt: Gold, Wasser, sonst schräg hin und her.
    //   verzug: Schritte zwischen zwei Blicken · fehler: Zittern (rad) · sicht: so weit nach unten (Zellen)
    //   wach: wie gut er auf die Lava achtet
    const GUETE = {
      neuling: { verzug: 38, fehler: 0.6, sicht: 24, wach: 0.2 }, geuebt: { verzug: 20, fehler: 0.3, sicht: 28, wach: 0.7, t0: 0.5, t1: 0.7, hoch: 14, vor: 120 },
      koenner: { verzug: 14, fehler: 0.12, sicht: 48, wach: 1, t0: 0.5, t1: 0.7, hoch: 20, vor: 60 }, perfekt: { verzug: 8, fehler: 0.03, sicht: 60, wach: 1, t0: 0.6, t1: 0.75, hoch: 24, vor: 50 },
    };
    const PX = 24, PY = 27, PO = 15;
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, seite: (Number(o.saat) || 1) & 1 ? 1 : -1, weg: [], lang: 0, wende: 20, H: { a: 16, b: 0, c: 1 }, roh: new Float64Array(PX * PY), last: new Float64Array(PX * PY), altX: -99, altY: -99, zeit: new Float64Array(PX * PY), her: new Int16Array(PX * PY) }; }
    function umschau(S, P) {
      const oy = Math.floor(S.y / 3) - 5, { roh, last, zeit, her } = P, tief = 5 + Math.ceil(P.sicht / 3);
      for (let j = 0; j < PY; j += 1) for (let i = 0; i < PX; i += 1) {
        let k = 1; if (j <= tief) for (let b = 0; b < 3; b += 1) for (let a = 0; a < 3; a += 1) { const v = zelle(S, i * 3 + a, (oy + j) * 3 + b); if (HART[v]) k += HART[v] * 0.44; else if (v === BROCKEN) k += 1; else if (v === LAVA || v === FEUER) k += 5; else if (v === GAS) k += 0.5; else if (v === LUFT) k -= 0.02; }
        if (i === 0 || i === PX - 1) k += 0.6; roh[j * PX + i] = k * 0.125; zeit[j * PX + i] = 1e9; her[j * PX + i] = -1;
      }
      if (P.wach >= 0.7) for (const b of S.brocken) if (Math.abs(b.y - S.y) < 60) for (let n = 0; n < (b.lage ? 10 : 4); n += 1) { const j = Math.floor((b.y + 3 + n * 3) / 3) - oy, i = Math.floor(b.x / 3); if (j >= 0 && j < PY) for (let a = -1; a <= 1; a += 1) if (i + a >= 0 && i + a < PX) roh[j * PX + i + a] += b.lage ? 0.5 : 0.12; }
      // Der Maulwurf ist gut zwei Felder breit: Es zählt auch, was daneben liegt.
      for (let j = 0; j < PY; j += 1) for (let i = 0; i < PX; i += 1) { const q = j * PX + i; last[q] = roh[q] * 0.4 + (roh[i > 0 ? q - 1 : q] + roh[i < PX - 1 ? q + 1 : q] + roh[j > 0 ? q - PX : q] + roh[j < PY - 1 ? q + PX : q]) * 0.15; }
      const si = clamp(Math.floor(S.x / 3), 0, PX - 1); zeit[5 * PX + si] = 0; let neu = true;
      for (let r = 0; r < 14 && neu; r += 1) { neu = false; const hin = r % 2 === 0; for (let n = 0; n < PX * PY; n += 1) {
        const q = hin ? n : PX * PY - 1 - n, i = q % PX, j = (q - i) / PX; let best = zeit[q];
        for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) { if ((!a && !b) || i + a < 0 || i + a >= PX || j + b < 0 || j + b >= PY) continue; const m = (j + b) * PX + i + a, t = zeit[m] + (last[q] + last[m]) * (a && b ? 0.7071 : 0.5) + (b > 0 ? 0.05 : 0); if (t < best - 1e-9) { best = t; her[q] = m; neu = true; } }
        zeit[q] = best;
      } }
      return oy;
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      P.warte -= 2; if (P.warte > 0) return P.H; P.warte = P.verzug * (0.75 + 0.5 * P.z());
      const oy = umschau(S, P), { zeit, her } = P;
      // Wer Becken baut, gräbt eine Welle: ein Stück quer, steil hinauf, über die Kante und tief
      // genug wieder hinunter – und nur, wo ringsum noch frische Erde ist.
      if (P.weg.length) { const q = P.weg[0]; if (laenge(q[0] - S.x, q[1] - S.y) < 5 || (P.lang += P.verzug) > 90) { P.weg.shift(); P.lang = 0; if (!P.weg.length) P.wende = S.y; } }
      else if (P.hoch && S.t > 3 && S.y - P.wende > 10 && S.abstand > P.vor) for (const s of [P.seite, -P.seite]) {
        const h = P.hoch, W = [[9, 4], [15, 2 - h * 0.5], [18, 4 - h], [24, 4 - h], [28, 6 - h * 0.4], [30, 16]].map(([a, b]) => [S.x + s * a, S.y + b]); if (W[5][0] < 5 || W[5][0] > B - 6) continue;
        let gut = 0, alle = 0, a = [S.x + s * 6, S.y + 2]; for (const q of W) { const l = laenge(q[0] - a[0], q[1] - a[1]); for (let i = 0; i < l; i += 2) for (let k = 0; k < 5; k += 1) { alle += 1; if (zelle(S, Math.round(lerp(a[0], q[0], i / l)) + (k === 1 ? 5 : k === 2 ? -5 : 0), Math.round(lerp(a[1], q[1], i / l)) + (k === 3 ? 5 : k === 4 ? -5 : 0)) === ERDE) gut += 1; } a = q; }
        if (gut > alle * 0.93) { P.weg = W; P.lang = 0; P.seite = s; break; }
      }
      if (S.x > B - 14) P.seite = -1; else if (S.x < 13) P.seite = 1;
      // Wie dicht die Lava dran ist: 0 (im Nacken) bis 1 (weit weg)
      const luft = clamp((S.abstand - 24) / 60, 0, 1), ort = (x, y) => { const i = clamp(Math.floor(x / 3), 0, PX - 1), j = Math.floor(y / 3) - oy; return j < 0 || j >= PY ? -1 : j * PX + i; };
      // Lava, die sich von oben durch die Erde frisst: 0 (gleich da) bis 1 (weit weg)
      let decke = 1; if (P.wach >= 1) for (let y = Math.floor(S.y) - 26; y < S.y; y += 1) for (let x = Math.floor(S.x) - 14; x < S.x + 15; x += 2) if (zelle(S, x, y) === LAVA) { const d = laenge(x - S.x, y - S.y); decke = Math.min(decke, clamp((d - 7) / 14, 0, 1)); }
      let best = 0, ziel = -1;
      for (const g of S.schaetze) { const n = ort(g.x, g.y), dy = g.y - S.y; if (n < 0 || dy > P.sicht || dy < -6 || (P.wach < 0.7 && (g.nr * 7) % 10 < 2)) continue; const t = zeit[n]; if (P.wach >= 0.7 && t * 22 > S.abstand) continue; let wert = (g.edel ? 60 : 25) / (t + 0.7); if (dy < 4) wert *= (0.6 + 0.4 * luft) * (0.3 + 0.7 * decke); if (laenge(g.x - P.altX, g.y - P.altY) < 4) wert *= 1.5; if (wert > best && wert > 5 + 7 * (1 - luft) * P.wach) { best = wert; ziel = n; } }
      if (P.wach >= 0.7 && S.abstand < 70) for (let n = PX * 6; n < PX * PY; n += 1) { const i = n % PX, j = (n - i) / PX; if (zeit[n] > 2.2 || zelle(S, i * 3 + 1, (oy + j) * 3 + 1) !== WASSER || S.imWasser) continue; const wert = 26 * (1.1 - luft) / (zeit[n] + 0.5); if (wert > best) { best = wert; ziel = n; } }
      if (P.weg.length) ziel = ort(clamp(P.weg[0][0], 5, B - 6), P.weg[0][1]);
      if (ziel < 0) { const st = lerp(P.steil ?? 0.95, lerp(lerp(P.t0 ?? 0.4, P.t1 ?? 0.95, luft), 1.25, S.abstand > 30 ? 1 - decke : 0), P.wach); let wenig = 1e9; for (let r = 5; r < 9; r += 1) for (let o = -5; o <= 5; o += 1) { const u = (P.seite > 0 ? st : PI - st) + o * 0.26, n = ort(clamp(S.x + cosinus(u) * r * 3, 2, B - 3), S.y + sinus(u) * r * 3); if (n < 0) continue; const k = zeit[n] / r + Math.abs(o) * 0.012; if (k < wenig) { wenig = k; ziel = n; } } }
      P.altX = (ziel % PX) * 3 + 1.5; P.altY = (oy + Math.floor(ziel / PX)) * 3 + 1.5; let n = ziel; const nah = PX * 5 + clamp(Math.floor(S.x / 3), 0, PX - 1); for (let k = 0; k < 90 && her[n] >= 0; k += 1) { const m = her[n], i = m % PX, j = (m - i) / PX; if (laenge(i * 3 + 1.5 - S.x, (oy + j) * 3 + 1.5 - S.y) < 7 || m === nah) break; n = m; }
      const i = n % PX, j = (n - i) / PX; let w = winkel((oy + j) * 3 + 1.5 - S.y, i * 3 + 1.5 - S.x); for (const g of S.schaetze) if (laenge(g.x - S.x, g.y - S.y) < 11 && ort(g.x, g.y) === ziel) w = winkel(g.y - S.y, g.x - S.x);
      w += (P.z() + P.z() - 1) * P.fehler; const h = Math.round(w / TAU * K.RICHTUNGEN); P.H.a = ((h % K.RICHTUNGEN) + K.RICHTUNGEN) % K.RICHTUNGEN; P.H.c = 1; return P.H;
    }

    return { K, DT, HZ, GUETE, B, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot, zelle, setz, rasen, lavaTempo, lavaFrass, krusteHaelt, lavaTakt, nassTakt, brockenTakt, klecks, brockenIn };
  })();
  // KERN-ENDE

  const host = document.getElementById("lvf-stage");
  if (document.body.dataset.page !== "lavaflucht" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("lavaEscape");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.lavaflucht", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, dauer: 0,
    zeit: 0, rest: 0,       // Bildzeit in s; angesparte Schritte (0 bis 1: wie weit zum nächsten)
    ms: 0,                  // Spielzeit in ms (Uhr der Aufzeichnung)
    halt: 0, ruck: 0, blitz: 0, neuling: false,
    autopilot: null, autopilotArt: null, zugNr: 0, zugVor: null, stumm: false,
  };
  // Der Lauf, der im Bild ist
  const lauf = () => (state.demo ? state.demo.S : state.S);
  let shell = null, feld = null, canvas = null, g = null, promptEl = null;
  let frame = null, last = 0, stepTimer = null, gegner = null, aufnahme = null, zuschauer = null;
  const clearStep = () => { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } };
  const stopLoop = () => { if (frame) { window.cancelAnimationFrame(frame); frame = null; } };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map(); let kulissen = [];
  function ton(id, o = {}, pause = 50) {
    if (state.stumm || state.demo) return;
    const ms = performance.now(); if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms); klang()?.ton?.(id, o);
  }
  // Schleifen (Wind, Publikum …): hier anstellen, in kulissenTakt nachführen
  let kGrollen = null, kGraben = null;
  function kulissenAn() { kulissenAus(); const k = klang(); kGrollen = k?.kulisse?.("lavaflucht.grollen", { laut: 0 }) || null; kGraben = k?.kulisse?.("lavaflucht.graben", { laut: 0 }) || null; kulissen = [kGrollen, kGraben]; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; kGrollen = kGraben = null; }
  // Je näher die Lava im Gang ist, desto lauter grollt es; am Stein kratzt es heller als in der Erde.
  function kulissenTakt(S) { if (!S || !kGrollen) return; const nah = S.aus ? 0 : clamp(1 - (S.abstand - 8) / 80, 0, 1); kGrollen.setze(nah); kGrollen.laut(S.aus ? 0 : 0.12 + 0.88 * nah * nah); kGraben?.setze(0.3 + 0.6 * S.hart); kGraben?.laut(S.aus || state.phase === "bereit" ? 0 : 0.22 + 0.5 * S.hart); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Zelle; ox, oy: wo die linke Kante der Welt und die
  // oberste Zeile der Kamera liegen; oben: wie viel die Leiste verdeckt.
  // Überall sind gleich viele Zellen breit und gleich viele hoch zu sehen
  // (SICHT); was auf einem hohen Schirm darunter noch Platz hat, liegt im Dunkeln.
  const { B, zelle, rasen } = kern, Z = K.ZELLE, FEST = K.FEST, SICHT = 88, VOR = 0.36;
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 5, ox: 0, oy: 56, oben: 56, quer: false, reihen: 120, vor: 12 };
  const kamera = { y: 0 };
  function buildPlatz() {
    const platz = shell.el("div", "lvf-platz"); feld = shell.el("div", "lvf-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "lvf-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = Math.round((leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56) * dpr) / dpr;
    // Der Name der Schicht steht unter allem, was oben im Bild liegt.
    view.frei = view.oben; for (const e of host.querySelectorAll(".gs-leiste, .lv-leiste")) { const k = e.getBoundingClientRect(); if (k.height) view.frei = Math.max(view.frei, k.bottom - feld.getBoundingClientRect().top); }
    planen(); vormalen();
  }
  function planen() {
    view.s = Math.min(view.cssW / B, (view.cssH - view.oben) / SICHT); view.ox = Math.round((view.cssW - B * view.s) / 2 * view.dpr) / view.dpr; view.oy = view.oben;
    view.vor = Math.ceil(view.oben / view.s) + 1; view.reihen = view.vor + Math.ceil((view.cssH - view.oben) / view.s) + 2;
  }
  // Die Mitte einer Zelle liegt auf ganzen Zahlen.
  const zuBild = (x, y) => [view.ox + (x + 0.5) * view.s, view.oy + (y - kamera.y + 0.5) * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s - 0.5, (y - view.oy) / view.s + kamera.y - 0.5];
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Farben der Schichten und Rauschen
  // ---------------------------------------------------------------------------
  const SCHICHT = [
    { name: "Garten", erde: [112, 72, 44], fleck: [88, 55, 34], wand: [50, 32, 24], fels: [138, 134, 132], hell: 0.92 },
    { name: "Lehm", dazu: "Wasser macht Lava zu Stein", erde: [184, 102, 60], fleck: [156, 82, 48], wand: [78, 40, 30], fels: [146, 132, 124], hell: 0.84 },
    { name: "Alte Mine", erde: [116, 96, 84], fleck: [94, 77, 68], wand: [44, 36, 36], fels: [140, 138, 146], hell: 0.74 },
    { name: "Saurierfriedhof", erde: [200, 166, 112], fleck: [174, 140, 92], wand: [92, 70, 52], fels: [150, 128, 104], hell: 0.8 },
    { name: "Kristallhöhlen", erde: [94, 74, 134], fleck: [74, 57, 112], wand: [38, 28, 66], fels: [120, 108, 150], hell: 0.72 },
    { name: "Grubengas", dazu: "Trifft es die Lava, explodiert es", erde: [112, 104, 72], fleck: [90, 84, 58], wand: [42, 42, 34], fels: [128, 134, 118], hell: 0.7 },
    { name: "Unterirdischer See", erde: [66, 98, 116], fleck: [52, 80, 98], wand: [24, 38, 52], fels: [116, 134, 146], hell: 0.72 },
    { name: "Tiefer Fels", dazu: "Untergrabene Brocken fallen", erde: [82, 74, 80], fleck: [64, 58, 64], wand: [32, 28, 34], fels: [128, 122, 130], hell: 0.66 },
  ];
  const HARTFARBE = { [Z.STEIN]: [66, 58, 64], [Z.KNOCHEN]: [238, 226, 198], [Z.KRISTALL]: [176, 120, 236], [Z.RAND]: [40, 34, 38] };
  const HARTSTOFF = { [Z.KNOCHEN]: "knochen", [Z.KRISTALL]: "kristall" };
  // Zwei Rauschfelder, 128 × 128, nahtlos: grosse Flecken und feines Korn
  const NG = 128, FLECK = new Float32Array(NG * NG), KORN = new Float32Array(NG * NG);
  (() => {
    const z = kern.wuerfel(77), lage = (n) => { const v = Array.from({ length: n * n }, () => z() * 2 - 1); return (x, y) => { const a = x / NG * n, b = y / NG * n, i = Math.floor(a), j = Math.floor(b), u = weich(a - i), w = weich(b - j), q = (p, r) => v[((r % n) + n) % n * n + ((p % n) + n) % n]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), w); }; };
    const a = lage(5), b = lage(11), c = lage(24), d = lage(64); for (let y = 0; y < NG; y += 1) for (let x = 0; x < NG; x += 1) { FLECK[y * NG + x] = a(x, y) * 0.5 + b(x, y) * 0.35 + c(x, y) * 0.25; KORN[y * NG + x] = d(x, y) * 0.7 + (z() * 2 - 1) * 0.3; }
  })();
  const NM = NG - 1;

  // ---------------------------------------------------------------------------
  // Bilder (bilder/lavaflucht/). Zu jedem gibt es eine gezeichnete Fassung: Sie gilt,
  // bis das Bild da ist, und bleibt, wenn es nicht kommt.
  // ---------------------------------------------------------------------------
  const ORT = "bilder/lavaflucht/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  const STOFFE = ["erde0", "erde1", "erde2", "erde3", "erde4", "erde5", "erde6", "erde7", "fels", "knochen", "kristall"], BILD = {}, STOFF = {}, wartend = []; let ausstehend = 0;
  function holeBild(name, mal = 0) {
    const b = new Image(); b.decoding = "async"; b.onload = () => { const da = () => { BILD[name] = b; wartend.push(name); }; if (b.decode) b.decode().then(da, da); else da(); };
    // Bei schlechtem Netz noch dreimal, mit längeren Pausen
    b.onerror = () => { if (mal < 3) window.setTimeout(() => holeBild(name, mal + 1), 500 * (mal + 1) ** 2); else ausstehend -= 1; }; b.src = `${ORT}${name}.webp${STAND}`;
  }
  function bilderHolen() { const alle = ["maul", "dinge", ...STOFFE, "lava", "himmel", "vulkan"]; ausstehend = alle.length; for (const n of alle) holeBild(n); }
  // Eingebaut wird höchstens eines je Bild auf dem Schirm, damit nichts stockt.
  function bilderTakt() {
    const name = wartend.shift(); if (!name) return; ausstehend -= 1; if (!view.cssW) return;
    if (STOFFE.includes(name)) { stoffMachen(name); neuMalen(name); } else if (name === "lava") lavaMachen(); else if (name === "himmel" || name === "vulkan") himmelMalen(); else if (name === "dinge") dingeMalen(); else if (name === "maul") maulMachen();
    if (name === "fels") seitenMalen();
  }
  // Ein Stoff liegt als Punkte im Speicher, so fein wie die Kacheln, und wiederholt sich alle 48 Zellen.
  function stoffMachen(name) { const b = BILD[name]; if (!b) return; const c = leinwand(SN, SN), q = c.getContext("2d", { willReadFrequently: true }); q.imageSmoothingQuality = "high"; q.drawImage(b, 0, 0, SN, SN); STOFF[name] = q.getImageData(0, 0, SN, SN).data; }
  // Neu gemalt wird nur, was den Stoff braucht.
  function neuMalen(name) { const S = lauf(), art = /^erde(\d)$/.exec(name); if (!S || !art) { gemalt.fill(-1); return; } for (let i = 0; i < gemalt.length; i += 1) { if (gemalt[i] < 0) continue; const y = Math.floor(gemalt[i] / 65536) * 4; if (schichtBei(S, y - 5).art === Number(art[1]) || schichtBei(S, y + 8).art === Number(art[1])) gemalt[i] = -1; } }

  // ---------------------------------------------------------------------------
  // Die Erde: ein Ring aus 256 Zeilen, in Bildpunkten des Geräts, damit er ohne
  // Vergrössern aufs Bild kommt. Neu gemalt werden nur Kacheln (4 × 4 Zellen, je
  // Zelle Q × Q Punkte), in denen sich etwas geändert hat. Zwei Ringe: vorn die Erde
  // mit ihren Rändern, dahinter die Rückwand der Gänge; dazwischen fliessen Lava
  // und Wasser. Wie dunkel eine Schicht ist, steckt schon in den Farben.
  // ---------------------------------------------------------------------------
  const RZ = 256, KR = RZ / 4, gemalt = new Float64Array(18 * KR), loch = new Uint8Array(18 * KR); let Q = 0, KA = 0, WQ = 0, WA = 0, SN = 0;
  let vorn = null, hinten = null, vornG = null, hintenG = null, kachel = null, kachelG = null, kachelBild = null, wand = null, wandG = null, wandBild = null, ZS = 1, RH = 1;
  function bodenAnlegen() {
    ZS = view.s * view.dpr; const q = ZS <= 12.6 ? 12 : ZS <= 17.6 ? 16 : 20;
    if (q !== Q) { Q = q; KA = 4 * Q + 2; WQ = Q / 2; WA = 4 * WQ + 2; SN = 48 * Q; kachel = leinwand(KA, KA); kachelG = kachel.getContext("2d"); kachelBild = kachelG.createImageData(KA, KA); wand = leinwand(WA, WA); wandG = wand.getContext("2d"); wandBild = wandG.createImageData(WA, WA); for (const n of STOFFE) stoffMachen(n); }
    RH = Math.ceil(4 * ZS) + 1; vorn = leinwand(B * ZS, KR * RH); vornG = vorn.getContext("2d"); hinten = leinwand(B * ZS, KR * RH); hintenG = hinten.getContext("2d");
  }
  const kante4 = (n) => Math.round(n * 4 * ZS);
  // Eine fertige Kachel in ihren Platz im Ring; ein Punkt Rand ringsum hält die Fugen unsichtbar.
  function legen(G, bild, q, tx, ty) { const x = kante4(tx), w = kante4(tx + 1) - x, y = (ty & (KR - 1)) * RH, h = kante4(ty + 1) - kante4(ty), p = ZS / q; G.save(); G.beginPath(); G.rect(x, y, w, h); G.clip(); G.clearRect(x, y, w, h); G.drawImage(bild, x - p, y - p, w + 2 * p, h + 2 * p); G.restore(); }
  // Wie hell eine Zeile ist; an der Grenze gleitet es über.
  function helle(S, y) { const a = schichtBei(S, y), b = schichtBei(S, y + 12); let h = SCHICHT[a.art].hell; if (a !== b) h = lerp(h, SCHICHT[b.art].hell, (y + 12 - b.y) / 12); return y < 20 ? 1 : y < 60 ? lerp(1, h, (y - 20) / 40) : h; }
  // F8: wie fest es ringsum ist, H8: wie viel harter Stein. FX, FY, HX, HY: wohin beides zunimmt, je Zelle – daraus wird Licht und Rundung.
  // RUHIG: Hier ist ringsum nur Erde, es braucht weder Rand noch Rundung.
  const T10 = new Uint8Array(100), F8 = new Float32Array(64), H8 = new Float32Array(64), RUHIG = new Uint8Array(64), C4 = new Uint8Array(4), W4 = new Float32Array(4), [FX, FY, HX, HY] = [0, 1, 2, 3].map(() => new Float32Array(36));
  const steigung = (A, X, Y) => { for (let j = 0; j < 6; j += 1) for (let i = 0; i < 6; i += 1) { const k = (j + 1) * 8 + i + 1; X[j * 6 + i] = (A[k + 1] - A[k - 1]) * 0.25 + (A[k - 7] - A[k - 9] + A[k + 9] - A[k + 7]) * 0.125; Y[j * 6 + i] = (A[k + 8] - A[k - 8]) * 0.25 + (A[k + 7] - A[k - 9] + A[k + 9] - A[k - 7]) * 0.125; } };
  const schichtBei = (S, y) => { let i = S.lagen.length - 1; while (i > 0 && S.lagen[i].y > y) i -= 1; return S.lagen[i]; };
  const istHart = (t) => t === Z.FELS || t === Z.KNOCHEN || t === Z.KRISTALL || t === Z.STEIN;
  // Die Grenze zweier Schichten ist gewellt.
  const grenze = (L, x) => L.y - 2.2 * Math.sin(x * 0.17 + L.nr) - 1.1 * Math.sin(x * 0.43);
  function malKachel(S, tx, ty) {
    const x0 = tx * 4 - 3, y0 = ty * 4 - 3, d = kachelBild.data, garten = ty * 4 < 22; let voll = true, hartes = false;
    for (let j = 0; j < 10; j += 1) for (let i = 0; i < 10; i += 1) { const t = T10[j * 10 + i] = zelle(S, garten ? clamp(x0 + i, 0, B - 1) : x0 + i, y0 + j); if (i > 0 && i < 9 && j > 0 && j < 9) { if (!FEST[t] || t === Z.BROCKEN) voll = false; if (istHart(t)) hartes = true; } }
    for (let j = 0; j < 8; j += 1) for (let i = 0; i < 8; i += 1) {
      const k = (j + 1) * 10 + i + 1; let f = 0, h = 0; if (!voll || hartes) for (let b = -1; b < 2; b += 1) for (let a = -1; a < 2; a += 1) { const t = T10[k + b * 10 + a], g3 = (a ? 1 : 2) * (b ? 1 : 2); if (FEST[t] && t !== Z.BROCKEN) f += g3; if (istHart(t)) h += g3; } else f = 16; F8[j * 8 + i] = f / 16; H8[j * 8 + i] = h / 16;
    }
    if (hartes) steigung(H8, HX, HY); if (!voll) steigung(F8, FX, FY);
    if (!voll || hartes) for (let j = 0; j < 7; j += 1) for (let i = 0; i < 7; i += 1) { let r = 1; for (let b = Math.max(0, j - 1); b <= Math.min(7, j + 2) && r; b += 1) for (let a = Math.max(0, i - 1); a <= Math.min(7, i + 2); a += 1) if (F8[b * 8 + a] < 1 || H8[b * 8 + a] > 0) { r = 0; break; } RUHIG[j * 8 + i] = r; }
    const L0 = schichtBei(S, ty * 4 - 5), L1 = schichtBei(S, ty * 4 + 8), zwei = L0 !== L1, qx = tx * 4 * Q - 1, qy = ty * 4 * Q - 1, scharf = Q * 0.75, r6 = 6 / Q; let offen = 0;
    const A0 = STOFF[`erde${L0.art}`], A1 = STOFF[`erde${L1.art}`], FE = STOFF.fels;
    for (let py = 0; py < KA; py += 1) {
      const hz = helle(S, ty * 4 + (py - 1) / Q), wy = qy + py, ny = ((wy * r6) & NM) * NG, ny2 = (((wy * r6) + 61) & NM) * NG, sy = ((wy + SN) % SN) * SN, yy = wy / Q - 0.5;
      for (let px = 0; px < KA; px += 1) {
        const wx = qx + px, nx = wx * r6, fl = FLECK[ny + (nx & NM)], o = (py * KA + px) * 4, xx = wx / Q - 0.5; let L = L0, T = A0; if (zwei && yy + FLECK[ny2 + (nx & NM)] * 0.8 >= grenze(L1, xx)) { L = L1; T = A1; }
        const P = SCHICHT[L.art], e = P.erde, si = (sy + (wx + SN) % SN) * 4; let R, G, U, hell = 1 + fl * 0.13, F = 1;
        if (T) { R = T[si]; G = T[si + 1]; U = T[si + 2]; } else { const m = clamp(fl * 1.5 + 0.5, 0, 1), s2 = P.fleck, ko = 1 + KORN[ny + (nx & NM)] * 0.12; R = lerp(s2[0], e[0], m) * ko; G = lerp(s2[1], e[1], m) * ko; U = lerp(s2[2], e[2], m) * ko; }
        if (!voll || hartes) {
          const u = (px - 0.5) / Q + 1.5 + fl * 0.32, v = (py - 0.5) / Q + 1.5 + FLECK[ny2 + ((nx + 37) & NM)] * 0.32, i = u >= 7 ? 6 : u | 0, j = v >= 7 ? 6 : v | 0, a = u - i, b = v - j, k = j * 8 + i; if (RUHIG[k] && !garten) { d[o] = R * hell * hz + 8 * (1 - hz); d[o + 1] = G * hell * hz + 5 * (1 - hz); d[o + 2] = U * hell * hz + 16 * (1 - hz); d[o + 3] = 255; continue; }
          const korn = T ? (R + G + U) / (e[0] + e[1] + e[2]) - 1 : KORN[ny + (nx & NM)] * 0.3;
          const k6 = Math.min(4, Math.max(0, j - 1)) * 6 + Math.min(4, Math.max(0, i - 1)), g00 = (1 - a) * (1 - b), g10 = a * (1 - b), g01 = (1 - a) * b, g11 = a * b; F = F8[k] * g00 + F8[k + 1] * g10 + F8[k + 8] * g01 + F8[k + 9] * g11 + (voll ? 0 : clamp(korn, -0.5, 0.6) * 0.14);
          const t = voll ? 1 : clamp((F - 0.5) * scharf + 0.5, 0, 1); d[o + 3] = 255 * t; if (t < 1) offen = 1;
          if (t === 0) { if (!garten) continue; }
          else {
            let mh = 0;
            if (hartes) {
              const H = H8[k] * g00 + H8[k + 1] * g10 + H8[k + 8] * g01 + H8[k + 9] * g11, hx = HX[k6] * g00 + HX[k6 + 1] * g10 + HX[k6 + 6] * g01 + HX[k6 + 7] * g11, hy = HY[k6] * g00 + HY[k6 + 1] * g10 + HY[k6 + 6] * g01 + HY[k6 + 7] * g11; mh = clamp((H - 0.5) * scharf + 0.5, 0, 1);
              if (mh > 0) {
                // Welcher Stein es ist, entscheiden die vier Zellen ringsum: So ist auch die Grenze zwischen zweien rund.
                const m = (Math.floor(v + 0.5) + 1) * 10 + Math.floor(u + 0.5) + 1, e4 = (j + 1) * 10 + i + 1; let t2 = T10[m]; if (T10[e4] !== T10[e4 + 1] || T10[e4] !== T10[e4 + 10] || T10[e4] !== T10[e4 + 11]) { C4[0] = T10[e4]; C4[1] = T10[e4 + 1]; C4[2] = T10[e4 + 10]; C4[3] = T10[e4 + 11]; W4[0] = g00; W4[1] = g10; W4[2] = g01; W4[3] = g11; let mehr = 0; for (let q = 0; q < 4; q += 1) if (istHart(C4[q])) { let s = 0; for (let p = 0; p < 4; p += 1) if (C4[p] === C4[q]) s += W4[p]; if (s > mehr) { mehr = s; t2 = C4[q]; } } }
                if (!istHart(t2)) for (const q of [-1, 1, -10, 10, -11, 11, -9, 9]) if (m + q >= 0 && m + q < 100 && istHart(T10[m + q])) { t2 = T10[m + q]; break; }
                // Die Rundung: von oben links beleuchtet, unten im Schatten, oben eine helle Kante
                const rand = clamp((0.96 - H) * 2, 0, 1); let lh = 1.02 + fl * 0.14 + hy * 1.7 + hx * 0.8 + rand * (hy * 1.1 + hx * 0.5); lh *= 1 - clamp((0.66 - H) * 4, 0, 1) * clamp(0.32 - hy * 1.6, 0, 0.5); lh = Math.max(0.3, lh);
                const eigen = HARTSTOFF[t2] && STOFF[HARTSTOFF[t2]], c = HARTFARBE[t2] || P.fels; let r2, g2, b3; if (eigen) { r2 = eigen[si]; g2 = eigen[si + 1]; b3 = eigen[si + 2]; if (t2 === Z.KRISTALL) lh += 0.12; } else if (FE) { r2 = FE[si] * c[0] / 150; g2 = FE[si + 1] * c[1] / 146; b3 = FE[si + 2] * c[2] / 146; } else { r2 = c[0]; g2 = c[1]; b3 = c[2]; }
                r2 *= lh; g2 *= lh; b3 *= lh; if (mh >= 1) { d[o] = r2 * hz + 8 * (1 - hz); d[o + 1] = g2 * hz + 5 * (1 - hz); d[o + 2] = b3 * hz + 16 * (1 - hz); continue; }
                R = lerp(R * 0.5, r2, mh); G = lerp(G * 0.5, g2, mh); U = lerp(U * 0.5, b3, mh); hell = lerp(hell, 1, mh);
              } else if (H > 0.02) hell *= 1 - H * (hy < 0 ? 1.15 : 0.5);
            }
            // Oben liegt Licht auf der Kante, unter ihr Schatten
            if (!voll && mh === 0) { const gx = FX[k6] * g00 + FX[k6 + 1] * g10 + FX[k6 + 6] * g01 + FX[k6 + 7] * g11, gy = FY[k6] * g00 + FY[k6 + 1] * g10 + FY[k6 + 6] * g01 + FY[k6 + 7] * g11, kante = clamp((0.98 - F) * 2.2, 0, 1); hell += kante * (gy * 1.35 + gx * 0.5) + clamp((0.66 - F) * 8, 0, 1) * clamp(gy * 3 - 0.3, -0.3, 0.2); if (hell < 0.35) hell = 0.35; }
          }
        } else d[o + 3] = 255;
        if (garten) {
          // Der Rasen: Halme, die über die Kante ragen
          const q = yy - rasen(clamp(Math.round(xx), 0, B - 1)) + 0.5, zack = Math.abs(((xx * 2.6 + fl * 1.4) % 1 + 1) % 1 - 0.5) * 2, lang = 0.5 + 0.9 * zack + KORN[(nx & NM) + 512] * 0.7;
          if (q > -1.4 * lang && q < 1.1 + lang && (F > 0.3 || (q < 0.2 && zelle(S, Math.round(xx), Math.round(rasen(clamp(Math.round(xx), 0, B - 1)))) !== Z.LUFT))) { const k2 = clamp(1.32 - (q + 1.4) * 0.2 + KORN[ny + (nx & NM)] * 0.16 + (zack - 0.5) * 0.22, 0.4, 1.6); R = 96 * k2; G = 148 * k2; U = 52 * k2; hell = 1; d[o + 3] = 255; if (F < 0.98) offen = 1; } else if (d[o + 3] === 0) continue;
        }
        d[o] = R * hell * hz + 8 * (1 - hz); d[o + 1] = G * hell * hz + 5 * (1 - hz); d[o + 2] = U * hell * hz + 16 * (1 - hz);
      }
    }
    kachelG.putImageData(kachelBild, 0, 0); legen(vornG, kachel, Q, tx, ty); loch[(ty & (KR - 1)) * 18 + tx] = offen; if (!offen) return;
    // Die Rückwand: derselbe Boden, dunkel; unter der Decke und an den Rändern liegt Schatten. Über dem Rasen ist Himmel.
    const e = wandBild.data;
    for (let py = 0; py < WA; py += 1) {
      const hz = helle(S, ty * 4 + (py - 1) / WQ), wy = (ty * 4 * WQ + py - 1) * 2, ny = ((wy * r6) & NM) * NG, sy = ((wy + SN) % SN) * SN, yy = wy / Q - 0.4;
      for (let px = 0; px < WA; px += 1) {
        const u = (px - 0.5) / WQ + 1.5, v = (py - 0.5) / WQ + 1.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * 8 + i, f00 = F8[k], f10 = F8[k + 1], f01 = F8[k + 8], f11 = F8[k + 9], F = (f00 * (1 - a) + f10 * a) * (1 - b) + (f01 * (1 - a) + f11 * a) * b;
        const v3 = Math.max(0, v - 1.15), u3 = Math.max(0, u - 0.35), i3 = Math.floor(u3), j3 = Math.floor(v3), a3 = u3 - i3, b3 = v3 - j3, k3 = j3 * 8 + i3, W = (F8[k3] * (1 - a3) + F8[k3 + 1] * a3) * (1 - b3) + (F8[k3 + 8] * (1 - a3) + F8[k3 + 9] * a3) * b3;
        const wx = (tx * 4 * WQ + px - 1) * 2, nx = wx * r6, fl = FLECK[ny + (nx & NM)], xx = wx / Q - 0.4, o = (py * WA + px) * 4; let L = L0, T = A0; if (zwei && yy >= grenze(L1, xx)) { L = L1; T = A1; }
        if (garten && yy < rasen(clamp(Math.round(xx), 0, B - 1)) - 0.4 + fl * 0.5) { e[o + 3] = 0; continue; }
        const P = SCHICHT[L.art], q = P.wand, w = (1.12 + fl * 0.22) * (1 - F * 0.5) * (1 - W * 0.5) * hz, si = (sy + (wx + SN) % SN) * 4;
        if (T) { const p = P.erde; e[o] = T[si] * q[0] / p[0] * w; e[o + 1] = T[si + 1] * q[1] / p[1] * w; e[o + 2] = T[si + 2] * q[2] / p[2] * w; } else { e[o] = q[0] * w; e[o + 1] = q[1] * w; e[o + 2] = q[2] * w; } e[o + 3] = 255;
      }
    }
    wandG.putImageData(wandBild, 0, 0); legen(hintenG, wand, WQ, tx, ty);
  }
  function bodenTakt(S) {
    const von = Math.floor((kamera.y - view.vor) / 4), bis = Math.floor((kamera.y - view.vor + view.reihen) / 4) + 1; let frei = 60;
    for (let ty = Math.max(0, von); ty <= bis + 2; ty += 1) for (let tx = 0; tx < 18; tx += 1) {
      const i = (ty & (KR - 1)) * 18 + tx, stand = ty * 65536 + S.kachel[(ty & 127) * 18 + tx]; if (gemalt[i] === stand) continue;
      // Was erst noch ins Bild kommt, verteilt sich auf mehrere Bilder.
      if (ty > bis) { if (frei <= 0) continue; frei -= Q > 12 ? 20 : 12; } gemalt[i] = stand; malKachel(S, tx, ty);
    }
  }
  // Den Ring aufs Bild, Kachelreihe um Kachelreihe; von der Rückwand nur, wo ein Loch ist
  function maleRing(ring, nurLoch) {
    const x0 = Math.round(view.ox * view.dpr), y0 = Math.round(view.oy * view.dpr) - Math.round(kamera.y * ZS); g.save(); g.setTransform(1, 0, 0, 1, view.wx, view.wy); g.imageSmoothingEnabled = false;
    for (let ty = Math.max(0, Math.floor((kamera.y - view.vor) / 4)), bis = Math.floor((kamera.y - view.vor + view.reihen) / 4) + 1; ty <= bis; ty += 1) {
      const o = (ty & (KR - 1)) * 18, y = kante4(ty), h = kante4(ty + 1) - y; let a = 0, b = 17; if (y0 + y > canvas.height || y0 + y + h < 0) continue; if (nurLoch) { while (a < 18 && !loch[o + a]) a += 1; if (a > 17) continue; while (!loch[o + b]) b -= 1; }
      const xa = kante4(a), w = kante4(b + 1) - xa; g.drawImage(ring, xa, (ty & (KR - 1)) * RH, w, h, x0 + xa, y0 + y, w, h);
    }
    g.restore();
  }
  // Ein Bild mit q Punkten je Zelle, weich vergrössert, aber nur dort, wo etwas darauf ist:
  // Von je acht Zeilen (ein Band) steht in VON und BIS, von wo bis wo.
  const VON = new Int16Array(64), BIS = new Int16Array(64), baenderLeeren = () => { VON.fill(99); BIS.fill(-1); }, band = (j, x) => { const k = j >> 3; if (x < VON[k]) VON[k] = x; if (x > BIS[k]) BIS[k] = x; };
  function maleBaender(bild, q, z0, n) {
    const s = view.s, d = view.dpr, px = (v) => Math.round(v * d) / d; g.imageSmoothingEnabled = true;
    for (let k = 0; k * 8 < n; k += 1) {
      if (BIS[k] < 0) continue; const a = Math.max(0, VON[k] - 1), b = Math.min(B, BIS[k] + 2), o = k * 8, u = Math.min(n, o + 8), x = px(view.ox + a * s), y = px(view.oy + (z0 + o - kamera.y) * s), a1 = Math.max(0, a - 1), b1 = Math.min(B, b + 1), o1 = Math.max(0, o - 1), u1 = Math.min(n, u + 1);
      g.save(); g.beginPath(); g.rect(x, y, px(view.ox + b * s) - x, px(view.oy + (z0 + u - kamera.y) * s) - y); g.clip(); g.drawImage(bild, a1 * q, o1 * q, (b1 - a1) * q, (u1 - o1) * q, view.ox + a1 * s, view.oy + (z0 + o1 - kamera.y) * s, (b1 - a1) * s, (u1 - o1) * s); g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Lava, Wasser, Gas und Feuer: jedes Bild neu, je Zelle 4 × 4 Punkte
  // ---------------------------------------------------------------------------
  const FQ = 4; let fluss = null, flussG = null, flussBild = null, F32 = null;
  const GLUT = new Uint32Array(64), HITZE = new Uint32Array(64), GLUTFARBE = [];
  (() => { const stufen = [[0, 62, 12, 12], [0.18, 122, 22, 10], [0.38, 206, 52, 10], [0.6, 248, 112, 16], [0.82, 255, 184, 48], [1, 255, 240, 160]]; for (let i = 0; i < 64; i += 1) { const t = i / 63; let k = 1; while (stufen[k][0] < t) k += 1; const a = stufen[k - 1], b = stufen[k], f = (t - a[0]) / (b[0] - a[0]), c = GLUTFARBE[i] = [1, 2, 3].map((q) => Math.round(lerp(a[q], b[q], f))); GLUT[i] = (c[2] << 16) | (c[1] << 8) | c[0]; HITZE[i] = (Math.round(lerp(60, 230, t)) << 16) | (Math.round(lerp(160, 255, t)) << 8) | 255; } })();
  // Wie heiss die Lava an einer Stelle ist: dunkle Schollen, dazwischen helle Adern (lava.webp)
  const LAVA = new Float32Array(NG * NG); for (let i = 0; i < LAVA.length; i += 1) LAVA[i] = clamp(0.45 + FLECK[i] * 0.8, 0, 1);
  function lavaMachen() { const b = BILD.lava; if (b) { const c = leinwand(NG, NG), q = c.getContext("2d", { willReadFrequently: true }); q.imageSmoothingQuality = "high"; q.drawImage(b, 0, 0, NG, NG); const d = q.getImageData(0, 0, NG, NG).data; for (let i = 0; i < LAVA.length; i += 1) LAVA[i] = d[i * 4] / 255; } glutbandMalen(); }
  // Damit die Ränder nicht zacken, wird je Stoff (Lava, Wasser, Gas und Feuer) erst
  // weich gerechnet, wie voll jede Zelle und ihre Nachbarn sind. Feste Erde zählt
  // als voll: Der Stoff läuft unter ihren weichen Rand hinein, ohne Fuge.
  let VOLL = null, WEICH = null; const GRUPPE = [0, 0, 0, 1, 2, 0, 0, 3, 3, 0, 0, 0], ZEILE = Array.from({ length: FQ }, () => ({ a: 0, b: 0, f: 0, c: 0, d: 0, h: 0, w: 0, u: 0, v: 0 }));
  function maleFluss(S) {
    const weg = S.aus && S.grund === "gas"; // Die Explosion hat das Gas ringsum verbraucht.
    const z0 = Math.max(0, Math.floor(kamera.y - view.vor)), n = view.reihen + 1, t = state.zeit, W = B * FQ, w = S.w, N = (n + 4) * B; F32.fill(0); baenderLeeren();
    if (!VOLL || VOLL[1].length < N) { VOLL = [0, 1, 2, 3].map(() => new Uint8Array(N)); WEICH = [0, 1, 2, 3].map(() => new Float32Array(N)); }
    const da = [0, 0, 0, 0]; for (let j = 0; j < n + 4; j += 1) { const y = z0 - 2 + j; if (y < S.oben) continue; if (S.fl[y & 511]) da[1] = 1; if (S.na[y & 511]) da[2] = da[3] = 1; } if (!da[1] && !da[2]) return;
    for (let g3 = 1; g3 < 4; g3 += 1) {
      if (!da[g3]) continue; const V = VOLL[g3], F = WEICH[g3]; V.fill(0);
      for (let j = 0; j < n + 4; j += 1) { const y = z0 - 2 + j; if (y < S.oben || y < 0) continue; const o = (y & 511) * B, i = j * B; for (let x = 0; x < B; x += 1) { const v = w[o + x]; if (FEST[v]) V[i + x] = 1; else if (GRUPPE[v] === g3 && !(weg && g3 === 3 && Math.hypot(x - S.x, y - S.y) < 16)) V[i + x] = 1; } }
      for (let j = 1; j < n + 3; j += 1) for (let x = 0; x < B; x += 1) { const i = j * B + x, l = x > 0 ? i - 1 : i, r = x < B - 1 ? i + 1 : i, m = l - i, p = r - i; F[i] = (V[i] * 4 + (V[l] + V[r] + V[i - B] + V[i + B]) * 2 + V[i - B + m] + V[i - B + p] + V[i + B + m] + V[i + B + p]) * 0.0625; }
    }
    // Zwei Lagen Glut: Die Schollen ziehen träge, die hellen Adern darüber schneller.
    const traege = t * 11, schnell = t * 27, hin = Math.floor(t * 12), ab = Math.floor(t * 29);
    for (let j = 0; j < n; j += 1) {
      const y = z0 + j; if (y < S.oben || !(S.fl[y & 511] || S.na[y & 511] || S.fl[(y - 1) & 511] || S.fl[(y + 1) & 511] || S.na[(y - 1) & 511] || S.na[(y + 1) & 511])) continue;
      const o = (y & 511) * B, a = ((y - 1) & 511) * B, u = ((y + 1) & 511) * B, zeile = j * FQ * W;
      for (let q = 0; q < FQ; q += 1) {
        const Z2 = ZEILE[q], Y = y * FQ + q, p1 = Y - traege, p2 = Y - schnell, i1 = Math.floor(p1), i2 = Math.floor(p2); Z2.a = (i1 & NM) * NG; Z2.b = ((i1 + 1) & NM) * NG; Z2.f = p1 - i1; Z2.c = (i2 & NM) * NG; Z2.d = ((i2 + 1) & NM) * NG; Z2.h = p2 - i2; Z2.w = Math.round(3 * Math.sin(Y * 0.06 + t * 0.8) + 1.6 * Math.sin(Y * 0.17 - t * 1.3)) + 256;
        Z2.u = Math.floor(11 * Math.sin(t * 0.9 + Y * 0.045)); Z2.v = Y * 0.75;
      }
      for (let x = 0; x < B; x += 1) {
        const l = x > 0 ? x - 1 : x, r = x < B - 1 ? x + 1 : x; let T = w[o + x], G = GRUPPE[T]; if (!G) { for (const v of [w[a + x], w[u + x], w[o + l], w[o + r], w[a + l], w[a + r], w[u + l], w[u + r]]) if (GRUPPE[v]) { T = v; G = GRUPPE[v]; break; } if (!G) continue; }
        const F = WEICH[G], V = VOLL[G], i0 = (j + 2) * B + x, dl = l - x, dr = r - x, tropfen = GRUPPE[w[o + x]] === G && V[i0] ? 1 : 0, spiegel = T === 4 && w[a + x] === 1; band(j, x);
        for (let q = 0; q < FQ; q += 1) {
          const Z2 = ZEILE[q], Y = y * FQ + q, dy = q < 2 ? -B : B, c = q === 0 || q === 3 ? 0.375 : 0.125;
          for (let p = 0; p < FQ; p += 1) {
            const A = p === 0 || p === 3 ? 0.375 : 0.125, dx = p < 2 ? dl : dr; let f0 = (1 - A) * ((1 - c) * F[i0] + c * F[i0 + dy]) + A * ((1 - c) * F[i0 + dx] + c * F[i0 + dy + dx]); if (tropfen && f0 < 0.55) f0 = Math.max(f0, A < 0.2 && c < 0.2 ? 0.55 : A < 0.2 || c < 0.2 ? 0.41 : 0);
            let al = (f0 - 0.34) * 6.5; if (al <= 0) continue; if (al > 1) al = 1; const rand = f0 < 0.8 ? 0.8 - f0 : 0, X = x * FQ + p, i = zeile + q * W + X;
            if (T === 3) {
              const x1 = (X + Z2.w) & NM, x2 = (300 - X + Z2.w) & NM, h1 = LAVA[Z2.a + x1] * (1 - Z2.f) + LAVA[Z2.b + x1] * Z2.f, h2 = LAVA[Z2.c + x2] * (1 - Z2.h) + LAVA[Z2.d + x2] * Z2.h, k = 0.27 + h1 * 0.52 + h2 * 0.26 + rand * 0.95; F32[i] = ((al * 255) << 24) | GLUT[k >= 1 ? 63 : (k * 63) | 0];
            } else if (T === 4) {
              // Wasser: Lichtnetze, die ineinander ziehen, und oben ein heller Saum
              const f = FLECK[((Z2.v + hin) & NM) * NG + ((X * 0.75 + hin) & NM)] + FLECK[((Z2.v * 1.3 - hin) & NM) * NG + ((X + 41 - hin) & NM)], netz = f < 0 ? 1 + f * 2.6 : 1 - f * 2.6, k = rand * 170 + (netz > 0 ? netz * netz * netz * 30 : 0) + f * 9 + (spiegel && q === 0 ? 95 : spiegel && q === 1 ? 40 : 0); F32[i] = ((al * 205) << 24) | (clamp(186 + k, 0, 255) << 16) | (clamp(132 + k, 0, 255) << 8) | clamp(40 + k, 0, 255);
            } else if (T === 7) {
              // Gas ist keine Flüssigkeit: weiche Ränder, durchscheinende Schwaden, die ziehen
              const f = FLECK[((Z2.v - hin) & NM) * NG + ((X * 0.75 + Z2.u) & NM)] * 0.62 + FLECK[((Z2.v * 2 - hin * 2) & NM) * NG + ((X * 1.5 - Z2.u) & NM)] * 0.38, d = clamp((f0 - 0.3) * 1.7, 0, 1), h = 0.35 + f * 1.5;
              F32[i] = (clamp(Math.round(d * (134 + f * 170)), 0, 240) << 24) | (clamp(Math.round(48 + h * 62), 0, 255) << 16) | (clamp(Math.round(184 + h * 70), 0, 255) << 8) | clamp(Math.round(128 + h * 104), 0, 255);
            } else { const f = KORN[((Y - ab * 3) & NM) * NG + ((X + ab) & NM)]; F32[i] = ((al * 255) << 24) | HITZE[clamp(Math.round((0.6 + f * 0.6) * 63), 0, 63)]; }
          }
        }
      }
    }
    flussG.putImageData(flussBild, 0, 0); maleBaender(fluss, FQ, z0, n);
  }

  // ---------------------------------------------------------------------------
  // Licht: Die Glut leuchtet durch die Gänge voraus, die Helmlampe nach vorn.
  // Ein Punkt je Zelle, weich vergrössert.
  // ---------------------------------------------------------------------------
  const LV = 46; let nacht = null, nachtG = null, nachtBild = null, LI = null, grund = null;
  // Wie viel Licht eine Zelle weitergibt: Luft viel, Erde wenig
  const DURCH = [0.8, 0.955, 0.7, 0.975, 0.93, 0.8, 0.75, 0.95, 0.99, 0.7, 0.9, 0.5];
  function grundMalen() { const von = view.oy + (SICHT - 10) * view.s, h = view.cssH - von; grund = null; if (h < 2) return; grund = leinwand(B * ZS, h * view.dpr); const q = grund.getContext("2d"); for (let y = 0; y < grund.height; y += 1) { q.fillStyle = `rgba(8,5,16,${0.74 * weich(y / ZS / 34)})`; q.fillRect(0, y, grund.width, 1); } }
  function maleLicht(S, mx, my, mw) {
    const zO = Math.floor(kamera.y - view.vor), n = view.reihen + 1, y0 = zO - LV, m = n + LV, L = LI, w = S.w; let glut = false; const ob = S.oben;
    for (let j = 0; j < m; j += 1) { const y = y0 + j; if (y >= ob && y >= 0 && (S.fl[y & 511] || S.na[y & 511])) { const o = (y & 511) * B; for (let x = 0; x < B; x += 1) { const v = w[o + x], q = v === 3 ? 1 : v === 8 ? 1.3 : 0; L[j * B + x] = q; if (q) glut = true; } } else for (let x = 0; x < B; x += 1) L[j * B + x] = 0; }
    if (glut) for (let r = 0; r < 2; r += 1) {
      for (let j = 0; j < m; j += 1) { const y = y0 + j, o = (y & 511) * B, frei = y < ob || y < 0; for (let x = 0; x < B; x += 1) { const i = j * B + x, d = frei ? 0.955 : DURCH[w[o + x]]; let v = x > 0 ? L[i - 1] : 0; if (j > 0) { if (L[i - B] > v) v = L[i - B]; const k = (x > 0 ? L[i - B - 1] : 0) * d, p = (x < B - 1 ? L[i - B + 1] : 0) * d; if (k > v) v = k; if (p > v) v = p; } v *= d; if (v > L[i]) L[i] = v; } }
      for (let j = m - 1; j >= 0; j -= 1) { const y = y0 + j, o = (y & 511) * B, frei = y < ob || y < 0; for (let x = B - 1; x >= 0; x -= 1) { const i = j * B + x, d = frei ? 0.955 : DURCH[w[o + x]]; let v = x < B - 1 ? L[i + 1] : 0; if (j < m - 1) { if (L[i + B] > v) v = L[i + B]; const k = (x < B - 1 ? L[i + B + 1] : 0) * d, p = (x > 0 ? L[i + B - 1] : 0) * d; if (k > v) v = k; if (p > v) v = p; } v *= d; if (v > L[i]) L[i] = v; } }
    }
    const d = nachtBild.data, cx = Math.cos(mw), cy = Math.sin(mw), an = state.endet && lauf() === state.S && !state.demo ? 0.25 : 1, puls = 1 + 0.05 * Math.sin(state.zeit * 9) + 0.04 * Math.sin(state.zeit * 23);
    baenderLeeren();
    for (let j = 0; j < n; j += 1) {
      const y = zO + j;
      for (let x = 0; x < B; x += 1) {
        const i = (j * B + x) * 4; if (y < 20 && y < rasen(x) - 1) { d[i + 3] = 0; continue; }
        const gl = L[(j + LV) * B + x], dx = x - mx, dy = y - my, e = Math.sqrt(dx * dx + dy * dy); let lampe = 0; if (e < 46) { const c = e > 0.5 ? (dx * cx + dy * cy) / e : 1; lampe = an * ((1 - e / 46) * (0.06 + 0.94 * weich((c - 0.55) / 0.42)) * 0.2 + Math.max(0, 1 - e / 14) * 0.13); }
        const warm = gl >= 0.999 ? 0 : Math.min(0.62, gl * gl * 0.72 * puls), l = lampe * (1 - warm), a = l + warm; if (a < 0.015) { d[i + 3] = 0; continue; }
        band(j, x); d[i] = 255; d[i + 1] = (228 * l + 96 * warm) / a; d[i + 2] = (168 * l + 20 * warm) / a; d[i + 3] = a * 255;
      }
    }
    nachtG.putImageData(nachtBild, 0, 0); maleBaender(nacht, 1, zO, n);
    // Nach unten verliert sich alles im Dunkeln.
    if (grund) { g.save(); g.setTransform(1, 0, 0, 1, view.wx, view.wy); g.drawImage(grund, Math.round(view.ox * view.dpr), canvas.height - grund.height); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Dinge, der Himmel über dem Garten, der Fels neben der Welt
  // ---------------------------------------------------------------------------
  // Alles in Zellen: aus dem Bogen dinge.webp; bis er da ist, gezeichnet.
  const DING = {}; let himmel = null, seiten = null;
  function ding(name, w, h, mal) { const k = view.s * view.dpr, c = leinwand(w * k, h * k), q = c.getContext("2d"); q.scale(k, k); q.translate(w / 2, h / 2); q.lineJoin = q.lineCap = "round"; mal(q); DING[name] = { c, w, h }; }
  function setzDing(name, x, y, w = 0, gr = 1, deck = 1) { const D = DING[name]; if (!D) return; const [a, b] = zuBild(x, y), s = view.s * gr; if (deck < 1) g.globalAlpha = deck; if (w) { g.save(); g.translate(a, b); g.rotate(w); g.drawImage(D.c, -D.w * s / 2, -D.h * s / 2, D.w * s, D.h * s); g.restore(); } else g.drawImage(D.c, a - D.w * s / 2, b - D.h * s / 2, D.w * s, D.h * s); if (deck < 1) g.globalAlpha = 1; }
  const vieleck = (q, p, f) => { q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); if (f) { q.fillStyle = f; q.fill(); } };
  const kreis = (q, x, y, r, f) => { q.beginPath(); q.arc(x, y, r, 0, TAU); q.fillStyle = f; q.fill(); };
  const oval = (q, x, y, a, b, f, w = 0) => { q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); q.fillStyle = f; q.fill(); };
  const linie = (q, p, b, f) => { q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.lineWidth = b; q.strokeStyle = f; q.stroke(); };
  // Woher im Bogen (dinge.webp) und wie gross, in Zellen: x, y, Breite, Höhe, Zellen breit, Zellen hoch, Schein
  const BOGEN = {
    gold: [676, 478, 150, 136, 6, 5.44, "rgba(255,190,50,.6)"], edel: [830, 478, 150, 126, 6, 5.04, "rgba(90,235,255,.75)"], brocken: [224, 264, 210, 209, 7.7, 7.7, "rgba(12,6,8,.95)"], knochen: [328, 652, 220, 89, 8.8, 3.6], wurm: [442, 478, 230, 155, 8.6, 5.8], topf: [94, 478, 170, 168, 6.4, 6.3],
    warnung: [266, 0, 165, 240, 8.2, 11.9], krug: [702, 264, 137, 190, 6.2, 8.6], ammonit: [0, 264, 220, 210, 9, 8.6], fisch: [499, 0, 340, 211, 14, 8.7], fischli: [174, 652, 150, 113, 4.8, 3.6], balken: [435, 0, 60, 240, 2.3, 9.2], sturz: [552, 652, 260, 72, 10.6, 2.4], lore: [438, 264, 260, 200, 13, 10],
    lampe: [0, 478, 90, 170, 3.8, 7.2, "rgba(255,196,90,.8)"], zwerg: [0, 0, 151, 260, 6.8, 11.7], blume: [843, 264, 102, 170, 4.4, 7.3], helm: [0, 652, 170, 121, 6.2, 4.4], rauch: [268, 478, 170, 162, 6, 5.7], leiter0: [156, 58, 104, 22, 3.8, 1], leiter1: [156, 80, 104, 22, 3.8, 1],
  };
  const ausBogen = (q, n, x, y, w, h) => { const b = BOGEN[n]; q.imageSmoothingQuality = "high"; q.drawImage(BILD.dinge, b[0], b[1], b[2], b[3], x, y, w, h); };
  function dingeMalen() {
    if (!BILD.dinge) { dingeZeichnen(); return; }
    for (const [n, [, , , , w, h, schein]] of Object.entries(BOGEN)) { const r = schein ? 1.6 : 0; ding(n, w + 2 * r, h + 2 * r, (q) => { if (schein) { q.shadowColor = schein; q.shadowBlur = view.s * view.dpr * 1.4; } ausBogen(q, n, -w / 2, -h / 2, w, h); }); }
  }
  function helmMalen(q) { if (BILD.dinge) ausBogen(q, "helm", -3.1, -2.5, 6.2, 4.4); else helmZeichnen(q); }
  function dingeZeichnen() {
    ding("gold", 7.6, 7.2, (q) => {
      q.shadowColor = "rgba(255,190,40,.55)"; q.shadowBlur = view.s * view.dpr * 1.2; vieleck(q, [[-2.7, 0.3], [-2, -1.6], [-0.4, -2.4], [1.6, -1.9], [2.7, -0.2], [2.1, 1.7], [0.2, 2.3], [-1.8, 1.8]], "#e8a417"); q.shadowBlur = 0;
      vieleck(q, [[-2, -1.6], [-0.4, -2.4], [0.4, -0.7], [-1.1, -0.1]], "#ffe588"); vieleck(q, [[-0.4, -2.4], [1.6, -1.9], [1.5, -0.4], [0.4, -0.7]], "#ffd14a"); vieleck(q, [[1.6, -1.9], [2.7, -0.2], [1.5, -0.4]], "#f3b426"); vieleck(q, [[-2.7, 0.3], [-1.1, -0.1], [-0.6, 1.4], [-1.8, 1.8]], "#ffd14a"); vieleck(q, [[0.4, -0.7], [1.5, -0.4], [2.1, 1.7], [0.2, 2.3], [-0.6, 1.4], [-1.1, -0.1]], "#f0ae22"); vieleck(q, [[0.2, 2.3], [2.1, 1.7], [0.9, 1]], "#b87508"); linie(q, [[-1.7, -1.3], [-0.6, -1.9]], 0.34, "#fff8d8");
    });
    ding("edel", 7.6, 7.2, (q) => {
      q.shadowColor = "rgba(90,240,255,.7)"; q.shadowBlur = view.s * view.dpr * 1.4; vieleck(q, [[-2.6, -0.8], [-1.4, -2.3], [1.4, -2.3], [2.6, -0.8], [0, 2.7]], "#28c5dd"); q.shadowBlur = 0;
      vieleck(q, [[-1.4, -2.3], [0, -0.8], [1.4, -2.3]], "#c9fbff"); vieleck(q, [[-2.6, -0.8], [-1.4, -2.3], [0, -0.8]], "#7deefa"); vieleck(q, [[2.6, -0.8], [1.4, -2.3], [0, -0.8]], "#56d9ea"); vieleck(q, [[-2.6, -0.8], [-0.9, -0.8], [0, 2.7]], "#1fa9c6"); vieleck(q, [[-0.9, -0.8], [0.9, -0.8], [0, 2.7]], "#5fe2f2"); vieleck(q, [[0.9, -0.8], [2.6, -0.8], [0, 2.7]], "#168aa8"); linie(q, [[-1.8, -1.2], [-1.2, -1.9]], 0.3, "#fff");
    });
    ding("brocken", 9, 9, (q) => {
      const p = [[-3.6, 0.5], [-3.2, -1.9], [-1.4, -3.5], [1.1, -3.6], [3.1, -2.1], [3.7, 0.4], [2.7, 2.7], [0.6, 3.7], [-2.1, 3.1]]; vieleck(q, p, "#2a1f1b"); q.save(); q.scale(0.92, 0.92); vieleck(q, p, "#a08878"); q.clip(); vieleck(q, [[-3.8, 0.6], [-3.4, -2], [-1.4, -3.8], [1.3, -3.8], [0.3, -1.4], [-1.6, -0.4]], "#c6ab97"); vieleck(q, [[1.3, -3.8], [3.4, -2.2], [4, 0.6], [1.6, 0.2], [0.3, -1.4]], "#b19684"); vieleck(q, [[1.6, 0.2], [4, 0.6], [2.8, 3], [0.7, 4], [-0.2, 1.6]], "#7a6458"); linie(q, [[-1.6, -0.4], [-0.2, 1.6], [-0.9, 3.4]], 0.28, "#594840"); linie(q, [[0.3, -1.4], [1.6, 0.2], [-0.2, 1.6], [-1.6, -0.4], [0.3, -1.4]], 0.22, "#7a6458"); kreis(q, -2.2, -1.8, 0.3, "#dcc6b4"); kreis(q, 1.9, 1.6, 0.34, "#594840"); q.restore();
    });
    ding("knochen", 11, 5, (q) => { q.rotate(-0.25); q.strokeStyle = "#3a2a20"; for (const [b, f] of [[1.9, "#3a2a20"], [1.3, "#efe6cf"]]) { linie(q, [[-3.2, 0], [3.2, 0]], b, f); for (const x of [-3.5, 3.5]) for (const y of [-0.75, 0.75]) kreis(q, x, y, b * 0.62, f); } linie(q, [[-2.6, -0.25], [2.4, -0.25]], 0.24, "#fffaf0"); });
    ding("wurm", 12, 6, (q) => { q.beginPath(); q.moveTo(-4.6, 0.8); q.bezierCurveTo(-3, -2.4, -1.4, 2.8, 0.6, 0.2); q.bezierCurveTo(1.8, -1.6, 3, 0.8, 4.4, -0.9); q.lineWidth = 1.5; q.strokeStyle = "#7a3a3c"; q.stroke(); q.lineWidth = 1.05; q.strokeStyle = "#e08d86"; q.stroke(); kreis(q, 4.3, -1.1, 0.2, "#30161a"); linie(q, [[-0.4, 0.9], [0.3, 0.7]], 0.9, "#eeb0a6"); });
    ding("topf", 9, 8, (q) => { vieleck(q, [[-2.6, -1.8], [2.6, -1.8], [1.9, 2.8], [-1.9, 2.8]], "#a24e2c"); vieleck(q, [[-2.6, -1.8], [-0.6, -1.8], [-0.7, 2.8], [-1.9, 2.8]], "#c96c42"); q.fillStyle = "#b85a34"; q.fillRect(-3.1, -2.9, 6.2, 1.4); linie(q, [[0.8, -1.4], [0.2, 0.2], [1, 1.2]], 0.24, "#5e2816"); });
    ding("warnung", 11, 13, (q) => { q.fillStyle = "#5a3a22"; q.fillRect(-0.55, 1.5, 1.1, 4.6); q.lineJoin = "round"; q.beginPath(); q.moveTo(0, -5); q.lineTo(4.4, 2.6); q.lineTo(-4.4, 2.6); q.closePath(); q.lineWidth = 1.3; q.strokeStyle = "#2a2018"; q.stroke(); q.fillStyle = "#ffc62e"; q.fill(); q.beginPath(); q.moveTo(0.1, -3); q.bezierCurveTo(2.6, -0.8, 1.9, 1.9, 0, 1.9); q.bezierCurveTo(-1.9, 1.9, -2.1, 0.2, -0.9, -1); q.bezierCurveTo(-0.7, -0.3, -0.2, -0.3, -0.1, -0.9); q.bezierCurveTo(0, -1.7, -0.3, -2.3, 0.1, -3); q.fillStyle = "#2a2018"; q.fill(); });
    ding("krug", 9, 10, (q) => { q.rotate(0.4); oval(q, 0, 0.9, 2.7, 3, "#6d3b24"); oval(q, -0.3, 0.7, 2.3, 2.6, "#b06a43"); q.fillStyle = "#b06a43"; q.fillRect(-1.1, -3.9, 2.2, 2.6); q.fillStyle = "#6d3b24"; q.fillRect(-1.6, -4.2, 3.2, 0.8); linie(q, [[-2, 0.2], [-1, 0.9], [0, 0.2], [1, 0.9], [1.9, 0.2]], 0.34, "#5b2d1b"); });
    ding("ammonit", 12, 12, (q) => { kreis(q, 0, 0, 4.4, "#6a4b30"); q.beginPath(); for (let i = 0; i < 80; i += 1) { const w = i * 0.2, r = 3.9 * (1 - i / 88); q.lineTo(Math.cos(w) * r, Math.sin(w) * r); } q.lineWidth = 1; q.strokeStyle = "#e6cfa0"; q.stroke(); for (let i = 0; i < 24; i += 1) { const w = i * 0.262, r = 4.1; linie(q, [[Math.cos(w) * r, Math.sin(w) * r], [Math.cos(w + 0.1) * (r - 1), Math.sin(w + 0.1) * (r - 1)]], 0.22, "#8d6a45"); } });
    ding("fisch", 16, 7, (q) => { const f = "#eedcb4"; linie(q, [[-5, 0], [4, 0]], 0.6, f); for (let i = 0; i < 7; i += 1) { const x = -3.6 + i * 1.1, l = 1.1 + 1.2 * Math.sin((i + 1) * 0.42); linie(q, [[x, -l], [x + 0.7, 0], [x, l]], 0.34, f); } vieleck(q, [[4, -1.7], [6.9, 0], [4, 1.7]], f); kreis(q, 5, -0.4, 0.34, "#6a4b30"); vieleck(q, [[-5, 0], [-7, -1.9], [-6.3, 0], [-7, 1.9]], f); });
    ding("fischli", 6, 3.4, (q) => { oval(q, 0.3, 0, 1.7, 0.85, "#ffb35c"); vieleck(q, [[-1.1, 0], [-2.4, -0.9], [-2.4, 0.9]], "#ff9440"); kreis(q, 1.3, -0.2, 0.2, "#26313c"); linie(q, [[0.2, -0.7], [0.1, 0.7]], 0.24, "#fff1dc"); });
    ding("balken", 3, 11, (q) => { q.fillStyle = "#3b2415"; q.fillRect(-0.95, -4.6, 1.9, 9.2); q.fillStyle = "#8b5c35"; q.fillRect(-0.65, -4.4, 1.3, 9); q.fillStyle = "#a8743f"; q.fillRect(-0.65, -4.4, 0.4, 9); linie(q, [[0.1, -3], [0.2, 0.5], [0, 3]], 0.14, "#5e3a20"); });
    ding("sturz", 11, 2.4, (q) => { q.fillStyle = "#3b2415"; q.fillRect(-5.2, -0.95, 10.4, 1.9); q.fillStyle = "#99683a"; q.fillRect(-5, -0.7, 10, 1.3); q.fillStyle = "#b9854a"; q.fillRect(-5, -0.7, 10, 0.34); });
    ding("lore", 14, 11, (q) => { vieleck(q, [[-5.6, -3], [5.6, -3], [4.3, 2.6], [-4.3, 2.6]], "#262a33"); vieleck(q, [[-5.1, -2.6], [5.1, -2.6], [4, 2.2], [-4, 2.2]], "#5b6675"); vieleck(q, [[-5.1, -2.6], [-1.6, -2.6], [-1.6, 2.2], [-4, 2.2]], "#76839a"); q.fillStyle = "#262a33"; q.fillRect(-6, -3.6, 12, 1.1); for (const x of [-2.6, 2.6]) { kreis(q, x, 3.3, 1.5, "#1d2027"); kreis(q, x, 3.3, 0.8, "#8d97a8"); } for (const x of [-3.4, 0, 3.4]) kreis(q, x, -0.2, 0.26, "#262a33"); });
    ding("lampe", 5, 8, (q) => { linie(q, [[0, -4], [0, -1.6]], 0.22, "#20242c"); vieleck(q, [[-1.2, -1.4], [1.2, -1.4], [0.8, -2.2], [-0.8, -2.2]], "#20242c"); q.shadowColor = "rgba(255,200,90,.9)"; q.shadowBlur = view.s * view.dpr * 2; q.fillStyle = "#ffdc83"; q.fillRect(-0.85, -1.4, 1.7, 2.2); q.shadowBlur = 0; q.fillStyle = "#20242c"; q.fillRect(-1.1, 0.8, 2.2, 0.5); });
    ding("zwerg", 9, 13, (q) => { vieleck(q, [[-2.3, 5.6], [-1.9, 0.4], [1.9, 0.4], [2.3, 5.6]], "#3f6fb0"); q.fillStyle = "#4a2f1c"; q.fillRect(-2.2, 3, 4.4, 0.8); oval(q, 0, -0.4, 1.7, 1.6, "#f0b48e"); vieleck(q, [[-1.8, -0.2], [1.8, -0.2], [0, 3.6]], "#f4f0e6"); vieleck(q, [[-2.1, -1.2], [2.1, -1.2], [0.5, -5.8]], "#d2382c"); kreis(q, 0, 0, 0.5, "#e58a68"); kreis(q, -0.7, -0.6, 0.2, "#1d1a18"); kreis(q, 0.7, -0.6, 0.2, "#1d1a18"); linie(q, [[3.2, 5.6], [3.2, -2]], 0.3, "#7a5230"); });
    ding("blume", 5, 8, (q) => { linie(q, [[0, 4], [0.2, -1]], 0.36, "#4c8a3a"); for (let i = 0; i < 6; i += 1) { const w = i * TAU / 6; kreis(q, 0.2 + Math.cos(w) * 1, -1.6 + Math.sin(w) * 1, 0.66, "#fff"); } kreis(q, 0.2, -1.6, 0.7, "#f6c133"); });
    ding("helm", 7, 5, helmZeichnen);
  }
  function helmZeichnen(q) { oval(q, 0, 1.1, 2.8, 0.7, "#8a5a08"); q.beginPath(); q.arc(0, 1, 2.2, Math.PI, 0); q.closePath(); q.fillStyle = "#ffc928"; q.fill(); q.beginPath(); q.arc(-0.4, 0.9, 1.6, Math.PI * 1.02, Math.PI * 1.5); q.lineWidth = 0.4; q.strokeStyle = "#ffe98f"; q.stroke(); q.fillStyle = "#e0a512"; q.fillRect(-2.7, 0.75, 5.4, 0.6); kreis(q, 0.9, -0.2, 0.8, "#4a4f5c"); kreis(q, 1, -0.2, 0.52, "#fffbe0"); }

  function himmelMalen() {
    // Von der obersten Zeile des Starts bis zum Rasen, über die ganze Breite
    const k = view.dpr, h = Math.ceil((view.oben + (HIMMEL_Y + 22) * view.s) * k); himmel = leinwand(canvas.width, h); const q = himmel.getContext("2d"), v = q.createLinearGradient(0, 0, 0, h), bild = BILD.himmel, berg = BILD.vulkan; q.imageSmoothingQuality = "high";
    v.addColorStop(0, "#27264f"); v.addColorStop(0.42, "#7a3f63"); v.addColorStop(0.72, "#e07a4a"); v.addColorStop(1, "#ffc26a"); q.fillStyle = v; q.fillRect(0, 0, himmel.width, h);
    // Das Bild reicht bis hinter den Rasen und füllt die Breite.
    if (bild) { const hh = (view.oben + (HIMMEL_Y + 17.5) * view.s) * k, m = Math.max(himmel.width / bild.width, hh / bild.height); q.fillStyle = "#3a2b4a"; q.fillRect(0, hh - 1, himmel.width, h); q.drawImage(bild, (himmel.width - bild.width * m) / 2, hh - bild.height * m, bild.width * m, bild.height * m); }
    // Weltkoordinaten: Zeile 0 liegt so hoch, dass der Start passt.
    q.scale(k, k); q.translate(view.ox, view.oben + HIMMEL_Y * view.s); q.scale(view.s, view.s); const l = -view.ox / view.s - 2, r = B + view.ox / view.s + 2;
    if (!bild) {
      for (let i = 0; i < 26; i += 1) { const x = l + ((i * 37.7) % 100) / 100 * (r - l), y = -34 + ((i * 53.3) % 100) / 100 * 26; kreis(q, x, y, 0.12 + (i % 3) * 0.05, "rgba(255,240,220,.6)"); }
      const kette = (y, a, f, n) => { q.beginPath(); q.moveTo(l, 24); for (let x = l; x <= r + 1; x += 1.5) q.lineTo(x, y - a * (Math.abs(Math.sin(x * 0.071 + n)) * 0.7 + Math.abs(Math.sin(x * 0.163 + n * 2)) * 0.3)); q.lineTo(r, 24); q.fillStyle = f; q.fill(); };
      kette(9, 7, "#8c4a5e", 1); kette(12, 5, "#6d3a50", 3);
    }
    // Der Vulkan: Die Mitte des Kraters liegt genau dort, wo es ausbricht.
    if (berg) { const w = 86, hh = 26; q.drawImage(berg, VULKAN.x - 0.506 * w, VULKAN.y - 0.054 * hh, w, hh); return; }
    q.beginPath(); q.moveTo(30, 16); q.bezierCurveTo(44, 11, 52, 0, VULKAN.x - 3.4, VULKAN.y); q.lineTo(VULKAN.x + 3.4, VULKAN.y + 0.3); q.bezierCurveTo(68, 0, 78, 9, 98, 16); q.closePath(); const w = q.createLinearGradient(40, 0, 86, 0); w.addColorStop(0, "#5d3246"); w.addColorStop(0.45, "#4a2739"); w.addColorStop(1, "#2f1a2b"); q.fillStyle = w; q.fill();
    vieleck(q, [[VULKAN.x - 3.4, VULKAN.y], [VULKAN.x + 3.4, VULKAN.y + 0.3], [VULKAN.x + 5.4, VULKAN.y + 5], [VULKAN.x + 2.4, VULKAN.y + 3.4], [VULKAN.x + 0.4, VULKAN.y + 6], [VULKAN.x - 2, VULKAN.y + 3.6], [VULKAN.x - 4.6, VULKAN.y + 5]], "rgba(255,220,196,.32)");
  }
  const HIMMEL_Y = 25, VULKAN = { x: 60, y: -7 };
  // Fels links und rechts der Welt, für breite Schirme; obenauf derselbe Rasen wie im Garten
  let rasenband = null;
  function rasenMalen(w, s) { rasenband = leinwand(w, 3.6 * s); const q = rasenband.getContext("2d"), z = kern.wuerfel(9), n = Math.ceil(w / s / 0.2); for (let r = 0; r < 3; r += 1) for (let i = 0; i < n; i += 1) { const x = (i + z()) * 0.2 * s, h = (0.8 + z() * 1.1 - r * 0.25) * s, y = (1.7 + r * 0.5) * s, k = 1.2 - r * 0.2 + (z() - 0.5) * 0.4; q.fillStyle = `rgb(${Math.round(96 * k)},${Math.round(148 * k)},${Math.round(52 * k)})`; q.beginPath(); q.moveTo(x - 0.17 * s, y + 0.7 * s); q.lineTo(x + (z() - 0.5) * 0.4 * s, y - h); q.lineTo(x + 0.17 * s, y + 0.7 * s); q.fill(); } }
  function seitenMalen() {
    seiten = null; if (view.ox < 1) return; const k = view.dpr, w = view.ox * k, s = view.s * k; rasenMalen(w, s); const bild = BILD.fels, h = (bild ? 96 : 128) * s, c = leinwand(w, h), q = c.getContext("2d"), v = q.createLinearGradient(0, 0, w, 0); q.fillStyle = "#1d1719"; q.fillRect(0, 0, w, h);
    if (bild) { q.imageSmoothingQuality = "high"; for (let x = w; x > 0; x -= 48 * s) for (const y of [0, c.height / 2]) q.drawImage(bild, x - 48 * s, y, 48 * s + 0.5, c.height / 2 + 0.5); q.fillStyle = "rgba(20,12,18,.7)"; q.fillRect(0, 0, w, h); }
    else { const n = Math.ceil(w / s / 9) + 1; for (let i = -1; i < 15; i += 1) for (let j = 0; j < n; j += 1) { const ii = (i + 14) % 14, zz = kern.wuerfel(ii * 97 + j * 31 + 7), cx = w - (j * 9 + (ii % 2) * 4.5 + zz() * 2) * s, cy = (i * 128 / 14 + 4 + zz() * 2) * s, hell = 34 + zz() * 16 - j * 2, p = []; for (let a = 0; a < 7; a += 1) { const u = a / 7 * TAU + zz() * 0.5, rr = (4.4 + zz() * 1.4) * s; p.push([cx + Math.cos(u) * rr * 1.15, cy + Math.sin(u) * rr]); } vieleck(q, p, `rgb(${hell + 6},${hell - 2},${hell})`); q.lineWidth = s * 0.35; q.strokeStyle = "rgba(10,6,8,.7)"; q.stroke(); linie(q, [p[4], p[5]], s * 0.4, "rgba(255,235,220,.09)"); } }
    v.addColorStop(0, "rgba(6,4,7,.75)"); v.addColorStop(0.7, "rgba(6,4,7,.25)"); v.addColorStop(1, "rgba(6,4,7,0)"); q.fillStyle = v; q.fillRect(0, 0, w, h); const re = leinwand(w, h), p = re.getContext("2d"); p.scale(-1, 1); p.drawImage(c, -re.width, 0); seiten = [c, re];
  }
  function vormalen() {
    bodenAnlegen(); gemalt.fill(-1); grundMalen(); fluss = leinwand(B * FQ, (view.reihen + 1) * FQ); flussG = fluss.getContext("2d"); flussBild = flussG.createImageData(fluss.width, fluss.height); F32 = new Uint32Array(flussBild.data.buffer);
    nacht = leinwand(B, view.reihen + 1); nachtG = nacht.getContext("2d"); nachtBild = nachtG.createImageData(B, view.reihen + 1); LI = new Float32Array(B * (view.reihen + 1 + LV)); dingeMalen(); himmelMalen(); seitenMalen(); maulMachen(); schachtPlanen();
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.krume = Boolean(o.krume); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  // Im Becken steigt eine einzige Zahl mit der Lava; liegt es schon über dem Bild, steht sie am oberen Rand.
  function beckenZahl(e) {
    if (state.stumm || state.demo) return; let q = ZAHLEN.find((z) => z.nr === e.nr); if (!q) { zahl("", e.x, 0, "#ffb765", 5); q = ZAHLEN[ZAHLEN.length - 1]; q.nr = e.nr; }
    q.text = `+${e.summe}`; q.t = Math.min(q.t, 0.12); q.x = clamp(e.x, 7, B - 8); q.y = Math.max(e.y - 4, kamera.y + (view.frei - view.oben) / view.s + 6); if (e.voll) { q.gr = 6.4; q.t = 0; q.farbe = "#ffd28a"; }
  }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  // Krumen fliegen hinter dem Maulwurf vorbei, alles andere davor.
  function maleTeile(krumen) {
    for (const p of TEILE) if (p.leben > 0 && p.krume === krumen) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.beginPath(); g.moveTo(-r, -0.2 * r); g.lineTo(-0.3 * r, -0.8 * r); g.lineTo(0.8 * r, -0.6 * r); g.lineTo(r, 0.3 * r); g.lineTo(-0.1 * r, 0.8 * r); g.closePath(); g.fill(); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y - weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  const maul = { x: 36, y: 20, w: Math.PI / 2, seite: 1, roll: 1, weg: 0, angst: 0, zuletztX: 36, zuletztY: 20 };
  function maulLage(S, f) { maul.x = lerp(S.px, S.x, f); maul.y = lerp(S.py, S.y, f); maul.w = S.pw + kern.dreh(S.w0, S.pw) * f; const c = Math.cos(maul.w); if (c > 0.2) maul.seite = 1; else if (c < -0.2) maul.seite = -1; }
  const bruch = (S) => (S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1));
  // Die Kamera bleibt zuerst beim Vulkan und fährt dann hinterher.
  function kameraTakt(S, dt) {
    maulLage(S, bruch(S)); const ziel = maul.y - VOR * SICHT, t = S.t; if (t < 3) kamera.y = lerp(START_Y, ziel - 3, weich((t - 0.8) / 2.2)); else kamera.y += (ziel - kamera.y) * (1 - Math.exp(-7 * dt));
  }
  // Zuerst steht das Bild höher, damit man den Vulkan unter den Knöpfen sieht.
  const START_Y = 7 - VOR * SICHT;
  function zeichnen() {
    if (!g || !view.cssW || !fluss) return; const S = lauf(); if (!S) return; const f = bruch(S);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#0b080b"; g.fillRect(0, 0, canvas.width, canvas.height);
    // Die Kamera steht auf ganzen Bildpunkten: So kommt die Erde unverändert aufs Bild.
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 8 * view.dpr : 0, genau = kamera.y; kamera.y = Math.round(genau * ZS) / ZS; view.wx = Math.round(Math.sin(state.zeit * 71) * wackel); view.wy = Math.round(Math.cos(state.zeit * 57) * wackel); g.setTransform(view.dpr, 0, 0, view.dpr, view.wx, view.wy);
    maulLage(S, f); maleWelt(S, f); maleTeile(false); maleZahlen(); maleSchild();
    if (state.blitz > 0) { g.globalAlpha = Math.min(0.75, state.blitz); g.fillStyle = "#fff3c4"; g.fillRect(-20, -20, view.cssW + 40, view.cssH + 40); g.globalAlpha = 1; }
    maleDaumen(); kamera.y = genau;
  }
  function maleWelt(S, f) {
    const oben = kamera.y - view.vor;
    if (oben < 17) maleHimmel(S); maleSeiten(S); bodenTakt(S); maleRing(hinten, true); g.save(); g.beginPath(); g.rect(view.ox, -30, B * view.s, view.cssH + 60); g.clip(); maleDeko(S, true); maleFluss(S); maleRing(vorn, false); maleDeko(S, false); g.restore(); maleWeite(S);
    for (const q of S.brocken) if (q.y > oben - 5 && q.y < oben + view.reihen + 5 && q !== S.opfer) maleBrocken(q, f);
    maleLicht(S, maul.x, maul.y, maul.w); maleKrusten(S);
    for (const n of S.schaetze) if (n.y > oben - 4 && n.y < oben + view.reihen + 4) maleSchatz(n);
    const tot = state.endet && !state.demo ? state.zeit - state.endet : -1; maleTeile(true);
    for (const d of S.deko) if (d.was === "lore" && !zerfallen.has(d) && d.y > oben - 8 && d.y < oben + view.reihen + 8) { if (zelle(S, d.x, d.y - 3) === Z.LAVA) zerfallen.add(d); else setzDing("lore", d.x, d.y - 3, 0, 0.74); }
    if (tot >= 0 && S.grund === "lava") { maleMaul(S, -1); toteLava(tot); } else if (tot >= 0 && S.grund === "brocken") toterBrocken(S, tot); else if (tot >= 0 && S.grund === "gas") { maleMaul(S, tot); toteGas(tot); } else { maleKegel(); maleMaul(S, -1); }
  }
  function maleHimmel(S) {
    const s = view.s, y = view.oy + (-HIMMEL_Y - kamera.y) * s - view.oben; g.drawImage(himmel, 0, 0, himmel.width, himmel.height, 0, y, himmel.width / view.dpr, himmel.height / view.dpr);
    const t = S.t - K.AUSBRUCH, [vx, vy] = zuBild(VULKAN.x, VULKAN.y), z = state.zeit; const glut = t < 0 ? 0.35 + 0.15 * Math.sin(z * 3) : 1;
    const v = g.createRadialGradient(vx, vy, 0, vx, vy, s * (7 + 9 * Math.min(1, Math.max(0, t) * 4))); v.addColorStop(0, `rgba(255,190,80,${0.8 * glut})`); v.addColorStop(1, "rgba(255,90,20,0)"); g.fillStyle = v; g.fillRect(vx - 17 * s, vy - 17 * s, 34 * s, 34 * s);
    // Rauch: vorher ein Fähnchen, dann eine Säule
    for (let i = 0; i < (t < 0 ? 4 : 11); i += 1) { const a = (z * (t < 0 ? 0.25 : 0.6) + i / 11) % 1; let r = (t < 0 ? 0.8 + a * 1.8 : 1.6 + a * 5.5) * s; g.globalAlpha = (1 - a) * (t < 0 ? 0.3 : 0.62); const rx = vx + (Math.sin(i * 2.4 + z) * a * 3 + a * a * 5) * s, ry = vy - (0.5 + a * (t < 0 ? 7 : 15)) * s; if (DING.rauch) { r *= 1.25; g.drawImage(DING.rauch.c, rx - r, ry - r, 2 * r, 2 * r); continue; } g.fillStyle = i % 2 ? "#3b2735" : "#54364a"; g.beginPath(); g.arc(rx, ry, r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    if (t < 0) return;
    // Lavabomben und der Strom, der den Hang herunterkommt
    for (let i = 0; i < 16; i += 1) { const a = (t * 0.9 + i * 0.137) % 1, w = -Math.PI / 2 + Math.sin(i * 12.9) * 0.75, l = (9 + 6 * Math.abs(Math.sin(i * 5.1))) * a, x = vx + Math.cos(w) * l * s, y2 = vy + (Math.sin(w) * l + 15 * a * a) * s; if (t < i * 0.03) continue; g.fillStyle = i % 3 ? "#ff8a2a" : "#ffd36b"; g.beginPath(); g.arc(x, y2, (0.55 - 0.3 * a) * s, 0, TAU); g.fill(); }
    const weit = clamp(t / 0.75, 0, 1), P = [[60, -7.2], [60.9, -5], [61, -2.6], [60.4, -0.4], [61.6, 1.8], [64.4, 3.6], [67.4, 5.2], [71.6, 6.6]], n = Math.floor(weit * 96), ort = (u) => { const k = Math.min(P.length - 2, Math.floor(u)), f = u - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)]; return [0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f)); };
    // Er quillt: jede Stelle anders breit, aussen dunkel, innen hell und in Bewegung.
    for (const [b, c, q] of [[3.4, "rgba(255,110,24,.006)", 0], [2.4, "rgba(255,110,24,.01)", 0], [1.6, "rgba(255,110,24,.016)", 0], [0.95, "#8f2a0e", 0.4], [0.8, "#d8480e", 0.4], [0.62, "#ff8a22", 0.25], [0.28, "#ffd873", 0.2]]) { g.fillStyle = c; for (let i = 0; i <= n; i += 1) { const [a1, b1] = zuBild(...ort(i / 96 * (P.length - 1))), r = (b + q * Math.sin(i * 0.17 - z * 3) * Math.sin(i * 0.071 + 1) + (b > 0.5 ? i / 96 * 0.55 : i / 96 * 0.15)) * s; g.beginPath(); g.arc(a1 + (b < 0.7 ? Math.sin(i * 0.21 - z * 3) * 0.3 * s : 0), b1, Math.max(0.4, r), 0, TAU); g.fill(); } }
  }
  function maleSeiten(S) {
    if (!seiten) return; const s = view.s, hoch = (x) => view.oy + (rasen(x) - kamera.y) * s, yl = hoch(0), yr = hoch(B - 1), w = view.ox + 1, h = seiten[0].height, bw = seiten[0].width, px = Math.round((kamera.y - view.vor) * ZS);
    // In ganzen Bildpunkten, damit nichts umgerechnet werden muss
    g.save(); g.setTransform(1, 0, 0, 1, view.wx, view.wy); g.imageSmoothingEnabled = false;
    for (const [bild, x, hy] of [[seiten[0], 0, yl], [seiten[1], canvas.width - bw, yr]]) { const y0 = Math.max(0, Math.round(hy * view.dpr)); for (let y = Math.round((view.oy - view.vor * s) * view.dpr) - ((px % h) + h) % h; y < canvas.height; y += h) { const o = Math.max(0, y0 - y), n = Math.min(h - o, canvas.height - y - o); if (n > 0) g.drawImage(bild, 0, o, bw, n, x, y + o, bw, n); } } g.restore();
    // Ein Hauch der Farbe, die die Schicht nebenan hat
    for (let i = S.lagen.length - 1; i >= 0; i -= 1) { const l = S.lagen[i], von = Math.max(-20, view.oy + (l.y - kamera.y) * s), bis = Math.min(view.cssH + 20, view.oy + (l.y + l.h - kamera.y) * s); if (bis <= von) continue; g.fillStyle = `rgba(${SCHICHT[l.art].erde.join(",")},.26)`; const u = Math.max(von, yl), o = Math.max(von, yr); g.fillRect(-20, u, w + 20, Math.max(0, bis - u)); g.fillRect(view.cssW - w, o, w + 20, Math.max(0, bis - o)); }
    const rw = rasenband.width / view.dpr, rh = rasenband.height / view.dpr; for (const [x, y] of [[0, yl], [view.cssW - rw, yr]]) if (y > -20) g.drawImage(rasenband, x, y - s * 2, rw, rh);
  }
  // Gibt es im Bild überhaupt Gas? Nur dann wird danach gesucht.
  const lagenGas = (S) => { for (let y = Math.floor(kamera.y); y < kamera.y + view.reihen; y += 5) if (y >= S.oben && S.na[y & 511]) return true; return false; };
  // Was in der Erde steckt oder in den Stollen steht. Wo gegraben wird, zerfällt es.
  const zerfallen = new WeakSet();
  const HINTEN = new Set(["balken", "leiter", "schiene", "lampe"]);
  function maleDeko(S, hinten) {
    const s = view.s, oben = kamera.y - view.vor - 6, unten = oben + view.reihen + 12;
    if (oben < 18 && !hinten) { for (const [n, x] of [["blume", 6], ["zwerg", 13], ["blume", 20], ["blume", 24], ["blume", 48]]) if (zelle(S, x, rasen(x) - 1) === Z.LUFT) setzDing(n, x, rasen(x) - (n === "zwerg" ? 4.6 : 2.8), Math.sin(state.zeit * 1.3 + x) * (n === "zwerg" ? 0 : 0.06), n === "zwerg" ? 0.8 : 0.9); }
    for (const d of S.deko) {
      const x = d.x, y = d.y; if (y > unten || y + (d.l || 6) < oben || zerfallen.has(d) || HINTEN.has(d.was) !== hinten || d.was === "lore") continue;
      if (d.was === "wurzel") { const [a, b] = zuBild(x, y), l = d.l * s, k = Math.sin(state.zeit * 0.8 + d.s * 9) * s * 0.5; g.lineCap = "round"; for (const [br, fa, dx] of [[1.5, "#2e1b11", 0], [1.05, "#6b4629", 0], [0.4, "#a27a4c", -0.2 * s]]) { g.strokeStyle = fa; for (let i = 0; i < 4; i += 1) { const r = (i - 1.5) * 4.2 * s, q = l * (1 - 0.22 * Math.abs(i - 1.2)); g.lineWidth = br * s * (1 - i * 0.12); g.beginPath(); g.moveTo(a + dx, b); g.bezierCurveTo(a + r * 0.2 + dx, b + q * 0.4, a + r * 1.3 + dx, b + q * 0.5, a + r + k + dx, b + q); g.stroke(); } } continue; }
      if (d.was === "balken") { if (zelle(S, x, y + 4) === Z.LAVA) { zerfallen.add(d); funken(x, y + 3, 8, 5, "#ffb347"); continue; } setzDing("balken", x, y + 3.6, 0, 0.94); setzDing("sturz", x, y + 0.1, 0, 0.94); continue; }
      if (d.was === "schiene") { g.lineCap = "butt"; for (let i = 0; i < d.l; i += 1) if (FEST[zelle(S, x + i, y + 1)]) { const [a, b] = zuBild(x + i, y + 0.35); if (i % 3 === 0) { g.fillStyle = "#4a2f1c"; g.fillRect(a - s * 0.6, b, s * 1.3, s * 0.7); } g.fillStyle = "#99a3b2"; g.fillRect(a - s * 0.52, b - s * 0.42, s * 1.06, s * 0.36); } continue; }
      if (d.was === "leiter") { g.fillStyle = "#7a5230"; for (let i = 0; i < d.l; i += 1) if (zelle(S, x, y + i) === Z.LUFT && zelle(S, x - 2, y + i) === Z.LUFT) { const [a, b] = zuBild(x, y + i); if (DING.leiter0) { const D = DING[i % 2 ? "leiter1" : "leiter0"]; g.drawImage(D.c, a - s * 1.9, b - s * 0.5, s * 3.8, s * 1.06); continue; } g.fillRect(a - s * 1.9, b - s * 0.55, s * 0.5, s * 1.1); g.fillRect(a + s * 1.4, b - s * 0.55, s * 0.5, s * 1.1); if (i % 3 === 0) g.fillRect(a - s * 1.9, b - s * 0.25, s * 3.6, s * 0.5); } continue; }
      if (d.was === "lampe") { if (zelle(S, Math.round(x), y + 2) !== Z.LUFT) zerfallen.add(d); else setzDing("lampe", x, y + 3.2, Math.sin(state.zeit * 2.1 + d.s * 7) * 0.1, 0.8); continue; }
      if (d.was === "fischli") { const u = state.zeit * 0.6 + d.s * 20, fx = clamp(x + Math.sin(u) * 6, 3, B - 4), fy = y + Math.sin(u * 2.3); if (zelle(S, Math.round(fx), Math.round(fy)) === Z.WASSER) { const [a, b] = zuBild(fx, fy), D = DING.fischli; g.save(); g.translate(a, b); g.scale(Math.cos(u) < 0 ? -1 : 1, 1); g.drawImage(D.c, -D.w * s / 2, -D.h * s / 2, D.w * s, D.h * s); g.restore(); } continue; }
      if (zelle(S, Math.round(x), Math.round(y)) !== Z.ERDE) { if (y > S.oben + 4) { zerfallen.add(d); funken(x, y, 7, 6, "#efe0c0", { eckig: true, fall: 20, r: 0.4 }); } continue; } setzDing(d.was, x, y, (d.s - 0.5) * (d.was === "warnung" ? 0.3 : 1.2), 0.95);
    }
  }
  function maleBrocken(q, f) { const w = q.lage === 1 ? Math.sin(state.zeit * 60) * 0.35 : 0; setzDing("brocken", lerp(q.px, q.x, f) + w, lerp(q.py, q.y, f), q.nr * 1.7 + lerp(q.proll, q.roll, f)); if (q.glut > 0.4) { const [a, b] = zuBild(q.x, q.y); g.globalAlpha = Math.min(0.75, q.glut / 6); g.fillStyle = "#ff5a14"; g.beginPath(); g.arc(a, b, 3.5 * view.s, 0, TAU); g.fill(); g.globalAlpha = 1; } }
  // Die Kruste auf einem vollen Becken: Von unten glüht sie durch, bis sie bricht.
  function maleKrusten(S) {
    const s = view.s; for (const k of S.krusten) { if (!imBild(k.y)) continue; const p = clamp(k.t / k.h, 0, 1); k.z.forEach((l, i) => { const y = k.y + 3 - i; for (const x of l) if (zelle(S, x, y) === Z.STEIN) { const f = FLECK[((y * 7) & NM) * NG + ((x * 11) & NM)], a = clamp(p * 1.5 - i * 0.16 - f * 0.45, 0, 0.9); if (a <= 0.02) continue; const [u, v] = zuBild(x, y); g.globalAlpha = a; g.fillStyle = a > 0.6 ? "#ffa53c" : "#ff5a16"; g.fillRect(u - s * 0.52, v - s * 0.52, s * 1.04, s * 1.04); } }); } g.globalAlpha = 1;
  }
  function maleSchatz(n) { const t = state.zeit + n.nr * 1.7, k = 1 + 0.05 * Math.sin(t * 3); setzDing(n.edel ? "edel" : "gold", n.x, n.y, n.edel ? Math.sin(t) * 0.12 : (n.nr % 5) * 0.5 - 1, k); const p = (t * 0.7) % 1.6; if (p < 0.5) { const [a, b] = zuBild(n.x - 0.9, n.y - 1.1), r = Math.sin(p * TAU) * 1.7 * view.s; g.fillStyle = "#fff"; g.beginPath(); for (let i = 0; i < 8; i += 1) { const w = i * TAU / 8, q = i % 2 ? r * 0.2 : r; g.lineTo(a + Math.cos(w) * q, b + Math.sin(w) * q); } g.closePath(); g.fill(); } }
  // Der Lichtkegel der Helmlampe: einmal gemalt, weich an den Rändern
  let kegel = null;
  function kegelMalen() { const w = 72, h = 64; kegel = leinwand(w, h); const q = kegel.getContext("2d"), b = q.createImageData(w, h), d = b.data; for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const a = (x + 0.5) / 2, c = (y + 0.5 - h / 2) / 2, e = Math.hypot(a, c), breit = 1.1 + a * 0.4, i = (y * w + x) * 4; d[i] = 255; d[i + 1] = 240; d[i + 2] = 196; d[i + 3] = 255 * 0.34 * weich(1 - e / 36) * weich((1 - Math.abs(c) / breit) * 1.7) * Math.min(1, a / 2); } q.putImageData(b, 0, 0); }
  function maleKegel() { if (!kegel) kegelMalen(); const [x, y] = zuBild(maul.x, maul.y), s = view.s; g.save(); g.translate(x, y); g.rotate(maul.w); if (MAUL) g.translate(2.8 * s, -2.8 * maul.roll * s); g.imageSmoothingEnabled = true; g.drawImage(kegel, 0, -16 * s, 36 * s, 32 * s); g.restore(); }

  // Der Maulwurf: 19 Bilder eines Schaufelzugs links und rechts (maul.webp, je 300 × 202 Punkte, 23 Punkte je Zelle),
  // darunter verrusst und platt. Hier liegen sie so gross, wie das Gerät sie zeigt, mit einem dunklen Hauch ringsum.
  let MAUL = null; const MB = { n: 19, spalten: 5, w: 300, h: 202, zelle: 23, mx: 140, my: 101, russ: [0, 810, 300, 211], platt: [308, 810, 420, 114], brille: [[0, 0], [0, 1], [0, 1], [0, 3], [0, 3], [0, 3], [0, 2], [0, 1], [-1, 0], [-1, 0], [-1, 0], [-1, 1], [-1, 2], [0, 3], [0, 3], [0, 3], [0, 2], [0, 1], [0, 0]] };
  function maulMachen() {
    const b = BILD.maul; if (!b) return; const k = ZS / MB.zelle, r = Math.ceil(1.1 * ZS), w = Math.ceil(MB.w * k) + 2 * r, h = Math.ceil(MB.h * k) + 2 * r, c = leinwand(w * MB.spalten, h * Math.ceil(MB.n / MB.spalten)), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.shadowColor = "rgba(10,5,10,.7)"; q.shadowBlur = 0.8 * ZS;
    for (let i = 0; i < MB.n; i += 1) { const x = i % MB.spalten, y = Math.floor(i / MB.spalten); q.drawImage(b, x * MB.w, y * MB.h, MB.w, MB.h, x * w + r, y * h + r, MB.w * k, MB.h * k); }
    MAUL = { c, w, h, r, k };
  }
  const maulPose = (p, x, y, w, h) => { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(BILD.maul, ...MB[p], x, y, w, h); };
  function maleMaul(S, tot) {
    if (!MAUL) { zeichneMaul(S, tot); return; } const [x, y] = zuBild(maul.x, maul.y), s = view.s; g.save(); g.translate(x, y);
    if (tot >= 0) {
      // Verrusst steht er da, zittert noch und blinzelt zweimal.
      g.translate(Math.sin(tot * 46) * Math.max(0, 0.6 - tot) * 0.7 * s, 0); g.scale(s * maul.seite, s); maulPose("russ", -6.5, -4.7, 13, 9.14); if ((tot > 0.75 && tot < 0.88) || (tot > 1.1 && tot < 1.23)) { oval(g, 2.6, -2.19, 0.62, 0.65, "#1b181a"); oval(g, 3.9, -2.32, 0.28, 0.46, "#1b181a"); } g.restore(); return;
    }
    // Ein ganzer Zug (links und rechts) auf gut zehn Zellen Weg; im harten Stein scharrt er auf der Stelle.
    const ph = maul.weg / 10.4, i = Math.floor(((ph % 1) + 1) % 1 * MB.n), a = maul.angst, dk = view.dpr, roll = Math.abs(maul.roll) < 0.3 ? (maul.roll < 0 ? -0.3 : 0.3) : maul.roll;
    g.rotate(maul.w + 0.035 * Math.sin(ph * TAU)); if (S.hart > 0.3 && !S.aus) g.translate(Math.sin(state.zeit * 74) * 0.16 * s, 0); g.scale(1, roll); g.imageSmoothingEnabled = true;
    g.drawImage(MAUL.c, (i % MB.spalten) * MAUL.w, Math.floor(i / MB.spalten) * MAUL.h, MAUL.w, MAUL.h, -(MB.mx * MAUL.k + MAUL.r) / dk, -(MB.my * MAUL.k + MAUL.r) / dk, MAUL.w / dk, MAUL.h / dk);
    // Das Auge in der Brille: Er blinzelt ab und zu, und vor Angst wird es gross und schaut zurück.
    const [bx, by] = MB.brille[i], ex = (204.8 + bx - MB.mx) / MB.zelle * s, ey = (48.5 + by - MB.my) / MB.zelle * s, e = s * (1 + 0.42 * a), zu = a < 0.4 && (state.zeit * 0.31 + maul.weg * 0.002) % 1 < 0.035;
    if (a > 0.04) oval(g, ex, ey, 0.55 * e, 0.52 * e, "#f4f1ee"); oval(g, ex, ey, 0.44 * e, 0.41 * e, zu ? "#39415a" : "#3a3f4e"); if (!zu) { oval(g, ex, ey, 0.4 * e, 0.37 * e, "#fdfbf6"); const px = ex + lerp(0.13, -0.17, a) * s, pr = lerp(0.225, 0.17, a) * s; kreis(g, px, ey + 0.03 * s, pr, "#6b3517"); kreis(g, px, ey + 0.03 * s, pr * 0.66, "#140d10"); kreis(g, px + 0.07 * s, ey - 0.07 * s, pr * 0.34, "#fff"); }
    g.restore();
  }

  // Solange die Bilder fehlen: der Maulwurf, nach rechts gezeichnet. tot: Sekunden seit der Gasexplosion (verrusst), sonst −1
  function zeichneMaul(S, tot) {
    const [x, y] = zuBild(maul.x, maul.y), s = view.s, russ = tot >= 0, ph = maul.weg * 0.62, angst = russ ? 0 : maul.angst; g.save(); g.translate(x, y); if (russ) g.translate(0, Math.sin(tot * 40) * Math.max(0, 0.5 - tot) * s); g.rotate(maul.w); g.scale(s * 1.12, s * 1.12 * maul.seite); g.lineJoin = g.lineCap = "round";
    const fell = russ ? "#17151a" : "#434761", hell = russ ? "#26232a" : "#5f6584", bauch = russ ? "#201d23" : "#7d83a0", haut = russ ? "#3a3236" : "#f2a59a", hautD = russ ? "#241e22" : "#c9746d", a = Math.sin(ph), b = Math.sin(ph + Math.PI);
    linie(g, [[-3.2, 0.1], [-4.6, -0.5 + a * 0.3]], 0.5, hautD);
    // Pfoten auf der abgewandten Seite
    pfote(1.5, -2, b, haut, hautD, -1); oval(g, -2.3, -1.9 + b * 0.3, 0.9, 0.5, hautD, -0.5);
    oval(g, -0.5, 0, 3.5, 2.62, "#1c1b27"); oval(g, -0.5, 0, 3.25, 2.38, fell); oval(g, -0.9, -0.95, 2.3, 1.05, hell, -0.08); oval(g, -0.4, 1.35, 2.3, 0.8, bauch, 0.05);
    // Kopf und Rüssel
    g.beginPath(); g.moveTo(1, -2); g.quadraticCurveTo(3.2, -1.6, 4.1, -0.15); g.quadraticCurveTo(4.2, 0.65, 3.2, 1); g.quadraticCurveTo(1.8, 1.9, 0.8, 1.7); g.closePath(); g.fillStyle = "#1c1b27"; g.fill(); g.beginPath(); g.moveTo(0.9, -1.75); g.quadraticCurveTo(3, -1.35, 3.85, -0.1); g.quadraticCurveTo(3.9, 0.5, 3, 0.8); g.quadraticCurveTo(1.7, 1.6, 0.7, 1.5); g.closePath(); g.fillStyle = fell; g.fill();
    if (angst > 0.35 && !russ) oval(g, 2.7, 0.95, 0.5, 0.42, "#5b1f2b"); else linie(g, [[2.2, 0.9], [2.9, 0.75]], 0.18, "#1c1b27");
    kreis(g, 4.05, 0.1, 0.72, hautD); kreis(g, 4, 0, 0.6, haut); kreis(g, 4.05, -0.22, 0.2, "#fff");
    // Auge mit runder Brille; vor Angst schaut er zurück
    const lid = russ && ((tot > 0.55 && tot < 0.7) || (tot > 0.95 && tot < 1.1)), r = 0.82 + angst * 0.22; kreis(g, 1.95, -0.55, r + 0.24, "#22202c"); kreis(g, 1.95, -0.55, r, lid ? "#26232a" : "#fff"); if (!lid) kreis(g, 1.95 + (russ ? 0 : lerp(0.34, -0.38, angst)), -0.55, 0.34 - angst * 0.06, "#15131c"); linie(g, [[1, -0.7], [0.2, -0.85]], 0.2, "#22202c");
    // Helm
    g.save(); g.translate(0.75, -1.95 + (angst > 0.5 ? -0.12 * Math.abs(Math.sin(state.zeit * 20)) : 0)); g.rotate(0.22); g.scale(0.82, 0.82); helmMalen(g); g.restore();
    pfote(1.3, 1.9, a, haut, hautD, 1); oval(g, -2.5, 1.9 + a * 0.3, 1, 0.55, hautD, 0.5); g.restore();
  }
  // Eine Grabpfote: eine Schaufel mit fünf Krallen
  function pfote(x, y, a, f, d, seite) { g.save(); g.translate(x + a * 0.9, y); g.rotate(a * 0.55 * seite + 0.25 * seite); oval(g, 0.5, 0, 1.55, 1, d); oval(g, 0.45, -0.05, 1.35, 0.82, f); for (let i = -1; i <= 1; i += 1) linie(g, [[1.4, i * 0.55], [2.35, i * 0.72]], 0.34, "#fff3e2"); g.restore(); }

  // --- Das Ende: Die Welt steht, nur das Unglück läuft noch ab ---------------
  function toteLava(t) {
    const [x, y] = zuBild(maul.x, maul.y), s = view.s, k = weich(t / 0.28), z = state.zeit; const blob = (r, f, n) => { g.beginPath(); for (let i = 0; i < 22; i += 1) { const w = i * TAU / 22, q = r * (1 + 0.09 * Math.sin(w * 3 + z * 3 + n) + 0.06 * Math.sin(w * 5 - z * 4)) * k * s; g.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } g.closePath(); g.fillStyle = f; g.fill(); };
    blob(4.6, "#b52f0c", 0); blob(3.9, "#ff7a18", 1); g.save(); g.clip(); const hb = 16 * s, zug = (z * 5 * s) % hb; for (let q = y - 5 * s - hb + zug; q < y + 5 * s; q += hb) g.drawImage(glutband, x - 5 * s, q, 10 * s, hb + 1); g.restore();
    // Der Helm schwimmt obenauf, die Lampe flackert und geht aus.
    const auf = weich((t - 0.2) / 0.35), hy = y + (lerp(1.5, -1.9, auf) + Math.sin(z * 4) * 0.25) * s; if (t > 0.15) { g.save(); g.translate(x, hy); g.rotate(Math.sin(z * 2.6) * 0.16); g.scale(s * 1.25, s * 1.25); helmMalen(g); const aus = t > 1.05 || (t > 0.6 && Math.sin(t * 60) > 0); if (aus) kreis(g, 1, -0.2, 0.54, "#5a5648"); g.restore(); g.fillStyle = "#ff8a22"; g.beginPath(); g.ellipse(x, hy + 2.2 * s, 3.8 * s, 0.95 * s, 0, 0, TAU); g.fill(); g.fillStyle = "#ffc45a"; g.beginPath(); g.ellipse(x - s, hy + 1.95 * s, 1.5 * s, 0.35 * s, 0, 0, TAU); g.fill(); }
    if (t > 1.05 && t < 1.25) teil(maul.x + 1, maul.y - 3.4, 0.4, -4, 1, 0.7, "rgba(210,200,200,.6)", { fall: -3 });
  }
  // Die Stichflamme: ein Feuerball, der zu Rauch wird; dann steht er da, schwarz wie Kohle.
  function toteGas(t) {
    const [x, y] = zuBild(maul.x, maul.y), s = view.s, auf = weich(t / 0.16), ab = clamp((t - 0.2) / 0.35, 0, 1);
    for (let i = 0; i < 9; i += 1) { const w = i * 2.4, a = clamp((t - 0.18 - i * 0.03) / 1.5, 0, 1); if (a <= 0) continue; g.globalAlpha = (1 - a) * 0.5; if (DING.rauch) { const r = (2 + 4 * a) * s; g.drawImage(DING.rauch.c, x + Math.cos(w) * (3 + 7 * a) * s - r, y + (Math.sin(w) * (3 + 5 * a) - 9 * a) * s - r, 2 * r, 2 * r); continue; } g.fillStyle = i % 2 ? "#2a2428" : "#463b40"; g.beginPath(); g.arc(x + Math.cos(w) * (3 + 7 * a) * s, y + (Math.sin(w) * (3 + 5 * a) - 9 * a) * s, (1.6 + 3.4 * a) * s, 0, TAU); g.fill(); }
    if (ab < 1) for (const [r, f, n] of [[12, "#d8460e", 0], [9, "#ff8b1e", 2], [5.5, "#ffe28a", 4]]) { g.globalAlpha = 1 - ab; g.beginPath(); for (let i = 0; i < 26; i += 1) { const w = i * TAU / 26, q = r * auf * (1 + 0.14 * Math.sin(w * 5 + n + t * 20) + 0.1 * Math.sin(w * 8 - t * 31)) * (1 - ab * 0.3) * s; g.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } g.closePath(); g.fillStyle = f; g.fill(); } g.globalAlpha = 1;
  }
  function toterBrocken(S, t) {
    const [x, y] = zuBild(maul.x, maul.y + 1.6), s = view.s, zuck = t < 1 ? Math.sin(t * 34) * (1 - t) : 0;
    if (BILD.maul) { g.save(); g.translate(x, y + 0.2 * s); g.scale(s * (1 + 0.03 * zuck), s * (1 - 0.08 * zuck)); maulPose("platt", -7.6, -1.75, 15.2, 3.5); g.restore(); }
    else { g.save(); g.translate(x, y); g.scale(s, s); g.lineCap = "round"; oval(g, 0, 0.6, 4.6, 1.15, "#1c1b27"); oval(g, 0, 0.5, 4.2, 0.9, "#434761");
    for (const k of [-1, 1]) { g.save(); g.scale(k, 1); g.translate(4.2, 0.2); g.rotate(zuck * 0.5); oval(g, 0.4, 0, 1.4, 0.85, "#c9746d"); oval(g, 0.35, -0.05, 1.2, 0.7, "#f2a59a"); for (let i = -1; i <= 1; i += 1) linie(g, [[1.2, i * 0.45], [2, i * 0.62]], 0.3, "#fff3e2"); g.restore(); } g.restore(); }
    // Der Helm kullert davon.
    const w = weich(t / 0.9); setzDing("helm", maul.x + (BILD.maul ? 9.4 : 6.6) * w, maul.y + 1.6 - Math.abs(Math.sin(w * 7)) * (1 - w) * 2, w * 6.3 + 0.3);
    const o = S.opfer || { x: maul.x, y: maul.y - 6, nr: 1, roll: 0, lage: 0, glut: 0 }, k = clamp(t / 0.11, 0, 1), nach = t > 0.11 ? Math.sin(Math.min(1, (t - 0.11) / 0.16) * Math.PI) * 0.7 : 0, bx = lerp(o.x, maul.x, k), by = lerp(o.y, maul.y - 2.2, k * k) - nach; maleBrocken({ ...o, px: bx, x: bx, py: by, y: by, proll: o.roll, lage: 0 }, 1);
    // Unter dem Stein hervor: das weisse Fähnchen
    const auf = weich((t - 0.75) / 0.35); if (auf > 0) { const [a, b] = zuBild(maul.x - 4.6, maul.y + 1.4); g.save(); g.translate(a, b); g.rotate(-0.12 + Math.sin(t * 9) * 0.16); g.scale(s, s); linie(g, [[0, 0], [0, -6.4 * auf]], 0.4, "#c79a62"); g.translate(0, -6.4 * auf); vieleck(g, [[0, 0], [3.4, 0.5 + Math.sin(t * 12) * 0.3], [3.2, 2.5 + Math.sin(t * 12 + 1) * 0.3], [0, 2.2]], "#fffdf6"); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Wie weit die Lava noch weg ist: ein Schacht am linken Rand. Unten sitzt der
  // Maulwurf, von oben kommt die Lava herunter; dazwischen ist, was noch frei ist,
  // und an der Lava steht der Weg in Metern. Nur fürs Bild, der Kern weiss nichts davon.
  // ---------------------------------------------------------------------------
  const WEIT = 640, weite = { soll: WEIT, ist: WEIT, uhr: 0 }, GESEHEN = new Uint32Array(B * 512), SCHLANGE = new Int32Array(B * 512); let suche = 0;
  // Der kürzeste Weg durch alles, was offen ist – der, den die Lava nehmen kann, auch durch alte Gänge und
  // Stollen. Bevor sie fliesst, zählt der Rand, über den sie kommen wird. Vom Maulwurf aus Ring um Ring,
  // abwechselnd mit und ohne Ecken: So stimmt es auch schräg.
  function lavaWeg(S) {
    const w = S.w, ab = Math.max(0, S.oben), vorher = S.t < K.FLIESST; let n = 0, m = 0, weit = 0; suche += 1; const x0 = clamp(Math.round(S.x), 0, B - 1), y0 = Math.round(S.y); SCHLANGE[m] = y0 * B + x0; m += 1; GESEHEN[(y0 & 511) * B + x0] = suche;
    while (n < m) {
      const ende = m, ecken = weit % 2; weit += 1;
      for (; n < ende; n += 1) {
        const q = SCHLANGE[n], x = q % B, y = (q - x) / B; if (y === ab && S.oben && S.vorn < 0) return weit + Math.max(0, S.ein - (S.fern - S.spurAb)) * 2;
        for (let b = -1; b < 2; b += 1) for (let a = -1; a < 2; a += 1) {
          if (!(a || b) || (a && b && !ecken)) continue; const u = x + a, v = y + b; if (u < 0 || u >= B || v < ab || v >= S.bis) continue; const i = (v & 511) * B + u; if (GESEHEN[i] === suche) continue; GESEHEN[i] = suche; const t = w[i]; if (t === Z.LAVA || (vorher && u >= B - 3)) return weit; if (FEST[t]) continue; SCHLANGE[m] = v * B + u; m += 1;
        }
      }
    }
    return S.abstand; // Ein Pfropfen aus Stein dazwischen: Dann zählt sein eigener Gang.
  }
  function weiteTakt(S, dt) { weite.uhr -= dt; if (weite.uhr <= 0) { weite.uhr = 0.1; weite.soll = Math.min(WEIT, lavaWeg(S)); } weite.ist += (weite.soll - weite.ist) * (1 - Math.exp(-6 * dt)); }
  // Ein Streifen Glut, der durch den Schacht herunterläuft
  let glutband = null; function glutbandMalen() { glutband = leinwand(32, NG); const q = glutband.getContext("2d"), b = q.createImageData(32, NG); for (let y = 0; y < NG; y += 1) for (let x = 0; x < 32; x += 1) { const c = GLUTFARBE[clamp(Math.round((0.36 + LAVA[y * NG + x + 48] * 0.66) * 63), 0, 63)], i = (y * 32 + x) * 4; b.data[i] = c[0]; b.data[i + 1] = c[1]; b.data[i + 2] = c[2]; b.data[i + 3] = 255; } q.putImageData(b, 0, 0); }
  const schacht = { b: 14, x: 14, y0: 100, y1: 300 };
  function schachtPlanen() { const b = schacht.b = Math.round(clamp(view.s * 2.3, 11, 22)); schacht.x = view.ox > 4 * b ? view.ox - 1.9 * b : Math.max(0, view.ox) + b * 1.02 + 5; schacht.y0 = view.frei + 10; schacht.y1 = schacht.y0 + clamp((view.cssH - schacht.y0) * 0.46, 96, 420); }
  function maleWeite(S) {
    if (state.endet && !state.demo) return; const { b, x, y0, y1 } = schacht, l = x - b / 2, kr = b * 1.02, unten = y1 - kr * 0.7, d = weite.ist, nah = clamp(1 - d / 90, 0, 1), puls = nah * (0.5 + 0.5 * Math.sin(state.zeit * (7 + 9 * nah))), front = lerp(unten, y0 + b * 0.6, Math.sqrt(clamp(d / WEIT, 0, 1))), z = state.zeit;
    const form = (r) => { g.beginPath(); g.moveTo(l - r, y1); g.lineTo(l - r, y0 + b / 2); g.arc(x, y0 + b / 2, b / 2 + r, Math.PI, 0); g.lineTo(l + b + r, y1); g.closePath(); };
    g.save(); g.globalAlpha = 1; form(2.5); g.fillStyle = "rgba(12,7,10,.72)"; g.fill(); if (puls > 0.02) { g.strokeStyle = `rgba(255,120,40,${0.9 * puls})`; g.lineWidth = 2.5; g.stroke(); } form(0); g.save(); g.clip(); const v = g.createLinearGradient(l, 0, l + b, 0); v.addColorStop(0, "#251a1c"); v.addColorStop(0.5, "#3c2c2c"); v.addColorStop(1, "#1f1518"); g.fillStyle = v; g.fillRect(l, y0, b, y1 - y0);
    // Die Lava, mit gewellter Front; staut sie sich hinter einer Kruste, ist diese dunkel
    const welle = (u) => front + Math.sin(u * 6 + z * 5) * b * 0.07 + (0.25 - (u - 0.5) * (u - 0.5)) * b * 0.9; const lauf2 = () => { g.beginPath(); g.moveTo(l, y0 - 2); for (let i = 0; i <= 8; i += 1) g.lineTo(l + b * i / 8, welle(i / 8)); g.lineTo(l + b, y0 - 2); g.closePath(); };
    const schein = g.createLinearGradient(0, front, 0, front + b * 1.8); schein.addColorStop(0, `rgba(255,120,30,${0.5 + 0.3 * nah})`); schein.addColorStop(1, "rgba(255,90,20,0)"); g.fillStyle = schein; g.fillRect(l, front, b, b * 1.8); g.save(); lauf2(); g.clip(); const hb = b * 4, zug = (z * b * (S.sperre > 0 ? 0.25 : 1.4)) % hb; if (glutband) for (let y = y0 - hb + zug; y < front + b; y += hb) g.drawImage(glutband, l, y, b, hb + 0.5); g.restore();
    g.beginPath(); for (let i = 0; i <= 8; i += 1) g.lineTo(l + b * i / 8, welle(i / 8) - 1); g.lineWidth = S.sperre > 0 ? b * 0.42 : 2; g.strokeStyle = S.sperre > 0 ? "#33262a" : "#ffe08a"; g.stroke(); if (S.sperre > 0) { g.lineWidth = 1.2; g.strokeStyle = "#ff8a2a"; g.stroke(); } g.restore();
    // Er selbst, unten
    kreis(g, x, y1, kr + 2.5, "rgba(12,7,10,.82)"); kreis(g, x, y1, kr, "#5b4334"); g.save(); g.beginPath(); g.arc(x, y1, kr, 0, TAU); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; if (BILD.maul) g.drawImage(BILD.maul, 138, 0, 140, 104, x - kr * 1.08, y1 - kr * 0.9, kr * 2.3, kr * 1.71); else { g.translate(x, y1); g.scale(kr / 3, kr / 3); kreis(g, 0, 1.4, 2.2, "#434761"); kreis(g, 1.6, 1.9, 0.7, "#f2a59a"); kreis(g, 0.4, 1, 0.8, "#fff"); kreis(g, 0.6, 1, 0.36, "#15131c"); g.translate(0, -0.6); helmMalen(g); } g.restore(); g.beginPath(); g.arc(x, y1, kr, 0, TAU); g.lineWidth = 1.5; g.strokeStyle = nah > 0.02 ? `rgba(255,${Math.round(210 - 100 * nah)},${Math.round(160 - 110 * nah)},${0.55 + 0.45 * puls})` : "rgba(255,226,190,.45)"; g.stroke();
    // Wie weit noch
    const gr = clamp(b * 1.02, 13, 19) * (1 + 0.12 * puls); g.font = `800 ${gr.toFixed(1)}px ${schriftArt()}`; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = gr * 0.26; g.strokeStyle = "rgba(16,9,12,.85)"; const text = weite.soll >= WEIT && d > WEIT - 8 ? `> ${WEIT / K.METER} m` : `${Math.round(d / K.METER)} m`, ty = Math.min(front + b * 0.1, y1 - kr * 1.5), rechts = view.ox <= 4 * b; g.textAlign = rechts ? "left" : "right"; const tx = rechts ? l + b + 7 : l - 7; g.strokeText(text, tx, ty); g.fillStyle = nah > 0.55 ? "#ff8a4c" : nah > 0 ? "#ffc27a" : "#ffe9c4"; g.fillText(text, tx, ty); g.restore();
  }

  // Der Name der Schicht, kurz eingeblendet
  const schild = { text: "", dazu: "", t: 9 };
  function maleSchild() { const bis = schild.dazu ? 4 : 2.4; if (schild.t > bis || state.demo || state.endet) return; const a = clamp(schild.t * 5, 0, 1) * clamp((bis - schild.t) * 2.5, 0, 1), gr = clamp(view.cssW * 0.05, 17, 26), x = Math.max(view.ox + 16, schacht.x + schacht.b * 4.6), y = view.frei + gr * 1.3; g.globalAlpha = a; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = gr * 0.2; g.strokeStyle = "rgba(16,10,12,.75)"; g.strokeText(schild.text, x, y); g.fillStyle = "#ffe9c4"; g.fillText(schild.text, x, y); if (schild.dazu) { g.font = `700 ${Math.round(gr * 0.74)}px ${schriftArt()}`; g.lineWidth = gr * 0.17; g.strokeText(schild.dazu, x, y + gr * 1.12); g.fillText(schild.dazu, x, y + gr * 1.12); } g.globalAlpha = 1; }
  // Wo der Daumen liegt und wohin er zieht: zwei leise Kreise, nur am Anfang
  function maleDaumen() { if (state.phase !== "spiel" || state.endet || !state.neuling || finger.id === null || finger.maus || state.S.t > 14) return; g.globalAlpha = 0.28; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(finger.ankerX, finger.ankerY, 34, 0, TAU); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(finger.x, finger.y, 15, 0, TAU); g.fill(); g.globalAlpha = 1; }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const kette = { n: 0, t: -9 };
  const imBild = (y) => y > kamera.y - 6 && y < kamera.y + view.reihen;
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "schatz") {
        kette.n = state.zeit - kette.t < 2.6 ? Math.min(kette.n + 1, 6) : 0; kette.t = state.zeit; zahl(`+${e.p}`, e.x, e.y - 3, e.edel ? "#9ff4ff" : "#ffdf6b", e.edel ? 6.4 : 5.2);
        funken(e.x, e.y, 12, 16, e.edel ? "#8df0ff" : "#ffd75a", { r: 0.5, leben: 0.55 }); ton(e.edel ? "lavaflucht.edelstein" : "lavaflucht.gold", { hoehe: 1 + kette.n * 0.06 }, 40); zittern(e.edel ? 16 : 9);
      } else if (e.art === "zisch") { if (imBild(e.y)) { for (let i = 0; i < 3; i += 1) teil(e.x + zufallig(-1, 1), e.y, zufallig(-3, 3), zufallig(-12, -5), zufallig(0.5, 1), zufallig(0.8, 1.7), "rgba(236,240,244,.5)", { fall: -8, bremse: 2 }); ton("lavaflucht.zisch", { hoehe: zufallig(0.92, 1.06) }, 260); } }
      else if (e.art === "becken") { beckenZahl(e); ton("lavaflucht.schmilzt", { hoehe: 0.8 + Math.min(0.5, e.summe * 0.012) }, 90); if (e.voll) zittern(12); }
      else if (e.art === "kruste") { if (imBild(e.y)) { for (let i = 0; i < 14; i += 1) teil(e.x + zufallig(-4, 4), e.y - 1, zufallig(-5, 5), zufallig(-16, -6), zufallig(0.6, 1.3), zufallig(1, 2.2), "rgba(236,240,244,.45)", { fall: -8, bremse: 2 }); ton("lavaflucht.zisch", { hoehe: 0.8 }, 120); } }
      else if (e.art === "knall") { if (!imBild(e.y ?? S.y)) continue; ruck(0.75); if (!state.stumm && !ruhig()) state.blitz = Math.max(state.blitz, 0.35); ton("lavaflucht.knall", {}, 260); zittern(25); }
      else if (e.art === "wackelt") { if (imBild(e.y)) { ton("lavaflucht.wackelt", {}, 120); funken(e.x, e.y + 3, 7, 5, "#a89f9a", { eckig: true, fall: 30, r: 0.35 }); } }
      else if (e.art === "rumms") { if (imBild(e.y)) { ton("lavaflucht.brocken", { hoehe: zufallig(0.92, 1.08) }, 90); ruck(0.4); funken(e.x, e.y + 3, 10, 9, "#a89f9a", { eckig: true, fall: 30, r: 0.4 }); } }
      else if (e.art === "bricht") { ton("lavaflucht.brocken", { hoehe: 1.2 }, 90); funken(e.x, e.y, 18, 12, "#a89f9a", { eckig: true, fall: 30, r: 0.5 }); }
      else if (e.art === "schmilzt") { if (imBild(e.y)) { funken(e.x, e.y, 8, 7, e.edel ? "#8df0ff" : "#ffd75a", { r: 0.35 }); ton("lavaflucht.schmilzt", {}, 160); } }
      else if (e.art === "schicht") { if (!state.stumm) { schild.text = SCHICHT[e.was].name; schild.dazu = SCHICHT[e.was].dazu || ""; schild.t = 0; } ton("lavaflucht.schicht", {}, 300); }
      else if (e.art === "ausbruch") { ruck(0.85); ton("lavaflucht.ausbruch"); zittern([20, 30, 40]); }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Krumen, Funken am Stein, Blasen im Wasser: nur fürs Bild
  function grabTakt(S, dt) {
    const d = Math.hypot(maul.x - maul.zuletztX, maul.y - maul.zuletztY); maul.zuletztX = maul.x; maul.zuletztY = maul.y; if (S.aus) return; maul.weg += Math.min(d, 3) + (S.hart > 0.3 ? dt * 22 : 0); maul.roll += (maul.seite - maul.roll) * (1 - Math.exp(-16 * dt));
    maul.angst += (clamp((34 - S.abstand) / 18, 0, 1) - maul.angst) * (1 - Math.exp(-8 * dt)); const cx = Math.cos(maul.w), cy = Math.sin(maul.w), nase = zelle(S, Math.round(S.x + cx * 4.6), Math.round(S.y + cy * 4.6));
    if (FEST[nase] && Math.random() < dt * 55) { const q = zufallig(-2.6, 2.6), L = SCHICHT[schichtBei(S, S.y).art].erde, h = zufallig(0.75, 1.25), stein = S.hart > 0.25; teil(maul.x + cx * 3.2 - cy * q, maul.y + cy * 3.2 + cx * q, -cx * zufallig(4, 14) + zufallig(-5, 5), -cy * zufallig(4, 14) + zufallig(-5, 5), zufallig(0.25, 0.6), zufallig(0.25, 0.6), stein ? (Math.random() < 0.55 ? "#ffd98a" : "#bdb6ba") : `rgb(${L.map((c) => Math.round(c * h)).join(",")})`, { eckig: !stein, krume: true, fall: 34, w: Math.random() * 6, wd: zufallig(-9, 9) }); }
    if (S.imWasser && Math.random() < dt * 12) teil(maul.x + zufallig(-2, 2), maul.y - 2, zufallig(-1, 1), zufallig(-7, -4), 0.7, zufallig(0.25, 0.5), "rgba(220,244,255,.8)", { fall: -6 });
    // Aus dem Gas steigen Bläschen: Es ist kein Moos und kein Wasser.
    if (lagenGas(S)) for (let n = Math.random() < dt * 60 ? 7 : 0; n > 0; n -= 1) { const x = Math.floor(Math.random() * B), z = Math.floor(kamera.y + Math.random() * view.reihen); if (zelle(S, x, z) === Z.GAS) teil(x, z, zufallig(-0.8, 0.8), zufallig(-4.5, -2), zufallig(0.7, 1.3), zufallig(0.35, 0.8), "rgba(226,255,150,.6)", { bremse: 0.6 }); }
    if (S.abstand < 70 && Math.random() < dt * 5) for (let y = 0; y < 3; y += 1) { const x = Math.floor(Math.random() * B), z = Math.floor(kamera.y + Math.random() * SICHT); if (zelle(S, x, z) === Z.LAVA && zelle(S, x, z - 1) === Z.LUFT) { teil(x, z - 0.6, zufallig(-3, 3), zufallig(-14, -6), 0.6, 0.3, "#ffc04a", { fall: 26 }); break; } }
    if (maul.angst > 0.5 && Math.random() < dt * 9) teil(maul.x + cx * 3 + cy * maul.seite * 2.4, maul.y + cy * 3 - cx * maul.seite * 2.4, -cx * 9 + zufallig(-5, 5), -cy * 9 + zufallig(-5, 5), 0.5, zufallig(0.22, 0.4), "rgba(196,232,255,.9)", { fall: 20 });
    if (S.hart > 0.4 && !ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, 0.26);
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, lava: 1.9, gas: 2, brocken: 2.1 }, ENDE_SONST = 1.9;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo.aus = 1; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    if (e.grund === "gas") { state.blitz = ruhig() ? 0.3 : 0.75; ruck(1); ton("lavaflucht.knall"); funken(S.x, S.y, 26, 22, "#ffcf66", { r: 0.7 }); for (let i = 0; i < 8; i += 1) teil(S.x + zufallig(-3, 3), S.y, zufallig(-4, 4), zufallig(-9, -3), zufallig(0.9, 1.7), zufallig(1, 2.4), "rgba(40,34,38,.6)", { fall: -5 }); }
    else if (e.grund === "brocken") { ruck(0.9); ton("lavaflucht.brocken", { hoehe: 0.8 }); funken(S.x, S.y, 16, 11, "#bdb3a8", { eckig: true, fall: 30, r: 0.5 }); }
    else if (e.grund === "lava") { ruck(0.6); ton("lavaflucht.ende"); funken(S.x, S.y, 22, 17, "#ffb03a", { r: 0.55, fall: 24 }); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Der Finger zieht, egal wo er liegt: Es zählt die Richtung vom Ort, an dem er
  // aufgesetzt hat (dem Anker). Der Anker läuft nach, damit man jederzeit
  // umlenken kann. Loslassen heisst weitergraben. Ein blosser Tipp gräbt zum Tipp hin.
  // Die Maus braucht keinen Knopf: Er gräbt zum Zeiger.
  const finger = { id: null, x: 0, y: 0, ankerX: 0, ankerY: 0, maus: false, gezogen: false }, TOT = 9, LEINE = 44, richtung = { a: 16, c: 0 };
  const lenke = (dx, dy) => { const n = Math.round(Math.atan2(dy, dx) / TAU * K.RICHTUNGEN); richtung.a = ((n % K.RICHTUNGEN) + K.RICHTUNGEN) % K.RICHTUNGEN; richtung.c = 1; };
  const allesLos = () => { finger.id = null; tasten.clear(); };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const zumOrt = (x, y, ab) => { const [mx, my] = zuBild(maul.x, maul.y), dx = x - mx, dy = y - my; if (Math.hypot(dx, dy) > ab) lenke(dx, dy); };
  function fingerAn(id, x, y, maus = false) { finger.id = id; finger.x = finger.ankerX = x; finger.y = finger.ankerY = y; finger.maus = maus; finger.gezogen = false; if (maus) zumOrt(x, y, 12); }
  function fingerZug(id, x, y) {
    if (finger.id !== id) return; finger.x = x; finger.y = y; if (finger.maus) { zumOrt(x, y, 12); return; }
    const dx = x - finger.ankerX, dy = y - finger.ankerY, d = Math.hypot(dx, dy); if (d < TOT) return; finger.gezogen = true; lenke(dx, dy);
    if (d > LEINE) { finger.ankerX = x - dx / d * LEINE; finger.ankerY = y - dy / d * LEINE; }
  }
  function fingerAus(id) { if (finger.id !== id) return; if (!finger.maus && !finger.gezogen && state.phase === "spiel") zumOrt(finger.x, finger.y, 20); finger.id = null; }
  const spielt = () => state.phase === "spiel" && !state.endet;
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const maus = event.pointerType === "mouse";
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event), maus); } return; }
    if (spielt()) fingerAn(event.pointerId, ...ortIm(event), maus);
  });
  window.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse" && spielt() && !state.autopilot && event.target.closest?.("#lvf-stage")) { finger.x = ortIm(event)[0]; finger.y = ortIm(event)[1]; finger.maus = true; finger.id = event.pointerId; } fingerZug(event.pointerId, ...ortIm(event)); });
  window.addEventListener("pointerup", (event) => { if (event.pointerType !== "mouse") fingerAus(event.pointerId); });
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const TASTE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }, tasten = new Set();
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const t = TASTE[event.code]; if (!t && event.code !== "Space" && event.code !== "Enter") return; event.preventDefault(); if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts(); if (t && spielt()) { if (finger.maus) finger.id = null; tasten.add(event.code); tastenLesen(); }
  });
  document.addEventListener("keyup", (event) => { if (tasten.delete(event.code)) tastenLesen(); });
  // Zwei Pfeile zusammen gehen schräg; losgelassen gräbt er weiter wie zuletzt.
  function tastenLesen() { let x = 0, y = 0; for (const c of tasten) { x += TASTE[c][0]; y += TASTE[c][1]; } if (x || y) lenke(x, y); }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung. a: Richtung (0…63), c: ob überhaupt gelenkt wurde.
  const hand = { a: 16, b: 0, c: 0 };
  function handLesen(H) { if (finger.id !== null && finger.maus) zumOrt(finger.x, finger.y, 12); H.a = richtung.a; H.b = 0; H.c = richtung.c; }
  const probe = { a: 0, b: 0, c: 0 };
  // Aufgezeichnet wird am Ende der zwei Schritte: c mal 2, dazu 1, wenn hier Schluss war.
  function meldeHand(aus) { probe.a = hand.a; probe.b = hand.b; probe.c = hand.c * 2 + (aus ? 1 : 0); gegner?.takt(state.punkte, probe); }
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * 1000 / K.TAKT_MS, 14);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1;
      if (S.tick % K.EIN === 0) { if (state.autopilot) { const H = kern.pilot(S, state.autopilot); hand.a = H.a; hand.b = H.b; hand.c = H.c; } else handLesen(hand); }
      kern.schritt(S, hand); nachSchritt(S);
      if (S.aus || S.tick % K.EIN === 0) { state.ms = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(S.aus); }
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst tief im Berg, zwei Schichten weiter.
  const DEMO_SAATEN = [39, 5, 34], DEMO_S = 28, demoDa = (S) => S.lage >= 2 && S.meter > 68;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.aus || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && !D.S.aus) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; schild.t = 9; if (!S) return; gemalt.fill(-1); maul.angst = 0; weite.uhr = 0; weiteTakt(S, 9); kameraTakt(S, 1); maul.roll = maul.seite; if (S.t >= 3) kamera.y = maul.y - VOR * SICHT - 3; maul.zuletztX = maul.x; maul.zuletztY = maul.y; }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    const S = lauf(); if (S && !state.stumm) { if (!S.aus) kameraTakt(S, dt); grabTakt(S, dt); if (!S.aus) weiteTakt(S, dt); } schild.t += dt;
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); bilderTakt(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Der Lauf entsteht Schritt für Schritt neu: aus der Saat und der Hand, die in der Aufzeichnung steht.
  function zuschauSchritt(auf) {
    const S = state.S, i = S.tick % K.EIN, P = K.EIN * K.TAKT_MS;
    if (i === 0) { const o = auf.ort(Math.min((S.tick / K.EIN + 1) * P, auf.dauer)); if (o) { hand.a = Math.round(Number(o.a) || 0); hand.b = Math.round(Number(o.b) || 0); const c = Math.round(Number(o.c) || 0); hand.c = Math.floor(c / 2); hand.aus = c % 2 === 1; } }
    kern.schritt(S, hand);
    // Damals war hier Schluss, auch wenn es hier noch weiterginge (eine sehr lange Aufzeichnung ist dünner, oder die Zeit war um).
    if (!S.aus && i === K.EIN - 1 && hand.aus) kern.ende(S, "zeit");
    nachSchritt(S);
  }
  function zuschauenTakt() {
    const auf = zuschauer?.lauf; if (!auf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), auf.dauer) / K.TAKT_MS, ziel = Math.floor(t + 1e-6);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(auf); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt(auf);
    state.rest = clamp(t - ziel, 0, 1); if (zuschauer.weiter() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = richtung.a = 16; hand.b = hand.c = richtung.c = 0; hand.aus = false; kette.n = 0; kette.t = -9;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt lvf-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh den Maulwurf in die Tiefe! Geht es hinab und wieder hinauf, staut sich die Lava im Becken.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", lava: "Von der Lava eingeholt", gas: "Mit dem Gas in die Luft geflogen", brocken: "Unter den Felsbrocken geraten" };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel") {
      if (!state.S.aus) { kern.ende(state.S, "zeit"); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; state.ms = Math.ceil(state.S.tick / K.EIN) * K.EIN * K.TAKT_MS; meldeHand(true); }
      // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss stockte.
      state.ms = Math.max(state.ms, (state.dauer + endeDauer(state.grund)) * 1000); meldeHand(true);
    }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: [{ was: `${S.meter} Meter tief`, punkte: S.meter }, ...(S.gold ? [{ was: `${S.gold} Gold`, mal: `× ${K.GOLD}`, punkte: S.gold * K.GOLD }] : []), ...(S.edel ? [{ was: `${S.edel} ${S.edel === 1 ? "Edelstein" : "Edelsteine"}`, mal: `× ${K.EDEL}`, punkte: S.edel * K.EDEL }] : []), ...(S.stau ? [{ was: "Lava in Becken gestaut", punkte: S.stau }] : [])],
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Lavaflucht", area: "geschwindigkeit", accent: "#F07A2A", accentDark: "#4a1a14", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "lavaEscape", fassung: "h2", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "lavaEscape", host, art: "tempo", fassung: "h2", zufall, uhr: () => state.ms }) || null;
  glutbandMalen(); bilderHolen(); startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W); return S.schaetze.slice(0, n).map((q) => `${Math.round(q.x)}/${q.y}`).join(" ") + " " + S.w.reduce((a, v, i) => (a + v * (i % 97)) % 1000003, 0); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappLavaflucht = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, richtung, kamera, maul, zuBild, zuWelt, anfang, schluss, weite, lavaWeg, schacht, bilderTakt, bilderDa: () => ausstehend <= 0 && !wartend.length,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
