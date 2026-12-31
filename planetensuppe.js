/*
 * planetensuppe.js – Planetensuppe
 * ---------------------------------------------------------------------------
 * Ein Teller voll Weltraum, in der Mitte die Sonne. Rundherum wartet immer ein
 * Himmelskörper: ziehen führt ihn um den Teller, loslassen lässt ihn zur Sonne
 * fallen. Zwei gleiche verschmelzen zum nächstgrösseren – Asteroid, Mond, Mars,
 * Venus, Erde, Neptun, Saturn, Jupiter; zwei Jupiter geben eine Supernova.
 * Wer mit der Mitte länger als gut zwei Sekunden über den Rand ragt, treibt
 * davon, und die Runde ist aus.
 *
 * Punkte: 1, 3, 6, 10 … je nach Stufe, die entsteht. Trifft der Wurf gleich
 * seinesgleichen, zählt es doppelt; was daraus als Kette folgt, immer eins mehr.
 *
 * Unterwegs: Wer zögert, dem fällt der Wartende von selbst (die Frist schrumpft).
 * Alle paar Sekunden rührt ein Löffel um, dreht ein Strudel alles, kocht die
 * Sonne über oder kommt ein Miniloch, das ein paar Nachbarn schluckt. Eisbrocken
 * zerspringen erst, wenn nebenan etwas verschmilzt. Und die Sonne bläht sich
 * langsam zum Roten Riesen auf: Der Platz wird knapp.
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
    const TAKT_MS = 1000 / 60, HZ = 60, DT = 1 / HZ;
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

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst.
    //   WURF  loslassen: der wartende Körper fällt; p ist der Winkel (0 bis 4095)
    //   FALL  die Frist ist um: er fällt von selbst, dort, wo er gerade steht
    const TU = { START: 0, WURF: 1, FALL: 2, SCHLUSS: 7 }, WINKEL = 4096;
    // Längen in Einheiten der Welt, Zeiten in Schritten, wo nichts steht.
    const K = {
      TAKT_MS, RAND: 3.1, BAHN: 4.05, SONNE: 0.85, G: 21, WURF_V: 5, LADE: 30, DIREKT: 12, UEBER: 135, REIB: 0.32, WACHS: 0.0062, EIS: 0.1, EVAB: 17, RUHE: 1.2e-6, LANGSAM: 1e-6, ZAEH: 1.2,
      ANFANG: [0, 2, 1, 3, 0, 2, 1],
      // RAND Tellerrand, BAHN wo der Wartende steht, LADE bis zum Nächsten, DIREKT so lange nach dem
      // Aufsetzen gilt es als Treffer, UEBER so lange hält sich einer über dem Rand, WACHS die Sonne je s
      // Wie oft welche Stufe kommt: am Anfang und nach zwei Minuten
      MIX_A: [0.27, 0.27, 0.23, 0.15, 0.08], MIX_B: [0.18, 0.22, 0.24, 0.2, 0.16], MIX_AB: 15, MIX_DAUER: 90,
      // Die Leiter: Asteroid, Mond, Mars, Venus, Erde, Neptun, Saturn, Jupiter
      R: [0.36, 0.47, 0.6, 0.74, 0.9, 1.08, 1.29, 1.53], EIS_R: 0.56, LOCH_R: 0.4, KOMET_R: 0.55, KOMET_V: 6.2, RUEHRT: 0.6, KOMET_WEG: 13.5,
    };
    const STUFEN = K.R.length, PLANET = 0, EIS = 1, LOCH = 2;
    // Was eine Verschmelzung zählt: 1, 3, 6, 10 … nach der neuen Stufe
    const wert = (stufe) => stufe * (stufe + 1) / 2, SUPERNOVA = 150, EIS_PUNKTE = 5;

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    // Wie es enger wird, nach Sekunden
    const fristZu = (t) => Math.round(HZ * (1.2 + 3.1 / (1 + (t / 48) * (t / 48))));
    // Die Sonne bläht sich auf: vom gelben Stern zum Roten Riesen.
    const sonneZu = (t) => K.SONNE + K.WACHS * Math.max(0, t - 45);
    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        k: [], nr: 0, sonne: K.SONNE, psonne: K.SONNE,
        jetzt: null, naechst: null, folge: 0, lade: 0, frist: 0, fristGanz: 1, winkel: 3072, wuerfe: 0,
        ev: null, evNr: 0, evAb: K.EVAB * HZ, evVor: "", geschenk: false, schonung: 0, eisSeit: 0, hoechste: 0, wer: -1,
        verschmolzen: 0, ketteMax: 0, gesehen: 0, nova: 0, teile: { grund: 0, mal: 0, rest: 0 },
      };
      S.jetzt = { art: PLANET, stufe: 0 }; S.naechst = { art: PLANET, stufe: S.z() < 0.5 ? 0 : 1 }; S.frist = S.fristGanz = fristZu(0) + 60;
      // Am Anfang liegen schon ein paar um die Sonne: So hat der erste Wurf ein Ziel.
      const wo = S.z() * TAU; for (let i = 0; i < K.ANFANG.length; i += 1) { const w = wo + (i + (S.z() - 0.5) * 0.3) * TAU / K.ANFANG.length, st = K.ANFANG[i], d = K.SONNE + K.R[st] + 0.01, b = neuKoerper(S, PLANET, st, cosinus(w) * d, sinus(w) * d, 0, 0); b.drin = true; b.alter = 99; }
      return S;
    }
    // Was als Übernächstes kommt
    function ziehe(S) {
      S.folge += 1; const t = S.tick / HZ, w = S.z(), v = S.z();
      if (S.geschenk) { S.geschenk = false; return { art: LOCH, stufe: 0 }; }
      S.eisSeit += 1;
      if (t > 40 && S.eisSeit > 4 && v < K.EIS * (1 + clamp((t - 40) / 100, 0, 1))) { S.eisSeit = 0; return { art: EIS, stufe: 0 }; }
      if (S.folge < 4) return { art: PLANET, stufe: w < 0.55 ? 0 : 1 };
      // Mit der Zeit kommen grössere Brocken.
      const g = clamp((t - K.MIX_AB) / K.MIX_DAUER, 0, 1); let s = 0, x = w; while (s < K.MIX_A.length - 1 && x >= lerp(K.MIX_A[s], K.MIX_B[s], g)) { x -= lerp(K.MIX_A[s], K.MIX_B[s], g); s += 1; }
      return { art: PLANET, stufe: s };
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    const radius = (d) => (d.art === EIS ? K.EIS_R : d.art === LOCH ? K.LOCH_R : K.R[d.stufe]);
    // Wo ein Körper mit Radius r, der aus Richtung (ux, uy) kommt, als Erstes
    // aufsetzt: der Abstand von der Sonnenmitte und worauf (null: auf die Sonne).
    function landung(S, ux, uy, r) {
      let d = r + S.sonne, wo = null;
      for (const b of S.k) { const l = b.x * ux + b.y * uy; if (l <= 0) continue; const q = b.x * b.x + b.y * b.y - l * l, s = r + b.r; if (q >= s * s) continue; const e = l + wurzel(s * s - q); if (e > d && e < K.BAHN + 0.5) { d = e; wo = b; } }
      return { d, wo };
    }
    const richtung = (p) => { const w = p * TAU / WINKEL; return [cosinus(w), sinus(w)]; };
    const stufeAus = (w) => ((Math.round(w * WINKEL / TAU) % WINKEL) + WINKEL) % WINKEL;
    function neuKoerper(S, art, stufe, x, y, vx, vy) {
      const b = { nr: S.nr, art, stufe, x, y, px: x, py: y, qx: x, qy: y, vx, vy, R: radius({ art, stufe }), r: 0, w: S.z() * TAU, pw: 0, dw: 0, alter: 0, drin: false, ueber: 0, kette: 0, wurf: 0, wurfNr: 0, seitKontakt: 0, seit: 1e6, offen: 0, satt: 0, weg: false, ruht: false, still: 0, stoss: false, geruehrt: false };
      b.r = b.R; b.pw = b.w; S.nr += 1; S.k.push(b); if (art === PLANET && stufe > S.gesehen) S.gesehen = stufe; return b;
    }
    function wirf(S, p, art) {
      const d = S.jetzt, [ux, uy] = richtung(p); S.winkel = p; S.wuerfe += 1;
      const b = neuKoerper(S, d.art, d.stufe, ux * K.BAHN, uy * K.BAHN, -ux * K.WURF_V, -uy * K.WURF_V), schief = (S.z() - 0.5) * 0.25; b.wurfNr = S.wuerfe; b.vx -= uy * schief; b.vy += ux * schief;
      S.jetzt = S.naechst; S.naechst = ziehe(S); S.lade = K.LADE; S.frist = S.fristGanz = fristZu(S.tick / HZ);
      S.ereignis.push({ art: "wurf", von: art, nr: b.nr, x: b.x, y: b.y, was: d });
    }

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.WURF || art === TU.FALL) { if (S.lade > 0 || !(p >= 0 && p < WINKEL)) return false; wirf(S, Math.floor(p), art); return true; }
      return false;
    }

    // ---- Kreise, die sich drängen ----
    // Jeder Schritt in zwei Hälften: fallen, dann in fester Reihenfolge die
    // Überlappungen auseinanderschieben; die Geschwindigkeit ist, was an Weg
    // übrig bleibt. So kann sich kein Haufen aufschaukeln.
    const PA = [], PB = [], PV = [];
    function physik(S) {
      const k = S.k, h = DT / 2, E = S.ev, wind = E?.art === "wind" && S.tick >= E.ab ? E : null, komet = E?.art === "komet" ? E : null;
      const loch = k.find((b) => b.art === LOCH && b.offen);
      for (let teil = 0; teil < 2; teil += 1) {
        for (const b of k) {
          b.qx = b.x; b.qy = b.y; if (b.offen) { b.vx = b.vy = 0; continue; }
          const d = laenge(b.x, b.y) || 1e-6, ux = b.x / d, uy = b.y / d; b.vx -= ux * K.G * h; b.vy -= uy * K.G * h;
          // Über dem Rand bremst die Sonne den Schwung: Niemand fliegt aus dem Bild.
          if (b.drin && d > K.RAND - 0.3) { const hin = b.vx * ux + b.vy * uy - 2.6; if (hin > 0) { b.vx -= ux * hin; b.vy -= uy * hin; } }
          if (wind) { const vt = -b.vx * uy + b.vy * ux, soll = wind.dreh * d, z = (soll - vt) * Math.min(1, 5 * h); b.vx -= uy * z; b.vy += ux * z; }
          if (loch) { const lx = loch.x - b.x, ly = loch.y - b.y, l = laenge(lx, ly); if (l < 2.3 && l > 1e-6) { b.vx += lx / l * 46 * h; b.vy += ly / l * 46 * h; } }
          const br = 1 - (b.drin ? K.ZAEH : 0.3) * h, v = laenge(b.vx, b.vy), g = v > 13 ? 13 / v : 1; b.vx *= br * g; b.vy *= br * g; b.x += b.vx * h; b.y += b.vy * h;
        }
        let n = 0, neu = false; const m = k.length;
        for (let i = 0; i < m; i += 1) for (let j = i + 1; j < m; j += 1) {
          const a = k[i], b = k[j], dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r + 0.1; if (dx * dx + dy * dy < s * s) { PA[n] = a; PB[n] = b; PV[n] = 0; n += 1; }
        }
        if (komet && teil === 0) { komet.x += komet.vx * DT; komet.y += komet.vy * DT; }
        for (let mal = 0; mal < 9; mal += 1) {
          for (let i = 0; i < n; i += 1) {
            const a = PA[i], b = PB[i]; let dx = b.x - a.x, dy = b.y - a.y; const s = a.r + b.r; let d = laenge(dx, dy); if (d >= s) continue; if (d < 1e-6) { dx = 1e-3; dy = 0; d = 1e-3; }
            const nx = dx / d, ny = dy / d, wa = a.offen ? 0 : 1 / a.r, wb = b.offen ? 0 : 1 / b.r, w = wa + wb; if (w === 0) continue;
            if (mal === 0) { PV[i] = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (a.drin !== b.drin) { a.drin = b.drin = true; neu = true; } if (a.art === LOCH || b.art === LOCH) { a.stoss = true; b.stoss = true; } }
            const tief = Math.max(0, s - d - 0.002) * 0.9; a.x -= nx * tief * wa / w; a.y -= ny * tief * wa / w; b.x += nx * tief * wb / w; b.y += ny * tief * wb / w;
            // Reibung: ein Teil des Gleitens geht verloren.
            const tx = -ny, ty = nx, gl = ((b.x - b.qx) - (a.x - a.qx)) * tx + ((b.y - b.qy) - (a.y - a.qy)) * ty, hm = K.REIB * tief, r = gl > hm ? hm : gl < -hm ? -hm : gl;
            a.x += tx * r * wa / w; a.y += ty * r * wa / w; b.x -= tx * r * wb / w; b.y -= ty * r * wb / w;
          }
          for (const b of k) {
            if (b.offen) continue; const s = b.r + S.sonne, q = b.x * b.x + b.y * b.y;
            if (q < s * s) { const d = wurzel(q) || 1e-6, z = (s - d) / d; b.x += b.x * z; b.y += b.y * z; b.drin = true; if (b.art === LOCH) b.stoss = true; }
            if (komet) { const dx = b.x - komet.x, dy = b.y - komet.y, e = b.r + K.KOMET_R, l = dx * dx + dy * dy; if (l < e * e) { const d = wurzel(l) || 1e-6, z = (e - d) / d; b.x += dx * z; b.y += dy * z; b.geruehrt = true; if (b.drin && !komet.traf) { komet.traf = true; S.ereignis.push({ art: "komet-trifft", x: b.x, y: b.y }); } } }
          }
        }
        for (const b of k) {
          if (b.offen) continue; const dx = b.x - b.qx, dy = b.y - b.qy;
          // Was eine Weile kaum vorankommt, liegt still, bis es jemand anstösst
          // oder darunter etwas verschwindet (wecke).
          const w2 = dx * dx + dy * dy;
          if (b.ruht && w2 < K.RUHE) { b.x = b.qx; b.y = b.qy; b.vx = b.vy = 0; continue; }
          b.ruht = false; const zahm = b.geruehrt ? K.RUEHRT : 1; b.geruehrt = false; b.vx = dx / h * zahm; b.vy = dy / h * zahm; if (b.drin && w2 < K.LANGSAM) { b.still += 1; if (b.still > 14) b.ruht = true; } else b.still = 0;
        }
        if (neu || wind || (E?.art === "ausbruch" && S.tick >= E.ab)) wecke(S);
        // Ein kleiner Hüpfer beim Aufsetzen
        for (let i = 0; i < n; i += 1) if (PV[i] < -1.6) {
          const a = PA[i], b = PB[i]; if (a.offen || b.offen) continue; const dx = b.x - a.x, dy = b.y - a.y, d = laenge(dx, dy) || 1e-6, nx = dx / d, ny = dy / d, vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, soll = -0.16 * PV[i]; if (vn >= soll) continue;
          const wa = 1 / a.r, wb = 1 / b.r, z = (soll - vn) / (wa + wb); a.vx -= nx * z * wa; a.vy -= ny * z * wa; b.vx += nx * z * wb; b.vy += ny * z * wb;
        }
      }
      // Rollen: nur fürs Auge, aber im Kern, damit es beim Zuschauen gleich ist
      for (const b of k) { const d = laenge(b.x, b.y) || 1e-6, vt = (-b.vx * b.y + b.vy * b.x) / d, soll = b.drin ? vt / b.r : b.dw; b.dw += (soll - b.dw) * 0.2; if (b.dw < 0.01 && b.dw > -0.01) b.dw = 0; b.w += b.dw * DT; }
    }

    const wecke = (S) => { for (const b of S.k) { b.ruht = false; b.still = 0; } };
    // Zwei gleiche, die sich berühren, werden zum nächstgrösseren.
    function verschmelzen(S) {
      const k = S.k; let weg = false;
      for (let i = 0; i < k.length; i += 1) {
        const a = k[i]; if (a.weg || a.art !== PLANET || a.alter < 5) continue;
        for (let j = i + 1; j < k.length; j += 1) {
          const b = k[j]; if (b.weg || b.art !== PLANET || b.stufe !== a.stufe || b.alter < 5) continue;
          const dx = b.x - a.x, dy = b.y - a.y, s = a.r + b.r + 0.05; if (dx * dx + dy * dy > s * s) continue;
          a.weg = b.weg = weg = true; verschmilz(S, a, b); break;
        }
      }
      if (weg) { S.k = S.k.filter((b) => !b.weg); wecke(S); }
    }
    function verschmilz(S, a, b) {
      const treffer = (a.wurfNr && a.seitKontakt <= K.DIREKT) || (b.wurfNr && b.seitKontakt <= K.DIREKT), kette = (treffer ? 2 : 1) + Math.max(a.wurf === S.wuerfe && a.seit < 90 ? a.kette : 0, b.wurf === S.wuerfe && b.seit < 90 ? b.kette : 0), neu = a.stufe + 1; let x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; S.verschmolzen += 1; S.ketteMax = Math.max(S.ketteMax, kette);
      if (neu >= STUFEN) {
        // Zwei Jupiter: eine Supernova. Sie räumt alles weg, was nahe ist.
        let n = 0; for (const c of S.k) if (!c.weg && laenge(c.x - x, c.y - y) < 2.6 + c.r) { c.weg = true; n += 1; S.ereignis.push({ art: "verdampft", x: c.x, y: c.y, was: { art: c.art, stufe: c.stufe } }); }
        S.nova += 1; const p = SUPERNOVA * kette; S.punkte += p; S.teile.grund += SUPERNOVA; S.teile.mal += p - SUPERNOVA; S.ereignis.push({ art: "supernova", x, y, punkte: p, kette, n }); return;
      }
      // Die Mitte zwischen zweien, die auf der Sonne liegen, wäre in ihr drin.
      const tief = laenge(x, y) || 1e-6, hoch = S.sonne + a.r; if (tief < hoch) { x *= hoch / tief; y *= hoch / tief; }
      const p = wert(neu) * kette; S.punkte += p; S.teile.grund += wert(neu); S.teile.mal += p - wert(neu);
      const c = neuKoerper(S, PLANET, neu, x, y, (a.vx + b.vx) * 0.3, (a.vy + b.vy) * 0.3); c.r = a.r * 1.02; c.drin = true; c.kette = kette; c.wurf = S.wuerfe; c.seit = 0; c.ueber = Math.min(a.ueber, b.ueber); c.dw = (a.dw + b.dw) / 2;
      if (neu > S.hoechste) S.hoechste = neu;
      S.ereignis.push({ art: "verschmolzen", stufe: neu, kette, treffer, punkte: p, x, y, ax: a.x, ay: a.y, bx: b.x, by: b.y, nr: c.nr });
      // Ein Stoss für die Nachbarn; Eis daneben zerspringt.
      for (const e of S.k) {
        if (e.weg || e === c) continue; const dx = e.x - x, dy = e.y - y, d = laenge(dx, dy) || 1e-6;
        if (e.art === EIS && d < c.R + e.r + 0.3) { e.weg = true; S.punkte += EIS_PUNKTE; S.teile.rest += EIS_PUNKTE; S.ereignis.push({ art: "eis", x: e.x, y: e.y, punkte: EIS_PUNKTE }); continue; }
        if (d < c.R + e.r + 0.25 && !e.offen) { e.vx += dx / d * 1.1; e.vy += dy / d * 1.1; }
      }
    }

    // Das Miniloch: Wo es aufsetzt, geht es auf und schluckt bis zu vier Nachbarn.
    function loch(S) {
      for (const b of S.k) {
        if (b.art !== LOCH) continue;
        if (!b.offen) { if (b.stoss) { b.offen = 1; S.ereignis.push({ art: "loch-auf", x: b.x, y: b.y }); } continue; }
        b.offen += 1;
        if (b.offen > 8 && b.offen % 9 === 0 && b.satt < 4) {
          let naechste = null, nd = 1e9; for (const c of S.k) { if (c === b || c.weg || c.art === LOCH) continue; const d = laenge(c.x - b.x, c.y - b.y) - c.r; if (d < nd) { nd = d; naechste = c; } }
          if (naechste && nd < b.r + 0.14) { naechste.weg = true; b.satt += 1; const p = naechste.art === EIS ? EIS_PUNKTE : naechste.stufe + 1; S.punkte += p; S.teile.rest += p; S.ereignis.push({ art: "geschluckt", x: naechste.x, y: naechste.y, lx: b.x, ly: b.y, was: { art: naechste.art, stufe: naechste.stufe }, r: naechste.r, punkte: p }); }
        }
        if (b.offen > 62 || (b.satt >= 4 && b.offen > 44)) { b.weg = true; S.ereignis.push({ art: "loch-zu", x: b.x, y: b.y }); }
      }
      if (S.k.some((b) => b.weg)) { S.k = S.k.filter((b) => !b.weg); wecke(S); }
    }

    // Was unterwegs geschieht: alle 17 bis 11 Sekunden etwas, angekündigt.
    const VORLAUF = { komet: 0, wind: 100, ausbruch: 110 };
    function zwischenfall(S) {
      const E = S.ev, t = S.tick / HZ;
      if (!E) {
        if (S.tick < S.evAb) return; const nr = S.evNr; S.evNr += 1; const fest = ["komet", "loch", "wind", "ausbruch"];
        let art = nr < fest.length ? fest[nr] : null; if (!art) { const l = fest.filter((a) => a !== S.evVor); art = l[Math.min(l.length - 1, Math.floor(S.z() * l.length))]; }
        S.evVor = art; S.evAb = S.tick + Math.round(HZ * lerp(16, 10.5, clamp((t - 40) / 110, 0, 1)));
        if (art === "loch") { S.geschenk = true; return; }
        if (art === "komet") {
          const w = S.z() * TAU, c = cosinus(w), s = sinus(w), seite = S.z() < 0.5 ? -1 : 1, b = seite * lerp(S.sonne + 0.9, K.RAND - 1.3, S.z());
          S.ev = { art, ab: S.tick, bis: S.tick + Math.round(HZ * 2 * K.KOMET_WEG / K.KOMET_V), x: -c * K.KOMET_WEG - s * b, y: -s * K.KOMET_WEG + c * b, px: 0, py: 0, vx: c * K.KOMET_V, vy: s * K.KOMET_V, traf: false }; S.ev.px = S.ev.x; S.ev.py = S.ev.y;
        } else if (art === "wind") S.ev = { art, ab: S.tick + VORLAUF.wind, bis: S.tick + VORLAUF.wind + 300, dreh: (S.z() < 0.5 ? -1 : 1) * lerp(0.5, 0.95, clamp((t - 40) / 120, 0, 1)) };
        else S.ev = { art, ab: S.tick + VORLAUF.ausbruch, bis: S.tick + VORLAUF.ausbruch + 40 };
        S.ereignis.push({ art: "naht", was: art }); return;
      }
      if (E.art === "komet") { E.px = E.x; E.py = E.y; }
      if (S.tick === E.ab && E.art !== "komet") {
        S.ereignis.push({ art: E.art });
        if (E.art === "ausbruch") { const staerke = lerp(4.6, 6.2, clamp((t - 40) / 120, 0, 1)); for (const b of S.k) if (!b.offen) { const d = laenge(b.x, b.y) || 1e-6, v = staerke * (1.15 - 0.6 * clamp(d / K.RAND, 0, 1)); b.vx += b.x / d * v; b.vy += b.y / d * v; } }
      }
      if (S.tick >= E.bis) { S.ev = null; S.ereignis.push({ art: "vorbei", was: E.art }); }
    }

    function schritt(S) {
      if (S.aus) return; S.tick += 1; S.psonne = S.sonne; S.sonne = sonneZu(S.tick / HZ);
      for (const b of S.k) { b.px = b.x; b.py = b.y; b.pw = b.w; b.alter += 1; if (b.drin && b.wurfNr) { b.seitKontakt += 1; if (b.seitKontakt === 1) S.ereignis.push({ art: "auf", nr: b.nr }); } b.seit += 1; if (b.r < b.R) b.r = Math.min(b.R, b.r + b.R * 0.035); }
      zwischenfall(S); physik(S); loch(S); verschmelzen(S);
      // Was über den Rand ragt, hält sich nicht lange.
      // Solange einer umrührt, alles dreht oder die Sonne überkocht, steht diese Uhr.
      const E = S.ev, unruhe = E && (E.art === "komet" ? laenge(E.x, E.y) < K.RAND + 1.2 : S.tick >= E.ab); if (unruhe) S.schonung = 36; else if (S.schonung > 0) S.schonung -= 1;
      let wer = null;
      for (const b of S.k) {
        if (laenge(b.x, b.y) > K.RAND + 0.02 && (b.drin || b.alter > 100) && !b.offen) { if (S.schonung > 0) continue; b.ueber += 1; if (b.ueber === 20) S.ereignis.push({ art: "ueber", nr: b.nr }); if (b.ueber >= K.UEBER && !wer) wer = b; } else if (b.ueber > 0) b.ueber = Math.max(0, b.ueber - 4);
      }
      if (wer) { S.wer = wer.nr; ende(S, wer.art === EIS ? "eis" : `rand${wer.stufe}`); return; }
      if (S.lade > 0) { S.lade -= 1; if (S.lade === 0) S.ereignis.push({ art: "bereit" }); } else { S.frist -= 1; if (S.frist <= 0) wirf(S, S.winkel, TU.FALL); }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let q = 17, r = 0, u = 0; const mix = (z) => { q = Math.imul(q ^ Math.round(z), 16777619) >>> 0; };
      for (const b of S.k) { mix(b.nr); mix(b.art * 16 + b.stufe); mix(b.x * 1e6); mix(b.y * 1e6); mix(b.vx * 1e4); mix(b.vy * 1e4); mix(b.w * 1e4); r += b.r; u = Math.max(u, b.ueber); }
      return [S.tick, S.punkte, S.k.length, q, Math.round(r * 1e6), u, S.wuerfe, S.frist, S.jetzt.art * 16 + S.jetzt.stufe, S.naechst.art * 16 + S.naechst.stufe, S.evNr, S.nr];
    }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch.
    //   verzug  so lange schaut er, bis er wirft (Schritte, nach dem Laden), streut: mal länger
    //   fehler  so weit liegt er daneben (rad)
    //   blick   wie viele Stellen er vergleicht; plan: wie gut er sie abwägt
    //   patzer  so oft wirft er einfach irgendwohin
    //   voraus  wie viele der besten er im Kopf durchspielt, rundum: dazu so viele andere
    const GUETE = {
      neuling: { verzug: 78, streut: 50, fehler: 0.2, blick: 10, plan: 0, voraus: 0, patzer: 0.22 }, geuebt: { verzug: 62, streut: 34, fehler: 0.1, blick: 24, plan: 0.7, voraus: 0, patzer: 0.08 },
      koenner: { verzug: 60, streut: 24, fehler: 0.04, blick: 40, plan: 1, voraus: 3, rundum: 5, patzer: 0 }, perfekt: { verzug: 70, streut: 0, fehler: 0, blick: 72, plan: 1, voraus: 4, rundum: 18, patzer: 0 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: -1, ziel: -1, H: { a: 0, b: 0, c: 0 } }; }
    // Im Kopf durchspielen: was in einer knappen Sekunde aus diesem Wurf wird
    function vorschau(S, p) {
      let a = 1; const T = { ...S, ereignis: [], k: S.k.map((b) => ({ ...b })), ev: S.ev ? { ...S.ev } : null, teile: { ...S.teile }, z: () => { a = (a * 16807) % 2147483647; return a / 2147483647; } };
      tu(T, TU.WURF, p); T.frist = 1e9; for (let n = 0; n < 62 && !T.aus; n += 1) schritt(T);
      const k = T.k; let g = (T.punkte - S.punkte) * 0.06 - (T.aus ? 100 : 0);
      for (let i = 0; i < k.length; i += 1) {
        const b = k[i], d = laenge(b.x, b.y); g -= 0.5 * b.r * b.r + 0.12 * d + 4 * Math.max(0, d + 0.5 * b.r - K.RAND) + (b.art === EIS ? 0.8 : 0); if (b.art) continue;
        for (let j = i + 1; j < k.length; j += 1) { const c = k[j]; if (c.art) continue; const e = laenge(c.x - b.x, c.y - b.y) - b.r - c.r, q = Math.abs(b.stufe - c.stufe); if (e < 0.12) g += q === 0 ? 0.5 : q === 1 ? 0.25 : q > 2 ? -0.12 : 0; else if (q === 0 && e < 1.2) g += 0.2 * (1.2 - e); }
      }
      return g;
    }
    // Wie gut diese Stelle für den wartenden Körper ist
    function wieGut(S, P, w) {
      const d = S.jetzt, r = radius(d), ux = cosinus(w), uy = sinus(w), L = landung(S, ux, uy, r), x = ux * L.d, y = uy * L.d; let gut = -1.1 * L.d;
      if (L.d > K.RAND) gut -= 6;
      if (d.art === LOCH) { let n = 0; for (const b of S.k) { const e = laenge(b.x - x, b.y - y) - b.r; if (e < 1.5) n += b.art === EIS ? 1.6 : 1 - 0.12 * b.stufe; } return n - 0.1 * L.d + (L.wo ? 2 : 0); }
      for (const b of S.k) {
        const e = laenge(b.x - x, b.y - y) - b.r - r; if (e > 0.35) continue; const nah = e < 0.06 ? 1 : 0.45;
        if (d.art === EIS) { gut += P.plan * 0.2; continue; }
        if (b.art === PLANET && b.stufe === d.stufe) gut += 7 * nah;
        else if (P.plan && b.art === PLANET) { const q = b.stufe - d.stufe; gut += P.plan * nah * (q === 1 ? 1.6 : q > 0 ? 0.5 / q : -0.5); }
        // Gleich zwei gute Nachbarn: die Kette
        if (P.plan && b.art === PLANET && b.stufe === d.stufe) for (const c of S.k) if (c.art === PLANET && c.stufe === d.stufe + 1 && laenge(c.x - b.x, c.y - b.y) < b.r + c.r + 0.3) gut += 2 * P.plan;
      }
      return gut;
    }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (S.lade > 0) { P.warte = -1; return []; }
      if (P.warte < 0) { P.warte = P.verzug + Math.floor(P.z() * P.streut); P.warte = Math.min(P.warte, S.frist - 6 - Math.floor(P.z() * 4)); P.ziel = -1; }
      if (P.ziel < 0 && P.warte < P.verzug * 0.55) {
        // Hinschauen und sich entscheiden; danach zieht die Hand hin.
        const l = []; const anfang = P.z() * TAU; for (let i = 0; i < P.blick; i += 1) { const w = anfang + (i + (P.z() - 0.5) * 0.6) * TAU / P.blick; l.push({ w, g: wieGut(S, P, w) }); }
        l.sort((a, b) => b.g - a.g || a.w - b.w); let wo = P.z() < P.patzer ? P.z() * TAU : l[0].w;
        if (P.voraus && S.jetzt.art !== LOCH) {
          let best = -1e9; const da = []; for (const e of l) { if (da.length >= P.voraus) break; if (!da.some((w) => Math.abs(dreh(w, e.w)) < 0.16)) da.push(e.w); }
          for (let i = 0; i < P.rundum; i += 1) da.push(anfang + (i + P.z()) * TAU / P.rundum); for (const w of da) { const g = vorschau(S, stufeAus(w)); if (g > best) { best = g; wo = w; } }
        }
        P.ziel = stufeAus(wo + (P.z() + P.z() - 1) * P.fehler * 1.6);
      }
      if (P.warte > 0) { P.warte -= 1; return []; }
      P.warte = -1; return [{ art: TU.WURF, p: Math.max(0, P.ziel) }];
    }

    return { K, DT, HZ, TU, GUETE, WINKEL, STUFEN, PLANET, EIS, LOCH, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, landung, radius, richtung, stufeAus, wert, fristZu, sonneZu, neuKoerper, ziehe };
  })();
  // KERN-ENDE

  const host = document.getElementById("pls-stage");
  if (document.body.dataset.page !== "planetensuppe" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("planetSoup");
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
    ? cloudApi.register({ key: "lernapp.planetensuppe", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  function kulissenAn() { kulissenAus(); kulissen = [klang()?.kulisse?.("planetensuppe.brodeln", { laut: 0.4 }) || null]; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Die Suppe köchelt; vor einem Ausbruch und unter dem Roten Riesen stärker.
  function kulissenTakt(S) { const k = kulissen[0]; if (k && S) k.setze?.(state.endet ? 0 : clamp(0.12 + 0.3 * (S.sonne - K.SONNE) + 0.6 * bild.kochen, 0, 1)); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "pls-platz"); feld = shell.el("div", "pls-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "pls-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall die ganze Schüssel samt Umlaufbahn. Hochkant
  // steht die Leiter der Planeten unten, quer links daneben.
  const HALB_W = K.BAHN + 0.78, leiter = { an: false, quer: false, x: 0, y: 0, d: 0, r: 0 };
  function planen() {
    const w = view.cssW, h = view.cssH - view.oben, hoch = w < h * 1.15, fuss = hoch ? clamp(h * 0.09, 40, 62) : 0;
    view.s = Math.min(w / (2 * HALB_W), (h - fuss - (hoch ? 6 : 8)) / (2 * HALB_W)); view.ox = w / 2; view.oy = view.oben + (h - fuss) / 2;
    if (hoch) { const d = Math.min(w / (kern.STUFEN + 0.4), 58); Object.assign(leiter, { quer: false, d, r: d * 0.36, x: w / 2 - d * (kern.STUFEN - 1) / 2, y: Math.min(view.cssH - fuss * 0.55, view.oy + HALB_W * view.s + fuss * 0.9) }); }
    else { const d = Math.min(h / (kern.STUFEN + 0.7), 62), platz = w / 2 - HALB_W * view.s; Object.assign(leiter, { quer: true, d, r: d * 0.38, x: Math.max(d * 0.7, platz * 0.5), y: view.oben + h / 2 + d * (kern.STUFEN - 1) / 2 }); }
    leiter.an = true;
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];

  // ---------------------------------------------------------------------------
  // Gemalte Vorlagen: jeder Himmelskörper einmal, danach nur noch aufgelegt
  // ---------------------------------------------------------------------------
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Farbe je Stufe: für Wellen, Funken und den Schein beim Verschmelzen
  const TON = ["#b99a7c", "#e8e4d8", "#ff7a4a", "#ffe1a0", "#6fc3ff", "#5a7dff", "#f3cf8e", "#ffb27a"];
  let grund = null, suppe = null, schein = null, sonnen = [], KUGEL = [], SCHATTEN = null, RING = null, EISBILD = null, LOCHBILD = null, LOEFFEL = null;
  // Eine Fläche von −1 bis 1, auf die mit f(q, z) gemalt wird
  function vorlage(px, f, rand = 1.04) { const c = leinwand(2 * px * rand, 2 * px * rand), q = c.getContext("2d"); q.translate(c.width / 2, c.height / 2); q.scale(px, px); c.halb = rand; f(q); return c; }
  const kreis = (q, x, y, r) => { q.beginPath(); q.arc(x, y, r, 0, TAU); };
  function verlauf(q, x0, y0, r0, x1, y1, r1, ...stopps) { const v = q.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const [o, f] of stopps) v.addColorStop(o, f); return v; }
  const punktIn = (z, R = 1) => { const w = z() * TAU, r = Math.sqrt(z()) * R; return [Math.cos(w) * r, Math.sin(w) * r]; };
  function krater(q, x, y, r, dunkel, hell) { q.fillStyle = dunkel; kreis(q, x, y, r); q.fill(); q.fillStyle = hell; q.beginPath(); q.arc(x, y, r, 0.3, Math.PI - 0.3); q.arc(x, y - r * 0.25, r * 0.95, Math.PI - 0.45, 0.45, true); q.fill(); }
  // Wolkenbänder: gewellte Streifen quer über die Kugel
  function baender(q, z, l, welle = 0.025) {
    for (const [y0, y1, f] of l) { q.fillStyle = f; q.beginPath(); const a = z() * 9, b = 3 + z() * 4; for (let i = 0; i <= 24; i += 1) { const x = -1.05 + i * 2.1 / 24; q.lineTo(x, y0 + Math.sin(x * b + a) * welle); } for (let i = 24; i >= 0; i -= 1) { const x = -1.05 + i * 2.1 / 24; q.lineTo(x, y1 + Math.sin(x * b * 1.3 + a + 1) * welle); } q.fill(); }
  }
  function schlieren(q, z, n, farben, breite, lang) { q.lineCap = "round"; for (let i = 0; i < n; i += 1) { const y = z() * 2 - 1, x = z() * 2 - 1; q.strokeStyle = farben[Math.floor(z() * farben.length)]; q.lineWidth = breite * (0.4 + z()); q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + lang * 0.5, y + (z() - 0.5) * 0.16, x + lang * (0.6 + z() * 0.6), y + (z() - 0.5) * 0.08); q.stroke(); } }
  // Ein Land auf der Erde: ein zerlappter Fleck
  function fleck(q, z, x, y, r, eck = 11) { const p = []; for (let i = 0; i < eck; i += 1) { const w = i * TAU / eck, k = r * (0.62 + z() * 0.6); p.push([x + Math.cos(w) * k, y + Math.sin(w) * k * 0.85]); } q.beginPath(); for (let i = 0; i <= eck; i += 1) { const a = p[i % eck], b = p[(i + 1) % eck], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (i) q.quadraticCurveTo(a[0], a[1], mx, my); else q.moveTo(mx, my); } q.fill(); }
  // Wolkenwirbel: viele weiche Tupfen auf einem Bogen
  function wolken(q, z, n) { for (let i = 0; i < n; i += 1) { const [cx, cy] = punktIn(z, 0.9), R = 0.24 + z() * 0.34, w0 = z() * TAU, lang = 0.7 + z() * 1.1; for (let k = 0; k <= 12; k += 1) { const t = k / 12, w = w0 + lang * t; q.fillStyle = `rgba(255,255,255,${0.2 + 0.34 * Math.sin(t * Math.PI)})`; q.beginPath(); q.ellipse(cx + Math.cos(w) * R, cy + Math.sin(w) * R * 0.7, 0.05 + 0.06 * Math.sin(t * Math.PI) * (0.6 + z()), 0.025 + 0.035 * Math.sin(t * Math.PI), w + 1.6, 0, TAU); q.fill(); } } }
  const OBERFLAECHE = [
    // Asteroid: ein Brocken mit Beulen und Kratern
    (q, z) => { q.fillStyle = "#8d705a"; q.fillRect(-1, -1, 2, 2); for (let i = 0; i < 16; i += 1) { const [x, y] = punktIn(z); q.fillStyle = z() < 0.5 ? "rgba(70,48,38,.35)" : "rgba(196,164,134,.3)"; fleck(q, z, x, y, 0.16 + z() * 0.22, 8); } krater(q, -0.32, -0.2, 0.3, "#5a4336", "#b3957a"); krater(q, 0.4, 0.28, 0.24, "#5f4739", "#b3957a"); krater(q, 0.28, -0.5, 0.16, "#624a3c", "#b3957a"); krater(q, -0.3, 0.52, 0.17, "#5f4739", "#a98a70"); },
    // Mond: hell, mit dunklen Meeren
    (q, z) => { q.fillStyle = "#e3e0d6"; q.fillRect(-1, -1, 2, 2); q.fillStyle = "#a9a89f"; fleck(q, z, -0.34, -0.3, 0.42); fleck(q, z, 0.1, -0.12, 0.3); q.fillStyle = "#b4b2a8"; fleck(q, z, 0.42, 0.34, 0.26); for (let i = 0; i < 9; i += 1) { const [x, y] = punktIn(z, 0.86); krater(q, x, y, 0.05 + z() * 0.08, "#bdbab0", "#fbf9f1"); } q.strokeStyle = "rgba(255,255,255,.55)"; q.lineWidth = 0.025; for (let i = 0; i < 9; i += 1) { const w = i * TAU / 9 + 0.2; q.beginPath(); q.moveTo(-0.1 + Math.cos(w) * 0.1, 0.58 + Math.sin(w) * 0.1); q.lineTo(-0.1 + Math.cos(w) * (0.26 + z() * 0.24), 0.58 + Math.sin(w) * (0.26 + z() * 0.2)); q.stroke(); } krater(q, -0.1, 0.58, 0.1, "#cfccc0", "#ffffff"); },
    // Mars: rostrot, mit Polkappe und dem grossen Graben
    (q, z) => { q.fillStyle = "#cf5230"; q.fillRect(-1, -1, 2, 2); for (let i = 0; i < 9; i += 1) { const [x, y] = punktIn(z); q.fillStyle = z() < 0.5 ? "rgba(122,38,24,.42)" : "rgba(242,142,84,.45)"; fleck(q, z, x, y, 0.2 + z() * 0.3); } q.strokeStyle = "#7c2416"; q.lineCap = "round"; q.lineWidth = 0.09; q.beginPath(); q.moveTo(-0.62, 0.08); q.bezierCurveTo(-0.3, -0.08, 0.1, 0.24, 0.58, 0.04); q.stroke(); q.lineWidth = 0.04; q.beginPath(); q.moveTo(-0.2, 0.05); q.lineTo(-0.05, 0.3); q.moveTo(0.2, 0.12); q.lineTo(0.4, 0.3); q.stroke(); q.fillStyle = "#fff4ea"; fleck(q, z, 0.02, -0.92, 0.3); q.fillStyle = "#fbe2d2"; fleck(q, z, 0, 0.98, 0.18); krater(q, -0.45, -0.42, 0.13, "#a03a20", "#f0986a"); },
    // Venus: cremegelbe Wolken, die sich zu einem liegenden V ziehen
    (q, z) => { q.fillStyle = "#f3d488"; q.fillRect(-1, -1, 2, 2); q.lineCap = "round"; for (let i = 0; i < 26; i += 1) { const y = -1 + i * 2 / 26, f = ["rgba(255,246,214,.75)", "rgba(214,158,78,.5)", "rgba(236,190,110,.6)", "rgba(178,116,58,.28)"][i % 4]; q.strokeStyle = f; q.lineWidth = 0.05 + z() * 0.07; q.beginPath(); q.moveTo(-1.05, y * 0.6 - 0.12 * z()); q.bezierCurveTo(-0.3, y * 0.35, 0.1, y * 0.9, 1.05, y * 1.5 + 0.1 * z()); q.stroke(); } },
    // Erde
    (q, z) => { q.fillStyle = verlauf(q, 0, 0, 0.1, 0, 0, 1, [0, "#3f97e0"], [1, "#1c5cb4"]); q.fillRect(-1, -1, 2, 2); q.fillStyle = "#4f9a4a"; fleck(q, z, -0.42, -0.34, 0.4); fleck(q, z, -0.26, 0.42, 0.3); fleck(q, z, 0.5, -0.12, 0.42); fleck(q, z, 0.42, 0.42, 0.24); q.fillStyle = "#c2a25e"; fleck(q, z, 0.46, -0.16, 0.2); fleck(q, z, -0.5, -0.28, 0.16); q.fillStyle = "#f4fbff"; fleck(q, z, 0, -1, 0.3); fleck(q, z, 0.05, 1, 0.26); wolken(q, z, 11); },
    // Neptun: tiefblau, ein dunkler Sturm und weisse Federwolken
    (q, z) => { q.fillStyle = "#2f4fd6"; q.fillRect(-1, -1, 2, 2); baender(q, z, [[-1, -0.7, "#223aa8"], [-0.5, -0.28, "#4468ee"], [-0.05, 0.12, "#2a45c4"], [0.3, 0.52, "#4a72f2"], [0.74, 1, "#2038a0"]], 0.03); q.fillStyle = "#182a86"; q.beginPath(); q.ellipse(-0.2, 0.22, 0.3, 0.17, -0.1, 0, TAU); q.fill(); q.strokeStyle = "rgba(200,220,255,.9)"; q.lineWidth = 0.035; q.beginPath(); q.ellipse(-0.18, 0.2, 0.36, 0.23, -0.1, 0.4, 2.4); q.stroke(); schlieren(q, z, 12, ["rgba(226,236,255,.7)", "rgba(180,204,255,.45)"], 0.02, 0.34); },
    // Saturn: die Kugel; die Ringe liegen eigens davor und dahinter
    (q, z) => { q.fillStyle = "#e6c589"; q.fillRect(-1, -1, 2, 2); baender(q, z, [[-1, -0.72, "#b98f56"], [-0.6, -0.38, "#f4dcaa"], [-0.24, -0.05, "#d2a868"], [0.06, 0.26, "#f7e4b8"], [0.4, 0.58, "#cfa263"], [0.76, 1, "#b0854e"]], 0.015); },
    // Jupiter: Bänder und der grosse rote Fleck
    (q, z) => { q.fillStyle = "#ecd3b0"; q.fillRect(-1, -1, 2, 2); baender(q, z, [[-1, -0.78, "#a87a58"], [-0.66, -0.5, "#d9a878"], [-0.4, -0.12, "#b45f38"], [-0.3, -0.24, "#8f4428"], [0.02, 0.1, "#e2b287"], [0.2, 0.46, "#bd6c42"], [0.3, 0.35, "#94492c"], [0.6, 0.7, "#cf9a6c"], [0.82, 1, "#a07250"]], 0.022); schlieren(q, z, 26, ["rgba(255,240,216,.55)", "rgba(126,58,34,.35)", "rgba(255,226,190,.45)"], 0.035, 0.4); q.fillStyle = "#f6dfc2"; q.beginPath(); q.ellipse(0.28, 0.42, 0.36, 0.22, 0, 0, TAU); q.fill(); q.fillStyle = "#c93f26"; q.beginPath(); q.ellipse(0.28, 0.42, 0.28, 0.16, 0, 0, TAU); q.fill(); q.strokeStyle = "#8e2416"; q.lineWidth = 0.03; q.beginPath(); q.ellipse(0.28, 0.42, 0.16, 0.08, 0.1, 0, 5); q.stroke(); },
  ];
  // Umriss des Asteroiden: fast rund, damit er nicht über seinen Kreis ragt
  function beule(q, z, n = 13) { const p = []; for (let i = 0; i < n; i += 1) { const w = i * TAU / n, r = 0.9 + z() * 0.12; p.push([Math.cos(w) * r, Math.sin(w) * r]); } q.beginPath(); for (let i = 0; i <= n; i += 1) { const a = p[i % n], b = p[(i + 1) % n]; if (i) q.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); else q.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } }
  const BALL_SATURN = 0.78;
  function vorlagenMalen() {
    const z = kern.wuerfel(77), e = view.s * view.dpr;
    KUGEL = K.R.map((r, i) => vorlage(Math.max(12, r * (i === 6 ? BALL_SATURN : 1) * e), (q) => { q.save(); if (i === 0) beule(q, z); else kreis(q, 0, 0, 1); q.clip(); OBERFLAECHE[i](q, z); q.fillStyle = verlauf(q, 0, 0, 0.72, 0, 0, 1.02, [0, "rgba(20,8,40,0)"], [1, "rgba(20,8,40,.42)"]); q.fillRect(-1.1, -1.1, 2.2, 2.2); q.restore(); }));
    // Licht und Schatten: Die Sonne steht links, gedreht wird beim Auflegen.
    SCHATTEN = vorlage(Math.max(24, 1.3 * e), (q) => {
      q.save(); kreis(q, 0, 0, 1); q.clip(); q.fillStyle = verlauf(q, -0.7, 0, 0.3, -0.62, 0, 1.68, [0, "rgba(16,6,44,0)"], [0.38, "rgba(16,6,44,.06)"], [0.6, "rgba(14,5,40,.36)"], [0.8, "rgba(12,4,36,.68)"], [1, "rgba(10,3,30,.86)"]); q.fillRect(-1.1, -1.1, 2.2, 2.2);
      q.fillStyle = verlauf(q, -0.62, -0.04, 0, -0.62, -0.04, 0.6, [0, "rgba(255,240,205,.46)"], [0.5, "rgba(255,226,170,.15)"], [1, "rgba(255,220,160,0)"]); q.fillRect(-1.1, -1.1, 2.2, 2.2);
      // Ein warmer Saum zur Sonne hin, ein kühler Hauch auf der Nachtseite: beide laufen in Spitzen aus.
      q.fillStyle = "rgba(255,206,130,.62)"; q.beginPath(); q.arc(0, 0, 1, Math.PI - 1.1, Math.PI + 1.1); q.arc(0.075, 0, 1, Math.PI + 1.06, Math.PI - 1.06, true); q.fill(); q.fillStyle = "rgba(140,124,255,.34)"; q.beginPath(); q.arc(0, 0, 1, -0.9, 0.9); q.arc(-0.05, 0, 1, 0.88, -0.88, true); q.fill(); q.restore();
    });
    const ring = (vorn) => vorlage(K.R[6] * e, (q) => { q.rotate(-0.22); q.beginPath(); if (vorn) q.rect(-2, 0, 4, 2); else q.rect(-2, -2, 4, 2); q.clip(); for (const [r, b, f] of [[0.92, 0.07, "rgba(150,112,74,.85)"], [1.02, 0.11, "#f0d9ae"], [1.135, 0.05, "#c49a66"], [1.2, 0.05, "#ecd0a0"]]) { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.ellipse(0, 0, r, r * 0.3, 0, 0, TAU); q.stroke(); } }, 1.3);
    RING = [ring(false), ring(true)];
    EISBILD = vorlage(K.EIS_R * e, (q) => {
      const n = 8, p = []; for (let i = 0; i < n; i += 1) { const w = i * TAU / n + (z() - 0.5) * 0.3, r = 0.93 + z() * 0.09; p.push([Math.cos(w) * r, Math.sin(w) * r]); }
      q.lineJoin = "round"; const m = [-0.08, -0.06]; for (let i = 0; i < n; i += 1) { const a = p[i], b = p[(i + 1) % n], h = 0.5 + 0.5 * Math.cos(i * TAU / n + 2.4); q.fillStyle = `rgb(${Math.round(120 + 110 * h)},${Math.round(186 + 60 * h)},${Math.round(222 + 33 * h)})`; q.strokeStyle = q.fillStyle; q.lineWidth = 0.02; q.beginPath(); q.moveTo(m[0], m[1]); q.lineTo(a[0], a[1]); q.lineTo(b[0], b[1]); q.closePath(); q.fill(); q.stroke(); }
      q.fillStyle = "rgba(240,253,255,.75)"; q.beginPath(); for (let i = 0; i < n; i += 1) q.lineTo(p[i][0] * 0.48 + m[0], p[i][1] * 0.48 + m[1]); q.closePath(); q.fill(); q.strokeStyle = "rgba(255,255,255,.9)"; q.lineWidth = 0.05; q.beginPath(); for (const a of p) q.lineTo(a[0], a[1]); q.closePath(); q.stroke(); q.strokeStyle = "rgba(70,130,180,.75)"; q.lineWidth = 0.035; q.beginPath(); q.moveTo(-0.5, -0.5); q.lineTo(-0.1, -0.1); q.lineTo(0.05, 0.3); q.lineTo(0.4, 0.55); q.moveTo(-0.1, -0.1); q.lineTo(0.42, -0.3); q.stroke();
    }, 1.1);
    LOCHBILD = vorlage(K.LOCH_R * 2 * e, (q) => {
      q.fillStyle = verlauf(q, 0, 0, 0.3, 0, 0, 1, [0, "rgba(190,120,255,.6)"], [0.4, "rgba(150,80,240,.28)"], [1, "rgba(120,60,220,0)"]); q.fillRect(-1, -1, 2, 2); q.lineCap = "round";
      for (let i = 0; i < 46; i += 1) { const r = 0.46 + z() * 0.36, w = z() * TAU; q.strokeStyle = `rgba(255,${Math.round(150 + z() * 100)},${Math.round(120 + z() * 120)},${0.35 + z() * 0.5})`; q.lineWidth = 0.018 + z() * 0.03; q.beginPath(); q.arc(0, 0, r, w, w + 0.4 + z() * 1.1); q.stroke(); }
      q.fillStyle = "#05020c"; kreis(q, 0, 0, 0.45); q.fill(); q.strokeStyle = "rgba(255,226,190,.95)"; q.lineWidth = 0.035; kreis(q, 0, 0, 0.47); q.stroke();
    });
    // Der Löffel, von oben: die Laffe voran, der Stiel hinterher
    LOEFFEL = leinwand(7.4 * e, 1.9 * e); { const q = LOEFFEL.getContext("2d"); q.translate(6.4 * e, 0.95 * e); q.scale(e, e);
      const v = q.createLinearGradient(0, -0.2, 0, 0.2); v.addColorStop(0, "#f4f6fb"); v.addColorStop(0.45, "#a8b0c4"); v.addColorStop(1, "#5d6580"); q.fillStyle = v; q.beginPath(); q.moveTo(-0.5, -0.13); q.bezierCurveTo(-1.6, -0.08, -4.2, -0.08, -5.5, -0.2); q.bezierCurveTo(-6.3, -0.26, -6.3, 0.26, -5.5, 0.2); q.bezierCurveTo(-4.2, 0.08, -1.6, 0.08, -0.5, 0.13); q.closePath(); q.fill(); q.strokeStyle = "rgba(60,64,90,.55)"; q.lineWidth = 0.03; q.stroke();
      q.strokeStyle = "rgba(255,255,255,.8)"; q.lineWidth = 0.03; q.beginPath(); q.moveTo(-0.9, -0.05); q.bezierCurveTo(-2, -0.03, -4.2, -0.03, -5.5, -0.12); q.stroke();
      const l = q.createLinearGradient(-0.6, -0.6, 0.6, 0.6); l.addColorStop(0, "#ffffff"); l.addColorStop(0.5, "#b3bbce"); l.addColorStop(1, "#666f8c"); q.fillStyle = l; q.beginPath(); q.ellipse(0.02, 0, 0.72, 0.56, 0, 0, TAU); q.fill(); q.strokeStyle = "rgba(60,64,90,.6)"; q.stroke();
      const i = q.createLinearGradient(-0.4, -0.5, 0.5, 0.5); i.addColorStop(0, "#6d7690"); i.addColorStop(0.55, "#c9cfde"); i.addColorStop(1, "#fbfcff"); q.fillStyle = i; q.beginPath(); q.ellipse(0.04, 0, 0.58, 0.43, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(255,196,110,.5)"; q.beginPath(); q.ellipse(0.1, 0.05, 0.42, 0.28, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(255,255,255,.85)"; q.beginPath(); q.ellipse(0.24, -0.16, 0.14, 0.05, 0.5, 0, TAU); q.fill(); }
    // Drei Sonnen: gelb, orange, rot – dazwischen wird überblendet.
    sonnen = [["#fffbe0", "#ffdf6a", "#ffab2a", "#ff7d12"], ["#fff0c0", "#ffbe4a", "#ff8420", "#ea4d10"], ["#ffdca0", "#ff8c3a", "#ec4a1c", "#b42312"]].map((f) => vorlage(1.35 * e, (q) => {
      q.save(); kreis(q, 0, 0, 1); q.clip(); q.fillStyle = verlauf(q, 0, 0, 0, 0, 0, 1, [0, f[0]], [0.5, f[1]], [0.86, f[2]], [1, f[3]]); q.fillRect(-1, -1, 2, 2);
      for (let i = 0; i < 150; i += 1) { const [x, y] = punktIn(z), r = 0.03 + z() * 0.075; q.globalAlpha = 0.1 + z() * 0.2; q.fillStyle = z() < 0.55 ? "#fff6c8" : f[3]; q.beginPath(); q.ellipse(x, y, r * 1.5, r, z() * 3, 0, TAU); q.fill(); }
      q.globalAlpha = 0.28; q.strokeStyle = f[0]; q.lineCap = "round"; for (let i = 0; i < 9; i += 1) { const [x, y] = punktIn(z, 0.8); q.lineWidth = 0.02 + z() * 0.03; q.beginPath(); q.arc(x, y, 0.1 + z() * 0.18, z() * 6, z() * 6 + 1.7); q.stroke(); } q.restore();
    }));
    schein = vorlage(Math.min(420, 3 * e), (q) => { q.fillStyle = verlauf(q, 0, 0, 0, 0, 0, 1, [0, "rgba(255,226,150,.95)"], [0.24, "rgba(255,180,80,.6)"], [0.5, "rgba(255,120,60,.2)"], [1, "rgba(255,90,60,0)"]); q.fillRect(-1, -1, 2, 2); }, 1);
  }
  // Weltraum, Schüssel und Suppe
  function vormalen() {
    vorlagenMalen(); const D = view.dpr, w = canvas.width, h = canvas.height, z = kern.wuerfel(4711); grund = leinwand(w, h); const q = grund.getContext("2d");
    const v = q.createLinearGradient(0, 0, w * 0.4, h); v.addColorStop(0, "#0b0a24"); v.addColorStop(0.55, "#1a1140"); v.addColorStop(1, "#2a1140"); q.fillStyle = v; q.fillRect(0, 0, w, h);
    const m = Math.max(w, h); q.globalCompositeOperation = "lighter"; for (let i = 0; i < 16; i += 1) { const x = z() * w, y = z() * h, r = m * (0.12 + z() * 0.3), f = ["70,40,150", "150,40,110", "30,70,150", "120,60,40"][i % 4]; q.fillStyle = verlauf(q, x, y, 0, x, y, r, [0, `rgba(${f},.17)`], [1, `rgba(${f},0)`]); q.fillRect(x - r, y - r, 2 * r, 2 * r); } q.globalCompositeOperation = "source-over";
    const n = Math.round(w * h / (D * D) / 1300) + 70; for (let i = 0; i < n; i += 1) { const x = z() * w, y = z() * h, g0 = z(), r = (g0 > 0.95 ? 1.5 : g0 > 0.7 ? 0.95 : 0.55) * D; q.fillStyle = `rgba(${z() < 0.3 ? "255,226,190" : "214,226,255"},${0.25 + z() * 0.65})`; kreis(q, x, y, r); q.fill(); if (g0 > 0.97) { q.strokeStyle = "rgba(220,230,255,.45)"; q.lineWidth = 0.7 * D; q.beginPath(); q.moveTo(x - 6 * D, y); q.lineTo(x + 6 * D, y); q.moveTo(x, y - 6 * D); q.lineTo(x, y + 6 * D); q.stroke(); } }
    // Die Schüssel von oben: zwei Henkel, der Rand aus Email, innen dunkel gesprenkelt
    const s = view.s * D, R = K.RAND; q.save(); q.translate(view.ox * D, view.oy * D); q.scale(s, s);
    q.fillStyle = verlauf(q, 0.12, 0.25, R, 0.12, 0.25, R + 1.25, [0, "rgba(4,2,16,.85)"], [0.3, "rgba(4,2,16,.5)"], [1, "rgba(4,2,16,0)"]); kreis(q, 0.12, 0.25, R + 1.25); q.fill();
    for (const seite of [-1, 1]) { q.save(); q.scale(seite, 1); q.lineCap = "round"; q.strokeStyle = "#0d1c44"; q.lineWidth = 0.36; q.beginPath(); q.moveTo(R + 0.12, -0.72); q.bezierCurveTo(R + 1.02, -0.72, R + 1.02, 0.72, R + 0.12, 0.72); q.stroke(); q.strokeStyle = "#2b4a94"; q.lineWidth = 0.27; q.stroke(); q.strokeStyle = "rgba(190,214,255,.55)"; q.lineWidth = 0.06; q.beginPath(); q.moveTo(R + 0.2, -0.77); q.bezierCurveTo(R + 0.98, -0.78, R + 1.06, 0.4, R + 0.7, 0.56); q.stroke(); q.restore(); }
    q.fillStyle = "#1c3474"; kreis(q, 0, 0, R + 0.34); q.fill(); const e = q.createLinearGradient(-R, -R, R, R); e.addColorStop(0, "#ffffff"); e.addColorStop(0.5, "#e6e2da"); e.addColorStop(1, "#b9b6c4"); q.fillStyle = e; kreis(q, 0, 0, R + 0.29); q.fill();
    q.strokeStyle = "#2f55ad"; q.lineWidth = 0.05; kreis(q, 0, 0, R + 0.17); q.stroke(); q.fillStyle = "#0a0f2e"; kreis(q, 0, 0, R + 0.04); q.fill();
    q.save(); kreis(q, 0, 0, R); q.clip(); q.fillStyle = verlauf(q, 0, 0, 0.6, 0, 0, R, [0, "#c8582a"], [0.28, "#8e3550"], [0.6, "#45236c"], [0.88, "#221650"], [1, "#130d38"]); q.fillRect(-R, -R, 2 * R, 2 * R);
    for (let i = 0; i < 260; i += 1) { const [x, y] = punktIn(z, R); q.fillStyle = `rgba(226,232,255,${0.08 + z() * 0.3})`; kreis(q, x, y, 0.012 + z() * 0.02); q.fill(); } q.restore();
    q.restore();
    // Die Brühe: Schlieren und Fettaugen, dreht sich langsam für sich
    suppe = vorlage(Math.min(640, R * s), (c) => {
      c.save(); kreis(c, 0, 0, 0.99); c.clip(); c.lineCap = "round"; const zz = kern.wuerfel(99);
      for (let i = 0; i < 90; i += 1) { const r0 = 0.28 + zz() * 0.7, w0 = zz() * TAU, lang = 0.5 + zz() * 1.3; c.strokeStyle = r0 < 0.5 ? `rgba(255,170,90,${0.05 + zz() * 0.1})` : `rgba(170,120,255,${0.04 + zz() * 0.09})`; c.lineWidth = 0.012 + zz() * 0.05; c.beginPath(); for (let k = 0; k <= 10; k += 1) { const w1 = w0 + lang * k / 10, r1 = r0 * (1 - 0.14 * k / 10); c.lineTo(Math.cos(w1) * r1, Math.sin(w1) * r1); } c.stroke(); }
      for (let i = 0; i < 34; i += 1) { const w0 = zz() * TAU, r0 = 0.34 + zz() * 0.6, x = Math.cos(w0) * r0, y = Math.sin(w0) * r0, r = 0.012 + zz() * zz() * 0.05; c.fillStyle = "rgba(255,196,110,.13)"; kreis(c, x, y, r); c.fill(); c.strokeStyle = "rgba(255,214,150,.42)"; c.lineWidth = 0.005; c.stroke(); c.fillStyle = "rgba(255,244,220,.6)"; kreis(c, x - r * 0.4, y - r * 0.4, r * 0.18); c.fill(); }
      c.restore();
    }, 1);
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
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
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grund, 0, 0);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0; g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    maleWelt(S, f); maleTeile(); maleZahlen();
  }
  // --- Was nur das Auge betrifft ---
  // zeiger: wo der Wartende steht (Bogenmass); welle: Ringe, die auslaufen;
  // feder: Körper, die nachfedern; alt: zwei, die gerade ineinanderfliessen
  const zeiger = { w: -Math.PI / 2, soll: null }, bild = { suppe: 0, dreh: 0.03, kochen: 0 };
  const WELLEN = [], FEDER = new Map(), ALT = [];
  const welle = (x, y, r0, r1, dauer, farbe, breit = 0.12, unten = false) => { if (state.stumm) return; WELLEN.push({ x, y, r0, r1, dauer, farbe, breit, unten, t: 0 }); if (WELLEN.length > 14) WELLEN.shift(); };
  const federn = (nr, staerke) => { if (!state.stumm && !ruhig()) FEDER.set(nr, { t: 0, k: staerke }); };
  function augeTakt(dt) {
    const S = lauf(); if (!S) return; const E = S.ev, wind = E?.art === "wind" && S.tick >= E.ab;
    bild.dreh += ((wind ? E.dreh : 0.035) - bild.dreh) * Math.min(1, dt * 2.4); if (!state.endet) bild.suppe += bild.dreh * dt;
    const kocht = E?.art === "ausbruch" && S.tick < E.ab ? 1 - (E.ab - S.tick) / 110 : 0; bild.kochen += (kocht - bild.kochen) * Math.min(1, dt * 7);
    if (kocht > 0 && !state.stumm && Math.random() < dt * 26 * kocht) { const w = Math.random() * TAU, r = S.sonne; teil(Math.cos(w) * r, Math.sin(w) * r, Math.cos(w) * 1.6, Math.sin(w) * 1.6, 0.5, 0.07, "#ffe08a", { bremse: 2.5 }); }
    // Was über den Rand ragt, verliert Suppe ins All.
    if (!S.aus) for (const b of S.k) if (b.ueber > 12 && Math.random() < dt * 22 * b.ueber / K.UEBER) { const d = Math.hypot(b.x, b.y) || 1, ux = b.x / d, uy = b.y / d, q = zufallig(-1, 1) * b.r; teil(b.x + ux * b.r - uy * q, b.y + uy * b.r + ux * q, ux * 2.4, uy * 2.4, 0.55, 0.06, "#ffd9a0", { bremse: 0.4 }); }
    for (let i = WELLEN.length - 1; i >= 0; i -= 1) { WELLEN[i].t += dt; if (WELLEN[i].t > WELLEN[i].dauer) WELLEN.splice(i, 1); }
    for (let i = ALT.length - 1; i >= 0; i -= 1) { ALT[i].t += dt; if (ALT[i].t > ALT[i].dauer) ALT.splice(i, 1); }
    for (const [nr, q] of FEDER) { q.t += dt; if (q.t > 0.9) FEDER.delete(nr); }
    if (zeiger.soll !== null) { const d = kern.dreh(zeiger.soll, zeiger.w), weit = dt * 7.5; zeiger.w += clamp(d * Math.min(1, dt * 13), -weit, weit); }
  }

  // Ein Himmelskörper: x, y, r in Bildpunkten, w wie er liegt, licht wohin die Sonne von ihm aus NICHT steht
  function maleKoerper(d, x, y, r, w, licht, ex = 1, ey = 1) {
    if (d.art === kern.LOCH) { const h = r * 2; g.save(); g.translate(x, y); g.rotate(state.zeit * 2.6); g.drawImage(LOCHBILD, -h * 1.04, -h * 1.04, h * 2.08, h * 2.08); g.restore(); return; }
    const saturn = d.art === kern.PLANET && d.stufe === 6, k = saturn ? r * BALL_SATURN : r, bildK = d.art === kern.EIS ? EISBILD : KUGEL[d.stufe], h = k * bildK.halb, zieht = ex !== 1 || ey !== 1;
    g.save(); g.translate(x, y); if (zieht) { g.rotate(licht); g.scale(ex, ey); g.rotate(-licht); } g.rotate(w);
    if (saturn) g.drawImage(RING[0], -r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    g.drawImage(bildK, -h, -h, 2 * h, 2 * h);
    g.rotate(licht - w); const s = k * SCHATTEN.halb * (d.art === kern.PLANET && d.stufe === 0 ? 0.96 : 1); if (d.art === kern.EIS) g.globalAlpha *= 0.45; g.drawImage(SCHATTEN, -s, -s, 2 * s, 2 * s);
    if (saturn) { g.rotate(w - licht); g.drawImage(RING[1], -r * 1.3, -r * 1.3, r * 2.6, r * 2.6); }
    g.restore();
  }
  function maleSonne(S, f) {
    const [x, y] = zuBild(0, 0), s = view.s, koch = bild.kochen, r = lerp(S.psonne, S.sonne, f) * s * (1 + Math.sin(state.zeit * 2.1) * 0.012 + koch * (0.05 * Math.sin(state.zeit * 34) - 0.07));
    const rot = clamp((S.sonne - K.SONNE) / 0.75, 0, 1) * 1.999, i = Math.min(1, Math.floor(rot)), misch = rot - i;
    g.globalCompositeOperation = "lighter"; const h = r * (3 + 0.12 * Math.sin(state.zeit * 1.7) + koch * 0.9); g.globalAlpha = 0.72 + 0.28 * koch; g.drawImage(schein, x - h, y - h, 2 * h, 2 * h);
    // Protuberanzen: Bögen am Rand, die sich langsam regen
    g.globalAlpha = 0.55 + 0.4 * koch; g.lineCap = "round"; g.strokeStyle = rot > 1 ? "#ff7440" : "#ffb84d"; for (let k = 0; k < 9; k += 1) { const w = k * TAU / 9 + Math.sin(state.zeit * 0.4 + k * 2) * 0.25, hoch = r * (0.1 + 0.1 * Math.sin(state.zeit * (0.9 + k * 0.13) + k) + koch * 0.3), b = 0.16; if (hoch < 2) continue; g.lineWidth = Math.max(1.2, r * 0.05); g.beginPath(); g.moveTo(x + Math.cos(w - b) * r * 0.98, y + Math.sin(w - b) * r * 0.98); g.quadraticCurveTo(x + Math.cos(w) * (r + hoch * 2), y + Math.sin(w) * (r + hoch * 2), x + Math.cos(w + b) * r * 0.98, y + Math.sin(w + b) * r * 0.98); g.stroke(); }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; const q = r * 1.04; g.save(); g.translate(x, y); g.rotate(state.zeit * 0.06); g.drawImage(sonnen[i], -q, -q, 2 * q, 2 * q); if (misch > 0.01) { g.globalAlpha = misch; g.drawImage(sonnen[i + 1], -q, -q, 2 * q, 2 * q); } g.restore(); g.globalAlpha = 1;
    if (koch > 0.02) { g.globalAlpha = koch * 0.55; g.fillStyle = "#fffbe6"; g.beginPath(); g.arc(x, y, r * (0.4 + 0.5 * koch), 0, TAU); g.fill(); g.globalAlpha = 1; }
  }
  // Der Strudel: Bögen, die um die Sonne laufen; vorher zart, dann schnell
  function maleStrudel(S) {
    const E = S.ev; if (E?.art !== "wind") return; const an = S.tick < E.ab ? 0.55 * (1 - (E.ab - S.tick) / 100) : Math.min(1, (E.bis - S.tick) / 40); if (an <= 0) return;
    const [x, y] = zuBild(0, 0), s = view.s, ri = E.dreh < 0 ? -1 : 1; g.lineCap = "round"; g.strokeStyle = "#d9c8ff";
    for (let i = 0; i < 15; i += 1) { const r = (1.15 + (i * 0.618 % 1) * 2.05) * s, w = i * 2.4 + state.zeit * ri * (1.5 + (i % 4) * 0.35), l = 0.5 + (i % 3) * 0.3; g.globalAlpha = an * (0.16 + 0.1 * (i % 3)); g.lineWidth = Math.max(1.2, (0.03 + (i % 3) * 0.02) * s); g.beginPath(); g.arc(x, y, r, w, w + l); g.stroke(); const e = ri > 0 ? w + l : w; g.beginPath(); g.moveTo(x + Math.cos(e) * r, y + Math.sin(e) * r); for (const q of [-0.09, 0.09]) { const u = e - ri * 0.1; g.moveTo(x + Math.cos(e) * r, y + Math.sin(e) * r); g.lineTo(x + Math.cos(u) * r * (1 + q * 0.6), y + Math.sin(u) * r * (1 + q * 0.6)); } g.stroke(); }
    g.globalAlpha = 1;
  }
  // Einer rührt um: Der Weg des Löffels ist vorgezeichnet, dann kommt er.
  function maleLoeffelWeg(S) {
    const E = S.ev; if (E?.art !== "komet") return; const v = K.KOMET_V, ux = E.vx / v, uy = E.vy / v, vor = -(E.x * ux + E.y * uy), t = S.tick - E.ab, an = Math.min(1, t / 20) * clamp((vor + 2) / 3, 0, 1); if (an <= 0) return;
    const bx = E.x + ux * vor, by = E.y + uy * vor, L = K.RAND + 0.7; g.strokeStyle = "#ffffff"; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = Math.max(1.6, 0.06 * view.s);
    for (let i = 0; i < 9; i += 1) { const q = ((i + state.zeit * 2.2) % 9) / 9 * 2 * L - L; if (q < -vor + 0.6) continue; const [x, y] = zuBild(bx + ux * q, by + uy * q), a = 0.17 * view.s; g.globalAlpha = 0.8 * an * (1 - Math.abs(q) / L * 0.5); g.beginPath(); g.moveTo(x - (ux - uy) * a, y - (uy + ux) * a); g.lineTo(x, y); g.lineTo(x - (ux + uy) * a, y - (uy - ux) * a); g.stroke(); }
    g.globalAlpha = 1;
  }
  function maleLoeffel(S, f) {
    const E = S.ev; if (E?.art !== "komet") return; const x0 = lerp(E.px, E.x, f), y0 = lerp(E.py, E.y, f), w = Math.atan2(E.vy, E.vx), s = view.s;
    for (const schatten of [true, false]) { const [x, y] = zuBild(x0 + (schatten ? 0.16 : 0), y0 + (schatten ? 0.24 : 0)); g.save(); g.translate(x, y); g.rotate(w + Math.sin(state.zeit * 9) * 0.02); if (schatten) { g.globalAlpha = 0.35; g.fillStyle = "#060214"; g.beginPath(); g.ellipse(0, 0, 0.72 * s, 0.56 * s, 0, 0, TAU); g.fill(); g.fillRect(-6 * s, -0.12 * s, 5.6 * s, 0.24 * s); } else g.drawImage(LOEFFEL, -6.4 * s, -0.95 * s, 7.4 * s, 1.9 * s); g.restore(); }
  }
  // Wohin der Wartende fällt: eine gepunktete Linie und sein Umriss
  function maleZiel(S, w, an) {
    const d = S.jetzt, r = kern.radius(d), ux = Math.cos(w), uy = Math.sin(w), L = kern.landung(S, ux, uy, r), s = view.s, von = K.BAHN - r - 0.12, bis = L.d; if (bis >= von) return;
    const passt = L.wo && d.art === kern.PLANET && L.wo.art === kern.PLANET && L.wo.stufe === d.stufe; g.fillStyle = passt ? "#ffe49a" : "#ffffff"; g.globalAlpha = an * 0.6;
    for (let q = von; q > bis + r * 0.2; q -= 0.27) { const [x, y] = zuBild(ux * q, uy * q); g.beginPath(); g.arc(x, y, Math.max(1.2, 0.04 * s), 0, TAU); g.fill(); }
    const [x, y] = zuBild(ux * L.d, uy * L.d); g.globalAlpha = an * (passt ? 0.95 : 0.45); g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(1.4, (passt ? 0.07 : 0.045) * s); g.setLineDash([0.16 * s, 0.13 * s]); g.beginPath(); g.arc(x, y, (r - 0.03) * s, 0, TAU); g.stroke(); g.setLineDash([]);
    if (passt) { const [bx, by] = zuBild(L.wo.x, L.wo.y); g.globalAlpha = an * (0.55 + 0.25 * Math.sin(state.zeit * 7)); g.beginPath(); g.arc(bx, by, (L.wo.r + 0.045) * s, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
  }
  // Auf der Umlaufbahn: der Wartende und, kleiner hinter ihm, der Übernächste
  function maleWartende(S, f) {
    const s = view.s, lade = S.lade > 0 ? weich(1 - (S.lade - f) / K.LADE) : 1, w = zeiger.w, hinter = 0.5, [cx, cy] = zuBild(0, 0);
    g.strokeStyle = "rgba(200,190,255,.16)"; g.lineWidth = 1; g.setLineDash([3, 7]); g.beginPath(); g.arc(cx, cy, K.BAHN * s, 0, TAU); g.stroke(); g.setLineDash([]);
    if (lade > 0.6 && !state.endet) maleZiel(S, w, (lade - 0.6) * 2.5);
    const stelle = (d, q, an) => { const ww = w - hinter * q, k = 1 - 0.42 * Math.min(1, q), [x, y] = zuBild(Math.cos(ww) * K.BAHN, Math.sin(ww) * K.BAHN); let r = kern.radius(d) * s * k, zx = 0, zy = 0;
      if (q === 0 && !state.endet && !S.aus) {
        // Die Frist: ein Bogen um ihn wird kürzer; am Schluss zittert er und zieht nach unten.
        const rest = clamp((S.frist - f) / S.fristGanz, 0, 1), sek = S.frist / HZ; if (rest < 0.75) { g.globalAlpha = clamp((0.75 - rest) * 5, 0, 0.9); g.strokeStyle = "#ffffff"; g.lineCap = "round"; g.lineWidth = Math.max(2, 0.075 * s); g.beginPath(); g.arc(x, y, r + 0.13 * s, ww - Math.PI * rest, ww + Math.PI * rest); g.stroke(); g.globalAlpha = 1; }
        if (sek < 0.6) { const z = (0.6 - sek) * 0.09 * s; zx = Math.sin(state.zeit * 80) * z; zy = Math.cos(state.zeit * 67) * z; }
      }
      g.globalAlpha = an; maleKoerper(d, x + zx, y + zy, r, state.zeit * (d.art === kern.PLANET ? 0.35 : 0.2), ww); g.globalAlpha = 1; };
    stelle(S.naechst, 2 - lade < 1 ? 1 : 2 - lade, clamp(lade * 2 - 0.2, 0, 1)); stelle(S.jetzt, 1 - lade, 1);
  }
  function maleHaufen(S, f) {
    const s = view.s, ms = state.endet ? state.zeit - state.endet : 0; const ordnung = S.k.length > 1 ? [...S.k].sort((a, b) => (a.ueber > 12) - (b.ueber > 12) || a.nr - b.nr) : S.k;
    for (const a of ALT) { const q = a.t / a.dauer, [x, y] = zuBild(lerp(a.x, a.zx, q), lerp(a.y, a.zy, q)); g.globalAlpha = 1 - q * q; maleKoerper(a.was, x, y, a.r * s * (1 - (a.schwund || 0) * q), a.w + (a.dw || 0) * q, Math.atan2(a.y, a.x)); g.globalAlpha = 1; }
    for (const b of ordnung) {
      const wx = lerp(b.px, b.x, f), wy = lerp(b.py, b.y, f), licht = Math.atan2(wy, wx); let [x, y] = zuBild(wx, wy), r = b.r * s, w = lerp(b.pw, b.w, f), ex = 1, ey = 1;
      const q = FEDER.get(b.nr); if (q) { const z = q.k * Math.exp(-5.5 * q.t) * Math.cos(26 * q.t); ex = 1 - z; ey = 1 + z; }
      if (S.wer === b.nr && S.aus) {
        // Den holt das All: Er löst sich, dreht sich und wird kleiner.
        const t = Math.max(0, ms - 0.45), weg = t * t * 5.5 + (ms < 0.45 ? ms * 0.25 : 0.11), z = ms < 0.45 ? Math.sin(ms * 90) * 0.05 * s : 0; x += Math.cos(licht) * weg * s + z; y += Math.sin(licht) * weg * s; w += t * t * 4; r *= Math.max(0.16, 1 - t * 0.42); ex = 1 + Math.min(0.22, ms * 0.4); ey = 2 - ex;
      } else if (b.ueber > 8 && !S.aus) { const z = Math.min(1, b.ueber / K.UEBER), a = z * 0.055 * s; x += Math.sin(state.zeit * 61 + b.nr) * a; y += Math.cos(state.zeit * 53 + b.nr) * a; ex += z * 0.09; ey -= z * 0.05; }
      if (b.art === kern.LOCH && b.offen) { const a = Math.min(1, b.offen / 10) * clamp((64 - b.offen) / 10, 0, 1); r *= 1 + 1.1 * a; }
      maleKoerper(b, x, y, r, w, licht, ex, ey);
    }
  }
  function maleWellen(unten) {
    if (unten) g.globalCompositeOperation = "lighter";
    for (const q of WELLEN) { if (q.unten !== unten) continue; const t = q.t / q.dauer, [x, y] = zuBild(q.x, q.y), r = lerp(q.r0, q.r1, 1 - (1 - t) * (1 - t)) * view.s; g.globalAlpha = (1 - t) * 0.75; g.strokeStyle = q.farbe; g.lineWidth = Math.max(1, q.breit * view.s * (1 - t)); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; if (!unten && state.blitz > 0.01) { g.globalAlpha = Math.min(0.75, state.blitz); g.fillStyle = "#fff3d8"; g.fillRect(-20, -20, view.cssW + 40, view.cssH + 40); g.globalAlpha = 1; }
  }
  // Die Leiter: was aus was wird. Was in dieser Runde noch niemand sah, bleibt ein Schatten.
  function maleLeiter(S) {
    const n = kern.STUFEN; for (let i = 0; i < n; i += 1) { const x = leiter.quer ? leiter.x : leiter.x + i * leiter.d, y = leiter.quer ? leiter.y - i * leiter.d : leiter.y, r = leiter.r * (0.5 + 0.5 * i / (n - 1)), da = i <= S.gesehen; g.globalAlpha = da ? 0.95 : 0.3; if (da) maleKoerper({ art: 0, stufe: i }, x, y, r, 0.3, 0.5); else { g.fillStyle = "#8f86c4"; g.beginPath(); g.arc(x, y, i === 6 ? r * BALL_SATURN : r, 0, TAU); g.fill(); if (i === 6) { g.strokeStyle = "#8f86c4"; g.lineWidth = r * 0.14; g.beginPath(); g.ellipse(x, y, r * 1.12, r * 0.34, -0.22, 0, TAU); g.stroke(); } } g.globalAlpha = 1; }
  }
  function maleWelt(S, f) {
    const [x, y] = zuBild(0, 0), R = K.RAND * view.s;
    g.save(); g.translate(x, y); g.rotate(bild.suppe); g.drawImage(suppe, -R, -R, 2 * R, 2 * R); g.restore();
    maleStrudel(S); maleWellen(true); maleSonne(S, f); maleLoeffelWeg(S); maleHaufen(S, f); maleLoeffel(S, f);
    maleWartende(S, f); maleWellen(false); maleLeiter(S);
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Je grösser der Körper, desto tiefer die Schale.
  const TONLEITER = [1.5, 1.335, 1.122, 1, 0.841, 0.749, 0.667, 0.5];
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "wurf") { ton("planetensuppe.wurf", { hoehe: 1.25 - 0.09 * (e.was.stufe || 0) }); if (e.von === TU.WURF) zittern(5); }
      else if (e.art === "auf") { const b = S.k.find((q) => q.nr === e.nr); if (b) { federn(b.nr, 0.11); ton("planetensuppe.plumps", { hoehe: 1.45 - 0.5 * b.r, laut: clamp(0.35 + b.r * 0.5, 0.3, 0.9) }, 40); const d = Math.hypot(b.x, b.y) || 1; for (let i = 0; i < 5; i += 1) teil(b.x - b.x / d * b.r, b.y - b.y / d * b.r, zufallig(-1.6, 1.6), zufallig(-1.6, 1.6), 0.35, 0.05, "#ffc98a", { bremse: 3 }); } }
      else if (e.art === "verschmolzen") {
        const f = TON[e.stufe], r = K.R[e.stufe], v = { was: { art: 0, stufe: e.stufe - 1 }, r: K.R[e.stufe - 1], zx: e.x, zy: e.y, t: 0, dauer: 0.13, w: 0 };
        if (!state.stumm) ALT.push({ ...v, x: e.ax, y: e.ay }, { ...v, x: e.bx, y: e.by }); federn(e.nr, 0.2); welle(e.x, e.y, r * 0.7, r + 0.55 + 0.12 * e.stufe, 0.42, f, 0.14 + 0.02 * e.stufe); funken(e.x, e.y, 6 + 2 * e.stufe, 2 + 0.45 * e.stufe, f, { r: 0.07, bremse: 2.4 });
        zahl(e.kette > 1 ? `${e.punkte / e.kette} × ${e.kette}` : `+${e.punkte}`, e.x, e.y, e.kette > 1 ? "#ffe07a" : "#ffffff", 0.42 + 0.03 * e.stufe + 0.05 * Math.min(4, e.kette - 1));
        ton("planetensuppe.schale", { hoehe: TONLEITER[e.stufe], laut: clamp(0.5 + 0.07 * e.stufe, 0, 1), kette: e.kette }, 30); if (e.stufe >= 4) { ruck(0.16 + 0.07 * (e.stufe - 4)); zittern(14); }
      } else if (e.art === "supernova") { state.blitz = ruhig() ? 0.25 : 0.8; ruck(1); welle(e.x, e.y, 0.4, 6, 1, "#fff2c4", 0.5); welle(e.x, e.y, 0.2, 4.2, 0.8, "#ff9a5a", 0.4); funken(e.x, e.y, 70, 7, "#ffd98a", { r: 0.12, leben: 1, bremse: 1.4 }); zahl(`+${e.punkte}`, e.x, e.y, "#ffe07a", 0.95); ton("planetensuppe.nova"); zittern([40, 30, 80]); }
      else if (e.art === "verdampft") funken(e.x, e.y, 10, 3.4, e.was.art ? "#cfefff" : TON[e.was.stufe], { r: 0.1 });
      else if (e.art === "eis") { funken(e.x, e.y, 16, 3.2, "#d6f3ff", { eckig: true, r: 0.11, bremse: 1.8 }); welle(e.x, e.y, 0.3, 0.9, 0.3, "#d6f3ff", 0.08); zahl(`+${e.punkte}`, e.x, e.y, "#d6f3ff", 0.42); ton("planetensuppe.eis"); }
      else if (e.art === "loch-auf") { welle(e.x, e.y, 1.7, 0.4, 0.5, "#b98cff", 0.1); ton("planetensuppe.loch"); ruck(0.25); }
      else if (e.art === "geschluckt") { if (!state.stumm) ALT.push({ was: e.was, r: e.r, x: e.x, y: e.y, zx: e.lx, zy: e.ly, t: 0, dauer: 0.26, w: 0, dw: 5, schwund: 0.85 }); zahl(`+${e.punkte}`, e.x, e.y, "#d9bcff", 0.42); ton("planetensuppe.schluck", { hoehe: 1.3 - 0.1 * (e.was.stufe || 0) }); }
      else if (e.art === "loch-zu") { welle(e.x, e.y, 0.3, 1.1, 0.35, "#b98cff", 0.08); }
      else if (e.art === "naht") { if (e.was === "komet") ton("planetensuppe.loeffel"); else if (e.was === "wind") ton("planetensuppe.strudel"); else ton("planetensuppe.kochen"); }
      else if (e.art === "komet-trifft") { ton("planetensuppe.klapper"); ruck(0.2); }
      else if (e.art === "ausbruch") { welle(0, 0, S.sonne, K.RAND, 0.55, "#ffcf7a", 0.5, true); welle(0, 0, S.sonne * 0.8, K.RAND * 0.8, 0.7, "#ff8a4a", 0.34, true); funken(0, 0, 34, 6, "#ffc266", { r: 0.1, leben: 0.7 }); ruck(0.5); ton("planetensuppe.ausbruch"); zittern(24); }
      else if (e.art === "ueber") ton("planetensuppe.ueber", {}, 700);
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.1;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    ruck(0.35); ton("planetensuppe.ende");
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); gegner?.takt(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Die Handlungen und ihre Aufzeichnung
  // ---------------------------------------------------------------------------
  /*
   * Ein Zug ist
   *   a   der Schritt, in dem er wirkt; im Multiplayer dazu 131072 × (Art + 8 ×
   *       Schritte davor) des vorigen Zugs, wenn er höchstens 63 Schritte alt
   *       ist – dort werden Züge, die innert 40 ms kommen, zu einem (live-spiel.js)
   *   b   p, eine ganze Zahl; im Multiplayer dazu 2^24 × das p des vorigen
   *   c   laufende Nummer × 8 + Art (kern.TU)
   */
  const STELLE = 131072, P24 = 16777216; let liveMs = -9;
  function meldeZug(art, p = 0) {
    if (state.phase !== "spiel" || state.stumm) return; const T = state.S.tick, nr = state.zugNr, V = state.zugVor; state.zugNr += 1;
    const ort = { a: T, b: p, c: nr * 8 + art }; aufnahme?.zug(state.S.punkte, ort); state.zugVor = { a: T, art, p };
    const live = window.LernappLiveSpiel; if (!shell?.live || !live?.zug || !live.gestartet?.()) return;
    const mit = V && T - V.a <= 63, punkte = state.S.punkte, zug = { a: T + (mit ? STELLE * (V.art + 8 * (T - V.a)) : 0), b: p + (mit ? P24 * V.p : 0), c: ort.c };
    // Zwei Züge in derselben Millisekunde (zwei Finger): Der zweite kommt einen Augenblick später, sonst gälte er drüben als alt.
    const ms = performance.now(); if (ms - liveMs < 2) window.setTimeout(() => live.zug(punkte, zug), 3); else { liveMs = ms; live.zug(punkte, zug); }
  }
  // Was die Hand tut: hier hinein, nie direkt in den Kern.
  function handle(art, p = 0) {
    if (state.phase !== "spiel" || state.endet || state.autopilot || !state.S) return false;
    const ok = kern.tu(state.S, art, p); if (ok) meldeZug(art, p); nachSchritt(state.S); return ok;
  }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Der Finger zeigt von der Sonne aus, wo der Wartende steht: ziehen führt ihn
  // rundherum, loslassen wirft. Die Maus führt auch ohne Druck; Pfeile drehen,
  // die Leertaste wirft.
  const finger = { id: null, x: 0, y: 0, fall: -9 }, taste = { links: false, rechts: false, v: 0 };
  let wunsch = -1;
  const allesLos = () => { finger.id = null; taste.links = taste.rechts = false; taste.v = 0; wunsch = -1; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const freieHand = () => state.phase === "spiel" && !state.endet && !state.autopilot;
  function zeige(x, y) { const [wx, wy] = zuWelt(x, y); if (freieHand() && wx * wx + wy * wy > 0.16) { zeiger.w = Math.atan2(wy, wx); zeiger.soll = null; } }
  // Noch nicht geladen? Dann fällt er, sobald er da ist – kein Tipp geht verloren.
  function lassLos() { if (!freieHand()) return; const p = kern.stufeAus(zeiger.w); if (state.S.lade > 0) wunsch = p; else handle(TU.WURF, p); }
  function fingerAn(id, x, y) { finger.id = id; finger.x = x; finger.y = y; finger.fall = -9; zeige(x, y); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; zeige(x, y); }
  function fingerAus(id) {
    if (finger.id !== id) return; finger.id = null;
    // Ist er dem Finger gerade eben von selbst entwischt, gilt das Loslassen ihm und nicht dem Nächsten.
    if (state.S && state.S.tick - finger.fall < 32 && finger.fall >= 0) return; lassLos();
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => {
    if (finger.id === null) { if (event.pointerType === "mouse" && canvas && !event.target?.closest?.("button, a, input")) zeige(...ortIm(event)); return; }
    fingerZug(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => { if (finger.id === event.pointerId) finger.id = null; });
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const DREHT = { ArrowLeft: "links", KeyA: "links", ArrowRight: "rechts", KeyD: "rechts" };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const seite = DREHT[event.code], wirft = event.code === "Space" || event.code === "Enter" || event.code === "ArrowDown" || event.code === "KeyS";
    if (!seite && !wirft) return; if (state.phase !== "bereit" && state.phase !== "spiel") return; event.preventDefault(); if (event.repeat) return;
    if (state.phase === "bereit") { if (!shell.live && (event.code === "Space" || event.code === "Enter")) losGehts(); return; }
    if (seite) taste[seite] = true; else lassLos();
  });
  document.addEventListener("keyup", (event) => { const seite = DREHT[event.code]; if (seite) taste[seite] = false; });
  // Die Pfeile drehen erst sachte, dann zügig – im Uhrzeigersinn nach rechts.
  function tastenTakt(dt) { const soll = (taste.rechts ? 1 : 0) - (taste.links ? 1 : 0); if (!soll || !freieHand()) { taste.v = 0; return; } if (taste.v * soll < 0) taste.v = 0; taste.v += soll * dt * 9; taste.v = clamp(taste.v, -4.2, 4.2); if (Math.abs(taste.v) < 1.1) taste.v = 1.1 * soll; zeiger.soll = null; zeiger.w += taste.v * dt; }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Wo der Wartende hinwill, wenn nicht die Hand führt (Pilot, Zuschauen)
  const zielen = (p) => { zeiger.soll = p >= 0 ? p * TAU / kern.WINKEL : null; };
  function spielTakt(dt) {
    tastenTakt(dt);
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) { for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); } zielen(state.autopilot.ziel); }
      else {
        // Wartet einer auf seinen Wurf? Und ist die Frist um, fällt er, wo er gerade steht –
        // als Handlung, damit der Winkel in der Aufzeichnung steht.
        if (wunsch >= 0 && S.lade === 0) { const p = wunsch; wunsch = -1; handle(TU.WURF, p); }
        else if (S.lade === 0 && S.frist <= 1) { if (handle(TU.FALL, kern.stufeAus(zeiger.w)) && finger.id !== null) finger.fall = S.tick; }
      }
      if (!S.aus) kern.schritt(S); nachSchritt(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst wenn schon grosse Planeten in der Suppe schwimmen.
  const DEMO_SAATEN = [29, 47, 17], DEMO_S = 30, demoDa = (S) => S.hoechste >= 6 && S.k.length >= 7;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "koenner", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); zielen(D.P.ziel); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang() { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; WELLEN.length = 0; ALT.length = 0; FEDER.clear(); zeiger.soll = null; bild.kochen = 0; }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); augeTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
  // Aus derselben Saat und denselben Handlungen entsteht Schritt für Schritt derselbe Lauf.
  let zugListe = [], zugNaechster = 0, zugAnker = -1, zugErwartet = 0, gesehenBis = -Infinity;
  function zugAuspacken(z) {
    const nr = Math.floor(z.c / 8), art = z.c - nr * 8, a = z.a % STELLE, va = Math.floor(z.a / STELLE), l = [];
    if (nr > zugErwartet && va) l.push({ nr: nr - 1, art: va % 8, a: a - Math.floor(va / 8), p: Math.floor(z.b / P24), t: z.t }); if (nr >= zugErwartet) { l.push({ nr, art, a, p: z.b % P24, t: z.t }); zugErwartet = nr + 1; } return l;
  }
  function zuegeAnwenden() { const S = state.S; while (zugNaechster < zugListe.length && zugListe[zugNaechster].a <= S.tick) { const e = zugListe[zugNaechster]; zugNaechster += 1; if (e.art) { kern.tu(S, e.art, e.p); nachSchritt(S); } } }
  function zuschauSchritt() { zuegeAnwenden(); if (!state.S.aus) kern.schritt(state.S); nachSchritt(state.S); }
  function zuschauenTakt() {
    if (!zuschauer?.seit) return; const jetztMs = zuschauer.jetzt(); let spaet = false;
    for (const z of zuschauer.seit(gesehenBis, Infinity)) { gesehenBis = z.t; for (const e of zugAuspacken(z)) { zugListe.push(e); if (e.a < state.S.tick) spaet = true; } }
    // Kam ein Zug zu spät, wird der Lauf von vorn nachgerechnet.
    if (spaet) stummBis(() => { zugListe.sort((x, y) => x.nr - y.nr); const bis = state.S.tick; state.S = kern.neuerLauf(state.S.W); state.endet = 0; zugNaechster = 0; while (state.S.tick < bis && !state.S.aus) zuschauSchritt(); });
    while (zugAnker + 1 < zugListe.length && zugListe[zugAnker + 1].t <= jetztMs) zugAnker += 1;
    // Live gut eine Sekunde hinterher: Ging ein Zug verloren, bringt ihn erst der nächste mit.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 66 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
    // Der nächste Wurf ist schon bekannt: Der Wartende gleitet dorthin.
    const wurf = zugListe.slice(zugNaechster, zugNaechster + 3).find((e) => e.art === TU.WURF || e.art === TU.FALL); if (wurf && state.S.lade < 14) zielen(wurf.p);
    state.rest = clamp(genau - ziel, 0, 1); if (zuschauer.weiter?.() === false && state.S.aus) kulissenAus();
  }
  function zuschauenStarten() {
    if (!zuschauer?.lauf || !zuschauer.seit) return;
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt pls-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh den Planeten rundherum und lass los: Zwei gleiche verschmelzen. Über dem Rand hält sich keiner lange.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", eis: "Ein Eisbrocken trieb davon", ...Object.fromEntries(["Ein Asteroid", "Ein Mond", "Der Mars", "Die Venus", "Die Erde", "Der Neptun", "Der Saturn", "Der Jupiter"].map((wer, i) => [`rand${i}`, `${wer} trieb davon`])) };
  const rechnung = (S) => [{ was: "Verschmolzen", mal: S.verschmolzen, punkte: S.teile.grund }, { was: "Treffer und Ketten", punkte: S.teile.mal }, { was: "Eis und Miniloch", punkte: S.teile.rest }].filter((z) => z.punkte > 0);
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      rechnung: rechnung(S),
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Planetensuppe", area: "geschwindigkeit", accent: "#F2A63B", accentDark: "#1d1745", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "planetSoup", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "planetSoup", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const S = kern.neuerLauf(state.S.W), l = S.k.map((b) => `${b.stufe}@${Math.round(Math.atan2(b.y, b.x) * 1000)}`); l.push(String(S.jetzt.stufe));
    while (l.length < n && !S.aus) { l.push(`${S.naechst.art}${S.naechst.stufe}`); kern.tu(S, TU.WURF, l.length * 1531 % kern.WINKEL); for (let i = 0; i < K.LADE && !S.aus; i += 1) kern.schritt(S); S.ereignis.length = 0; }
    return l.join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappPlanetensuppe = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zeiger, leiter, bild, zuBild, zuWelt, anfang, schluss,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
