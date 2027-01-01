/*
 * rueckstoss.js – Rückstoss
 * ---------------------------------------------------------------------------
 * Eine Kanonierin fliegt über einem Dorffest, und fliegen heisst schiessen:
 * Ein Tipp schiesst dorthin, der Rückstoss wirft sie in die Gegenrichtung.
 * Drei Schuss hat das Rohr, jeder Treffer füllt es wieder. Der Strahl geht
 * durch alles hindurch: ein Ballon gibt 1 Punkt, zwei hintereinander 3, drei
 * 6, vier 10 (n mal n+1, halbiert). Je mehr auf einer Linie, desto stärker der
 * Rückstoss nach oben: Vier tragen sie fünf- bis sechsmal so hoch wie ein Schuss ins Leere.
 * Das Bild steigt mit ihr und sinkt nie; wer unten hinausfällt, ist abgestürzt.
 *
 * Alle 56 Einheiten Höhe beginnt eine neue Gegend und gibt Punkte, jede mehr
 * als die vorige (10, 15, 20 …): Dorffest, über den Wolken
 * (Wind), Rabenfels (Raben, tödlich, aber abschiessbar), Gewitter (Wolken, die
 * sich aufladen und senkrecht blitzen), Polarlicht (auf Heissluftballonen kann
 * man landen und nachladen), Weltraum (weniger Schwerkraft, Satelliten,
 * Wetterballone, die doppelt zählen). Danach von vorn, nachts und schwerer.
 *
 * Himmel, Figur, Ballone und Rauch sind gemalte Bilder aus bilder/rueckstoss.
 * Die drei Kugeln über ihr zeigen, wie viele Schuss noch im Rohr sind, und
 * auf breiten Schirmen zeigen zwei Lichterketten, wo sie abprallt.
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
    // TIPP: ein Schuss, p ist die Richtung in 4096steln eines Kreises
    // (0 rechts, 1024 nach oben, 3072 nach unten).
    const TU = { START: 0, TIPP: 1, SCHLUSS: 7 };
    // Längen in Einheiten: Das Feld ist 10 breit (x −5 bis 5) und 14,5 hoch,
    // die Kanonierin etwa 1,6 gross. y zählt nach oben, cam ist die Unterkante.
    const K = {
      TAKT_MS, KREIS: 4096, HALB: 5, HOCH: 14.5, LINIE: 7.7, MAG: 3,
      STOSS: 9.8, HUB: [0, 2.4, 6.6, 10.4, 14], WEIT: 9.4, BREMSE: 0.7, FALL: 15, RAMMT: 4, ICH: 0.36, WAND: 4.5,
      GEGEND: 56, GEGENDEN: 6, BONUS: 10, BONUS_PLUS: 5,
      LADEN: 66, SCHLAG: 16, TOT: 8, SPALT: 0.62,
    };
    // Die Gegenden, von unten nach oben; danach beginnen sie von vorn, schneller.
    const ORT = { DORF: 0, WOLKEN: 1, RABEN: 2, GEWITTER: 3, POLARLICHT: 4, WELTRAUM: 5 };

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], nr: 0,
        x: 0, y: K.LINIE + 0.8, vx: 0, vy: 0, px: 0, py: K.LINIE + 0.8, mag: K.MAG, los: false, zeit: 0,
        cam: 0, pcam: 0, camV: 0.6, gegend: 0, inGegend: 0, schub: 0, neuOben: 0, wind: 0, windZiel: 0, windBis: 0, sitzt: 0,
        bal: [], feind: [], wolke: [], heiss: [], neuBal: 0.05, neuFeind: 3, neuWolke: 1, neuHeiss: 1, leerSeit: 0,
        // Wofür es Punkte gab (für die Tafel), und was die Prüfungen wissen wollen
        zahl: { ballone: 0, reihen: 0, beste: 0, feinde: 0, schuesse: 0, treffer: 0, landungen: 0 },
      };
      // Zum Anfang stehen fünf bereit, zwei davon genau untereinander.
      for (const [x, y] of [[0.1, 4.9], [0.3, 2.9], [-2.7, 4.3], [2.9, 3.6], [-1.6, 1.2]]) ballon(S, x, y, 1.5);
      return S;
    }
    // Wie schwer es ist: 0 am Anfang, 1 nach der ersten Runde durch alle
    // Gegenden, danach etwas langsamer weiter. Wer trödelt, den holt die Zeit ein.
    function schwere(S) {
      const h = Math.max(S.cam / (K.GEGEND * K.GEGENDEN), S.zeit / 110); return h < 1 ? h : 1 + 0.75 * (h - 1);
    }
    // Was die n-te neue Gegend gibt: 10, 15, 20 … – je höher, desto mehr. Gleich viel für jede
    // reichte nicht: Wer unten bleibt und Ballone abräumt, sammelte sonst schneller.
    const bonus = (n) => K.BONUS + K.BONUS_PLUS * (n - 1), bonusBis = (n) => n * K.BONUS + K.BONUS_PLUS * n * (n - 1) / 2;
    const ortVon = (S) => S.gegend % K.GEGENDEN;
    const fallkraft = (S, k = schwere(S)) => (14.2 + 3.8 * k) * (ortVon(S) === ORT.WELTRAUM ? 0.68 : 1);
    // So schnell steigt das Bild von selbst: Stehenbleiben geht nicht lange.
    const sog = (S, k) => 0.5 + 0.75 * k + 0.045 * Math.max(0, S.inGegend - 8);

    function ballon(S, x, y, v, o = {}) {
      const k = schwere(S), r = (o.gross ? 0.86 : Math.max(0.36, lerp(0.68, 0.5, k)) * (0.94 + 0.12 * S.z())), x0 = clamp(x, -4.2, 4.2);
      const b = { id: (S.nr += 1), x: x0, y, px: x0, py: y, x0, v, r, p: S.z() * TAU, s: o.starr ? 0.1 : 0.12 + 0.3 * S.z(), f: Math.floor(S.z() * 5), wert: o.gross ? 2 : 1 };
      b.x = b.px = clamp(b.x0 + sinus(b.p) * b.s, -4.5, 4.5); S.bal.push(b); return b;
    }
    // Eine Gruppe steigt von unten ins Bild. Meist neben ihr, nicht unter ihr:
    // Wer nur nach unten schiesst, soll davon nicht leben.
    const FORMEN = [
      [[0, 0]],
      [[0, 0], [0, -1.6]],
      [[0, 0], [1.3, -1.1]],
      [[0, 0], [0, -1.55], [0, -3.1]],
      [[-1.6, 0], [0, 0], [1.6, 0]],
      [[0, 0], [1.15, -1.2], [2.3, -2.4]],
      [[-1.2, -0.7], [0, 0], [1.2, -0.7]],
      [[0, 0], [0.5, -1.5], [0.5, -3], [0, -4.5]],
    ];
    function gruppe(S, k, oben = false) {
      const w = S.z(), ort = ortVon(S); let i;
      if (S.zeit < 6) i = w < 0.6 ? 0 : 1; else i = w < 0.34 ? 0 : w < 0.5 ? 1 : w < 0.62 ? 2 : w < 0.73 ? 3 : w < 0.82 ? 4 : w < 0.9 ? 5 : w < 0.96 ? 6 : 7;
      if (oben && i === 0) i = 1 + Math.floor(S.z() * 6);
      const F = FORMEN[i], spiegel = S.z() < 0.5 ? -1 : 1; let x = -3.8 + 7.6 * S.z();
      for (let n = 0; n < 4 && Math.abs(x - S.x) < 1.7; n += 1) x = -3.8 + 7.6 * S.z();
      const v = (lerp(1.7, 2.9, Math.min(1, k)) + 0.35 * clamp(k - 1, 0, 2)) * (0.88 + 0.24 * S.z()) + clamp(S.camV, 0, 4.5), gross = ort === ORT.WELTRAUM && F.length < 3 && S.z() < 0.45;
      if (oben) for (const [dx, dy] of F) ballon(S, x + dx * spiegel, S.cam + K.HOCH + 1 - F[F.length - 1][1] + dy, 0.9 + 0.5 * S.z(), { starr: true, gross });
      else for (const [dx, dy] of F) ballon(S, x + dx * spiegel, S.cam - 0.9 + dy, v, { starr: F.length > 1, gross });
      return F.length;
    }
    function feindNeu(S, k) {
      const l = S.x > 0.6 ? -1 : S.x < -0.6 ? 1 : S.z() < 0.5 ? -1 : 1, sat = ortVon(S) === ORT.WELTRAUM, v = sat ? 1.9 + 1.1 * k : 2.3 + 1.5 * k;
      const y = clamp(S.y + (S.z() - 0.5) * 3.5, S.cam + 2.5, S.cam + 11);
      S.feind.push({ id: (S.nr += 1), art: sat ? "satellit" : "rabe", x: l * 5.1, y, px: l * 5.1, py: y, r: sat ? 0.6 : 0.34, vx: -l * v, vy: 0, warte: sat ? 60 : 56, p: S.z() * TAU, geduld: 0 });
      S.ereignis.push({ art: "feind", sat });
    }
    function wolkeNeu(S) {
      // Nicht genau über einer anderen, und nicht auf die Reihe der letzten
      let x = -3.9 + 7.8 * S.z(); for (let n = 0; n < 5 && S.wolke.some((w) => Math.abs(w.x - x) < 2.6); n += 1) x = -3.9 + 7.8 * S.z();
      const y = S.cam + K.HOCH - 2 + 1.4 * S.z(); S.wolke.push({ id: (S.nr += 1), x, y: y + 3, px: x, py: y + 3, ziel: y - S.cam, t: 0, schlag: 0 });
    }
    function heissNeu(S) {
      // Er treibt von der Seite herein, etwas über ihr
      const s = S.z() < 0.5 ? -1 : 1, x = s * 7.4, y = S.cam + 8.5 + 3.5 * S.z(); S.heiss.push({ id: (S.nr += 1), x, y, px: x, py: y, vx: -s * (0.35 + 0.4 * S.z()), v: 0, last: 0, fort: false, f: S.nr % 3 });
    }

    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, wer = null) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund, wer }); }

    // Trifft ein Strahl aus (x, y) in Richtung (dx, dy) einen Kreis? Der Strahl geht durch alles durch.
    function trifft(x, y, dx, dy, o) {
      const lx = o.x - x, ly = o.y - y, l = lx * dx + ly * dy, q = lx * dy - ly * dx; return l > 0 && l < K.WEIT && (q < 0 ? -q : q) < o.r + 0.12 + l * 0.022;
    }
    // Der Rückstoss eines Schusses in Richtung (dx, dy), der n Dinge trifft: je mehr
    // auf einer Linie, desto stärker – aber nur nach oben. Zur Seite und nach unten
    // stösst er immer gleich, sonst wäre ein Schuss hinauf das Ende. Er löscht fast
    // alles, was vorher war; nur einen Flug nach oben bremst ein Schuss nach unten nie.
    function stoss(vx, vy, dx, dy, n) {
      const auf = dy < 0 ? Math.min(1, -dy * 1.3) : 0, neu = Math.max(vy, -1.6) * (dy > 0 && vy > 4 ? 0.5 : 0.15) - dy * K.STOSS + auf * K.HUB[n > 4 ? 4 : n];
      return [vx * 0.15 - dx * K.STOSS, dy < 0.05 && vy > neu ? vy : neu];
    }
    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art !== TU.TIPP || S.mag <= 0 || !(p >= 0)) return false;
      const w = (p % K.KREIS) / K.KREIS * TAU, dx = cosinus(w), dy = sinus(w);
      S.mag -= 1; S.los = true; S.zahl.schuesse += 1;
      if (S.sitzt) { const h = S.heiss.find((q) => q.id === S.sitzt); if (h) h.fort = true; S.sitzt = 0; }
      const bal = S.bal.filter((b) => trifft(S.x, S.y, dx, dy, b)), feind = S.feind.filter((f) => trifft(S.x, S.y, dx, dy, f));
      let n = 0; for (const b of bal) n += b.wert;
      const viel = n + feind.length; [S.vx, S.vy] = stoss(S.vx, S.vy, dx, dy, viel);
      // Mehrere auf einmal: Sie schiesst wie eine Rakete hinauf.
      const hub = viel > 1 && dy < 0 && S.vy > 11 ? Math.min(4, viel) : 0; if (hub) { S.schub = hub; S.neuOben = 0; }
      const gibt = n * (n + 1) / 2 + feind.length * 2;
      if (bal.length) S.bal = S.bal.filter((b) => !bal.includes(b)); if (feind.length) S.feind = S.feind.filter((f) => !feind.includes(f));
      if (bal.length || feind.length) { S.mag = K.MAG; S.zahl.treffer += 1; S.zahl.ballone += bal.length; S.zahl.feinde += feind.length; if (bal.length > 1) S.zahl.reihen += 1; if (n > S.zahl.beste) S.zahl.beste = n; }
      S.punkte += gibt; S.ereignis.push({ art: "schuss", x: S.x, y: S.y, w, dx, dy, bal, feind, n, gibt, mag: S.mag, hub }); return true;
    }

    function schritt(S) {
      if (S.aus) return; S.tick += 1; S.px = S.x; S.py = S.y; S.pcam = S.cam;
      for (const b of S.bal) { b.px = b.x; b.py = b.y; }
      // Bis zum ersten Schuss schwebt sie: Niemand stürzt ab, bevor er weiss, was er tut.
      if (!S.los) { S.y = K.LINIE + 0.8 + 0.14 * sinus(S.tick * 0.05); for (const b of S.bal) { b.p += 0.027; b.x = clamp(b.x0 + sinus(b.p) * b.s, -4.5, 4.5); } return; }
      S.zeit += DT; S.inGegend += DT; const k = schwere(S), ort = ortVon(S), runde = Math.floor(S.gegend / K.GEGENDEN);

      // Wind: über den Wolken stark, im Gewitter und in späteren Runden auch
      if (S.zeit >= S.windBis) {
        const stark = ort === ORT.WOLKEN ? 5.2 : ort === ORT.GEWITTER ? 2.4 : runde > 0 && ort !== ORT.WELTRAUM ? 2.6 : 0; S.windBis = S.zeit + 2.6 + 2 * S.z();
        S.windZiel = stark ? (S.windZiel > 0 ? -1 : 1) * stark * (0.65 + 0.35 * S.z()) : 0; if (S.windZiel) S.ereignis.push({ art: "wind", w: S.windZiel });
      }
      S.wind += (S.windZiel - S.wind) * 1.6 * DT;

      // Sie selbst
      const h = S.sitzt ? S.heiss.find((q) => q.id === S.sitzt) : null;
      if (h) { S.vx = 0; S.vy = 0; } else {
        S.sitzt = 0; S.vy = Math.max(-K.FALL, S.vy - fallkraft(S, k) * (S.schub && S.vy < 3 ? 0.5 : 1) * DT); S.vx += S.wind * DT; if (ort !== ORT.WELTRAUM) S.vx *= 1 - K.BREMSE * DT; else S.vx *= 1 - 0.25 * DT;
        S.x += S.vx * DT; S.y += S.vy * DT;
        if (S.x < -K.WAND || S.x > K.WAND) { const s = S.x < 0 ? -1 : 1; S.x = s * K.WAND; if (S.vx * s > 0) { if (S.vx * s > 2) S.ereignis.push({ art: "rand", s, v: S.vx * s }); S.vx = -S.vx * 0.72; } }
      }

      // Das Bild steigt mit ihr und sinkt nie.
      const vor = Math.max(0, S.y - K.LINIE - S.cam); S.cam += Math.max(sog(S, k) * DT, vor * (4.2 + 0.7 * vor) * DT); S.camV += ((S.cam - S.pcam) * HZ - S.camV) * 1.1 * DT;
      if (S.cam >= (S.gegend + 1) * K.GEGEND) {
        S.gegend += 1; S.inGegend = 0; S.punkte += bonus(S.gegend); S.windBis = S.zeit; S.neuFeind = 1.6; S.neuWolke = 1.2; S.neuHeiss = 0.4; S.ereignis.push({ art: "gegend", nr: S.gegend, ort: ortVon(S), gibt: bonus(S.gegend) });
      }

      // Im grossen Flug kommt ihr der Himmel entgegen: Die Ballone tauchen oben auf und
      // sind da, wenn sie wieder fällt. So reiht sich ein grosser Schuss an den nächsten.
      if (S.schub && S.vy < -2.5) S.schub = 0;
      if (S.schub) { S.neuOben -= S.cam - S.pcam; if (S.neuOben <= 0) S.neuOben = (2.2 + 1.8 * S.z()) * (0.6 + 0.4 * gruppe(S, k, true)); }
      // Ballone: neue kommen von unten; keiner erreichbar gibt es nie lange
      else S.neuBal -= DT; if (S.neuBal <= 0) { const n = gruppe(S, k); S.neuBal = (S.zeit < 9 ? 0.75 : 1) * (lerp(0.46, 0.66, Math.min(1, k)) + 0.08 * Math.max(0, k - 1)) * (0.8 + 0.4 * S.z()) * (0.45 + 0.55 * n); }
      for (const b of S.bal) { b.p += 0.027; b.y += b.v * DT; b.x0 = clamp(b.x0 + S.wind * 0.16 * DT, -4.2, 4.2); b.x = clamp(b.x0 + sinus(b.p) * b.s, -4.5, 4.5); }
      let da = 0; for (let i = S.bal.length - 1; i >= 0; i -= 1) { const b = S.bal[i]; if (b.y > S.cam + 24.5 || b.y < S.cam - 7.5) S.bal.splice(i, 1); else if (b.y > S.cam + 0.2 && b.y < S.y - 0.7) da += 1; }
      S.leerSeit = da ? 0 : S.leerSeit + DT;
      if (S.leerSeit > 0.3) { S.leerSeit = 0; ballon(S, clamp(S.x + (S.z() < 0.5 ? -1 : 1) * (1 + 1.8 * S.z()), -4, 4), S.cam - 0.6, 3.2 + clamp(S.camV, 0, 4.5)); }

      // Raben und Satelliten: erst schaut einer herein, dann kommt er
      const dicht = ort === ORT.RABEN ? 1 : ort === ORT.WELTRAUM ? 1.25 : ort === ORT.POLARLICHT ? 0.75 : ort === ORT.GEWITTER ? 0.3 : runde > 0 ? 0.65 : 0;
      if (dicht) { S.neuFeind -= DT * dicht; if (S.neuFeind <= 0 && S.feind.length < 4) { S.neuFeind = (S.gegend === ORT.RABEN ? lerp(3.4, 2, clamp(S.inGegend / 14, 0, 1)) : lerp(2.9, 1.7, Math.min(1, k))) / (1 + 0.45 * Math.max(0, k - 1)) * (0.75 + 0.5 * S.z()); feindNeu(S, k); } }
      for (const f of S.feind) {
        f.px = f.x; f.py = f.y; f.p += 0.16;
        if (f.warte > 0) { f.warte -= 1; if (f.warte > 18) f.y += clamp(S.y - f.y, -3, 3) * DT; f.y += Math.max(0, S.camV) * 0.8 * DT;
          // Steht sie gerade davor, hält er sich noch zurück: Überfallen wird niemand.
          if (f.warte === 0 && laenge(S.x - f.x, S.y - f.y) < 3 && f.geduld < 90) { f.warte = 1; f.geduld += 1; }
          if (f.warte === 0) S.ereignis.push({ art: "los", sat: f.art === "satellit", y: f.y, s: f.x < 0 ? -1 : 1 }); continue; }
        f.x += f.vx * DT; const soll = clamp((S.y - f.y) * 0.6, -1.2, 1.2); f.vy += (soll - f.vy) * 2 * DT; f.y += (f.art === "rabe" ? f.vy + sinus(f.p * 0.4) * 0.7 : f.vy * 0.3) * DT;
        if (f.art === "rabe") { const b = S.bal.find((q) => laenge(q.x - f.x, q.y - f.y) < q.r + 0.32); if (b) { S.bal.splice(S.bal.indexOf(b), 1); S.ereignis.push({ art: "gepickt", b }); } }
        if (laenge(f.x - S.x, f.y - S.y) < f.r + K.ICH) {
          // Im grossen Flug hinauf (so lange raucht es hinter ihr) fegt sie ihn weg
          if (S.schub && S.vy > K.RAMMT) { f.weg = true; S.punkte += 2; S.mag = K.MAG; S.zahl.feinde += 1; S.ereignis.push({ art: "rammt", f }); continue; }
          ende(S, f.art, f.id); return;
        }
      }
      S.feind = S.feind.filter((f) => !f.weg && f.x > -5.8 && f.x < 5.8 && f.y > S.cam - 3 && f.y < S.cam + K.HOCH + 3);

      // Gewitterwolken: laden sichtbar auf, dann fährt der Blitz senkrecht hinab
      if (ort === ORT.GEWITTER || (runde > 0 && ort === ORT.RABEN)) { S.neuWolke -= DT; if (S.neuWolke <= 0 && S.wolke.length < (ort === ORT.RABEN ? 1 : runde > 1 ? 3 : runde > 0 || S.inGegend > 9 ? 2 : 1)) { S.neuWolke = 1.5 + 1.2 * S.z(); wolkeNeu(S); } }
      for (const w of S.wolke) {
        w.px = w.x; w.py = w.y; const hin = S.cam + w.ziel; w.y += (hin - w.y) * 2.4 * DT + S.camV * DT * 0.5; w.ziel -= 0.28 * DT; w.t += 1; w.x = clamp(w.x + S.wind * 0.05 * DT, -4.2, 4.2);
        if (w.t === 50) S.ereignis.push({ art: "laden", w }); if (w.t === 50 + K.LADEN) { w.schlag = K.SCHLAG; S.ereignis.push({ art: "blitz", w }); }
        if (w.schlag > 0) { w.schlag -= 1; const ab = S.x - w.x; if (w.schlag >= K.SCHLAG - K.TOT && S.y < w.y && (ab < 0 ? -ab : ab) < K.SPALT + 0.12) { ende(S, "blitz", w.id); return; } }
        if (w.t > 50 + K.LADEN + 40) { w.t = 12 + Math.floor(26 * S.z()); w.mal = (w.mal || 0) + 1; }
      }
      S.wolke = S.wolke.filter((w) => w.y > S.cam + 1 && !((w.mal || 0) >= 2 && w.t < 40) && (ort === ORT.GEWITTER || runde > 0 || w.t < 50 + K.LADEN + 30));

      // Heissluftballone: oben landen, ausruhen, das Rohr ist wieder voll – dann sinkt er weg
      if (ort === ORT.POLARLICHT) { S.neuHeiss -= DT; if (S.neuHeiss <= 0 && S.heiss.length < 2) { S.neuHeiss = 2.6 + 1.6 * S.z(); heissNeu(S); } }
      for (const q of S.heiss) {
        q.px = q.x; q.py = q.y; const sitzt = S.sitzt === q.id; if (sitzt) q.last += DT;
        const soll = q.fort ? -5 : sitzt ? (q.last < 0.9 ? 0.4 : -0.6 - 1.7 * (q.last - 0.9)) : S.camV * 0.55; q.v += (soll - q.v) * (sitzt || q.fort ? 3 : 1.2) * DT; q.y += q.v * DT; q.x += q.vx * DT * (q.x * q.vx < 0 && (q.x < -3.4 || q.x > 3.4) ? 4 : 1); if (q.x * q.vx > 0 && (q.x < -3.4 || q.x > 3.4)) q.vx = -q.vx;
        if (sitzt) { S.x = clamp(S.x + q.x - q.px, -K.WAND, K.WAND); S.y = q.y + K.ICH + 0.35; if (q.last > 3.2) { q.fort = true; S.sitzt = 0; S.vy = 2; } }
        else if (!S.sitzt && !q.fort && S.vy < 0) { const ab = S.x - q.x, fuss = S.y - K.ICH - 0.35, vorher = S.py - K.ICH - 0.35; if ((ab < 0 ? -ab : ab) < 1.25 && fuss <= q.y && vorher >= q.py - 0.12) { S.sitzt = q.id; q.last = 0; q.v = -1.4; S.mag = K.MAG; S.vx = 0; S.vy = 0; S.y = q.y + K.ICH + 0.35; S.zahl.landungen += 1; S.ereignis.push({ art: "landung", q }); } }
      }
      S.heiss = S.heiss.filter((q) => q.y > S.cam - 3.6);

      if (S.y < S.cam - 0.7) ende(S, S.mag > 0 ? "unten" : "leer");
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let b = 0; for (const q of S.bal) b = (Math.imul(b, 31) + Math.round((q.x + q.y) * 1000) + q.id) | 0; for (const q of S.feind) b = (Math.imul(b, 31) + Math.round((q.x - q.y) * 1000)) | 0;
      for (const q of S.wolke) b = (Math.imul(b, 31) + Math.round(q.y * 1000) + q.t) | 0; for (const q of S.heiss) b = (Math.imul(b, 31) + Math.round((q.x + q.y) * 1000)) | 0;
      return [S.tick, S.punkte, S.mag, S.gegend, Math.round(S.x * 1e4), Math.round(S.y * 1e4), Math.round(S.vx * 1e4), Math.round(S.vy * 1e4), Math.round(S.cam * 1e4), Math.round(S.wind * 1e4), b];
    }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug in Schritten vom
    // Entschluss bis zum Schuss, pause bis zum nächsten Entschluss, fehler in
    // Radiant, blick: wie weit er Reihen und Gefahren sieht (0 bis 1).
    const GUETE = {
      neuling: { verzug: 31, pause: 14, fehler: 0.34, blick: 0.2 }, geuebt: { verzug: 19, pause: 8, fehler: 0.17, blick: 0.6 },
      koenner: { verzug: 13, pause: 5, fehler: 0.09, blick: 0.9 }, perfekt: { verzug: 2, pause: 3, fehler: 0.01, blick: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), ruhe: 20, plan: null, gesehen: {} }; }
    const alsP = (w) => { const p = Math.round(w / TAU * K.KREIS) % K.KREIS; return p < 0 ? p + K.KREIS : p; };
    const reihe = (S, x, y, dx, dy) => { let n = 0; for (const b of S.bal) if (trifft(x, y, dx, dy, b)) n += b.wert; return n; };
    // Gefahren, die er übersieht, übersieht er ganz: Das entscheidet sich, wenn sie auftauchen.
    const achtet = (P, id) => (P.gesehen[id] ??= P.z() < 0.3 + 0.75 * P.blick ? 1 : 0) > 0;
    // Wie gefährlich ist ein Flug aus (x, y) mit (vx, vy), der in ab Sekunden
    // beginnt? 0: nichts im Weg, sonst mehr, je früher es geschieht.
    function gefahr(S, P, x, y, vx, vy, ab, dauer, ohne) {
      const g = fallkraft(S), H = 1 / 15;
      for (let t = 0; t < dauer; t += H) {
        const wann = ab + t; vy -= g * H; vx += S.wind * H - vx * K.BREMSE * H; x += vx * H; y += vy * H; if (x < -K.WAND || x > K.WAND) { x = x < 0 ? -K.WAND : K.WAND; vx *= -0.72; }
        for (const f of S.feind) { if (f === ohne || !achtet(P, f.id)) continue; const los = f.warte * DT, d = laenge(f.x + f.vx * Math.max(0, wann - los) - x, f.y - y); if (wann > los && d < f.r + K.ICH + 0.55) return 1.5 - t / dauer; }
        for (const w of S.wolke) { const s = (50 + K.LADEN - w.t) * DT - wann, d = x - w.x; if (w.t > 50 && s < 0.12 && s > -K.TOT * DT - 0.1 && y < w.y && (d < 0 ? -d : d) < K.SPALT + 0.3 && achtet(P, w.id + (w.mal || 0) * 0.5)) return 1.5 - t / dauer; }
      }
      return 0;
    }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (P.plan) {
        P.plan.in -= 1; if (P.plan.in > 0) return []; const q = P.plan; P.plan = null; P.ruhe = P.pause; if (S.mag <= 0) return [];
        const o = q.id ? S.bal.find((b) => b.id === q.id) || S.feind.find((f) => f.id === q.id) : null; if (q.id && !o) return [];
        return [{ art: TU.TIPP, p: alsP((o ? winkel(o.y - S.y, o.x - S.x) : q.w) + (P.z() + P.z() + P.z() - 1.5) * P.fehler * 1.3) }];
      }
      if (P.ruhe > 0) { P.ruhe -= 1; return []; } if (S.mag <= 0) return [];
      if (S.sitzt && S.heiss.find((q) => q.id === S.sitzt)?.last < 1.1) return [];
      const t = P.verzug * DT, g = fallkraft(S), y = S.sitzt || !S.los ? S.y : S.y + S.vy * t - g * t * t / 2, x = clamp(S.x + S.vx * t, -4.5, 4.5), hoch = y - S.cam, vy = S.vy - g * t;
      const droht = S.los && gefahr(S, P, S.x, S.y, S.vx, S.vy, 0, t + 0.3 + 0.3 * P.blick) > 0, muss = !S.los || S.sitzt || droht || (hoch < 6.6 && vy < -1.5) || hoch < 3.6; let best = null, wert = -1e9;
      // Ein Heissluftballon unter ihr: fallen lassen und landen
      if (!droht && !S.sitzt && vy < 0 && P.blick > 0.3 && S.heiss.some((q) => !q.fort && q.y < y - 0.6 && q.y > S.cam + 2.6 && Math.abs(q.x - x) < 0.9)) return [];
      const pruefe = (q, dx, dy, v, ohne, n = 0) => {
        const [svx, svy] = stoss(S.vx, vy, dx, dy, n);
        // Hoch hinaus will er auch: Mehrere auf einer Linie stossen stärker.
        if (dy < 0) v += Math.min(1, -dy * 1.3) * K.HUB[n > 4 ? 4 : n] * (0.05 + 0.3 * P.blick);
        if (P.blick > 0.3) v -= 16 * P.blick * gefahr(S, P, x, y, svx, svy, t, 0.45 + 0.5 * P.blick + 0.05 * P.blick * Math.max(0, svy - 9), ohne);
        if (v > wert) { wert = v; best = q; }
      };
      for (const b of S.bal) {
        const by = b.y + b.v * t, lx = b.x - x, ly = by - y, l = laenge(lx, ly); if (l > K.WEIT * 0.95 || l < 0.4 || by < S.cam - 0.2 + (1 - P.blick) * 0.8) continue;
        const dx = lx / l, dy = ly / l, hub = -dy; if (hub < -0.1 && hoch < 9) continue; const n = reihe(S, x, y, dx, dy), gibt = n * (n + 1) / 2; if (!muss && (gibt < 3 + 2 * P.blick || P.z() > P.blick)) continue;
        pruefe({ id: b.id }, dx, dy, gibt * (0.3 + 1.1 * P.blick) + hub * 4.5 - (Math.abs(x - dx * 2.6) > 4.2 ? 1.2 : 0) - l * 0.12 * (2 - P.blick) + P.z() * (1 - P.blick) * 2, null, n);
      }
      // Raben und Satelliten holt man lieber von weitem herunter
      for (const f of S.feind) {
        if (f.warte > 12 + 40 * P.blick || !achtet(P, f.id)) continue; const lx = f.x + f.vx * (f.warte ? 0 : t) - x, ly = f.y - y, l = laenge(lx, ly);
        if (l > K.WEIT * (0.45 + 0.5 * P.blick) || l < 0.3 || lx * f.vx > 0 || (!droht && ly / l > 0.5 && hoch < 7)) continue; pruefe({ id: f.id }, lx / l, ly / l, 7 - ly / l * 4 - l * 0.3, f, 1);
      }
      // Nichts, was sich lohnt, und es wird eng: blind stossen, solange noch etwas im Rohr ist
      if (droht || hoch < 3.4) if (S.mag > 1 || hoch < 1.8 || droht) for (const w of [-PI / 2, -PI / 2 + 0.7, -PI / 2 - 0.7, -0.35, PI + 0.35]) pruefe({ w }, cosinus(w), sinus(w), -5 + 2 * S.mag - 3 * sinus(w), null);
      if (best && (muss || wert > 3)) P.plan = { in: P.verzug, ...best };
      return [];
    }

    return { K, DT, HZ, TU, ORT, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, TAU, neueWelt, neuerLauf, tu, schritt, ende, trifft, reihe, schwere, bonus, bonusBis, fallkraft, ballon, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("rks-stage");
  if (document.body.dataset.page !== "rueckstoss" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("recoil");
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
    ? cloudApi.register({ key: "lernapp.rueckstoss", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    halt: 0, ruck: 0, blitz: 0, neuling: false, f: 0,
    tritt: 0, trittW: 0, trittK: 0, fahrt: 0, farben: [], ortNr: 0,   // der Stoss des Bildes beim Schuss; die Farben des Schweifs; die Gegend im Bild
    schild: null, nach: null, wer: null,   // die Tafel der neuen Gegend; was im Unglück noch kommt; wer schuld war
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
  const luft = {};
  function kulissenAn() {
    kulissenAus(); const k = (id) => { const s = klang()?.kulisse?.(id, { laut: 0 }) || null; if (s) kulissen.push(s); return s; };
    luft.wind = k("rueckstoss.wind"); luft.fest = k("rueckstoss.fest"); luft.regen = k("rueckstoss.regen"); luft.all = k("rueckstoss.all");
  }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Der Fahrtwind folgt dem Tempo; das Fest bleibt unten, Regen und Weltraum haben ihre Gegend.
  function kulissenTakt(S) {
    if (!kulissen.length || !S) return; const i = S.gegend % 6, still = state.endet ? 0.35 : 1, v = Math.min(1, Math.hypot(S.vx, S.vy) / 14);
    luft.wind?.setze?.(clamp(0.25 + v * 0.5 + Math.abs(S.wind) * 0.05, 0, 1)); luft.wind?.laut?.((i === 5 ? 0.05 : 0.18 + v * 0.3 + Math.abs(S.wind) * 0.05) * still);
    luft.fest?.laut?.(S.gegend === 0 ? clamp(1 - S.cam / 22, 0, 1) * 0.5 * still : 0); luft.regen?.laut?.(i === 3 ? 0.5 * still : 0); luft.all?.laut?.(i === 5 ? 0.45 * still : 0);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox: die Mitte; uy: wo die Unterkante
  // des Feldes liegt; cam: ihre Höhe in der Welt. hoch und breit (halb): wie viele
  // Einheiten das ganze Bild zeigt. oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, uy: 0, cam: 0, hoch: 15, breit: 5, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "rks-platz"); feld = shell.el("div", "rks-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "rks-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); const w = Math.round(Math.max(cssW, cssH * 0.95) * dpr); mass = { w, h0: Math.round(w * 4 / 3) }; vormalen();
  }
  // Der Ausschnitt der Welt: Das Feld (10 × 14,5) ist überall ganz zu sehen und
  // sitzt unten auf; daneben und darüber ist nur mehr Himmel.
  function planen() {
    view.s = Math.min(view.cssW / 10.5, (view.cssH - view.oben + 4) / K.HOCH); view.ox = view.cssW / 2; view.uy = view.cssH;
    view.hoch = view.cssH / view.s; view.breit = view.cssW / view.s / 2;
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.uy - (y - view.cam) * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (view.uy - y) / view.s + view.cam];

  // ---------------------------------------------------------------------------
  // Bilder laden: Himmel, Figuren, Wolken und Feuer sind gemalt (README, «Rückstoss»)
  // ---------------------------------------------------------------------------
  const BILDER = "bilder/rueckstoss/", STAND = "?v=1"; // STAND erhöhen, wenn eine Datei unter gleichem Namen neu ist
  const DATEI = new Map(), ROH = {}, GRUNDBILDER = ["dinge", "wolken", "rauch", "blitz"];
  let fein = false, bilderDa = false, fertig = false, fehlt = false, ladeAnteil = 0, ladeEl = null; // bilderDa: entpackt; fertig: und zu sehen
  // Die Dateien selbst bleiben alle da (auf dem Handy zusammen anderthalb Megabyte), entpackt wird erst, was drankommt.
  function datei(name) {
    if (!DATEI.has(name)) DATEI.set(name, fetch(`${BILDER}${name}.webp${STAND}`).then((a) => { if (!a.ok) throw new Error(`${name}: ${a.status}`); return a.blob(); }).catch((f) => { DATEI.delete(name); throw f; }));
    return DATEI.get(name);
  }
  // Bei schlechtem Netz noch dreimal, mit längeren Pausen
  const holeBild = (name, mal = 0) => datei(name).then((b) => createImageBitmap(b)).catch((f) => { if (mal >= 3) throw f; return new Promise((ja) => window.setTimeout(ja, 500 * (mal + 1) ** 2)).then(() => holeBild(name, mal + 1)); });
  // Für grosse Schirme gibt es jedes Bild feiner (-g), nur den Rauch nicht.
  const feinName = (name) => (fein && name !== "rauch" ? `${name}-g` : name);
  const bildFuer = (name) => holeBild(feinName(name), fein ? 2 : 0).catch((f) => { if (!fein) throw f; return holeBild(name); });

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Was oft vorkommt, wird einmal in der Grösse des Schirms
  // ausgeschnitten und dann nur noch aufgelegt (iPhones rastern Canvas 2D auf
  // dem Prozessor).
  // ---------------------------------------------------------------------------
  // Die Gegenden. licht: die Farben der Wolken dazwischen (im Licht, im Schatten), rauch ebenso; dicht: wie deckend sie sind.
  const GEGENDEN = [
    { name: "Dorffest", nachts: "Dorf in den Wolken", licht: ["#ffe9cb", "#c58f88"], rauch: ["#fff1dc", "#c9a196"], dicht: 0.62 },
    { name: "Über den Wolken", nachts: "Wolken bei Nacht", licht: ["#ffb98c", "#8a3b54"], rauch: ["#ffe2c8", "#b06a72"], dicht: 0.72 },
    { name: "Rabenfels", nachts: "Rabenhorst", licht: ["#ecc6d2", "#6d5a88"], rauch: ["#f7e8f2", "#9384a8"], dicht: 0.55 },
    { name: "Gewitter", nachts: "Sturmfront", licht: ["#a6acd2", "#363c62"], rauch: ["#dfe2f4", "#747a9e"], dicht: 0.6 },
    { name: "Polarlicht", nachts: "Letztes Licht", licht: ["#9fcdd4", "#284f63"], rauch: ["#e2f3f2", "#6f98a4"], dicht: 0.5 },
    { name: "Weltraum", nachts: "Tiefer Weltraum", licht: ["#bdb0dc", "#39345f"], rauch: ["#e6e0f6", "#7f78a6"], dicht: 0.18 },
  ];
  const NACHT = { licht: ["#c2c8ea", "#3b4173"], rauch: ["#e4e7f8", "#7b81ac"] }, RUSS = ["#7a7686", "#2c2935"];
  const lichtVon = (n) => (n >= 6 && n % 6 !== 5 ? NACHT : GEGENDEN[n % 6]).licht, rauchVon = (n) => (n >= 6 && n % 6 !== 5 ? NACHT : GEGENDEN[n % 6]).rauch;
  // Die Farben der Ballone: Grundton, Licht, Schatten – für Fetzen, Funken und den Schweif
  const STOFF = [["#ee4438", "#ff9a7c", "#a5202a"], ["#f7a928", "#ffe08a", "#b86b12"], ["#1fc4ab", "#8ff5df", "#0d6f6b"], ["#f3e8dc", "#ffffff", "#c3b3ac"], ["#f26a9d", "#ffb9d3", "#a93a6c"]], SILBER = ["#d5dce9", "#ffffff", "#8f9ab4"];
  const stoffVon = (b) => (b.wert > 1 ? SILBER : STOFF[b.f % 5]);
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Eine feste Streuung fürs Bild: aus einer Zahl eine zwischen 0 und 1
  const streu = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const rund = (q, x, y, r, f) => { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); };
  const kasten = (q, x, y, w, h, r, f) => { q.fillStyle = f; q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
  function linie(q, l, dick, f) { q.strokeStyle = f; q.lineWidth = dick; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); l.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); }
  const verlauf = (v, stufen) => { for (const [k, f] of stufen) v.addColorStop(k, f); return v; };
  const strahlend = (q, r0, r1, stufen, x = 0, y = 0) => { q.fillStyle = verlauf(q.createRadialGradient(x, y, r0, x, y, r1), stufen); q.fillRect(x - r1, y - r1, 2 * r1, 2 * r1); };

  // Ein Stück Bild: { c, w, h (Einheiten), ax, ay (Anker in Anteilen) }. stueck malt es selbst, der Nullpunkt ist die Mitte (y nach unten).
  function stueck(w, h, malen, px = view.s * view.dpr) { const c = leinwand(w * px, h * px), q = c.getContext("2d"); q.scale(px, px); q.translate(w / 2, h / 2); malen(q); return { c, w, h, ax: 0.5, ay: 0.5 }; }
  // Legt ein Stück mit seinem Anker auf (x, y): k mal so gross, um w gedreht, sx und sy gestreckt oder gespiegelt
  function setze(t, x, y, k = 1, w = 0, sx = 1, sy = 1) {
    if (!t) return; const W = t.w * view.s * k, H = t.h * view.s * k; if (!w && sx === 1 && sy === 1) { g.drawImage(t.c, x - W * t.ax, y - H * t.ay, W, H); return; }
    g.save(); g.translate(x, y); if (w) g.rotate(w); g.scale(sx, sy); g.drawImage(t.c, -W * t.ax, -H * t.ay, W, H); g.restore();
  }
  function setzeGenau(t, x, y) { if (!t) return; const d = view.dpr, W = t.c.width / d, H = t.c.height / d; g.drawImage(t.c, Math.round((x - W / 2) * d) / d, Math.round((y - H / 2) * d) / d, W, H); }
  // Licht legt sich dazu, statt zu decken.
  const leuchtend = (malen) => { g.globalCompositeOperation = "lighter"; malen(); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; };
  // Ein graues Stück in zwei Farben: Weiss wird zur ersten, Schwarz zur zweiten.
  const rgb = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
  function faerben(c, [hell, dunkel]) {
    const q = c.getContext("2d"), alt = leinwand(c.width, c.height), a = rgb(hell), b = rgb(dunkel); alt.getContext("2d").drawImage(c, 0, 0); q.setTransform(1, 0, 0, 1, 0, 0);
    for (const [wie, farbe] of [["multiply", `rgb(${a.map((v, i) => Math.max(0, v - b[i]))})`], ["lighter", dunkel]]) { q.globalCompositeOperation = wie; q.fillStyle = farbe; q.fillRect(0, 0, c.width, c.height); }
    q.globalCompositeOperation = "destination-in"; q.drawImage(alt, 0, 0); q.globalCompositeOperation = "source-over"; return c;
  }

  // Das Teilebild (dinge.webp): x, y, Breite, Höhe im kleinen Bild, dann Breite und Höhe in Einheiten und der Anker.
  // Bei der Kanonierin liegt er zwischen den Fäusten, wo das Rohr sitzt, bei den Raben im Leib, beim Heissluftballon oben.
  const ATLAS_B = 860;
  const TEIL = {
    schwebt: [306, 350, 77, 184, 0.963, 2.3, 0.637, 0.515], steigt: [2, 350, 83, 190, 1.038, 2.375, 0.655, 0.498], faellt0: [387, 350, 83, 184, 1.038, 2.3, 0.627, 0.511],
    faellt1: [89, 350, 83, 189, 1.038, 2.362, 0.654, 0.484], stoss: [622, 544, 112, 156, 1.4, 1.95, 0.518, 0.56], sitzt: [552, 350, 79, 178, 0.988, 2.225, 0.626, 0.535],
    schreck: [635, 350, 120, 167, 1.5, 2.087, 0.485, 0.474], russ: [474, 350, 74, 184, 0.925, 2.3, 0.617, 0.511], knochen: [176, 350, 126, 188, 1.575, 2.35, 0.5, 0.505],
    b0: [2, 544, 120, 159, 1.5, 1.988, 0.5, 0.412], b1: [126, 544, 120, 159, 1.5, 1.988, 0.5, 0.412], b2: [250, 544, 120, 159, 1.5, 1.988, 0.5, 0.412],
    b3: [374, 544, 120, 159, 1.5, 1.988, 0.5, 0.412], b4: [498, 544, 120, 158, 1.5, 1.975, 0.5, 0.413], wetter: [698, 2, 160, 212, 2.0, 2.65, 0.5, 0.412],
    rabe0: [518, 707, 168, 132, 2.1, 1.65, 0.521, 0.778], rabe1: [176, 846, 167, 111, 2.087, 1.387, 0.52, 0.737], rabe2: [256, 965, 171, 82, 2.138, 1.025, 0.533, 0.647],
    rabe3: [82, 965, 170, 91, 2.125, 1.137, 0.529, 0.217], rabe4: [2, 846, 170, 115, 2.125, 1.438, 0.529, 0.175], rabe5: [667, 846, 149, 94, 1.863, 1.175, 0.521, 0.41],
    rohr: [431, 965, 133, 57, 1.663, 0.713, 0.5, 0.5], helm: [2, 965, 76, 93, 0.95, 1.163, 0.5, 0.5], satellit: [479, 846, 184, 100, 2.3, 1.25, 0.5, 0.5],
    stein0: [690, 707, 120, 120, 1.5, 1.5, 0.5, 0.5], stein1: [347, 846, 128, 110, 1.6, 1.375, 0.5, 0.5], faust: [568, 965, 24, 28, 0.3, 0.35, 0.5, 0.5],
    heiss0: [2, 2, 228, 344, 3.508, 5.292, 0.5, 0], heiss1: [234, 2, 228, 344, 3.508, 5.292, 0.5, 0], heiss2: [466, 2, 228, 344, 3.508, 5.292, 0.5, 0],
    gewitter0: [2, 707, 254, 135, 3.908, 2.077, 0.5, 0.5], gewitter1: [260, 707, 254, 135, 3.908, 2.077, 0.5, 0.5],
  };
  // Das Mündungsfeuer: 14 Bilder zu je 256 Punkten, vier je Zeile, davon nur, was bemalt ist: x, y, Breite, Höhe
  const FEUER_ORT = [[22, 71, 132, 118], [8, 56, 200, 150], [23, 56, 226, 144], [27, 56, 229, 149], [29, 52, 227, 155], [31, 42, 211, 179], [50, 38, 186, 187], [56, 34, 183, 191], [62, 35, 180, 193], [61, 31, 182, 195], [55, 45, 188, 176], [62, 56, 185, 158], [64, 56, 183, 153], [95, 62, 124, 137]];
  let T = {}, B = {}, FEUER = [];
  const WOLKE = new Map(), RAUCHBILD = new Map();
  function vormalen() {
    const px = view.s * view.dpr; T = {}; FEUER = []; WOLKE.clear(); RAUCHBILD.clear();
    if (ROH.dinge) { const f = ROH.dinge.width / ATLAS_B; for (const [n, [x, y, w, h, bw, bh, ax, ay]] of Object.entries(TEIL)) { const k = Math.min(px, w * f / bw), c = leinwand(bw * k, bh * k), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(ROH.dinge, x * f, y * f, w * f, h * f, 0, 0, c.width, c.height); T[n] = { c, w: bw, h: bh, ax, ay }; } }
    if (ROH.blitz) { const z = ROH.blitz.width / 4, f = z / 256; FEUER_ORT.forEach(([x, y, w, h], i) => { const c = leinwand(w * f, h * f); c.getContext("2d").drawImage(ROH.blitz, i % 4 * z + x * f, Math.floor(i / 4) * z + y * f, w * f, h * f, 0, 0, c.width, c.height); FEUER.push({ c, w: w / 256, h: h / 256, ax: (0.27 * 256 - x) / w, ay: (128 - y) / h }); }); }
    B = {
      licht: stueck(4, 4, (q) => strahlend(q, 0, 2, [[0, "rgba(255,255,255,.6)"], [0.4, "rgba(255,255,255,.22)"], [1, "rgba(255,255,255,0)"]]), px / 2),
      warm: stueck(4, 4, (q) => strahlend(q, 0, 2, [[0, "rgba(255,236,190,1)"], [0.18, "rgba(255,190,96,.62)"], [0.5, "rgba(255,120,50,.2)"], [1, "rgba(255,90,40,0)"]]), px / 2),
      lila: stueck(4, 4, (q) => strahlend(q, 0, 2, [[0, "rgba(236,226,255,.95)"], [0.25, "rgba(178,160,255,.5)"], [0.6, "rgba(120,110,230,.16)"], [1, "rgba(100,90,220,0)"]]), px / 2),
      schein: stueck(3, 3, (q) => strahlend(q, 0.5, 1.5, [[0, "rgba(255,248,205,.95)"], [0.45, "rgba(255,226,140,.45)"], [1, "rgba(255,210,110,0)"]])),
      // Der Strahl: weissglühend in der Mitte, golden am Rand, weit vorn verliert er sich
      lanze: stueck(K.WEIT, 1.6, (q) => { q.fillStyle = verlauf(q.createLinearGradient(0, -0.8, 0, 0.8), [[0, "rgba(255,110,40,0)"], [0.22, "rgba(255,120,44,.12)"], [0.36, "rgba(255,170,70,.45)"], [0.45, "rgba(255,232,160,.9)"], [0.5, "rgba(255,255,248,1)"], [0.55, "rgba(255,232,160,.9)"], [0.64, "rgba(255,170,70,.45)"], [0.78, "rgba(255,120,44,.12)"], [1, "rgba(255,110,40,0)"]]); q.fillRect(-K.WEIT / 2, -0.8, K.WEIT, 1.6); q.globalCompositeOperation = "destination-in"; q.fillStyle = verlauf(q.createLinearGradient(-K.WEIT / 2, 0, K.WEIT / 2, 0), [[0, "rgba(0,0,0,0)"], [0.05, "rgba(0,0,0,1)"], [0.5, "rgba(0,0,0,.85)"], [1, "rgba(0,0,0,0)"]]); q.fillRect(-K.WEIT / 2, -0.8, K.WEIT, 1.6); }),
      // Ein Fahrtstrich, oben und unten auslaufend
      strich: stueck(0.09, 1, (q) => { q.fillStyle = verlauf(q.createLinearGradient(0, -0.5, 0, 0.5), [[0, "rgba(255,244,226,0)"], [0.7, "rgba(255,244,226,.7)"], [1, "rgba(255,244,226,0)"]]); q.beginPath(); q.ellipse(0, 0, 0.045, 0.5, 0, 0, TAU); q.fill(); }),
      // Eine Kugel im Vorrat, die letzte glüht rot, daneben die leere Fassung
      kugel: stueck(1.1, 1.1, (q) => { strahlend(q, 0.1, 0.55, [[0, "rgba(255,200,90,.85)"], [0.45, "rgba(255,170,60,.3)"], [1, "rgba(255,150,40,0)"]]); q.fillStyle = verlauf(q.createRadialGradient(-0.07, -0.09, 0.01, 0, 0, 0.21), [[0, "#fffdf0"], [0.3, "#ffe9a0"], [0.72, "#ffb93a"], [1, "#d97a14"]]); q.beginPath(); q.arc(0, 0, 0.205, 0, TAU); q.fill(); }),
      kugelRot: stueck(1.1, 1.1, (q) => { strahlend(q, 0.1, 0.55, [[0, "rgba(255,110,60,1)"], [0.5, "rgba(255,80,40,.42)"], [1, "rgba(255,60,30,0)"]]); q.fillStyle = verlauf(q.createRadialGradient(-0.07, -0.09, 0.01, 0, 0, 0.21), [[0, "#fff3e2"], [0.35, "#ffb07a"], [0.75, "#ff6a35"], [1, "#c5301a"]]); q.beginPath(); q.arc(0, 0, 0.205, 0, TAU); q.fill(); }),
      loch: stueck(0.7, 0.7, (q) => { rund(q, 0, 0, 0.27, "rgba(22,14,40,.62)"); q.strokeStyle = "rgba(255,244,222,.8)"; q.lineWidth = 0.045; q.beginPath(); q.arc(0, 0, 0.245, 0, TAU); q.stroke(); }),
      lochRot: stueck(1, 1, (q) => { strahlend(q, 0.2, 0.5, [[0, "rgba(255,70,50,.6)"], [1, "rgba(255,50,40,0)"]]); q.strokeStyle = "#ff6a52"; q.lineWidth = 0.06; q.beginPath(); q.arc(0, 0, 0.245, 0, TAU); q.stroke(); }),
      stern: stueck(1, 1, (q) => { strahlend(q, 0, 0.22, [[0, "#fff"], [0.4, "rgba(210,225,255,.5)"], [1, "rgba(180,205,255,0)"]]); for (const [a, b] of [[0.5, 0.022], [0.022, 0.42]]) { q.save(); q.scale(a, b); q.fillStyle = verlauf(q.createRadialGradient(0, 0, 0, 0, 0, 1), [[0, "rgba(255,255,255,.95)"], [1, "rgba(200,220,255,0)"]]); q.beginPath(); q.arc(0, 0, 1, 0, TAU); q.fill(); q.restore(); } }),
      laterne: stueck(1.1, 1.1, (q) => { strahlend(q, 0, 0.55, [[0, "rgba(255,190,96,.6)"], [0.5, "rgba(255,140,60,.2)"], [1, "rgba(255,120,40,0)"]]); q.fillStyle = verlauf(q.createLinearGradient(0, -0.17, 0, 0.15), [[0, "#e8843c"], [0.6, "#ffc766"], [1, "#fff0bd"]]); q.beginPath(); q.moveTo(-0.075, 0.15); q.quadraticCurveTo(-0.15, 0, -0.1, -0.14); q.quadraticCurveTo(0, -0.21, 0.1, -0.14); q.quadraticCurveTo(0.15, 0, 0.075, 0.15); q.fill(); }),
      ladung: stueck(5.6, 4.6, (q) => strahlend(q, 0.1, 2.2, [[0, "rgba(255,250,220,1)"], [0.3, "rgba(214,196,255,.75)"], [0.65, "rgba(150,140,255,.22)"], [1, "rgba(130,120,255,0)"]], 0, 0.1), px / 2),
      // Der helle Schacht um den Blitz: so breit, wie er trifft
      schacht: stueck(4 * K.SPALT, 1, (q) => { q.fillStyle = verlauf(q.createLinearGradient(-2 * K.SPALT, 0, 2 * K.SPALT, 0), [[0, "rgba(150,140,255,0)"], [0.25, "rgba(176,164,255,.35)"], [0.5, "rgba(236,230,255,.8)"], [0.75, "rgba(176,164,255,.35)"], [1, "rgba(150,140,255,0)"]]); q.fillRect(-2 * K.SPALT, -0.5, 4 * K.SPALT, 1); }),
      // Die Flamme des grossen Flugs, die Spitze zeigt nach unten
      flamme: stueck(1.6, 4, (q) => { for (const [b, h, f] of [[0.62, 3.9, "rgba(255,92,34,.5)"], [0.4, 2.9, "rgba(255,150,50,.6)"], [0.2, 1.7, "rgba(255,226,150,.8)"]]) { q.fillStyle = verlauf(q.createLinearGradient(0, -2, 0, -2 + h), [[0, f], [0.35, f], [1, "rgba(255,130,50,0)"]]); q.beginPath(); q.moveTo(0, -2); q.bezierCurveTo(b * 1.5, -1.8, b, -2 + h * 0.5, 0, -2 + h); q.bezierCurveTo(-b, -2 + h * 0.5, -b * 1.5, -1.8, 0, -2); q.fill(); } }),
    };
    
  }
  // Eine gemalte Wolke im Licht der n-ten Gegend: v von 0 bis 7. Jede hat ihre Grösse, jede zweite ist gespiegelt –
  // so wird sie Punkt für Punkt aufgelegt (setzeGenau), das geht ein Mehrfaches schneller als vergrössert.
  const WOLKENMASS = [0.9, 1.1, 1, 1.25, 0.66, 1.2, 0.92, 1.36];
  function wolke(n, v) {
    const farbe = lichtVon(n), key = `${farbe[0]}${v}`; if (WOLKE.has(key)) return WOLKE.get(key); if (!ROH.wolken) return null;
    const zw = ROH.wolken.width / 2, zh = ROH.wolken.height / 4, px = view.s * view.dpr * WOLKENMASS[v], c = leinwand(6 * px, 2.6 * px), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; if (v % 2) { q.translate(c.width, 0); q.scale(-1, 1); } q.drawImage(ROH.wolken, v % 2 * zw, ((v >> 1) + 0.175) * zh, zw, zh * 0.65, 0, 0, c.width, c.height);
    const w = { c: faerben(c, farbe), w: 6 * WOLKENMASS[v], h: 2.6 * WOLKENMASS[v], ax: 0.5, ay: 0.5 }; WOLKE.set(key, w); return w;
  }
  // Gemalter Rauch in einer Farbe, neun Ballen
  function rauchBild(farbe, v) {
    let l = RAUCHBILD.get(farbe); if (!l) { if (!ROH.rauch) return null; l = []; const z = ROH.rauch.width / 3; for (let i = 0; i < 9; i += 1) { const c = leinwand(112, 112); c.getContext("2d").drawImage(ROH.rauch, (i % 3 + 0.115) * z, (Math.floor(i / 3) + 0.115) * z, z * 0.77, z * 0.77, 0, 0, 112, 112); l.push({ c: faerben(c, farbe), w: 1.92, h: 1.92, ax: 0.5, ay: 0.5 }); } RAUCHBILD.set(farbe, l); }
    return l[v % 9];
  }

  // ---------------------------------------------------------------------------
  // Der Himmel: ein einziges Gemälde aus Kacheln, die nahtlos übereinander
  // stehen – Dorf am Abend, brennende Wolken, Felsnadeln, Gewitter, Polarlicht,
  // Weltraum, das schwebende Dorf. Danach geht es bei Nacht von vorn weiter.
  // ---------------------------------------------------------------------------
  // Je Kachel vier Farben von oben nach unten: So sieht sie aus, bis ihr Bild da ist.
  const HIMMELSFARBEN = [["#65303e", "#d29d91", "#a08173", "#252416"], ["#604f62", "#703656", "#ba544b", "#683341"], ["#393c58", "#927b9a", "#8e6a70", "#5e4e61"], ["#4f6d82", "#515d7c", "#666986", "#3a3d58"], ["#525a67", "#334e60", "#3c6b7e", "#58778a"], ["#54514b", "#37374c", "#665969", "#505c70"], ["#321b37", "#343957", "#757c92", "#646158"]];
  const NACHTFARBE = "rgb(128,143,230)";
  // m.w: Breite und Höhe einer Kachel in Bildpunkten der Leinwand; die unterste (mit dem Dorf) ist ein Drittel höher.
  // Eine Gegend weit steigen heisst eine Kachel weit: Der Himmel zieht langsamer vorbei als die Ballone.
  const HIMMEL = new Map(); let mass = { w: 1, h0: 1 };
  const bildNr = (n) => (n < 1 ? 0 : (n - 1) % 6 + 1), nachtBild = (n) => n > 6 && bildNr(n) < 5;
  const kachelVon = (n) => (n < 1 ? 0 : mass.h0 + (n - 1) * mass.w), kachelNr = (p) => (p < mass.h0 ? 0 : 1 + Math.floor((p - mass.h0) / mass.w));
  function himmelHolen(n) {
    const alt = HIMMEL.get(n); if (alt && alt.m === mass) return alt;
    const k = { m: mass, b: null, c: alt?.c || null, ganz: alt?.ganz, v: null }; HIMMEL.set(n, k);
    k.v = bildFuer(`himmel-${bildNr(n)}`).then((b) => { if (HIMMEL.get(n) !== k) b.close?.(); else k.b = b; }, () => { window.setTimeout(() => { if (HIMMEL.get(n) === k && !k.c) HIMMEL.delete(n); }, 4000); }); return k;
  }
  const himmelWeg = (n) => { const k = HIMMEL.get(n); k.b?.close?.(); k.c?.close?.(); if (k.c && !k.c.close) k.c.width = k.c.height = 1; HIMMEL.delete(n); };
  // Auf dem Handy wird die Kachel einmal auf die Bildpunkte der Leinwand gebracht und dann nur noch kopiert. Ist die
  // Leinwand feiner als das Bild (grosse Schirme mit Grafikkarte), bleibt es, wie es ist.
  function himmelBauen(k, n) {
    const b = k.b, W = mass.w, ganz = W > b.width * 1.2, nacht = nachtBild(n); k.b = null; if (k.c) { k.c.close?.(); k.c = null; } k.ganz = ganz; if (ganz && !nacht) { k.c = b; return; }
    const c = leinwand(ganz ? b.width : canvas.width, ganz ? b.height : n < 1 ? mass.h0 : W), q = c.getContext("2d", { alpha: false }), f = b.width / W; q.imageSmoothingQuality = "high";
    if (ganz) q.drawImage(b, 0, 0); else q.drawImage(b, (W - canvas.width) / 2 * f, 0, canvas.width * f, b.height, 0, 0, c.width, c.height);
    if (nacht) { q.globalCompositeOperation = "multiply"; q.fillStyle = bildNr(n) === 4 ? verlauf(q.createLinearGradient(0, 0, 0, c.height), [[0, "#fff"], [1, NACHTFARBE]]) : NACHTFARBE; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = "source-over"; }
    b.close?.(); k.c = c;
  }
  function maleHimmel() {
    const H = canvas.height, W = mass.w, P = Math.max(0, view.cam) / K.GEGEND * W, von = kachelNr(P), bis = kachelNr(P + H); let bauen = 1; g.setTransform(1, 0, 0, 1, 0, 0);
    for (let n = von; n <= bis; n += 1) {
      const k = bilderDa || DATEI.size ? himmelHolen(n) : null, h = n < 1 ? mass.h0 : W, y1 = H - (kachelVon(n) - P), y = k?.ganz ? y1 - h : Math.round(y1) - h; if (k?.b) { himmelBauen(k, n); bauen = 0; }
      if (k?.c) { if (k.ganz) g.drawImage(k.c, (canvas.width - W) / 2, y - 0.5, W, h + 1); else g.drawImage(k.c, 0, y, canvas.width, h); }
      else { g.fillStyle = verlauf(g.createLinearGradient(0, y, 0, y + h), HIMMELSFARBEN[bildNr(n)].map((f, i) => [i / 3, f])); g.fillRect(0, y, canvas.width, h + 1); if (nachtBild(n)) { g.globalAlpha = 0.45; g.fillStyle = "#0b0c34"; g.fillRect(0, y, canvas.width, h + 1); g.globalAlpha = 1; } }
    }
    // Die nächste Kachel kommt früh, damit sie fertig ist, wenn der grösste Schuss sie hinaufträgt. Vor dem Start bleibt die unterste da.
    if (DATEI.size) { himmelHolen(bis + 1); if (state.phase === "bereit") himmelHolen(0); for (const [n, k] of HIMMEL) if ((n < von || n > bis + 1) && !(n < 1 && state.phase === "bereit")) himmelWeg(n); else if (k.b && bauen) { bauen = 0; himmelBauen(k, n); } }
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    // Wo man ist: Gegend nr, und t, wie weit die nächste schon hereinspielt
    const p = Math.max(0, (view.cam + 5.5) / K.GEGEND), nr = Math.floor(p), t = weich((p - nr - 0.86) / 0.14); if (p - nr > 0.5) vorrat(nr + 1);
    return { nr, t, i: (t > 0.5 ? nr + 1 : nr) % 6, n: t > 0.5 ? nr + 1 : nr, P: P / view.dpr, mix: t <= 0 ? [[nr, 1]] : t >= 1 ? [[nr + 1, 1]] : [[nr, 1 - t], [nr + 1, t]] };
  }
  // Die Wolken der nächsten Gegend werden vorher gefärbt, in jedem Bild höchstens eine.
  function vorrat(n) { if (WOLKE.size > 26) { const da = [lichtVon(n - 1), lichtVon(n)]; for (const k of WOLKE.keys()) if (!da.some((f) => k.startsWith(f[0]))) WOLKE.delete(k); } for (let v = 0; v < 8; v += 1) if (!WOLKE.has(`${lichtVon(n)[0]}${v}`)) { wolke(n, v); return; } rauchBild(rauchVon(n), 0); }
  // Wartet, bis alles da ist, was das Bild jetzt zeigt (für Aufnahmen und Prüfungen).
  async function warteBilder() { for (let i = 0; i < 80 && !bilderDa; i += 1) await new Promise((ja) => window.setTimeout(ja, 100)); zeichnen(); await Promise.all([...HIMMEL.values()].map((k) => k.v)); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt, y nach oben)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 300; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  // o.eckig: ein Fetzen, o.strich: ein Funke mit Schweif, sonst rund
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.art = o.eckig ? 1 : o.strich ? 2 : 0; p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t + (o.vx || 0), Math.sin(w) * t + (o.vy || 0), (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), Array.isArray(farbe) ? farbe[i % farbe.length] : farbe, o.eckig ? { ...o, w: Math.random() * 6, wd: zufallig(-14, 14) } : o); } }
  // Rauch: gemalte Ballen, die aufquellen, sich drehen und vergehen
  const RAUCH = []; for (let i = 0; i < 64; i += 1) RAUCH.push({ leben: 0 }); let rauchZ = 0;
  function rauch(x, y, n, tempo, o = {}) {
    if (state.stumm) return; const m = ruhig() ? Math.ceil(n * 0.5) : n, farbe = o.farbe || rauchVon(state.ortNr || 0);
    for (let i = 0; i < m; i += 1) { const p = RAUCH[rauchZ], w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); rauchZ = (rauchZ + 1) % RAUCH.length; p.x = x; p.y = y; p.vx = Math.cos(w) * t + (o.vx || 0); p.vy = Math.sin(w) * t + (o.vy || 0); p.max = p.leben = (o.leben || 0.75) * zufallig(0.6, 1.25); p.r = (o.r || 0.3) * zufallig(0.7, 1.3); p.wuchs = o.wuchs ?? 1.35; p.a = o.a ?? 0.75; p.f = farbe; p.v = Math.floor(Math.random() * 9); p.w = Math.random() * TAU; p.wd = zufallig(-1.6, 1.6); }
  }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x: clamp(x, -4.2, 4.2), y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (const p of RAUCH) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - 3.2 * dt); p.vx *= b; p.vy = p.vy * b + 0.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4); state.tritt = Math.max(0, state.tritt - dt * 5);
  }
  function maleRauch() {
    for (const p of RAUCH) if (p.leben > 0) { const [x, y] = zuBild(p.x, p.y), k = p.leben / p.max, r = p.r * (1 + p.wuchs * (1 - k * k)); if (y < -r * view.s * 2 || y > view.cssH + r * view.s * 2) continue; const a = Math.min(1, k * 1.5, (1 - k) * 12 + 0.3) * p.a; if (a < 0.03) continue; g.globalAlpha = a; setze(rauchBild(p.f, p.v), x, y, r, p.w); }
    g.globalAlpha = 1;
  }
  function maleTeile() {
    let striche = false;
    for (const p of TEILE) if (p.leben > 0) {
      if (p.art === 2) { striche = true; continue; } const [x, y] = zuBild(p.x, p.y), k = p.leben / p.max, r = Math.max(0.5, p.r * view.s * Math.min(1, k * 1.6)); if (y < -20 || y > view.cssH + 20) continue; g.globalAlpha = Math.min(1, k * 2); g.fillStyle = p.f;
      if (p.art) { const c = Math.cos(p.w) * r * 1.25, s = Math.sin(p.w) * r * 1.25, h = 0.9 * Math.cos(p.w * 1.7), b = h * 0.35 + 0.5; g.beginPath(); g.moveTo(x - c, y - s); g.quadraticCurveTo(x + s * h, y - c * h, x + c, y + s); g.quadraticCurveTo(x - s * b, y + c * b, x - c, y - s); g.fill(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    if (striche) leuchtend(() => { g.lineCap = "round"; for (const p of TEILE) if (p.leben > 0 && p.art === 2) { const [x, y] = zuBild(p.x, p.y), k = p.leben / p.max; if (y < -40 || y > view.cssH + 40) continue; g.globalAlpha = Math.min(1, k * 1.8); g.strokeStyle = p.f; g.lineWidth = Math.max(0.8, p.r * view.s * (0.4 + 0.6 * k)); g.beginPath(); g.moveTo(x, y); g.lineTo(x - p.vx * 0.045 * view.s, y + p.vy * 0.045 * view.s); g.stroke(); } });
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function schreibe(text, x, y, gr, farbe, rand = "rgba(24,14,34,.7)") { g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = Math.max(2, gr * 0.17); g.strokeStyle = rand; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); }
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y + weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); schreibe(q.text, x, Math.max(view.oben + 14, y), Math.max(15, q.gr * view.s) * k, q.farbe); }
    // Eine neue Gegend stellt sich vor
    const b = state.schild; if (b && state.zeit - b.t < 2.2) { const t = state.zeit - b.t, gr = clamp(view.s * 0.78, 19, 34); g.globalAlpha = Math.min(1, t * 6, (2.2 - t) * 3); schreibe(b.text, view.ox, view.oben + (view.quer ? 14 : 66) + gr - (1 - weich(t * 5)) * 12, gr, "#fff"); const k = weich((t - 0.14) * 6); if (k > 0) schreibe(`+${b.gibt}`, view.ox, view.oben + (view.quer ? 14 : 66) + gr * 2.3, gr * 1.25 * k * (1 + 0.35 * Math.sin(Math.min(1, (t - 0.14) * 3.4) * Math.PI)), "#ffe27a"); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Zwischen Himmel und Ballonen: Wolken, Lichter, Ränder
  // ---------------------------------------------------------------------------
  // Dinge in einer Ebene: par sagt, wie viel sie von der Bewegung mitmachen, zelle,
  // auf wie viele Einheiten Höhe eines kommt, treib, wie schnell sie von selbst steigen.
  function ebene(par, zelle, saat, spalten, fn, treib = 0) {
    const c = view.cam * par - state.zeit * treib, von = Math.floor(c / zelle) - 1, bis = Math.ceil((c + view.hoch) / zelle) + 1, n = Math.max(1, Math.round(view.breit / 5 * spalten));
    for (let r = von; r <= bis; r += 1) for (let i = 0; i < n; i += 1) { const h = r * 31.7 + i * 7.3 + saat, x = ((i + streu(h)) / n * 2 - 1) * (view.breit + 1.5), yw = (r + streu(h + 1.9)) * zelle; fn(view.ox + x * view.s, view.uy - (yw - c) * view.s, streu(h + 3.7), streu(h + 5.1), yw); }
  }
  function maleZwischen(H) {
    // Wolken auf halbem Weg zu den Ballonen; über dem Dorf beginnen sie erst weiter oben.
    ebene(0.68, 7.4, 3, 1, (x, y, u, v, yw) => { if (yw < 15) return; for (const [n, a] of H.mix) { g.globalAlpha = a * GEGENDEN[n % 6].dicht; setzeGenau(wolke(n, Math.floor(u * 4)), x + Math.sin(state.zeit * 0.05 + v * 9) * 1.6 * view.s, y); } });
    g.globalAlpha = 1; const nacht = (i) => H.mix.reduce((s, [n, a]) => s + a * (n % 6 === 3 ? 0 : n >= 6 || n % 6 === 5 ? 1 : i[n % 6]), 0), sterne = nacht([0, 0, 0.12, 0, 0.75, 1]), z = state.zeit;
    // Sterne blitzen auf, ab und zu fällt einer
    if (sterne > 0.05) leuchtend(() => {
      for (let i = 0; i < 26; i += 1) { const u = streu(i * 2.3), k = Math.sin(z * (0.5 + u) + i * 2.4); if (k < 0.2) continue; const h = view.cssH * 1.2, x = streu(i + 70) * view.cssW, y = ((streu(i + 140) * h + H.P) % h) - 0.1 * h; g.globalAlpha = sterne * k * k * k * (0.55 + 0.45 * u); setze(B.stern, x, y, 0.35 + 0.6 * u * u); }
      const nr = Math.floor(z / 4.6), t = z - nr * 4.6; if (t < 0.7 && streu(nr + 9) > 0.35 && !ruhig()) { const k = t / 0.7, r = streu(nr + 3) < 0.5 ? -1 : 1, x = view.ox + (streu(nr + 5) - 0.5 - r * 0.25) * view.cssW + r * k * 9 * view.s, y = view.cssH * (0.08 + 0.35 * streu(nr + 7)) + k * 4 * view.s, l = 3.4 * view.s * Math.sin(k * Math.PI), v = g.createLinearGradient(x, y, x - r * l, y - l * 0.44); g.globalAlpha = sterne * Math.sin(k * Math.PI); verlauf(v, [[0, "#fff"], [0.2, "rgba(190,215,255,.7)"], [1, "rgba(150,190,255,0)"]]); linie(g, [[x, y], [x - r * l, y - l * 0.44]], Math.max(1.2, 0.06 * view.s), v); setze(B.stern, x, y, 0.5); }
    });
    // Himmelslaternen steigen vom Fest auf, beim Dorf in den Wolken wieder
    const fest = H.mix.reduce((s, [n, a]) => s + (n % 6 === 0 ? a : 0), 0); if (fest > 0.05) ebene(0.5, 5, 61, 1.1, (x, y, u, v, yw) => { if (H.nr === 0 && yw + view.cam * 0.5 < 1) return; g.globalAlpha = fest * 0.9; setze(B.laterne, x + Math.sin(z * 0.6 + u * 9) * 0.3 * view.s, y, 0.5 + 0.45 * v, Math.sin(z * 0.9 + v * 9) * 0.1); }, 0.32);
    // Wetterleuchten weit hinten
    const sturm = H.mix.reduce((s, [n, a]) => s + (n % 6 === 3 ? a : 0), 0); if (sturm > 0.05 && !ruhig()) { const nr = Math.floor(z / 1.7), t = z - nr * 1.7 - 0.6 * streu(nr); if (t > 0 && t < 0.42) leuchtend(() => { g.globalAlpha = sturm * 0.7 * (1 - t / 0.42) * (0.55 + 0.45 * Math.sin(t * 70)); setze(B.lila, view.ox + (streu(nr + 2) - 0.5) * view.cssW, view.cssH * (0.1 + 0.8 * streu(nr + 4)), 2.2 + 1.6 * streu(nr + 6), 0, 1.5, 1); }); }
    g.globalAlpha = 1;
  }
  // Die Ränder des Spielfelds: Wolkenbänke, im Weltraum Gesteinsbrocken, beim Fest zwei Maste mit einer Lichterkette
  function maleWaende(H) {
    // Neben dem Feld wird es dunkler: So sieht man auf breiten Schirmen, wo es aufhört.
    if (view.breit > 6.2) for (const s of [-1, 1]) { const b = view.breit - 5.02, x0 = view.ox + s * 5.02 * view.s, x1 = view.ox + s * view.breit * view.s, l = [[0, 0.07], [0.25, 0.15], [0.9, 0.22], [2.2, 0.31], [5, 0.42]].filter(([e]) => e < b); g.fillStyle = verlauf(g.createLinearGradient(x0, 0, x1, 0), [...l.map(([e, d]) => [e / b, `rgba(18,8,30,${d})`]), [1, `rgba(18,8,30,${l[l.length - 1][1]})`]]); g.fillRect(Math.min(x0, x1), -20, Math.abs(x1 - x0) + 20, view.cssH + 40); }
    const h = 3.9; for (const s of [-1, 1]) for (let r = Math.floor(view.cam / h) - 1; r <= Math.ceil((view.cam + view.hoch) / h) + 1; r += 1) {
      const y0 = r * h; if (y0 < 18) continue; const u = streu(r * 1.7 + s * 40), v = 4 + Math.floor(u * 4), gr = WOLKENMASS[v], y = zuBild(0, y0 + 2.4 * streu(r * 5.3 + s * 7))[1], x = view.ox + s * (4.75 + 2.35 * gr + 0.9 * streu(r * 2.9 + s * 11)) * view.s; if (y < -3 * view.s || y > view.cssH + 3 * view.s) continue;
      for (const [n, a] of H.mix) { g.globalAlpha = a; if (n % 6 !== 5) setzeGenau(wolke(n, v), x, y); else if (r % 2) setze(u < 0.5 ? T.stein0 : T.stein1, x - s * (0.7 + 1.1 * u) * view.s, y, 0.45 + 0.75 * u, state.zeit * (u - 0.5) * 0.5 + r); }
    }
    g.globalAlpha = 1; if (view.cam > 17) return; const px = view.s, [, b] = zuBild(0, -2);
    for (const s of [-1, 1]) { const [x, y] = zuBild(s * 5.02, 13.4); linie(g, [[x, y], [x, b]], 0.2 * px, "#2c1a1c"); linie(g, [[x - 0.02 * px, y], [x - 0.02 * px, b]], 0.11 * px, "#6b4334"); linie(g, [[x - 0.045 * px, y], [x - 0.045 * px, b]], 0.03 * px, "#b57a52"); rund(g, x, y - 0.12 * px, 0.17 * px, "#c98a2c"); rund(g, x - 0.04 * px, y - 0.16 * px, 0.08 * px, "#ffe39a"); }
    const l = []; for (const [hoch, tief, n] of [[13.1, 1.35, 15], [12.7, 2.05, 13]]) { const [xl, y] = zuBild(-5.02, hoch), [xr] = zuBild(5.02, 0); g.strokeStyle = "rgba(40,22,26,.75)"; g.lineWidth = Math.max(1, 0.035 * px); g.beginPath(); g.moveTo(xl, y); g.quadraticCurveTo(view.ox, y + tief * 2 * px, xr, y); g.stroke(); for (let i = 1; i < n; i += 1) { const t = i / n; l.push([lerp(xl, xr, t), y + (tief * 4 * t * (1 - t) + 0.12) * px, i]); } }
    leuchtend(() => { for (const [x, y, i] of l) { g.globalAlpha = 0.62 + 0.18 * Math.sin(state.zeit * 2.2 + i * 1.7); setze(B.warm, x, y, 0.27); } }); for (const [x, y] of l) rund(g, x, y, 0.085 * px, "#fff3cf");
  }

  // Auf breiten Schirmen läuft an beiden Rändern eine Lichterkette von den Masten des Dorffests
  // hinauf bis zu den Sternen: Dort prallt sie ab, und die Kette schwingt. Auf dem Handy ist der
  // Rand der Bildschirmrand, da braucht es sie nicht.
  const SEIL = { "-1": null, 1: null }, LAMPEN = 1.55;
  function seilBei(s, yw) {
    const z = state.zeit, q = SEIL[s]; let x = ruhig() ? 0 : 0.045 * Math.sin(yw * 0.55 + z * 0.9 + s) + 0.02 * (lauf()?.wind || 0) * Math.sin(yw * 0.8 + z * 2.1);
    if (q && !ruhig()) { const t = z - q.t, d = (yw - q.y) / (1.3 + 2.2 * t); if (t >= 0 && t < 1.4) x += s * q.v * Math.exp(-d * d - 3.4 * t) * Math.sin(t * 17 + 0.5); } return s * 5.02 + x;
  }
  function maleRand() {
    if (view.breit < 5.3) return; const px = view.s, unten = Math.max(13.3, view.cam - 1), oben = view.cam + view.hoch + 1; if (oben < unten) return;
    for (const s of [-1, 1]) {
      const l = []; for (let y = unten; y < oben + 0.4; y += 0.4) l.push(zuBild(seilBei(s, y), y));
      linie(g, l, Math.max(2, 0.085 * px), "rgba(34,18,26,.8)"); linie(g, l, Math.max(1, 0.036 * px), "#c08a5c");
      const q = SEIL[s], t = q ? state.zeit - q.t : 9, lampen = []; for (let i = Math.ceil((unten + 0.3) / LAMPEN); i * LAMPEN < oben; i += 1) { const y = i * LAMPEN, [x, b] = zuBild(seilBei(s, y), y); lampen.push([x, b, 0.5 + 0.1 * Math.sin(state.zeit * 2.2 + i * 1.7) + (t < 0.8 ? (1 - t / 0.8) * 0.5 * Math.exp(-((y - q.y) ** 2) / 5) : 0)]); }
      leuchtend(() => { for (const [x, y, h] of lampen) { g.globalAlpha = Math.min(1, h); setze(B.warm, x, y, 0.2 + 0.2 * h); } }); g.globalAlpha = 1; for (const [x, y] of lampen) rund(g, x, y, 0.1 * px, "#fff0c4");
    }
  }

  // ---------------------------------------------------------------------------
  // Die Dinge in der Luft
  // ---------------------------------------------------------------------------
  // Stehen von ihr aus mehrere Ballone hintereinander, leuchten sie auf: jetzt!
  let reihenN = 0;
  function reihenLicht(S, dt) {
    let am = 0; for (const b of S.bal) b._n = 0; if (S.mag > 0 && !S.aus) for (const b of S.bal) { const lx = b.x - S.x, ly = b.y - S.y, l = kern.laenge(lx, ly); if (l > K.WEIT || l < 0.2 || b.y < S.cam - 0.3) continue; const im = S.bal.filter((q) => q.y > S.cam - 0.6 && kern.trifft(S.x, S.y, lx / l, ly / l, q)), n = im.length; if (n > 1) for (const q of im) q._n = Math.max(q._n, n); am = Math.max(am, n); }
    for (const b of S.bal) b._l = lerp(b._l || 0, b._n > 1 ? Math.min(1, 0.4 + 0.2 * (b._n - 1)) : 0, Math.min(1, dt * 16)); reihenN = am;
  }
  function maleBallone(S, f) {
    const schraeg = clamp(S.wind * 0.05, -0.3, 0.3);
    for (const b of S.bal) {
      const [x, y] = zuBild(lerp(b.px, b.x, f), lerp(b.py, b.y, f)); if (y > view.cssH + 60 || y < -60) continue; const r = b.r * view.s, w = Math.sin(b.p) * 0.07 + schraeg;
      if (b._l > 0.03) { g.globalAlpha = b._l; setze(B.schein, x, y, b.r * (1.5 + 0.12 * Math.sin(state.zeit * 11 + b.id))); g.globalAlpha = 1; }
      const uy = y + r * 1.5, zx = Math.sin(b.p * 1.3) * r * 0.25 - S.wind * 0.05 * r; g.strokeStyle = b.wert > 1 ? "rgba(214,224,244,.85)" : "rgba(255,240,222,.6)"; g.lineWidth = Math.max(1, 0.028 * view.s); g.beginPath(); g.moveTo(x - Math.sin(w) * r * 1.4, uy); g.quadraticCurveTo(x + zx, uy + r * 0.5, x - zx * 1.4, uy + r); g.stroke();
      if (b.wert > 1) { const kx = x - zx * 1.4, ky = uy + r * 0.95; kasten(g, kx - r * 0.2, ky, r * 0.4, r * 0.34, r * 0.06, "#8a95ad"); kasten(g, kx - r * 0.2, ky, r * 0.3, r * 0.3, r * 0.06, "#e8ecf6"); kasten(g, kx - r * 0.2, ky + r * 0.14, r * 0.4, r * 0.08, 0, "#e4483d"); }
      setze(b.wert > 1 ? T.wetter : T[`b${b.f % 5}`], x, y, b.r / (b.wert > 1 ? 1 : 0.75) * (1 + 0.05 * (b._l || 0)), w);
    }
  }
  // Ein Rabe. Solange er wartet, schaut er aus der Wolkenbank am Rand.
  const SCHLAG = [0, 1, 2, 3, 4, 3, 2, 1];
  function maleRabe(f, x, y, helm) {
    const r = view.s, s = f.vx > 0 ? 1 : -1, wart = f.warte > 0, schau = wart ? weich((56 - f.warte) / 12) : 1, zurueck = wart && f.warte < 16 ? 0.22 : 0, nr = Math.floor(f.p * 1.15 / TAU * 8), i = SCHLAG[((nr % 8) + 8) % 8];
    g.save(); g.translate(x + (wart ? s * ((schau - 1) * 1.1 + 0.3 - zurueck) * r : 0), y + (wart ? 0 : Math.sin(f.p * 1.15) * 0.06 * r)); g.scale(s, 1); if (!wart) g.rotate(clamp(-f.vy * 0.12, -0.3, 0.3)); else g.rotate(Math.sin(state.zeit * 7) * 0.05);
    setze(T[wart ? "rabe5" : `rabe${i}`], 0, 0); if (helm) setze(T.helm, 0.56 * r, -0.36 * r, 0.55, -0.12, -1, 1); g.restore();
  }
  function maleSatellit(f, x, y, dreh = 0) {
    const an = f.warte > 0 ? Math.sin(state.zeit * 18) > 0 : Math.sin(state.zeit * 7) > 0, w = Math.sin(f.p * 0.12) * 0.35 + dreh, k = f.r / 0.6; setze(T.satellit, x, y, k, w);
    if (an) { const ax = 0.24 * k * view.s, ay = -0.58 * k * view.s; leuchtend(() => { g.globalAlpha = 0.9; setze(B.kugelRot, x + ax * Math.cos(w) - ay * Math.sin(w), y + ax * Math.sin(w) + ay * Math.cos(w), 0.8); }); }
  }
  function maleHeiss(S, f) {
    for (const q of S.heiss) { const [x, y] = zuBild(lerp(q.px, q.x, f), lerp(q.py, q.y, f)), druck = S.sitzt === q.id ? 0.05 * Math.max(0, 1 - q.last * 2.5) + 0.02 : 0, matt = q.fort ? 0.08 * Math.sin(state.zeit * 26) : 0; setze(T[`heiss${q.f % 3}`], x, y, 1, 0, 1 + druck + matt, 1 - druck * 1.4 - Math.abs(matt)); leuchtend(() => { g.globalAlpha = 0.4 + 0.12 * Math.sin(state.zeit * 13 + q.id); setze(B.warm, x, y + 3.9 * view.s, 0.7); }); }
  }
  // Gewitterwolken: erst dunkel, dann leuchtet es darin immer schneller, kleine Funken tasten hinab, dann schlägt es ein
  function maleWolken(S, f) {
    for (const w of S.wolke) {
      const [x, y] = zuBild(lerp(w.px, w.x, f), lerp(w.py, w.y, f)), t = w.t + f - 50, k = clamp(t / K.LADEN, 0, 1), da = Math.min(weich(w.t / 34), (w.mal || 0) >= 1 ? 1 - clamp((w.t - 128) / 26, 0, 1) : 1), zitter = t > 0 && t < K.LADEN ? Math.sin(state.zeit * 60) * k * 0.05 * view.s : 0;
      g.globalAlpha = da; setze(T[`gewitter${w.id % 2}`], x + zitter, y - 0.25 * view.s, (0.6 + 0.4 * da) * 1.1);
      if (t <= 0 && Math.sin(state.zeit * 3.1 + w.id) > 0.93) leuchtend(() => { g.globalAlpha = da * 0.35; setze(B.ladung, x + 0.5 * view.s, y - 0.2 * view.s, 0.7); });
      if (t > 0 && t < K.LADEN + K.SCHLAG) {
        const fl = 0.55 + 0.45 * Math.sin(k * k * 46), a = clamp(k * 1.1, 0, 1) * (w.schlag > 0 ? 1 : fl) * 0.95 * (state.endet ? clamp(1.2 - (state.zeit - state.endet), 0, 1) : 1); leuchtend(() => { g.globalAlpha = a; setze(B.ladung, x, y - 0.2 * view.s); });
        if (t < K.LADEN) { const l = (0.5 + 4.5 * k * k) * view.s, n = 2 + Math.round(3 * k); for (let i = 0; i < n; i += 1) { g.globalAlpha = 0.35 + 0.55 * k; zacken(x + (i / (n - 1) - 0.5) * 1.05 * view.s, y + 0.55 * view.s, y + 0.55 * view.s + l * (0.6 + 0.4 * streu(i + Math.floor(state.zeit * 14))), 0.028, "#e6dcff", 0.12); } }
      }
      g.globalAlpha = 1;
    }
  }
  function zackenLinie(x, von, bis, weit) { const n = Math.max(3, Math.round((bis - von) / (0.55 * view.s))), l = [[x, von]], z = Math.floor(state.zeit * 26); for (let i = 1; i <= n; i += 1) l.push([x + (streu(i * 3.1 + z + x) - 0.5) * 2 * weit * view.s, lerp(von, bis, i / n)]); return l; }
  const zacken = (x, von, bis, dick, farbe, weit) => linie(g, zackenLinie(x, von, bis, weit), Math.max(1, dick * view.s), farbe);
  function maleBlitze(S) {
    for (const w of S.wolke) if (w.schlag > 0) {
      const [x, y] = zuBild(w.x, w.y), hell = w.schlag / K.SCHLAG * (state.endet ? clamp(1.1 - (state.zeit - state.endet) * 1.5, 0, 1) : 1); if (hell <= 0) continue; const l = zackenLinie(x, y + 0.4 * view.s, view.cssH + 10, 0.28), a = Math.min(1, hell * 1.6);
      leuchtend(() => {
        g.globalAlpha = 0.6 * hell; const b = B.schacht; g.drawImage(b.c, x - b.w * view.s / 2, y, b.w * view.s, view.cssH - y + 10); g.globalAlpha = a;
        linie(g, l, 0.62 * view.s, "rgba(110,90,255,.3)"); linie(g, l, 0.34 * view.s, "rgba(170,150,255,.55)"); linie(g, l, 0.15 * view.s, "#fff");
        for (let i = 2; i < l.length - 1; i += 3) { const s = i % 2 ? 1 : -1, z = [l[i], [l[i][0] + s * 0.45 * view.s, l[i][1] + 0.45 * view.s], [l[i][0] + s * 0.6 * view.s, l[i][1] + 1.05 * view.s], [l[i][0] + s * 1.05 * view.s, l[i][1] + 1.5 * view.s]]; linie(g, z, 0.14 * view.s, "rgba(150,130,255,.4)"); linie(g, z, 0.045 * view.s, "#f0eaff"); }
        for (const yy of [0.3, 0.75]) setze(B.lila, x, lerp(y, view.cssH, yy), 1.1);
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Der Schuss: Lanze aus Licht, gemaltes Mündungsfeuer, Druckwellen, Rauch –
  // und nach einer guten Reihe ein Schweif in den Farben der Ballone
  // ---------------------------------------------------------------------------
  const STRAHL = [], WELLEN = [], LICHTER = [], SPUR = [];
  // Eine Druckwelle: innen weich, aussen eine helle Kante. Gemalt wird nur das Band, nicht die leere Mitte.
  function ring(x, y, r, a, platt = 1, w = 0) {
    const R = r * view.s, b = R * 0.3, v = verlauf(g.createRadialGradient(0, 0, R - b, 0, 0, R), [[0, "rgba(255,226,170,0)"], [0.42, "rgba(255,226,170,.12)"], [0.68, "rgba(255,232,190,.46)"], [0.8, "rgba(255,255,246,.95)"], [0.88, "rgba(255,214,150,.36)"], [1, "rgba(255,190,110,0)"]]); g.save(); g.translate(x, y); if (w) g.rotate(w); g.scale(platt, 1); g.globalAlpha = a; g.strokeStyle = v; g.lineWidth = b; g.beginPath(); g.arc(0, 0, R - b / 2, 0, TAU); g.stroke(); g.restore();
  }
  // Eine Druckwelle: r0 bis r1 Einheiten weit; platt: quer zum Schuss gestaucht, wie ein Ring im Raum
  const welle = (x, y, r1, lang, o = {}) => { if (!state.stumm) WELLEN.push({ x, y, r1, lang, t: -(o.spaeter || 0), w: o.w || 0, platt: o.platt || 1, a: o.a ?? 1 }); };
  function maleFeuer(dt) {
    for (let i = STRAHL.length - 1; i >= 0; i -= 1) {
      const q = STRAHL[i]; q.t += dt; if (q.t > q.lang) { STRAHL.splice(i, 1); continue; } const [x, y] = zuBild(q.x + q.dx * 1.2, q.y + q.dy * 1.2), k = q.t / q.lang, kl = 1 - q.t / (0.15 + 0.035 * q.hub), gr = 4 + 0.85 * q.hub, nr = Math.min(13, Math.floor(k * 14));
      leuchtend(() => {
        // Alles ringsum wird kurz hell
        if (q.t < 0.11) { g.globalAlpha = (1 - q.t / 0.11) * (ruhig() ? 0.25 : 0.75); setze(B.warm, x, y, 1.4 + 0.22 * q.hub); }
        if (kl > 0) { g.globalAlpha = Math.min(1, kl * 1.5); setze(B.lanze, x + q.dx * K.WEIT / 2 * view.s, y - q.dy * K.WEIT / 2 * view.s, 1, -q.w, 1, (0.35 + 0.65 * kl) * (0.62 + 0.24 * q.hub)); }
      });
      g.globalAlpha = 1; setze(FEUER[nr], x, y, gr, -q.w, 1, q.s); if (nr < 6) leuchtend(() => { g.globalAlpha = 0.65 * (1 - nr / 6); setze(FEUER[nr], x, y, gr, -q.w, 1, q.s); });
    }
    if (WELLEN.length) leuchtend(() => {
      for (let i = WELLEN.length - 1; i >= 0; i -= 1) { const q = WELLEN[i]; q.t += dt; if (q.t > q.lang) { WELLEN.splice(i, 1); continue; } if (q.t < 0) continue; const k = q.t / q.lang, [x, y] = zuBild(q.x, q.y); ring(x, y, q.r1 * (0.12 + 0.88 * (1 - (1 - k) ** 3)), (1 - k) * (1 - k) * q.a, q.platt, -q.w); }
    });
  }
  // Was sie getroffen hat, fliegt ihr als Licht zu: Das Rohr ist wieder voll.
  function maleLichter(S, x, y, dt) {
    if (!LICHTER.length) return; leuchtend(() => {
      for (let i = LICHTER.length - 1; i >= 0; i -= 1) {
        const q = LICHTER[i]; q.t += dt; if (q.t > q.lang) { LICHTER.splice(i, 1); fig.auf[q.i] = 1; continue; } if (q.t < 0) continue; const [ax, ay] = zuBild(q.x, q.y), [zx, zy] = kugelOrt(x, y, q.i), ort = (t) => { const k = clamp(t / q.lang, 0, 1), u = weich(k); return [lerp(ax, zx, u) + Math.sin(k * Math.PI) * q.bogen * view.s, lerp(ay, zy, u)]; };
        const a = ort(q.t - 0.075), m = ort(q.t - 0.035), b = ort(q.t), v = g.createLinearGradient(a[0], a[1], b[0] + 0.01, b[1]); verlauf(v, [[0, "rgba(255,190,90,0)"], [1, q.f]]); g.globalAlpha = 0.85; linie(g, [a, m, b], 0.1 * view.s, v); g.globalAlpha = 1; setze(B.kugel, b[0], b[1], 0.72);
      }
    });
  }
  // Der Schweif: Bänder in den Farben der getroffenen Ballone, umeinander gedreht, vorn eine Flamme
  const SPUR_S = 0.8;
  function spurTakt(S) {
    const [x, y] = [lerp(S.px, S.x, state.f), lerp(S.py, S.y, state.f)], z = state.zeit; if (SPUR.length && (SPUR[SPUR.length - 1].t > z || Math.abs(SPUR[SPUR.length - 1].y - y) > 4)) SPUR.length = 0;
    if (S.schub && S.vy > K.RAMMT && !S.aus && SPUR.length && z - SPUR[SPUR.length - 1].t > 0.12) SPUR.length = 0; // nach einer Wende beginnt er neu, sonst knickt er
    if (S.schub && S.vy > K.RAMMT && !S.aus && !(SPUR.length && SPUR[SPUR.length - 1].t === z)) SPUR.push({ x, y, t: z }); while (SPUR.length && (z - SPUR[0].t > SPUR_S || SPUR.length > 90)) SPUR.shift();
  }
  function maleSpur(S, x, y) {
    const n = SPUR.length; if (n < 3) return; const z = state.zeit, F = state.farben.length ? state.farben : [STOFF[1]], jung = clamp(1 - (z - SPUR[n - 1].t) * 5, 0, 1), P = SPUR.map((p) => zuBild(p.x, p.y));
    // Band j, von der Mitte aus halb so breit wie d: erst deckend in seiner Farbe, dann ein heller Kern darauf
    const band = (j, d0, farbe, a) => {
      const L = [], R = [], ph = j / F.length * TAU; for (let i = 0; i < n; i += 1) { const alter = (z - SPUR[i].t) / SPUR_S, p = P[Math.max(0, i - 1)], q = P[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, aus = j < 0 ? 0 : Math.sin(SPUR[i].y * 1.15 + ph - z * 5) * 0.48 * Math.min(1, alter * 3.2) * weich(i / 6) * view.s, d = d0 * (1 - alter) * weich(i / Math.max(6, n * 0.7)) * Math.min(1, (n - i) / 4 + 0.25) * view.s; L.push([P[i][0] + nx * (aus + d), P[i][1] + ny * (aus + d)]); R.push([P[i][0] + nx * (aus - d), P[i][1] + ny * (aus - d)]); }
      g.globalAlpha = a; g.fillStyle = farbe; g.beginPath(); L.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); for (let i = n - 1; i >= 0; i -= 1) g.lineTo(R[i][0], R[i][1]); g.fill();
    };
    leuchtend(() => band(-1, 0.46, "#ff9a48", 0.34)); for (let j = 0; j < F.length; j += 1) { band(j, 0.19, F[j][0], 0.9); band(j, 0.07, F[j][1], 0.95); }
    leuchtend(() => {
      if (jung > 0 && S.schub && !S.aus) { const v = Math.hypot(S.vx, S.vy), k = clamp(v / 20, 0.35, 1.1) * jung, w = Math.atan2(S.vx, S.vy), fl = 0.92 + 0.08 * Math.sin(z * 60); const fl0 = [{ ...B.flamme, ay: 0.06 }, x, y + 0.5 * view.s, 0.75 * k * fl + 0.25, w, 0.75 + 0.3 * k, 1.2]; g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.9 * jung; setze(...fl0); g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.5 * jung; setze(...fl0); g.globalAlpha = 0.5 * jung; setze(B.warm, x, y + 0.3 * view.s, 0.8 * k); }
    });
  }

  // ---------------------------------------------------------------------------
  // Die Kanonierin
  // ---------------------------------------------------------------------------
  // w: wohin das Rohr zeigt (Bildwinkel); stoss: wie weit es noch zurückgefahren ist; duck: gestaucht nach dem
  // Schuss; leer: das Rohr klickt nur; seite: wohin sie schaut; auf und ab: Kugeln, die eben kamen oder gingen.
  const fig = { w: Math.PI / 2, ziel: Math.PI / 2, stoss: 0, duck: 0, duckW: 0, leer: 0, neig: 0, seite: 1, sitz: 0, haltung: "schwebt", seit: 0, da: [true, true, true], auf: [0, 0, 0], ab: [0, 0, 0], schal: [] };
  function figTakt(S, dt) {
    if (maus.da && state.phase === "spiel" && !state.autopilot && !state.endet) { const [x, y] = zuBild(S.x, S.y); if (Math.hypot(maus.x - x, maus.y - y) > 14) fig.ziel = Math.atan2(maus.y - y, maus.x - x); }
    fig.w += kern.dreh(fig.ziel, fig.w) * Math.min(1, dt * 26); fig.stoss = Math.max(0, fig.stoss - dt * 4.6); fig.duck = Math.max(0, fig.duck - dt * 4.2); fig.leer = Math.max(0, fig.leer - dt); fig.neig = lerp(fig.neig, S.sitzt || !S.los ? 0 : clamp(S.vx * 0.045, -0.4, 0.4), Math.min(1, dt * 9)); fig.sitz = lerp(fig.sitz, S.sitzt ? 1 : 0, Math.min(1, dt * 14));
    const c = Math.cos(fig.w); if (c > 0.2) fig.seite = 1; else if (c < -0.2) fig.seite = -1;
    // Die Haltung wechselt nicht öfter als alle paar Bilder, sonst flackert sie.
    const soll = S.sitzt ? "sitzt" : fig.stoss > 0.3 ? "stoss" : S.vy > 3.2 && S.los ? "steigt" : S.los && (S.vy < -4.2 || (!S.mag && S.vy < -1)) ? "faellt" : "schwebt"; if (soll !== fig.haltung && (state.zeit - fig.seit > 0.1 || state.zeit < fig.seit || soll === "stoss" || soll === "sitzt")) { fig.haltung = soll; fig.seit = state.zeit; }
    for (let i = 0; i < K.MAG; i += 1) { const da = i < S.mag; if (da !== fig.da[i]) { fig[da ? "auf" : "ab"][i] = 1; fig.da[i] = da; } fig.auf[i] = Math.max(0, fig.auf[i] - dt * 3.4); fig.ab[i] = Math.max(0, fig.ab[i] - dt * 3.4); }
    // Der Schal: eine Kette von Punkten, die der ersten nachläuft
    const L = fig.schal, ax = lerp(S.px, S.x, state.f || 0) - 0.08 * fig.seite, ay = lerp(S.py, S.y, state.f || 0) + 0.4 - 0.3 * fig.sitz; if (L.length !== 6 || Math.hypot(L[0].x - ax, L[0].y - ay) > 3) { L.length = 0; for (let i = 0; i < 6; i += 1) L.push({ x: ax - i * 0.05, y: ay - i * 0.14, vx: 0, vy: 0 }); }
    L[0].x = ax; L[0].y = ay; const luft = S.wind * 0.9 + (S.sitzt || !S.los ? Math.sin(state.zeit * 2) * 0.6 : 0) - fig.seite * 0.8; for (let i = 1; i < 6; i += 1) { const p = L[i], v = L[i - 1]; p.vx += (luft + Math.sin(state.zeit * 9 - i) * 1.4 - p.vx * 3) * dt * 2.4; p.vy += (-5.5 - p.vy * 2.4) * dt; p.x += p.vx * dt; p.y += p.vy * dt; const dx = p.x - v.x, dy = p.y - v.y, l = Math.hypot(dx, dy) || 1e-3; if (l > 0.19) { const nx = v.x + dx / l * 0.19, ny = v.y + dy / l * 0.19; p.vx += (nx - p.x) / Math.max(dt, 0.008) * 0.25; p.vy += (ny - p.y) / Math.max(dt, 0.008) * 0.25; p.x = nx; p.y = ny; } }
  }
  function maleSchal() {
    const L = fig.schal; if (L.length < 3) return; const P = L.map((p) => zuBild(p.x, p.y)), n = P.length, rand = (d) => { const l = [], r = []; for (let i = 0; i < n; i += 1) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, k = (0.075 + 0.055 * i / n) * view.s + d; l.push([P[i][0] - dy / q * k, P[i][1] + dx / q * k]); r.push([P[i][0] + dy / q * k, P[i][1] - dx / q * k]); } return [l, r]; };
    const band = (d, f, von = 0, bis = 1) => { const [l, r] = rand(d); g.fillStyle = f; g.beginPath(); l.forEach((p, i) => { const x = lerp(p[0], r[i][0], von), y = lerp(p[1], r[i][1], von); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); for (let i = n - 1; i >= 0; i -= 1) g.lineTo(lerp(l[i][0], r[i][0], bis), lerp(l[i][1], r[i][1], bis)); g.fill(); };
    band(0.03 * view.s, "#0b3a40"); band(0, "#1c948c"); band(0, "#5fd8c6", 0.12, 0.38); band(0, "#f4ead6", 0.62, 0.76);
  }
  // Der Rückstoss, der Flug, der Fall: Jede Haltung ist gemalt, das Rohr dreht sich dazwischen in ihren Fäusten.
  // o: { haltung, dreh, ohneRohr }
  function maleFigur(S, x, y, o = {}) {
    const s = view.s, w = fig.w, h = o.haltung || fig.haltung, name = h === "faellt" ? `faellt${Math.floor(state.zeit * 6.5) % 2}` : h, z = state.zeit, seite = fig.seite;
    // Beim Schuss wirft es sie nach hinten. Zeigt das Rohr nach unten, hält sie es neben sich, sonst verdeckte es sie.
    const wurf = h === "stoss" ? -0.3 * seite * weich(fig.stoss * 1.4) : 0, neben = o.ohneRohr ? 0 : -0.2 * seite * Math.max(0, Math.sin(w)); g.save(); g.translate(x, y + 0.3 * fig.sitz * s); g.rotate(fig.neig + wurf + (o.dreh || 0) + (h === "schwebt" ? Math.sin(z * 2.1) * 0.035 : 0));
    if (fig.duck > 0) { const k = Math.sin(fig.duck * fig.duck * Math.PI) * 0.19; g.rotate(fig.duckW); g.scale(1 - k, 1 + k * 0.8); g.rotate(-fig.duckW); }
    setze(T[name], neben * s, 0, 1, 0, seite, 1);
    if (!o.ohneRohr) {
      g.save(); g.rotate(w - fig.neig - wurf - (o.dreh ? 0 : 0)); const zurueck = -0.42 * weich(fig.stoss) + (fig.leer > 0 ? Math.sin(fig.leer * 60) * 0.03 : 0); setze(T.rohr, (0.48 + zurueck) * s, 0, 0.93, 0, 1, Math.cos(w) < 0 ? -1 : 1);
      // Das Rohr glüht nach
      if (fig.stoss > 0) leuchtend(() => { g.globalAlpha = fig.stoss * 0.9; setze(B.warm, (1.24 + zurueck) * s, 0, 0.42); }); g.restore();
      for (const [fx, fy] of [[-0.19, 0.03], [0.3, 0.01]]) setze(T.faust, (seite * fx + neben) * s, fy * s, 1, 0, seite, 1);
    }
    g.restore();
  }
  // Drei Kugeln über ihr: So viele Schüsse hat sie noch. Leere Fassungen bleiben stehen, die letzte Kugel glüht rot.
  const kugelMass = () => Math.max(1, 34 / view.s);
  function kugelOrt(x, y, i) { x = clamp(x, view.ox - (view.breit - 1.05) * view.s, view.ox + (view.breit - 1.05) * view.s); const k = kugelMass(), R = 1.62 * view.s + (k - 1) * 0.3 * view.s, w = (i - 1) * 0.66 * k * view.s / R; return [x + Math.sin(w) * R, y - Math.cos(w) * R + 0.3 * fig.sitz * view.s]; }
  function maleVorrat(S, x, y) {
    const k = kugelMass(), z = state.zeit, leer = S.mag === 0; for (let i = 0; i < K.MAG; i += 1) {
      let [bx, by] = kugelOrt(x, y, i); if (leer && fig.leer > 0) bx += Math.sin(fig.leer * 55) * 0.09 * view.s; setze(B.loch, bx, by, k);
      if (leer) { g.globalAlpha = 0.55 + 0.45 * Math.sin(z * 13); setze(B.lochRot, bx, by, k * (fig.leer > 0 ? 1.2 : 1)); g.globalAlpha = 1; }
      if (i < S.mag) { const a = fig.auf[i], gr = k * (1 + 0.75 * Math.sin(a * Math.PI) * a); setze(B.kugel, bx, by, gr); if (S.mag === 1) { g.globalAlpha = 0.5 + 0.5 * Math.sin(z * 11); setze(B.kugelRot, bx, by, gr * 1.06); g.globalAlpha = 1; } }
      if (fig.ab[i] > 0) leuchtend(() => { const t = 1 - fig.ab[i]; g.globalAlpha = fig.ab[i]; ring(bx, by, k * (0.28 + 0.45 * t), fig.ab[i]); });
    }
  }

  // ---------------------------------------------------------------------------
  // Das Ende, je Grund: Nur das Unglück läuft noch, die Welt steht.
  // ---------------------------------------------------------------------------
  function maleEnde(S, t) {
    const [x, y] = zuBild(S.x, S.y), s = view.s, boden = view.cssH;
    if (S.grund === "unten" || S.grund === "leer") {
      // Unter dem Bildrand ist sie aufgeschlagen: Es rumst, dann kommt der Helm noch einmal hoch.
      const bx = clamp(x, view.ox - 4.2 * s, view.ox + 4.2 * s), k = t - 0.32; if (k < 0) return;
      if (S.grund === "leer") {
        const hoch = weich(k / 0.22) * 1.5 * s, fahne = weich((k - 0.35) / 0.25), rx = bx, ry = boden + 0.8 * s - hoch; setze(T.rohr, rx, ry, 1.1, -Math.PI / 2 + 0.12);
        if (fahne > 0) { const fx = rx + 0.13 * s, fy = ry - 1 * s, l = bx > view.ox ? -1 : 1, spitze = fy - 1.35 * s * fahne, wehen = (u) => Math.sin(t * 7 - u * 4) * 0.07 * s * u; linie(g, [[fx, fy], [fx + 0.06 * s, spitze]], 0.07 * s, "#7a4f38"); g.fillStyle = "#fff6e4"; g.beginPath(); g.moveTo(fx, spitze); for (let u = 0; u <= 1.001; u += 0.2) g.lineTo(fx + l * u * 1.75 * s * fahne, spitze + wehen(u)); for (let u = 1; u >= -0.001; u -= 0.2) g.lineTo(fx + l * u * 1.75 * s * fahne, spitze + 0.76 * s + wehen(u)); g.fill(); g.save(); g.translate(fx + l * 0.87 * s * fahne, spitze + 0.4 * s + wehen(0.5)); g.scale(fahne, 1); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#c8322b"; g.font = `800 ${Math.round(0.52 * s)}px ${schriftArt()}`; g.fillText("LEER", 0, 0); g.restore(); }
      }
      const hx = clamp(bx + (S.grund === "leer" ? -1.3 : 0.3) * s * Math.min(1, k) * (bx > view.ox ? -1 : 1), view.ox - 4.7 * s, view.ox + 4.7 * s), hy = boden + 0.4 * s - (7.6 * k - 5.2 * k * k) * s; if (hy < boden + s) setze(T.helm, hx, hy, 1.05, k * 7);
      return;
    }
    if (S.grund === "blitz") {
      const an = t < 0.62, faellt = Math.max(0, t - 1.35), fy = y + 18 * faellt * faellt * s;
      if (an) { leuchtend(() => { g.globalAlpha = 0.8 * (1 - t); setze(B.lila, x, y, 1.6); }); if (Math.floor(t * 16) % 2 === 0) setze(T.knochen, x, y, 1.04, 0, fig.seite, 1); else maleFigur(S, x, y, { haltung: "faellt", ohneRohr: true }); return; }
      maleFigur(S, x, fy, { haltung: "russ", dreh: faellt * 0.7 }); if (Math.random() < 0.4) rauch(S.x + zufallig(-0.2, 0.2), S.y + 1 - 18 * faellt * faellt, 1, 0.5, { farbe: RUSS, vy: 1, r: 0.22 }); return;
    }
    if (S.grund === "rabe") { const v = 2.2 * t - 11 * t * t; maleFigur(S, x + S.vx * 0.12 * t * s, y - v * s, { haltung: t > 0.12 ? "schreck" : "faellt", dreh: t * 4.5 }); return; }
    if (S.grund === "satellit") { const q = S.feind.find((f) => f.id === state.wer) || S.feind[0]; if (!q) return; const d = t * 1.1, qx = view.ox + (q.x + q.vx * 0.55 * d) * s, qy = view.uy - (q.y - view.cam + 0.25 * d) * s, w = t * t * 1.6; maleSatellit(q, qx, qy, w); g.save(); g.translate(qx, qy); g.rotate(w); maleFigur(S, 0, -0.75 * s, { haltung: "schreck", ohneRohr: true }); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  let bildZeit = 0;
  function zeichnen() {
    if (!g || !view.cssW || !B.licht) return; const S = lauf(); if (!S) return; const dt = clamp(state.zeit - bildZeit, 0, 0.05); bildZeit = state.zeit;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); state.f = f; view.cam = lerp(S.pcam, S.cam, f);
    const H = maleHimmel(); state.ortNr = H.n; maleZwischen(H);
    // Ein Schuss stösst auch das Bild ein wenig an, die Welt rückt dem Strahl nach.
    const wackel = state.ruck * state.ruck * 9, tritt = weich(state.tritt) * state.trittK * view.s, d = view.dpr; g.setTransform(d, 0, 0, d, (Math.sin(state.zeit * 71) * wackel + Math.cos(state.trittW) * tritt) * d, (Math.cos(state.zeit * 57) * wackel + Math.sin(state.trittW) * tritt) * d); g.textAlign = "center";
    reihenLicht(S, dt); maleWelt(S, f, H, dt); g.setTransform(d, 0, 0, d, 0, 0); maleZahlen();
  }
  const feindBild = (q, f) => { const [x, y] = zuBild(lerp(q.px, q.x, f), lerp(q.py, q.y, f)); if (q.art === "satellit") maleSatellit(q, x, y); else maleRabe(q, x, y, state.endet && lauf().grund === "rabe" && q.id === state.wer && state.zeit - state.endet > 0.12); };
  function maleWelt(S, f, H, dt) {
    const t = state.endet ? state.zeit - state.endet : 0, [x, y] = zuBild(lerp(S.px, S.x, f), lerp(S.py, S.y, f)); maleHeiss(S, f); for (const q of S.feind) if (q.warte > 0) feindBild(q, f); maleWaende(H); maleRand(); if (S.wolke.length) maleBlitze(S);
    if (!S.los && !state.demo && state.phase === "spiel") maleFingerzeig(S);
    maleBallone(S, f); for (const q of S.feind) if (!q.warte && !(t && S.grund === "satellit" && q.id === state.wer)) feindBild(q, f);
    schubSpur(S, dt); maleSpur(S, x, y); maleRauch(); maleFeuer(dt);
    if (t) maleEnde(S, t); else { leuchtend(() => { g.globalAlpha = 0.3; setze(B.licht, x, y, 0.7); }); maleSchal(); maleFigur(S, x, y); maleVorrat(S, x, y); maleLichter(S, x, y, dt); }
    maleTeile(); maleFahrt(S, H); maleWolken(S, f); maleWetter(S, H, dt); if (state.blitz > 0) { g.globalAlpha = state.blitz * (ruhig() ? 0.12 : 0.4); g.fillStyle = "#efeaff"; g.fillRect(-20, -20, view.cssW + 40, view.cssH + 40); g.globalAlpha = 1; }
  }
  // Im grossen Flug: Rauch und Funken hinter ihr her
  let spurZ = 0;
  function schubSpur(S, dt) {
    spurTakt(S); if (!S.schub || S.vy <= K.RAMMT || S.aus) return; spurZ += dt * (ruhig() ? 10 : 30);
    while (spurZ >= 1) { spurZ -= 1; const k = clamp(S.vy / 20, 0.3, 1), F = state.farben[Math.floor(Math.random() * state.farben.length)] || STOFF[1]; if (Math.random() < 0.4) rauch(S.x + zufallig(-0.16, 0.16), S.y - 0.9, 1, 0.35, { vy: -1.5, r: 0.17 + 0.16 * k, leben: 0.75, a: 0.5 }); teil(S.x + zufallig(-0.25, 0.25), S.y - 0.7, zufallig(-1.8, 1.8), -zufallig(2, 9), zufallig(0.25, 0.6), 0.055, F[Math.random() < 0.6 ? 0 : 1], { strich: true, fall: 5 }); }
  }
  // … und der Himmel zieht in langen Strichen und Wolkenfetzen vorbei.
  function maleFahrt(S, H) {
    const k = clamp((S.vy - 9) / 10, 0, 1) * (S.schub && !S.aus ? 1 : 0); state.fahrt = lerp(state.fahrt || 0, k, 0.16); const a = state.fahrt; if (a < 0.04) return;
    if (!ruhig()) ebene(1.7, 9, 77, 1.2, (x, y, u, v) => { if (Math.abs(x - view.ox) < 2.4 * view.s) return; g.globalAlpha = a * 0.4; setze(wolke(H.n, Math.floor(u * 8)), x, y, 1 + 0.5 * v, 0, u < 0.5 ? -1 : 1, 1.25); });
    leuchtend(() => { g.globalAlpha = 0.5 * a;
      for (let i = 0; i < 16; i += 1) { const u = streu(i * 3.1), l = (1.2 + 2.4 * a) * (0.6 + 0.7 * streu(i + 60)) * view.s, x = view.ox + (u * 2 - 1) * Math.min(view.breit, 7) * view.s, h = view.cssH + 5 * view.s, y = ((streu(i + 200) * h + view.cam * view.s * (1.1 + 0.5 * streu(i + 90))) % h + h) % h - 3 * view.s; if (Math.abs(x - zuBild(S.x, 0)[0]) < 0.8 * view.s) continue; setze(B.strich, x, y, l / view.s, 0, 0.7 / (l / view.s), 1); } });
  }
  // Wind als lange Striche, Regen im Gewitter
  const STRICHE = Array.from({ length: 14 }, (_, i) => ({ x: streu(i) * 2 - 1, y: streu(i + 40), v: 0.7 + 0.6 * streu(i + 80), l: 0.6 + streu(i + 120) }));
  function maleWetter(S, H, dt) {
    const stark = Math.min(1, Math.abs(S.wind) / 4); if (stark > 0.08) { g.strokeStyle = "#fff3e6"; g.lineCap = "round"; g.lineWidth = Math.max(1, 0.045 * view.s); g.globalAlpha = 0.5 * stark; g.beginPath(); for (const p of STRICHE) { p.x += S.wind * p.v * 1.6 * dt / view.breit; if (p.x > 1.3) { p.x = -1.3; p.y = Math.random(); } if (p.x < -1.3) { p.x = 1.3; p.y = Math.random(); } const x = view.ox + p.x * view.breit * view.s, y = ((p.y * view.cssH + view.cam * view.s * 0.8) % view.cssH + view.cssH) % view.cssH, l = p.l * 1.8 * view.s * Math.sign(S.wind); g.moveTo(x - l, y); g.quadraticCurveTo(x - l * 0.4, y - 0.14 * view.s, x, y); } g.stroke(); g.globalAlpha = 1; }
    if (H.i === 3) { const n = Math.round(view.cssW * view.cssH / 9000), k = S.wind * 0.03 + 0.05; g.strokeStyle = "rgba(190,205,255,.4)"; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < n; i += 1) { const u = streu(i * 1.7), l = (10 + 12 * streu(i + 9)) * (view.s / 38), y = (streu(i + 300) * view.cssH + state.zeit * (560 + 240 * u) + view.cam * view.s) % (view.cssH + 40) - 20, x = (u * view.cssW + y * k * 2) % view.cssW; g.moveTo(x, y); g.lineTo(x + l * k * 2, y + l); } g.stroke(); }
  }
  // Vor dem ersten Schuss: Ein Kreis zeigt auf die zwei Ballone, die untereinander stehen.
  function maleFingerzeig(S) {
    const b = S.bal[0]; if (!b) return; const [x, y] = zuBild(b.x, b.y), t = (state.zeit * 0.9) % 1, r = (0.5 + t * 1.1) * view.s; g.globalAlpha = 1 - t; g.strokeStyle = "#fff"; g.lineWidth = 0.09 * view.s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "schuss") schussBild(S, e);
      else if (e.art === "gegend") { state.schild = { text: S.gegend < 6 ? GEGENDEN[e.ort].name : GEGENDEN[e.ort].nachts, gibt: e.gibt, t: state.zeit }; ton("rueckstoss.gegend"); zittern(12); }
      else if (e.art === "feind") ton(e.sat ? "rueckstoss.funk" : "rueckstoss.rabe", { hoehe: zufallig(0.94, 1.08) }, 200);
      else if (e.art === "los") ton("rueckstoss.fluegel", { hoehe: e.sat ? 0.7 : 1 });
      else if (e.art === "rammt") { feindWeg(e.f); ruck(0.5); zittern(20); }
      else if (e.art === "gepickt") { fetzen(e.b); ton("rueckstoss.platz", { hoehe: 0.8 }); }
      else if (e.art === "rand") { SEIL[e.s] = { y: S.y, t: state.zeit, v: clamp(e.v * 0.055, 0.16, 0.6) }; rauch(e.s * 4.9, S.y, 6, 1.6, { vx: -e.s }); ton("rueckstoss.rand", { hoehe: clamp(1.3 - e.v * 0.04, 0.8, 1.2) }, 120); }
      else if (e.art === "laden") ton("rueckstoss.laden", {}, 150);
      else if (e.art === "blitz") { if (!state.stumm) state.blitz = 1; ruck(0.5); ton("rueckstoss.blitz", { hoehe: zufallig(0.92, 1.08) }, 150); }
      else if (e.art === "wind") ton("rueckstoss.boee", { laut: 0.5 }, 600);
      else if (e.art === "landung") { fig.duck = 1; fig.duckW = Math.PI / 2; ton("rueckstoss.landung"); zittern(10); rauch(S.x, S.y - 0.6, 5, 1.2, { r: 0.24 }); }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  function fetzen(b) { const f = stoffVon(b); funken(b.x, b.y, 12, 5.5, f, { eckig: true, r: 0.13, leben: 0.65, fall: 7, bremse: 2.2 }); funken(b.x, b.y, 9, 9, [f[1], "#fff6dc"], { strich: true, r: 0.06, leben: 0.32, bremse: 4 }); welle(b.x, b.y, b.r * 2.3, 0.3, { a: 0.8 }); }
  function feindWeg(f) { if (f.art === "rabe") { funken(f.x, f.y, 14, 3.4, ["#1c2233", "#2f3b57", "#55668c"], { eckig: true, r: 0.16, leben: 1, fall: 2.4, bremse: 3 }); rauch(f.x, f.y, 3, 1.2, { farbe: RUSS, r: 0.3 }); ton("rueckstoss.federn"); } else { funken(f.x, f.y, 14, 5, ["#e4ad3d", "#3f62c9", "#dfe5f0"], { eckig: true, r: 0.13, leben: 0.9, bremse: 1 }); funken(f.x, f.y, 10, 8, ["#ffd98a", "#fff"], { strich: true, r: 0.06, leben: 0.5 }); ton("rueckstoss.blech"); } welle(f.x, f.y, 1.7, 0.32); zahl("+2", f.x, f.y + 0.4, "#ffe27a", 0.66); }
  function schussBild(S, e) {
    const n = e.bal.length, hub = e.hub; fig.w = fig.ziel = -e.w; fig.stoss = 1; fig.duck = 1; fig.duckW = -e.w; if (!state.stumm) STRAHL.push({ x: e.x, y: e.y, dx: e.dx, dy: e.dy, w: e.w, t: 0, hub, s: Math.random() < 0.5 ? -1 : 1, lang: 0.44 + 0.04 * hub }); ruck(0.3 + Math.min(0.4, n * 0.08) + 0.08 * hub);
    if (!state.stumm && !ruhig()) { state.tritt = 1; state.trittW = -e.w; state.trittK = 0.1 + 0.05 * hub; } if (n) state.farben = [...new Set(e.bal.map((b) => stoffVon(b)))].slice(0, 4);
    const mx = e.x + e.dx * 1.3, my = e.y + e.dy * 1.3, qx = -e.dy, qy = e.dx; for (let i = 0; i < 4 + (hub >> 1); i += 1) { const v = zufallig(1.5, 7), q = zufallig(-1.3, 1.3); rauch(mx, my, 1, 0.3, { vx: e.dx * v + qx * q, vy: e.dy * v + qy * q, r: 0.26 + 0.04 * hub, leben: 0.7 + 0.08 * hub, a: 0.6 }); }
    const viel = ruhig() ? 6 : 16 + 4 * hub; for (let i = 0; i < viel; i += 1) { const w = e.w + zufallig(-0.2, 0.2) * (1 + Math.random()), v = zufallig(8, 26); teil(mx, my, Math.cos(w) * v, Math.sin(w) * v, zufallig(0.25, 0.65), zufallig(0.035, 0.075), i % 4 ? "#ffc45c" : "#fff4d0", { strich: true, fall: 5, bremse: 2.6 }); }
    welle(mx, my, 1.7 + 0.3 * hub, 0.3, { w: e.w, platt: 0.42 });
    // Der grosse Stoss: Ringe wie von einem Überschallknall, ein Kranz aus Rauch bleibt stehen, wo sie eben noch war, und der Knall ist tiefer.
    if (hub) {
      for (let i = 0; i < hub; i += 1) welle(mx + e.dx * (1.1 + 1.5 * i), my + e.dy * (1.1 + 1.5 * i), 2.1 + 0.55 * hub - 0.35 * i, 0.4, { w: e.w, platt: 0.34, spaeter: 0.03 + 0.035 * i }); welle(e.x, e.y, 2.9 + 0.55 * hub, 0.5, { a: 0.7 });
      const m = (ruhig() ? 5 : 8) + hub; for (let i = 0; i < m; i += 1) { const w = i / m * TAU, v = 3 + 1 * hub, a = Math.cos(w) * v, b = Math.sin(w) * v * 0.28; rauch(e.x + qx * Math.cos(w) * 0.4 + e.dx * 0.5, e.y + qy * Math.cos(w) * 0.4 + e.dy * 0.5, 1, 0.2, { vx: qx * a + e.dx * (b + 1), vy: qy * a + e.dy * (b + 1), r: 0.3 + 0.04 * hub, leben: 0.8, a: 0.65 }); }
      ton("rueckstoss.boee", { laut: 0.35 + 0.12 * hub, hoehe: 0.9 + 0.1 * hub }, 200);
    }
    ton("rueckstoss.schuss", { hoehe: zufallig(0.95, 1.06) - 0.07 * hub }, 20); zittern(hub ? [18, 20, 20 + 10 * hub] : n > 1 ? [14, 20, 22] : 9);
    for (const b of e.bal) fetzen(b); for (const f of e.feind) feindWeg(f);
    // Der Treffer lädt nach: Von jedem fliegt ihr ein Licht zu (das Rohr selbst ist schon voll).
    const her = [...e.bal, ...e.feind]; if (her.length && !state.stumm) for (let i = 0; i < K.MAG; i += 1) { const b = her[i % her.length]; LICHTER.push({ x: b.x, y: b.y, i, t: -0.05 * i, lang: 0.3 + 0.03 * i, bogen: (i - 1) * 0.9 || 0.5, f: b.art ? "#ffd98a" : stoffVon(b)[1] }); }
    if (n) { ton("rueckstoss.platz", { hoehe: zufallig(0.95, 1.1), n }); const m = e.bal[n >> 1], p = e.n * (e.n + 1) / 2; zahl(`+${p}`, m.x, m.y + 0.2, p > 5 ? "#ffe27a" : "#fff", Math.min(1.5, 0.6 + 0.13 * e.n)); if (e.n > 1) { ton("rueckstoss.reihe", { n: Math.min(7, e.n) }); if (state.phase === "spiel" && !state.stumm && !ruhig()) state.halt = Math.min(0.075, 0.025 + 0.012 * e.n); } }
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, unten: 1.9, leer: 2.2, rabe: 1.7, satellit: 2, blitz: 2.3 }, ENDE_SONST = 1.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; state.wer = e.wer;
    allesLos();
    if (state.stumm) return;
    ruck(e.grund === "unten" || e.grund === "leer" ? 0.3 : 0.9); LICHTER.length = 0;
    if (e.grund === "unten" || e.grund === "leer") { ton("rueckstoss.fall"); state.nach = { t: state.zeit + 0.32, f: () => { ruck(0.9); ton("rueckstoss.ende"); rauch(clamp(S.x, -4.2, 4.2), S.cam + 0.1, 14, 3.4, { vy: 2, leben: 1.1, r: 0.45 }); welle(clamp(S.x, -4.2, 4.2), S.cam + 0.1, 3.4, 0.45); funken(clamp(S.x, -4.2, 4.2), S.cam + 0.1, 18, 6, STOFF.map((f) => f[0]), { eckig: true, vy: 6, fall: 11, leben: 1.2, r: 0.1 }); } }; }
    else if (e.grund === "rabe") { ton("rueckstoss.federn"); ton("rueckstoss.rabe", { hoehe: 0.85 }); funken(S.x, S.y, 16, 4, ["#1c2233", "#55668c", "#fff"], { eckig: true, r: 0.14, leben: 1.2, fall: 2, bremse: 3 }); state.nach = { t: state.zeit + 0.9, f: () => ton("rueckstoss.rabe", { hoehe: 1.05 }) }; }
    else if (e.grund === "satellit") { ton("rueckstoss.blech"); funken(S.x, S.y, 14, 7, ["#ffd45e", "#fff"], { strich: true, r: 0.06, leben: 0.5 }); welle(S.x, S.y, 2, 0.35); state.nach = { t: state.zeit + 0.7, f: () => ton("rueckstoss.funk", { hoehe: 0.8 }) }; }
    else if (e.grund === "blitz") { state.nach = { t: state.zeit + 0.62, f: () => { ton("rueckstoss.ende", { hoehe: 0.8 }); rauch(S.x, S.y, 12, 2.2, { farbe: RUSS, leben: 1.1, r: 0.36 }); } }; }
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
  // Ein Tipp ist ein Schuss dorthin: von ihr aus, so wie sie gerade im Bild steht.
  const finger = { id: null, x: 0, y: 0 }, maus = { da: false, x: 0, y: 0 };
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function richtung(x, y) {
    const S = state.S, [ix, iy] = zuBild(lerp(S.px, S.x, state.f), lerp(S.py, S.y, state.f)); if (Math.hypot(x - ix, y - iy) < 5) return K.KREIS * 3 / 4;
    const p = Math.round(kern.winkel(iy - y, x - ix) / kern.TAU * K.KREIS) % K.KREIS; return p < 0 ? p + K.KREIS : p;
  }
  function fingerAn(id, x, y) {
    finger.id = id; finger.x = x; finger.y = y; if (state.phase !== "spiel" || state.endet) return; const p = richtung(x, y);
    // Das Rohr ist leer: Es klickt, sonst geschieht nichts.
    if (!handle(TU.TIPP, p) && !state.endet) { fig.ziel = -p / K.KREIS * TAU; fig.leer = 0.3; const w = fig.ziel; rauch(state.S.x + Math.cos(w) * 1.1, state.S.y - Math.sin(w) * 1.1, 2, 0.6, { r: 0.14, leben: 0.5 }); ton("rueckstoss.leer"); }
  }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const [x, y] = ortIm(event); mausOrt(event, x, y);
    // Der erste Tipp beginnt nur: Sie schwebt, bis der erste Schuss fällt.
    if (!fertig) return; if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, x, y);
  });
  // Am Computer zeigt das Rohr dorthin, wo die Maus steht.
  const mausOrt = (event, x, y) => { maus.da = event.pointerType === "mouse"; maus.x = x; maus.y = y; };
  window.addEventListener("pointermove", (event) => { const [x, y] = ortIm(event); mausOrt(event, x, y); fingerZug(event.pointerId, x, y); });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    if (!fertig || (event.code !== "Space" && event.code !== "Enter")) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); return; }
    // Die Leertaste schiesst dorthin, wo die Maus steht.
    if (state.phase === "spiel" && !state.endet) { event.preventDefault(); if (maus.da) fingerAn("taste", maus.x, maus.y); else fingerAn("taste", ...zuBild(state.S.x, state.S.y - 2)); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S; state.rest = Math.min(state.rest + dt * HZ, 12);
    while (state.rest >= 1 && !S.aus) {
      state.rest -= 1; if (state.autopilot) for (const e of kern.pilot(S, state.autopilot)) if (kern.tu(S, e.art, e.p)) { meldeZug(e.art, e.p); nachSchritt(S); }
      if (!S.aus) kern.schritt(S); nachSchritt(S); state.ms = S.tick * K.TAKT_MS;
    }
    if (S.aus) state.rest = 0;
  }
  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst über den Wolken.
  const DEMO_SAATEN = [4, 8, 31], DEMO_S = 40, demoDa = (S) => S.gegend >= 1 && S.y > 76;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO || !bilderDa) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; for (const p of RAUCH) p.leben = 0; for (const l of [ZAHLEN, STRAHL, WELLEN, LICHTER, SPUR]) l.length = 0; SEIL[-1] = SEIL[1] = null; state.tritt = state.fahrt = 0; state.farben = []; state.schild = null; state.nach = null; bildZeit = state.zeit; fig.w = fig.ziel = Math.PI / 2; fig.stoss = fig.duck = fig.leer = fig.neig = fig.sitz = fig.seit = 0; fig.haltung = "schwebt"; fig.schal.length = 0; fig.auf.fill(0); fig.ab.fill(0);
    if (S) { fig.da = [0, 1, 2].map((i) => i < S.mag); view.cam = S.cam; S.px = S.x; S.py = S.y; }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); const L = lauf(); if (L) figTakt(L, dt); if (!state.demo) kulissenTakt(state.S);
    if (state.nach && state.zeit >= state.nach.t) { const n = state.nach; state.nach = null; n.f(); }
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
    // Live eine Sekunde hinterher: So ist auch ein Schuss da, den erst der nächste nachreicht. Mit einer halben
    // stürzte sie beim Zuschauen manchmal ab und stand gleich wieder in der Luft.
    const anker = zugListe[zugAnker], verzug = zuschauer.live ? 62 : 2, genau = (anker ? anker.a + (jetztMs - anker.t) * (HZ / 1000) : jetztMs * (HZ / 1000)) - verzug, ziel = Math.floor(genau);
    if (ziel - state.S.tick > 200) stummBis(() => { for (let n = 0; n < 60000 && state.S.tick < ziel - 60 && !state.S.aus; n += 1) zuschauSchritt(); });
    for (let n = 0; n < 200 && state.S.tick < ziel && !state.S.aus; n += 1) zuschauSchritt();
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
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; if (bilderDa) { ladeEl?.remove(); ladeEl = null; } anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false, wer: null });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt rks-prompt", PROMPT); shell.play.append(promptEl, buildPlatz());
    if (!bilderDa) { ladeEl = shell.el("div", "rks-laden"); if (fehlt) fehltZeigen(); else ladeEl.append(shell.el("div", "rks-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  // Erst die Bilder, dann das Spiel: Bis Teile und die ersten drei Himmel da sind, füllt sich ein Balken.
  // Beginnt ein Live-Abend früher, schwebt sie so lange – vor dem ersten Schuss geschieht nichts.
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  function fehltZeigen() { ladeEl.textContent = ""; const p = shell.el("p", "rks-fehlt", "Die Bilder laden gerade nicht. Prüf die Verbindung und tipp hier, um es nochmals zu versuchen."); ladeEl.append(p); p.addEventListener("pointerdown", (event) => { event.stopPropagation(); if (!fehlt) return; fehlt = false; ladeEl.textContent = ""; ladeEl.append(shell.el("div", "rks-balken")); ladeBilder(); }); }
  async function ladeBilder() {
    fein = Math.min(window.innerWidth, window.innerHeight) >= 700 && Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) >= 1500;
    const holeDatei = (n) => datei(feinName(n)).catch(() => datei(n)), l = [...GRUNDBILDER.map((n) => bildFuer(n).then((b) => { ROH[n] = b; })), ...[0, 1, 2].map((n) => holeDatei(`himmel-${n}`))]; let da = 0; ladeStand(0);
    try { await Promise.all(l.map((p) => p.then(() => { da += 1; ladeStand(da / l.length); }))); } catch { fehlt = true; if (ladeEl) fehltZeigen(); return; }
    vormalen(); bilderDa = true; if (state.phase === "bereit") demoTakt(0); zeichnen(); await Promise.race([Promise.all([...HIMMEL.values()].map((k) => k.v)), new Promise((ja) => window.setTimeout(ja, 1200))]);
    zeichnen(); ladeEl?.remove(); ladeEl = null; fertig = true; if (promptEl) promptEl.hidden = false;
    // Der Rest im Hintergrund, eine Datei nach der anderen; entpackt wird erst, was drankommt.
    for (const n of [3, 4, 5, 6]) await holeDatei(`himmel-${n}`).catch(() => null);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tipp: Du schiesst dorthin und fliegst in die Gegenrichtung. Treffer laden nach – mehrere auf einer Linie schleudern dich hoch hinauf.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", unten: "Abgestürzt", leer: "Rohr leer, abgestürzt", rabe: "Mit einem Raben zusammengestossen", satellit: "Mit einem Satelliten zusammengestossen", blitz: "Vom Blitz getroffen" };
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: [{ was, mal, punkte }], zusammen genau die Punkte – oder null
      rechnung: punkte ? [
        { was: "Ballone", mal: String(S.zahl.ballone), punkte: punkte - S.zahl.feinde * 2 - kern.bonusBis(S.gegend) },
        S.zahl.feinde ? { was: S.gegend < 5 ? "Raben" : "Raben und Satelliten", mal: String(S.zahl.feinde), punkte: S.zahl.feinde * 2 } : null,
        S.gegend ? { was: S.gegend === 1 ? "Neue Gegend" : "Neue Gegenden", mal: String(S.gegend), punkte: kern.bonusBis(S.gegend) } : null,
      ].filter(Boolean) : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Rückstoss", area: "geschwindigkeit", accent: "#E0673C", accentDark: "#5a2038", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "recoil", fassung: "z3", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "recoil", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z3", zufall }) || null; }
  startRun(); ladeBilder(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  // Ballon um Ballon: wo er aufsteigt, wie gross und welche Farbe.
  function kursText(n = 40) {
    const S = kern.neuerLauf(state.S.W), l = S.bal.map((b) => b), da = new Set(l.map((b) => b.id)); S.los = true;
    for (let i = 0; i < 6000 && l.length < n; i += 1) { S.y = S.cam + K.LINIE; S.vy = 0; S.x = 0; kern.schritt(S); for (const b of S.bal) if (!da.has(b.id)) { da.add(b.id); l.push(b); } if (S.aus) break; }
    return l.slice(0, n).map((b) => `${b.x0.toFixed(2)}/${b.r.toFixed(2)}/${b.f}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRueckstoss = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, maus, fig, kugelOrt, seilBei, LAMPEN, richtung, zuBild, zuWelt, anfang, schluss, GEGENDEN, reihenLicht, warteBilder,
    bereit: () => Boolean(g && view.cssW > 0 && fertig),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
