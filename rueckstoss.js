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
 * Alle 56 Einheiten Höhe beginnt eine neue Gegend: Dorffest, über den Wolken
 * (Wind), Rabenfels (Raben, tödlich, aber abschiessbar), Gewitter (Wolken, die
 * sich aufladen und senkrecht blitzen), Abendrot (auf Heissluftballonen kann
 * man landen und nachladen), Weltraum (weniger Schwerkraft, Satelliten,
 * Wetterballone, die doppelt zählen). Danach von vorn, schwerer.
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
      GEGEND: 56, GEGENDEN: 6, BONUS: 5,
      LADEN: 66, SCHLAG: 16, TOT: 8, SPALT: 0.62,
    };
    // Die Gegenden, von unten nach oben; danach beginnen sie von vorn, schneller.
    const ORT = { DORF: 0, WOLKEN: 1, RABEN: 2, GEWITTER: 3, ABENDROT: 4, WELTRAUM: 5 };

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
        S.gegend += 1; S.inGegend = 0; S.punkte += K.BONUS; S.windBis = S.zeit; S.neuFeind = 1.6; S.neuWolke = 1.2; S.neuHeiss = 0.4; S.ereignis.push({ art: "gegend", nr: S.gegend, ort: ortVon(S), gibt: K.BONUS });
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
      const dicht = ort === ORT.RABEN ? 1 : ort === ORT.WELTRAUM ? 1.25 : ort === ORT.ABENDROT ? 0.75 : ort === ORT.GEWITTER ? 0.3 : runde > 0 ? 0.65 : 0;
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
      if (ort === ORT.ABENDROT) { S.neuHeiss -= DT; if (S.neuHeiss <= 0 && S.heiss.length < 2) { S.neuHeiss = 2.6 + 1.6 * S.z(); heissNeu(S); } }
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

    return { K, DT, HZ, TU, ORT, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, TAU, neueWelt, neuerLauf, tu, schritt, ende, trifft, reihe, schwere, fallkraft, ballon, abdruck, pilotNeu, pilot };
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
    planen(); vormalen();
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
  // Vorgemaltes: Was stillsteht oder oft vorkommt, wird einmal gemalt und dann
  // nur noch aufgelegt (iPhones rastern Canvas 2D auf dem Prozessor).
  // ---------------------------------------------------------------------------
  // Die Gegenden: Himmel von oben nach unten, Wolken von hell nach dunkel.
  const GEGENDEN = [
    { name: "Dorffest", nachts: "Dorf in den Wolken", himmel: ["#2f7fae", "#86c3cf", "#fbdca6"], wolke: ["#fffaf0", "#f8e2c8", "#e2bfa8"] },
    { name: "Über den Wolken", nachts: "Wolken bei Nacht", himmel: ["#1766b4", "#4fa4e2", "#c8ebff"], wolke: ["#ffffff", "#e2f0fb", "#b4d2ec"] },
    { name: "Rabenfels", nachts: "Rabenhorst", himmel: ["#54707f", "#9db3ad", "#efe3b6"], wolke: ["#f1eedb", "#cdd2c4", "#9dadaa"] },
    { name: "Gewitter", nachts: "Sturmfront", himmel: ["#12142e", "#2a3260", "#5a6596"], wolke: ["#6e78a6", "#4a527f", "#2c335c"] },
    { name: "Abendrot", nachts: "Letztes Licht", himmel: ["#43286a", "#d5506b", "#ffc67e"], wolke: ["#ffdcb2", "#f79c86", "#b9597d"] },
    { name: "Weltraum", nachts: "Tiefer Weltraum", himmel: ["#03050d", "#0a1130", "#1c2d64"], wolke: ["#6b7dc4", "#3c4a8a", "#1d264f"] },
  ];
  const STOFF = [["#e4483d", "#ff8a72", "#a92a2c"], ["#f7b733", "#ffe08a", "#c9851a"], ["#2ba39b", "#7fdccf", "#15716f"], ["#f6efdf", "#ffffff", "#c9bda6"], ["#e673a4", "#ffb3cf", "#b0457a"]];
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Ein Stück Bild, w × h Einheiten, die Mitte ist sein Nullpunkt (y nach unten)
  function stueck(w, h, malen) { const px = view.s * view.dpr, c = leinwand(w * px, h * px), q = c.getContext("2d"); q.scale(px, px); q.translate(w / 2, h / 2); malen(q); return { c, w, h }; }
  function lege(b, x, y, k = 1, w = 0, kx = 1) {
    // Eins zu eins und auf ganzen Bildpunkten geht es ein Mehrfaches schneller als vergrössert.
    if (k === 1 && !w && kx === 1) { const d = view.dpr, W = b.c.width / d, H = b.c.height / d; g.drawImage(b.c, Math.round((x - W / 2) * d) / d, Math.round((y - H / 2) * d) / d, W, H); return; }
    const W = b.w * view.s * k, H = b.h * view.s * k; if (!w && kx === 1) { g.drawImage(b.c, x - W / 2, y - H / 2, W, H); return; }
    g.save(); g.translate(x, y); g.rotate(w); g.scale(kx, 1); g.drawImage(b.c, -W / 2, -H / 2, W, H); g.restore();
  }
  // Ein Stück in fester Grösse, beim ersten Mal gerechnet (für alles, was in Mengen vorkommt)
  function inGroesse(b, k, spiegeln = false) {
    const t = `${k}${spiegeln ? "s" : ""}`; b.stufen ||= {}; if (b.stufen[t]) return b.stufen[t]; const c = leinwand(b.c.width * k, b.c.height * k), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; if (spiegeln) { q.translate(c.width, 0); q.scale(-1, 1); } q.drawImage(b.c, 0, 0, c.width, c.height); return (b.stufen[t] = { c, w: b.w * k, h: b.h * k });
  }
  // Eine feste Streuung fürs Bild: aus einer Zahl eine zwischen 0 und 1
  const streu = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const rund = (q, x, y, r, f) => { q.fillStyle = f; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill(); };
  const oval = (q, x, y, a, b, f, w = 0) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); q.fill(); };
  const eck = (q, l, f) => { q.fillStyle = f; q.beginPath(); l.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.fill(); };
  const kasten = (q, x, y, w, h, r, f) => { q.fillStyle = f; q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
  function linie(q, l, dick, f) { q.strokeStyle = f; q.lineWidth = dick; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); l.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); }

  // Eine Haufenwolke: ein Bogen aus Kugeln, von links oben beleuchtet, unten flach
  function haufen(q, w, h, saat, [hell, mitte, dunkel]) {
    const z = kern.wuerfel(saat), l = [], n = 5 + Math.floor(w / h * 1.6); for (let i = 0; i < n; i += 1) { const k = i / (n - 1), b = Math.sin(Math.PI * clamp(k * 0.94 + 0.03, 0, 1)), r = h * (0.13 + 0.21 * b) * (0.82 + 0.4 * z()); l.push([(k - 0.5) * w * 0.8, h * 0.24 - b * h * 0.2 * (0.7 + 0.6 * z()), r]); }
    q.save(); q.beginPath(); q.rect(-w, -h, 2 * w, h * 1.34); q.clip(); kasten(q, -w * 0.46, h * 0.1, w * 0.92, h * 0.24, h * 0.12, dunkel);
    for (const [x, y, r] of l) rund(q, x, y + r * 0.1, r, dunkel); for (const [x, y, r] of l) rund(q, x - r * 0.08, y - r * 0.06, r * 0.93, mitte); for (const [x, y, r] of l) rund(q, x - r * 0.2, y - r * 0.24, r * 0.68, hell); q.restore();
  }
  let B = null;
  function vormalen() {
    B = { himmel: new Map(), wolken: [], wand: [] };
    // Wolken je Gegend, erst wenn sie gebraucht werden (gegendMalen)
    B.ballon = STOFF.map(([f, hell, dunkel]) => stueck(2.3, 2.7, (q) => {
      q.translate(0, -0.1); eck(q, [[0, 1.05], [-0.13, 1.27], [0.13, 1.27]], dunkel); oval(q, 0, 0, 1, 1.12, dunkel); q.save(); q.beginPath(); q.ellipse(0, 0, 1, 1.12, 0, 0, TAU); q.clip(); oval(q, -0.09, -0.1, 0.97, 1.08, f); q.globalAlpha = 0.5; oval(q, -0.26, -0.34, 0.6, 0.66, hell); q.restore();
      q.globalAlpha = 0.9; oval(q, -0.42, -0.52, 0.13, 0.25, "#fff", 0.55); q.globalAlpha = 0.7; rund(q, -0.24, -0.82, 0.06, "#fff");
    }));
    // Der Wetterballon: silbern, gross, mit Streifen
    B.wetter = stueck(2.4, 2.8, (q) => { q.translate(0, -0.1); eck(q, [[0, 1.04], [-0.14, 1.27], [0.14, 1.27]], "#7d879c"); oval(q, 0, 0, 1, 1.12, "#8a95ad"); q.save(); q.beginPath(); q.ellipse(0, 0, 1, 1.12, 0, 0, TAU); q.clip(); oval(q, -0.1, -0.1, 0.96, 1.08, "#d5dce9"); q.globalAlpha = 0.8; oval(q, -0.28, -0.36, 0.58, 0.64, "#fff"); q.globalAlpha = 1; q.fillStyle = "#e4483d"; q.fillRect(-1.1, 0.28, 2.2, 0.2); q.fillStyle = "rgba(255,255,255,.3)"; q.fillRect(-1.1, 0.28, 0.9, 0.2); q.restore(); });
    B.schein = stueck(3, 3, (q) => { const v = q.createRadialGradient(0, 0, 0.55, 0, 0, 1.5); v.addColorStop(0, "rgba(255,248,205,.95)"); v.addColorStop(0.5, "rgba(255,236,160,.42)"); v.addColorStop(1, "rgba(255,230,140,0)"); q.fillStyle = v; q.fillRect(-1.5, -1.5, 3, 3); });
    B.licht = stueck(4, 4, (q) => { const v = q.createRadialGradient(0, 0, 0, 0, 0, 2); v.addColorStop(0, "rgba(255,255,255,.55)"); v.addColorStop(0.45, "rgba(255,255,255,.2)"); v.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = v; q.fillRect(-2, -2, 4, 4); });
    B.gewitter = [1, 2].map((n) => stueck(4.6, 2.9, (q) => { q.translate(0, 0.1); q.save(); q.translate(-0.03, -0.09); haufen(q, 4.4, 2.7, 40 + n, ["#c4b8f2", "#c4b8f2", "#c4b8f2"]); q.restore(); haufen(q, 4.3, 2.6, 40 + n, ["#4b4678", "#322c58", "#1a1636"]); }));
    B.ladung = stueck(5.6, 4.6, (q) => { const v = q.createRadialGradient(0, 0.25, 0.1, 0, 0.25, 1.9); v.addColorStop(0, "rgba(255,250,200,1)"); v.addColorStop(0.35, "rgba(214,196,255,.75)"); v.addColorStop(1, "rgba(150,140,255,0)"); q.fillStyle = v; q.fillRect(-2.8, -2.3, 5.6, 4.6); });
    B.heiss = [["#e4483d", "#f6efdf"], ["#2ba39b", "#ffe08a"], ["#5a4bb0", "#ffb3cf"]].map((f) => stueck(4, 5.4, (q) => heissBild(q, f)));
    B.stein = [1, 2, 3].map((n) => stueck(1.6, 1.6, (q) => { const z = kern.wuerfel(n * 31), l = []; for (let i = 0; i < 9; i += 1) { const w = i / 9 * TAU, r = 0.5 + 0.22 * z(); l.push([Math.cos(w) * r, Math.sin(w) * r]); } eck(q, l, "#2b3258"); q.save(); q.beginPath(); l.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.clip(); eck(q, l.map(([x, y]) => [x * 0.94 - 0.12, y * 0.94 - 0.14]), "#4d5890"); eck(q, l.map(([x, y]) => [x * 0.6 - 0.2, y * 0.6 - 0.24]), "#7582bf"); rund(q, 0.16, 0.2, 0.12, "#38427a"); rund(q, -0.22, 0.06, 0.09, "#4d5890"); q.restore(); }));
    gegendMalen(0); gegendMalen(1); himmelMalen(0);
  }
  // Der Himmel der n-ten Gegend samt Sonne, Mond, Sternen und (ab der zweiten Runde) Nacht, in voller Grösse.
  // Nur der jetzige und der nächste bleiben im Speicher.
  function himmelMalen(n) {
    if (B.himmel.has(n)) return B.himmel.get(n); for (const [k, c] of B.himmel) if (k < n - 1) { c.width = c.height = 1; B.himmel.delete(k); }
    const i = n % 6, o = GEGENDEN[i], c = leinwand(canvas.width, canvas.height), q = c.getContext("2d", { alpha: false }), W = view.cssW, H = view.cssH, s = view.s, nacht = n >= 6; q.scale(view.dpr, view.dpr); const v = q.createLinearGradient(0, 0, 0, H); v.addColorStop(0, o.himmel[0]); v.addColorStop(0.55, o.himmel[1]); v.addColorStop(1, o.himmel[2]); q.fillStyle = v; q.fillRect(0, 0, W, H);
    if (nacht) { q.globalAlpha = n >= 12 ? 0.6 : 0.42; q.fillStyle = "#0b0c34"; q.fillRect(0, 0, W, H); }
    if (nacht || i === 5) { const z = kern.wuerfel(77 + n), m = Math.round(W * H / (i === 5 ? 2000 : 4200)); for (let k = 0; k < m; k += 1) { q.globalAlpha = (0.25 + 0.7 * z()) * (i === 5 ? 1 : 0.7); rund(q, z() * W, z() * H * (i === 5 ? 1 : 0.8), 0.4 + 1.1 * z() * z(), z() < 0.2 ? "#ffd9a8" : z() < 0.3 ? "#a9c4ff" : "#fff"); } }
    q.globalAlpha = 1; const bild = (b, x, y, k) => q.drawImage(b.c, x - b.w * s * k / 2, y - b.h * s * k / 2, b.w * s * k, b.h * s * k);
    if (i === 0) bild(B.licht, W / 2 - 3 * s, H - 9 * s, 2.6); if (i === 1) bild(B.licht, W / 2 + 3.4 * s, H * 0.2, 3); if (i === 2) bild(B.licht, W / 2 - 2.4 * s, H * 0.28, 1.6); if (i === 4) bild(B.sonne, W / 2 + 1.2 * s, H - 4.4 * s, 1.1); if (i === 5) bild(B.mond, W / 2 + 2.6 * s, H - 9.9 * s, 1);
    B.himmel.set(n, c); return c;
  }

  // Die Bilder einer Gegend: Wolken in ihren Farben, die Wolkenwand am Rand, ihre Kulisse
  function gegendMalen(i) {
    if (!B || B.wolken[i]) return; const f = GEGENDEN[i].wolke; B.wolken[i] = [[4.2, 2.1], [5.6, 2.3], [3, 1.7]].map(([w, h], n) => stueck(w, h, (q) => haufen(q, w * 0.96, h * 0.96, 11 + i * 7 + n * 3, f)));
    B.wand[i] = i === 5 ? null : stueck(3.4, 8, (q) => { const z = kern.wuerfel(90 + i), l = []; for (let n = 0; n < 15; n += 1) l.push([-0.35 + 0.95 * z(), 3 - n * 0.43, 0.58 + 0.28 * z()]); q.save(); for (const [dx, k, c] of [[0.12, 1, f[2]], [0, 0.94, f[1]], [-0.16, 0.66, f[0]]]) for (const [x, y, r] of l) rund(q, x + dx, y + dx * 0.8, r * k, c); q.restore(); });
    if (i === 0) { B.dorf = leinwand(view.cssW * view.dpr, 9 * view.s * view.dpr); const q = B.dorf.getContext("2d"), px = view.s * view.dpr; q.scale(px, px); q.translate(view.breit, 9); dorfBild(q, view.breit); }
    if (i === 1) { B.gipfel = leinwand(view.cssW * view.dpr, 7 * view.s * view.dpr); const q = B.gipfel.getContext("2d"), px = view.s * view.dpr; q.scale(px, px); q.translate(view.breit, 7); gipfelBild(q, view.breit); }
    if (i === 2) B.fels = [1, 2, 3].map((n) => stueck(4.4, 13, (q) => felsBild(q, n)));
    if (i === 4) { B.sonne = stueck(9, 9, (q) => { const v = q.createRadialGradient(0, 0, 2, 0, 0, 4.5); v.addColorStop(0, "rgba(255,240,190,.75)"); v.addColorStop(1, "rgba(255,190,130,0)"); q.fillStyle = v; q.fillRect(-4.5, -4.5, 9, 9); const s = q.createLinearGradient(0, -2.4, 0, 2.4); s.addColorStop(0, "#fff0b8"); s.addColorStop(1, "#ff9a68"); rund(q, 0, 0, 2.4, s); }); B.schleier = stueck(8, 0.9, (q) => { for (const [x, y, w, h, c] of [[0.3, 0.12, 7, 0.34, f[2]], [-0.4, 0, 6.4, 0.32, f[1]], [-0.9, -0.12, 4.4, 0.2, f[0]]]) kasten(q, x - w / 2, y - h / 2, w, h, h / 2, c); }); }
    if (i === 5) {
      B.erde = leinwand(canvas.width, 7 * view.s * view.dpr); const q = B.erde.getContext("2d"), R = Math.max(view.cssW * 0.9, 14 * view.s), x = view.ox, y = view.s + R; q.scale(view.dpr, view.dpr); const v = q.createRadialGradient(x, y, R * 0.94, x, y, R * 1.07); v.addColorStop(0, "rgba(120,190,255,.8)"); v.addColorStop(0.46, "rgba(110,180,255,.55)"); v.addColorStop(1, "rgba(90,150,255,0)"); q.fillStyle = v; q.fillRect(0, 0, view.cssW, 7 * view.s); rund(q, x, y, R, "#2f6fb3"); rund(q, x, y + R * 0.018, R * 0.992, "#24588f");
      B.mond = stueck(4.4, 4.4, (q) => { const v = q.createRadialGradient(0, 0, 1.4, 0, 0, 2.2); v.addColorStop(0, "rgba(200,215,255,.4)"); v.addColorStop(1, "rgba(200,215,255,0)"); q.fillStyle = v; q.fillRect(-2.2, -2.2, 4.4, 4.4); rund(q, 0, 0, 1.4, "#aab4cf"); q.save(); q.beginPath(); q.arc(0, 0, 1.4, 0, TAU); q.clip(); rund(q, -0.2, -0.16, 1.34, "#e3e8f4"); for (const [x, y, r] of [[-0.5, -0.4, 0.3], [0.35, 0.1, 0.22], [-0.2, 0.55, 0.26], [0.5, -0.65, 0.16], [-0.85, 0.2, 0.14]]) { rund(q, x, y, r, "#c3cbdf"); rund(q, x + 0.04, y + 0.05, r * 0.82, "#d3daea"); } q.restore(); });
    }
  }
  function dorfBild(q, W) {
    const z = kern.wuerfel(5), huegel = (basis, h, farbe, saat) => { q.fillStyle = farbe; q.beginPath(); q.moveTo(-W, 0); for (let x = -W; x <= W + 0.2; x += 0.2) q.lineTo(x, -basis - h * (0.55 * Math.sin(x * 0.42 + saat) + 0.35 * Math.sin(x * 0.93 + saat * 2.1) + 0.1 * Math.sin(x * 2.6 + saat))); q.lineTo(W, 0); q.fill(); };
    huegel(5.3, 1.9, "#a9c9bd", 1.4); huegel(4.2, 1.1, "#8fb79c", 3.1);
    for (let i = 0; i < W * 5; i += 1) { const x = -W + z() * 2 * W, h = 0.5 + 0.5 * z(), y = -3.7 - 0.7 * Math.sin(x * 0.42 + 3.1); eck(q, [[x, y - h], [x - h * 0.27, y + 0.1], [x + h * 0.27, y + 0.1]], "#6f9d85"); }
    huegel(3.2, 0.7, "#79a878", 5.2);
    // Das Riesenrad hinter den Dächern
    const rx = 3.1, ry = -5.4; linie(q, [[rx - 0.9, -2.8], [rx, ry], [rx + 0.9, -2.8]], 0.12, "#b5654f"); q.strokeStyle = "#c9785c"; q.lineWidth = 0.08; q.beginPath(); q.arc(rx, ry, 1.75, 0, TAU); q.stroke(); q.beginPath(); q.arc(rx, ry, 1.5, 0, TAU); q.stroke();
    for (let i = 0; i < 10; i += 1) { const w = i / 10 * TAU, x = rx + Math.cos(w) * 1.62, y = ry + Math.sin(w) * 1.62; linie(q, [[rx, ry], [x, y]], 0.035, "#c9785c"); kasten(q, x - 0.17, y - 0.02, 0.34, 0.26, 0.08, STOFF[i % 5][0]); } rund(q, rx, ry, 0.16, "#f7b733");
    // Die Kirche und die Häuser
    const haus = (x, w, h, wand, dach, hinten) => {
      const b = hinten ? -2.2 : -1; kasten(q, x - w / 2, b - h, w, h + 2, 0.02, wand); eck(q, [[x - w / 2 - 0.2, b - h + 0.1], [x, b - h - w * 0.52], [x + w / 2 + 0.2, b - h + 0.1]], dach); eck(q, [[x, b - h - w * 0.52], [x + w / 2 + 0.2, b - h + 0.1], [x + w * 0.18, b - h + 0.1]], "rgba(60,20,30,.16)");
      const n = Math.max(1, Math.round(w / 0.55)); for (let r = 0; r < 2; r += 1) for (let i = 0; i < n; i += 1) { const fx = x - w / 2 + (i + 0.5) * w / n; kasten(q, fx - 0.11, b - h + 0.35 + r * 0.6, 0.22, 0.3, 0.03, z() < 0.6 ? "#ffe39a" : "#8c6d66"); }
    };
    for (let x = -W + 0.4; x < W + 1; x += 1.25 + z() * 0.5) haus(x, 1 + z() * 0.5, 0.7 + z() * 0.7, ["#e8cfae", "#dcb89a", "#efe0c6"][Math.floor(z() * 3)], ["#b3604a", "#9b5247", "#c27553"][Math.floor(z() * 3)], true);
    kasten(q, -3.25, -5.6, 0.9, 4, 0.02, "#d9b694"); kasten(q, -2.6, -5.6, 0.25, 4, 0, "#b98f74"); kasten(q, -3.25, -5.52, 0.9, 0.16, 0, "#a57a62"); eck(q, [[-3.4, -5.5], [-2.8, -8.1], [-2.2, -5.5]], "#a0483e"); eck(q, [[-2.8, -8.1], [-2.2, -5.5], [-2.62, -5.5]], "#84362f"); rund(q, -2.8, -4.95, 0.27, "#fffaf0"); linie(q, [[-2.8, -4.95], [-2.8, -5.13]], 0.05, "#5a3a34"); linie(q, [[-2.8, -4.95], [-2.68, -4.9]], 0.05, "#5a3a34"); linie(q, [[-2.8, -8.1], [-2.8, -8.55]], 0.06, "#f7b733");
    for (let x = -W + 0.9; x < W + 1; x += 1.5 + z() * 0.6) haus(x, 1.2 + z() * 0.6, 0.6 + z() * 0.6, ["#f2ddbd", "#e6c3a2", "#f7ead2"][Math.floor(z() * 3)], ["#c4654c", "#ad5749", "#d08359"][Math.floor(z() * 3)], false);
    // Marktstände und Leute
    for (let x = -W + 0.2; x < W + 1; x += 2.1 + z() * 0.6) { const f = STOFF[Math.floor(z() * 5)][0]; for (let i = 0; i < 6; i += 1) { q.fillStyle = i % 2 ? "#fbf3e2" : f; q.beginPath(); q.moveTo(x - 0.72 + i * 0.24, -1.05); q.lineTo(x - 0.48 + i * 0.24, -1.05); q.lineTo(x - 0.4 + i * 0.27 - 0.27, -0.55); q.arc(x - 0.795 + i * 0.27, -0.55, 0.135, 0, Math.PI); q.fill(); } kasten(q, x - 0.7, -0.42, 1.4, 0.6, 0.02, "#a9745a"); }
    for (let i = 0; i < W * 5; i += 1) { const x = -W + z() * 2 * W, y = -0.12 - z() * 0.1; kasten(q, x - 0.09, y - 0.22, 0.18, 0.5, 0.08, STOFF[Math.floor(z() * 5)][0]); rund(q, x, y - 0.3, 0.085, "#f2c19a"); }
    const v = q.createLinearGradient(0, -8.5, 0, 0); v.addColorStop(0, "rgba(251,222,176,.42)"); v.addColorStop(0.6, "rgba(251,222,176,.3)"); v.addColorStop(1, "rgba(251,222,176,.12)"); q.globalCompositeOperation = "source-atop"; q.fillStyle = v; q.fillRect(-W, -9, 2 * W, 9); q.globalCompositeOperation = "source-over";
  }
  // Schneeberge, die aus dem Wolkenmeer schauen
  function gipfelBild(q, W) {
    const z = kern.wuerfel(9); for (let x = -W - 1, n = 0; x < W + 3; x += 2.6 + z() * 1.6, n += 1) { const h = 2.4 + 2.6 * z(), b = h * 0.8; eck(q, [[x - b, 0], [x, -h - 0.6], [x + b, 0]], "#6d93bd"); eck(q, [[x, -h - 0.6], [x + b, 0], [x + b * 0.2, 0]], "#557ba9"); eck(q, [[x, -h - 0.6], [x - b * 0.36, -h * 0.55], [x - b * 0.2, -h * 0.62], [x - b * 0.06, -h * 0.48], [x + b * 0.1, -h * 0.62], [x + b * 0.34, -h * 0.55]], "#fff"); eck(q, [[x, -h - 0.6], [x + b * 0.05, -h * 0.55], [x + b * 0.1, -h * 0.62], [x + b * 0.34, -h * 0.55]], "#d5e6f6"); }
    for (let x = -W; x < W + 2; x += 1.7) { q.save(); q.translate(x, -0.55 - 0.3 * z()); haufen(q, 4, 2.2, Math.floor(z() * 999), GEGENDEN[1].wolke); q.restore(); }
  }
  // Eine Felsnadel mit Horst; unten löst sie sich im Dunst auf
  function felsBild(q, n) {
    const z = kern.wuerfel(n * 17 + 3), l = [], r = []; for (let i = 0; i <= 9; i += 1) { const y = -5.6 + i * 1.35, b = 0.25 + i * 0.13 + 0.25 * z(); l.push([-b + 0.2 * z(), y]); r.push([b + 0.2 * z(), y + 0.3 * z()]); }
    eck(q, [...l, ...[...r].reverse()], "#667a78"); eck(q, [l[0], ...r, [0.35, 6.55]], "#52666a"); for (let i = 1; i < 8; i += 1) { const [x, y] = l[i]; eck(q, [[x, y], [x + 0.5, y + 0.15], [x + 0.28, y + 0.62], [x + 0.05, y + 0.4]], "#7f9189"); }
    oval(q, 0.05, -5.6, 0.72, 0.2, "#4b3b33"); for (let i = 0; i < 9; i += 1) { const w = i / 8 * Math.PI; linie(q, [[Math.cos(w) * 0.6, -5.6], [Math.cos(w + 0.3) * 0.86, -5.76 + 0.2 * z()]], 0.045, "#5f4a3d"); }
    if (n === 2) { linie(q, [[-0.7, -1.5], [-1.4, -2.3], [-1.35, -3.1]], 0.12, "#4d5553"); linie(q, [[-1.15, -2], [-1.8, -2.35]], 0.07, "#4d5553"); linie(q, [[-1.38, -2.7], [-1, -3.1]], 0.05, "#4d5553"); }
    q.globalCompositeOperation = "destination-out"; const v = q.createLinearGradient(0, -1, 0, 6.4); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,1)"); q.fillStyle = v; q.fillRect(-3, -1, 6, 8); q.globalCompositeOperation = "source-over";
  }
  // Ein Heissluftballon: Hülle mit Bahnen, Brenner, Korb, darin eine Ziege. Oberkante bei y = −2,5.
  function heissBild(q, [a, b]) {
    q.save(); q.beginPath(); q.moveTo(-0.42, 1.35); q.bezierCurveTo(-1.1, 0.7, -1.72, 0.1, -1.72, -0.85); q.bezierCurveTo(-1.72, -1.95, -0.95, -2.5, 0, -2.5); q.bezierCurveTo(0.95, -2.5, 1.72, -1.95, 1.72, -0.85); q.bezierCurveTo(1.72, 0.1, 1.1, 0.7, 0.42, 1.35); q.closePath(); q.save(); q.clip(); q.fillStyle = a; q.fillRect(-2, -2.6, 4, 4);
    for (const k of [-1.15, 0, 1.15]) { q.fillStyle = b; q.beginPath(); q.moveTo(k * 0.14, -2.55); q.quadraticCurveTo(k * 1.4 - 0.3, -0.8, k * 0.28 - 0.12, 1.4); q.lineTo(k * 0.28 + 0.12, 1.4); q.quadraticCurveTo(k * 1.4 + 0.3, -0.8, k * 0.14, -2.55); q.fill(); }
    q.fillStyle = "rgba(40,10,40,.2)"; q.beginPath(); q.ellipse(1.25, -0.4, 1, 2.2, 0.12, 0, TAU); q.fill(); q.globalAlpha = 0.28; oval(q, -0.85, -1.5, 0.42, 0.62, "#fff", 0.6); q.restore(); q.restore();
    kasten(q, -0.5, 1.26, 1, 0.16, 0.05, "#6b4632"); linie(q, [[-0.42, 1.4], [-0.32, 1.95]], 0.035, "#4b3630"); linie(q, [[0.42, 1.4], [0.32, 1.95]], 0.035, "#4b3630"); eck(q, [[-0.09, 1.7], [0.1, 1.45], [0.09, 1.72]], "#ffd36b");
    oval(q, 0.03, 1.82, 0.13, 0.17, "#f7f1e4"); oval(q, 0.12, 1.88, 0.11, 0.08, "#efe2cf"); linie(q, [[-0.04, 1.68], [-0.12, 1.5]], 0.045, "#8a7460"); linie(q, [[0.05, 1.67], [0.04, 1.49]], 0.045, "#8a7460"); rund(q, 0.05, 1.79, 0.025, "#222");
    kasten(q, -0.38, 1.92, 0.76, 0.56, 0.08, "#b57a45"); kasten(q, -0.42, 1.9, 0.84, 0.12, 0.05, "#8d5a34"); for (let i = 0; i < 3; i += 1) linie(q, [[-0.34, 2.12 + i * 0.12], [0.34, 2.12 + i * 0.12]], 0.025, "#97623a");
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt, y nach oben)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 300; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0; p.wuchs = o.wuchs || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t + (o.vx || 0), Math.sin(w) * t + (o.vy || 0), (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), Array.isArray(farbe) ? farbe[i % farbe.length] : farbe, o.eckig ? { ...o, w: Math.random() * 6, wd: zufallig(-14, 14) } : o); } }
  const rauch = (x, y, n, tempo, farbe, o = {}) => funken(x, y, n, tempo, farbe, { leben: 0.7, r: 0.16, bremse: 3, wuchs: 1.6, ...o });
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x: clamp(x, -4.2, 4.2), y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), k = p.leben / p.max, r = Math.max(0.5, p.r * view.s * (p.wuchs ? 1 + p.wuchs * (1 - k) : Math.min(1, k * 1.6))); if (y < -20 || y > view.cssH + 20) continue; g.globalAlpha = p.wuchs ? k * 0.7 : Math.min(1, k * 2); g.fillStyle = p.f;
      if (p.eckig) { const c = Math.cos(p.w) * r, s = Math.sin(p.w) * r, h = 0.55 * Math.cos(p.w * 1.7); g.beginPath(); g.moveTo(x - c + s * h, y - s - c * h); g.lineTo(x + c + s * h, y + s - c * h); g.lineTo(x + c - s * h, y + s + c * h); g.lineTo(x - c - s * h, y - s + c * h); g.fill(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function schreibe(text, x, y, gr, farbe, rand = "rgba(24,14,34,.7)") { g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = Math.max(2, gr * 0.17); g.strokeStyle = rand; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); }
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y + weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); schreibe(q.text, x, Math.max(view.oben + 14, y), Math.max(15, q.gr * view.s) * k, q.farbe); }
    // Eine neue Gegend stellt sich vor
    const b = state.schild; if (b && state.zeit - b.t < 2.2) { const t = state.zeit - b.t, gr = clamp(view.s * 0.78, 19, 34); g.globalAlpha = Math.min(1, t * 6, (2.2 - t) * 3); schreibe(b.text, view.ox, view.oben + (view.quer ? 14 : 66) + gr - (1 - weich(t * 5)) * 12, gr, "#fff"); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Der Himmel, je Gegend: Farbe, ferne Dinge, Wolken in Ebenen
  // ---------------------------------------------------------------------------
  // Dinge in einer fernen Ebene: par sagt, wie viel sie von der Bewegung mitmachen,
  // zelle, auf wie viele Einheiten Höhe eines kommt.
  function ebene(par, zelle, saat, spalten, fn) {
    const c = view.cam * par, von = Math.floor(c / zelle) - 1, bis = Math.ceil((c + view.hoch) / zelle) + 1, n = Math.max(1, Math.round(view.breit / 5 * spalten));
    for (let r = von; r <= bis; r += 1) for (let i = 0; i < n; i += 1) { const h = r * 31.7 + i * 7.3 + saat, x = ((i + streu(h)) / n * 2 - 1) * (view.breit + 1.5), y = (r + streu(h + 1.9)) * zelle - c; fn(view.ox + x * view.s, view.uy - y * view.s, streu(h + 3.7), streu(h + 5.1), r * 13 + i); }
  }
  const wolkenEbene = (i, par, zelle, saat, spalten, k, a, treib) => ebene(par, zelle, saat, spalten, (x, y, u, v) => { g.globalAlpha = a; lege(inGroesse(B.wolken[i][Math.floor(u * 3) % 3], v < 0.5 ? k * 0.85 : k * 1.1), x + Math.sin(state.zeit * 0.05 + v * 9) * treib * view.s, y); });
  // Was hoch über seinem Anfang liegt, gehört nicht mehr ins Bild: wo ein Panorama steht
  function panorama(c, h, welt, par, a) { const y = view.uy + (view.cam - welt) * par * view.s - h * view.s; if (y > view.cssH) return; g.globalAlpha = a; g.drawImage(c, 0, Math.round(y * view.dpr) / view.dpr, c.width / view.dpr, c.height / view.dpr); g.globalAlpha = 1; }
  const KULISSE = [
    (a, von) => { wolkenEbene(0, 0.3, 6, 3, 1, 0.8, a * 0.75, 1.5); panorama(B.dorf, 9, von - 0.6, 0.6, a); if (von > 0) for (let i = -Math.ceil(view.breit / 3); i <= view.breit / 3 + 1; i += 1) { g.globalAlpha = a; lege(inGroesse(B.wolken[0][Math.abs(i) % 2], 1.35), view.ox + i * 3.1 * view.s, view.uy + ((view.cam - von) * 0.6 + 0.5 + (i % 2 ? 0.4 : 0)) * view.s); } },
    (a, von) => { wolkenEbene(1, 0.2, 5, 21, 1, 0.7, a * 0.6, 1); panorama(B.gipfel, 7, von - 3, 0.35, a); wolkenEbene(1, 0.55, 5.5, 8, 1, 1.25, a * 0.9, 2.5); },
    (a) => { for (const [par, k, s, al] of [[0.28, 0.72, 5, 0.45], [0.5, 1.1, 14, 0.85]]) { ebene(par, 9, s, 1.6, (x, y, u) => { g.globalAlpha = a * al; lege(inGroesse(B.fels[Math.floor(u * 3) % 3], k, u < 0.5), x, y + 3 * view.s); }); wolkenEbene(2, par * 1.15, 6, s + 2, 1, k * 1.2, a * 0.5, 1.5); } },
    (a) => { wolkenEbene(3, 0.25, 3.6, 4, 1.4, 1.3, a * 0.3, 0.8); wolkenEbene(3, 0.55, 6, 17, 1, 1.9, a * 0.36, 1.6); },
    (a) => { ebene(0.18, 2.6, 6, 1.1, (x, y, u) => { g.globalAlpha = a * 0.75; lege(inGroesse(B.schleier, u < 0.5 ? 0.95 : 1.3), x + Math.sin(state.zeit * 0.04 + u * 9) * 14, y); }); ebene(0.22, 11, 40, 1.2, (x, y, u) => { g.globalAlpha = a * 0.8; lege(inGroesse(B.heiss[Math.floor(u * 3) % 3], u < 0.5 ? 0.22 : 0.3), x, y + Math.sin(state.zeit * 0.5 + u * 9) * 5); }); wolkenEbene(4, 0.5, 7, 12, 1, 1.2, a * 0.7, 2); },
    // Der Rand der Erde sinkt weg
    (a, von) => { const h = 4.4 - (view.cam - von) * 0.09; if (h < 0) return; g.globalAlpha = a; const y = view.uy - h * view.s; g.drawImage(B.erde, 0, Math.round(y * view.dpr) / view.dpr, B.erde.width / view.dpr, B.erde.height / view.dpr); },
  ];
  function maleHimmel() {
    const p = Math.max(0, (view.cam + 5.5) / K.GEGEND), nr = Math.floor(p), t = weich((p - nr - 0.86) / 0.14); gegendMalen(nr % 6); if (p - nr > 0.5) { gegendMalen((nr + 1) % 6); if (p - nr > 0.6) himmelMalen(nr + 1); }
    for (const [n, a] of t > 0 ? [[nr, 1], [nr + 1, t]] : [[nr, 1]]) {
      const i = n % 6; if (n === nr && t > 0.98) continue; g.globalAlpha = a; const c = himmelMalen(n); g.drawImage(c, 0, 0, c.width / view.dpr, c.height / view.dpr);
      const k = n === nr ? 1 - t : t; KULISSE[i](k, n * K.GEGEND); if (n >= 6) { g.globalAlpha = k * 0.34; g.fillStyle = "#0b0c34"; g.fillRect(0, 0, view.cssW, view.cssH); }
    }
    g.globalAlpha = 1; return { nr, t, i: (t > 0.5 ? nr + 1 : nr) % 6 };
  }
  // Die Ränder des Spielfelds: Wolkenwände, im Dorf zwei Maste mit Lampions, im Weltraum Steine
  function maleWaende(H) {
    for (const s of [-1, 1]) {
      const x = view.ox + s * 6.05 * view.s, h = 5.9; for (let r = Math.floor(view.cam / h) - 1; r <= Math.ceil((view.cam + view.hoch) / h) + 1; r += 1) {
        const y0 = r * h + 3; if (y0 < 14) continue; const [, y] = zuBild(0, y0); if (y < -4.5 * view.s || y > view.cssH + 4.5 * view.s) continue;
        for (const [i, a] of H.t > 0 ? [[H.nr % 6, H.t > 0.98 ? 0 : 1], [(H.nr + 1) % 6, H.t]] : [[H.nr % 6, 1]]) if (a > 0) { g.globalAlpha = a; if (B.wand[i]) lege(inGroesse(B.wand[i], 1, s > 0), x, y); else for (let k = 0; k < 6; k += 1) { const u = streu(r * 9 + k + s * 40); lege(B.stein[k % 3], x + s * (u * 1.4 - 0.7) * view.s, y + (k - 2.5) * 1.1 * view.s, 0.6 + 0.6 * u, state.zeit * (u - 0.5) * 0.6 + k); } } g.globalAlpha = 1;
      }
    }
    if (view.cam < 14) {
      for (const s of [-1, 1]) { const [x, y] = zuBild(s * 5.02, 11.6), [, b] = zuBild(0, -2); linie(g, [[x, y], [x, b]], 0.16 * view.s, "#8a5a44"); for (let k = 0; k < 22; k += 1) { const yy = y + k * 0.62 * view.s; if (yy > view.cssH + 20) break; linie(g, [[x - 0.08 * view.s, yy + 0.16 * view.s], [x + 0.08 * view.s, yy]], 0.07 * view.s, "#f6efdf"); } rund(g, x, y - 0.1 * view.s, 0.2 * view.s, "#f7b733"); }
      const [xl, y] = zuBild(-5.02, 11.4), [xr] = zuBild(5.02, 0), tief = 1.7 * view.s, n = 11; if (y < view.cssH + 30) { g.strokeStyle = "rgba(90,50,50,.7)"; g.lineWidth = Math.max(1, 0.035 * view.s); g.beginPath(); g.moveTo(xl, y); g.quadraticCurveTo(view.ox, y + tief * 2, xr, y); g.stroke();
        for (let i = 1; i < n; i += 1) { const t = i / n, x = lerp(xl, xr, t), yy = y + tief * 4 * t * (1 - t), w = Math.sin(state.zeit * 1.6 + i) * 0.08, f = STOFF[i % 5]; g.save(); g.translate(x, yy); g.rotate(w); oval(g, 0, 0.3 * view.s, 0.22 * view.s, 0.26 * view.s, f[2]); oval(g, -0.02 * view.s, 0.29 * view.s, 0.19 * view.s, 0.25 * view.s, f[0]); oval(g, 0, 0.3 * view.s, 0.09 * view.s, 0.22 * view.s, f[1]); g.restore(); } }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Dinge in der Luft
  // ---------------------------------------------------------------------------
  const STRAHL = []; let reihenN = 0;
  // Stehen von ihr aus mehrere Ballone hintereinander, leuchten sie auf: jetzt!
  function reihenLicht(S, dt) {
    let am = 0; for (const b of S.bal) b._n = 0; if (S.mag > 0 && !S.aus) for (const b of S.bal) { const lx = b.x - S.x, ly = b.y - S.y, l = kern.laenge(lx, ly); if (l > K.WEIT || l < 0.2 || b.y < S.cam - 0.3) continue; const im = S.bal.filter((q) => q.y > S.cam - 0.6 && kern.trifft(S.x, S.y, lx / l, ly / l, q)), n = im.length; if (n > 1) for (const q of im) q._n = Math.max(q._n, n); am = Math.max(am, n); }
    for (const b of S.bal) b._l = lerp(b._l || 0, b._n > 1 ? Math.min(1, 0.4 + 0.2 * (b._n - 1)) : 0, Math.min(1, dt * 16)); reihenN = am;
  }
  function maleBallone(S, f) {
    const schraeg = clamp(S.wind * 0.05, -0.3, 0.3);
    for (const b of S.bal) {
      const [x, y] = zuBild(lerp(b.px, b.x, f), lerp(b.py, b.y, f)); if (y > view.cssH + 60 || y < -60) continue; const r = b.r * view.s, w = Math.sin(b.p) * 0.07 + schraeg;
      if (b._l > 0.03) { g.globalAlpha = b._l; lege(B.schein, x, y, b.r * (1.5 + 0.12 * Math.sin(state.zeit * 11 + b.id))); g.globalAlpha = 1; }
      const uy = y + r * 1.2, zx = Math.sin(b.p * 1.3) * r * 0.25 - S.wind * 0.05 * r; g.strokeStyle = b.wert > 1 ? "rgba(210,220,240,.8)" : "rgba(50,30,50,.5)"; g.lineWidth = Math.max(1, 0.03 * view.s); g.beginPath(); g.moveTo(x - Math.sin(w) * r, uy); g.quadraticCurveTo(x + zx, uy + r * 0.55, x - zx * 1.4, uy + r * 1.15); g.stroke();
      if (b.wert > 1) { kasten(g, x - zx * 1.4 - r * 0.2, uy + r * 1.1, r * 0.4, r * 0.34, r * 0.06, "#e8ecf6"); kasten(g, x - zx * 1.4 - r * 0.2, uy + r * 1.24, r * 0.4, r * 0.08, 0, "#e4483d"); }
      lege(b.wert > 1 ? B.wetter : B.ballon[b.f % 5], x, y, b.r * (1 + 0.05 * (b._l || 0)), w);
    }
  }
  // Ein Rabe. Solange er wartet, schaut nur der Kopf aus der Wand.
  function maleRabe(f, x, y, helm) {
    const r = view.s, s = f.vx > 0 ? 1 : -1, wart = f.warte > 0, schau = wart ? weich((56 - f.warte) / 12) : 1, zurueck = wart && f.warte < 16 ? 0.22 : 0;
    g.save(); g.translate(x - (wart ? s * (1 - schau) * 0.9 * r + s * zurueck * r : 0), y); g.scale(s * r, r); if (!wart) g.rotate(clamp(-f.vy * 0.12, -0.3, 0.3));
    const fl = Math.sin(f.p * 1.15), F = "#23232f", H = "#3b3c50", L = "#5b5d78"; // Flügel schlagen, der Leib hebt sich dagegen
    g.translate(0, wart ? 0 : fl * 0.05); eck(g, [[-0.42, -0.02], [-0.98, -0.12], [-0.92, 0.04], [-1, 0.16], [-0.4, 0.16]], F);
    if (!wart) eck(g, [[0.2, -0.04], [-0.3, -0.05], [-0.75, -0.75 * fl - 0.16], [-0.42, -0.86 * fl - 0.12], [-0.2, -1.02 * fl - 0.1], [0.08, -0.7 * fl]], F);
    oval(g, -0.05, 0.04, 0.5, 0.27, F, 0.08); oval(g, 0, 0.1, 0.36, 0.14, H, 0.08); rund(g, 0.42, -0.12, 0.23, F); oval(g, 0.36, -0.19, 0.12, 0.08, H, -0.4);
    const auf = wart ? (Math.sin(state.zeit * 9) > 0.5 ? 0.07 : 0) : fl > 0.5 ? 0.05 : 0; eck(g, [[0.58, -0.2], [0.94, -0.1 - auf], [0.58, -0.07]], "#f2a93b"); eck(g, [[0.58, -0.08], [0.88, -0.05 + auf], [0.57, 0]], "#cf8327");
    rund(g, 0.48, -0.17, 0.075, "#fff"); rund(g, 0.505, -0.165, 0.042, "#c22d2d"); linie(g, [[0.38, -0.3], [0.56, -0.22]], 0.045, F);
    if (!wart) eck(g, [[0.22, 0], [-0.28, 0.04], [-0.62, -0.92 * fl], [-0.36, -1.02 * fl], [-0.1, -1.16 * fl], [0.12, -0.8 * fl]], L);
    if (helm) { g.translate(0.4, -0.3); g.rotate(-0.18); g.scale(0.62, 0.62); maleHelm(g); }
    g.restore();
  }
  function maleSatellit(f, x, y, dreh = 0) {
    const r = view.s * f.r / 0.6, an = f.warte > 0 ? Math.sin(state.zeit * 18) > 0 : Math.sin(state.zeit * 7) > 0; g.save(); g.translate(x, y); g.rotate(Math.sin(f.p * 0.12) * 0.35 + dreh); g.scale(r, r);
    for (const s of [-1, 1]) { linie(g, [[s * 0.25, 0], [s * 0.5, 0]], 0.08, "#aeb6c8"); kasten(g, s > 0 ? 0.42 : -1.02, -0.27, 0.6, 0.54, 0.03, "#243a86"); kasten(g, s > 0 ? 0.45 : -0.99, -0.24, 0.54, 0.48, 0.02, "#3f62c9"); g.fillStyle = "#1d2f70"; for (let i = 1; i < 3; i += 1) g.fillRect((s > 0 ? 0.45 : -0.99) + i * 0.18 - 0.012, -0.24, 0.024, 0.48); g.fillRect(s > 0 ? 0.45 : -0.99, -0.012, 0.54, 0.024); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(s > 0 ? 0.47 : -0.97, -0.22, 0.14, 0.2); }
    kasten(g, -0.29, -0.34, 0.58, 0.68, 0.07, "#a87420"); kasten(g, -0.29, -0.34, 0.48, 0.6, 0.07, "#e4ad3d"); linie(g, [[-0.2, -0.1], [0.12, -0.02], [-0.12, 0.12], [0.1, 0.22]], 0.03, "#f8d98c"); oval(g, 0, 0.42, 0.24, 0.1, "#dfe5f0"); oval(g, 0, 0.44, 0.17, 0.06, "#8f9ab4"); linie(g, [[0, -0.34], [0, -0.58]], 0.04, "#aeb6c8"); rund(g, 0, -0.62, 0.075, an ? "#ff4b3a" : "#7a2a26");
    if (an) { g.globalAlpha = 0.35; rund(g, 0, -0.62, 0.2, "#ff6a50"); g.globalAlpha = 1; } g.restore();
  }
  function maleHeiss(S, f) { for (const q of S.heiss) { const [x, y] = zuBild(lerp(q.px, q.x, f), lerp(q.py, q.y, f)), druck = S.sitzt === q.id ? 0.05 * Math.max(0, 1 - q.last * 2.5) + 0.02 : 0, matt = q.fort ? 0.08 * Math.sin(state.zeit * 26) : 0; if (!druck && !matt) { lege(B.heiss[q.f], x, y + 2.5 * view.s); continue; } g.save(); g.translate(x, y); g.scale(1 + druck + matt, 1 - druck * 1.4 - Math.abs(matt)); lege(B.heiss[q.f], 0, 2.5 * view.s, 1); g.restore(); } }
  // Gewitterwolken: erst dunkel, dann leuchtet es darin immer schneller, kleine Funken tasten hinab, dann schlägt es ein
  function maleWolken(S, f) {
    for (const w of S.wolke) {
      const [x, y] = zuBild(lerp(w.px, w.x, f), lerp(w.py, w.y, f)), t = w.t + f - 50, k = clamp(t / K.LADEN, 0, 1), da = Math.min(weich(w.t / 34), (w.mal || 0) >= 1 ? 1 - clamp((w.t - 128) / 26, 0, 1) : 1), zitter = t > 0 && t < K.LADEN ? Math.sin(state.zeit * 60) * k * 0.05 * view.s : 0;
      g.globalAlpha = da; lege(B.gewitter[w.id % 2], x + zitter, y - 0.3 * view.s, 0.6 + 0.4 * da);
      if (t <= 0 && Math.sin(state.zeit * 3.1 + w.id) > 0.93) { g.globalCompositeOperation = "lighter"; g.globalAlpha = da * 0.35; lege(B.ladung, x + 0.5 * view.s, y - 0.2 * view.s, 0.7); g.globalCompositeOperation = "source-over"; }
      if (t > 0 && t < K.LADEN + K.SCHLAG) {
        const fl = 0.55 + 0.45 * Math.sin(k * k * 46); g.globalCompositeOperation = "lighter"; g.globalAlpha = clamp(k * 1.1, 0, 1) * (w.schlag > 0 ? 1 : fl) * 0.95 * (state.endet ? clamp(1.2 - (state.zeit - state.endet), 0, 1) : 1); lege(B.ladung, x, y - 0.2 * view.s, 1); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
        if (t < K.LADEN) { const l = (0.5 + 4.5 * k * k) * view.s, n = 2 + Math.round(3 * k); g.globalAlpha = 0.35 + 0.55 * k; for (let i = 0; i < n; i += 1) zacken(x + (i / (n - 1) - 0.5) * 1.05 * view.s, y + 0.55 * view.s, y + 0.55 * view.s + l * (0.6 + 0.4 * streu(i + Math.floor(state.zeit * 14))), 0.028, "#e6dcff", 0.12); g.globalAlpha = 1; }
      }
    }
    g.globalAlpha = 1;
  }
  function zacken(x, von, bis, dick, farbe, weit) { const n = Math.max(3, Math.round((bis - von) / (0.55 * view.s))), l = [[x, von]]; const z = Math.floor(state.zeit * 26); for (let i = 1; i <= n; i += 1) l.push([x + (streu(i * 3.1 + z + x) - 0.5) * 2 * weit * view.s, lerp(von, bis, i / n)]); linie(g, l, Math.max(1, dick * view.s), farbe); return l; }
  function maleBlitze(S) {
    for (const w of S.wolke) if (w.schlag > 0) {
      const [x, y] = zuBild(w.x, w.y), hell = w.schlag / K.SCHLAG * (state.endet ? clamp(1.1 - (state.zeit - state.endet) * 1.5, 0, 1) : 1); if (hell <= 0) continue; g.globalAlpha = 0.28 * hell; g.fillStyle = "#cfc4ff"; g.fillRect(x - K.SPALT * view.s, y, 2 * K.SPALT * view.s, view.cssH - y); g.globalAlpha = Math.min(1, hell * 1.6);
      zacken(x, y + 0.4 * view.s, view.cssH + 10, 0.42, "rgba(170,150,255,.55)", 0.28); const l = zacken(x, y + 0.4 * view.s, view.cssH + 10, 0.17, "#fff", 0.28); for (let i = 2; i < l.length - 1; i += 4) linie(g, [l[i], [l[i][0] + (i % 8 ? 0.5 : -0.5) * view.s, l[i][1] + 0.5 * view.s], [l[i][0] + (i % 8 ? 0.62 : -0.62) * view.s, l[i][1] + 1.1 * view.s]], 0.05 * view.s, "#e6dcff"); g.globalAlpha = 1;
    }
  }
  function maleStrahl(dt) {
    for (let i = STRAHL.length - 1; i >= 0; i -= 1) { const q = STRAHL[i]; q.t += dt; if (q.t > q.lang) { STRAHL.splice(i, 1); continue; } const k = 1 - q.t / q.lang, [x, y] = zuBild(q.x, q.y), L = K.WEIT * view.s; g.save(); g.translate(x, y); g.rotate(-q.w);
      const v = g.createLinearGradient(0, 0, L, 0); v.addColorStop(0, "rgba(255,250,215,.95)"); v.addColorStop(0.5, "rgba(255,232,150,.6)"); v.addColorStop(1, "rgba(255,220,130,0)"); g.globalAlpha = k; g.fillStyle = v; g.beginPath(); const d = q.dick * view.s * k; g.moveTo(0.9 * view.s, -0.16 * d); g.lineTo(L, -0.36 * d); g.lineTo(L, 0.36 * d); g.lineTo(0.9 * view.s, 0.16 * d); g.fill();
      // Mündungsfeuer
      g.translate(1.15 * view.s, 0); const r = (0.5 + 0.35 * k) * view.s * (0.7 + 0.3 * q.dick); g.fillStyle = "#fff6cf"; g.beginPath(); for (let n = 0; n < 10; n += 1) { const w = n / 10 * TAU, l = r * (n % 2 ? 0.42 : n === 0 ? 1.5 : 1); g.lineTo(Math.cos(w) * l, Math.sin(w) * l); } g.fill(); rund(g, 0, 0, r * 0.42, "#ffb53c"); g.restore(); }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Die Kanonierin
  // ---------------------------------------------------------------------------
  // w: wohin das Rohr zeigt (Bildwinkel); stoss: wie weit es noch zurückgefahren
  // ist; duck: gestaucht nach dem Schuss; leer: das Rohr klickt nur.
  const fig = { w: Math.PI / 2, ziel: Math.PI / 2, stoss: 0, duck: 0, duckW: 0, leer: 0, neig: 0, blinz: 2, schal: [] };
  function figTakt(S, dt) {
    if (maus.da && state.phase === "spiel" && !state.autopilot && !state.endet) { const [x, y] = zuBild(S.x, S.y); if (Math.hypot(maus.x - x, maus.y - y) > 14) fig.ziel = Math.atan2(maus.y - y, maus.x - x); }
    fig.w += kern.dreh(fig.ziel, fig.w) * Math.min(1, dt * 26); fig.stoss = Math.max(0, fig.stoss - dt * 5.5); fig.duck = Math.max(0, fig.duck - dt * 4.2); fig.leer = Math.max(0, fig.leer - dt); fig.neig = lerp(fig.neig, S.sitzt || !S.los ? 0 : clamp(S.vx * 0.045, -0.4, 0.4), Math.min(1, dt * 9)); fig.blinz -= dt; if (fig.blinz < -0.12) fig.blinz = zufallig(1.4, 4);
    // Der Schal: eine Kette von Punkten, die der ersten nachläuft
    const L = fig.schal, ax = lerp(S.px, S.x, state.f || 0) - 0.05, ay = lerp(S.py, S.y, state.f || 0) + 0.34; if (L.length !== 8 || Math.hypot(L[0].x - ax, L[0].y - ay) > 3) { L.length = 0; for (let i = 0; i < 8; i += 1) L.push({ x: ax - i * 0.05, y: ay - i * 0.14, vx: 0, vy: 0 }); }
    L[0].x = ax; L[0].y = ay; const luft = S.wind * 0.9 + (S.sitzt || !S.los ? Math.sin(state.zeit * 2) * 0.6 : 0); for (let i = 1; i < 8; i += 1) { const p = L[i], v = L[i - 1]; p.vx += (luft + Math.sin(state.zeit * 9 - i) * 1.4 - p.vx * 3) * dt * 2.4; p.vy += (-5.5 - p.vy * 2.4) * dt; p.x += p.vx * dt; p.y += p.vy * dt; const dx = p.x - v.x, dy = p.y - v.y, l = Math.hypot(dx, dy) || 1e-3; if (l > 0.18) { const nx = v.x + dx / l * 0.18, ny = v.y + dy / l * 0.18; p.vx += (nx - p.x) / Math.max(dt, 0.008) * 0.25; p.vy += (ny - p.y) / Math.max(dt, 0.008) * 0.25; p.x = nx; p.y = ny; } }
  }
  function maleHelm(q, rauchig) { q.save(); oval(q, 0, 0.02, 0.4, 0.12, rauchig ? "#15151b" : "#b97f1f"); q.beginPath(); q.ellipse(0, 0, 0.36, 0.36, 0, Math.PI, TAU); q.closePath(); q.fillStyle = rauchig ? "#24242c" : "#eab13a"; q.fill(); q.beginPath(); q.ellipse(-0.1, -0.03, 0.2, 0.27, 0, Math.PI, TAU); q.closePath(); q.fillStyle = rauchig ? "#34343f" : "#ffd978"; q.fill(); kasten(q, -0.05, -0.44, 0.1, 0.44, 0.05, rauchig ? "#1b1b22" : "#c8322b"); q.fillStyle = rauchig ? "#3c3c48" : "#fff3d0"; q.beginPath(); for (let i = 0; i < 10; i += 1) { const w = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.045 : 0.1; q.lineTo(Math.cos(w) * r, Math.sin(w) * r - 0.14); } q.fill(); q.restore(); }
  function maleSchal(russ) { const L = fig.schal; if (L.length < 2) return; for (let i = 1; i < L.length; i += 1) { const a = zuBild(L[i - 1].x, L[i - 1].y), b = zuBild(L[i].x, L[i].y); linie(g, [a, b], (0.2 - i * 0.008) * view.s, russ ? "#26262e" : i % 2 ? "#2ba39b" : "#f6efdf"); } }
  // Die Figur an der Stelle (x, y) im Bild. o: { russ, ohneHelm, ohneRohr, gross (Augen), arme }
  function maleFigur(S, x, y, o = {}) {
    const s = view.s, faellt = S.vy < -5 && !S.sitzt, R = o.russ, haut = R ? "#2b2a31" : "#f3c39d", jacke = R ? "#1f1f27" : "#c8322b", dunkel = R ? "#17171d" : "#96231f", hell = R ? "#2f2f39" : "#f6efdf", hose = R ? "#1a1a21" : "#2b3a5e", w = fig.w, hoch = Math.sin(w) < -0.35;
    const rohr = () => {
      if (o.ohneRohr) return; g.save(); g.translate(0, 0.27); g.rotate(w); g.scale(0.9, 0.9); g.translate(0.1 - 0.3 * weich(fig.stoss) + (fig.leer > 0 ? Math.sin(fig.leer * 60) * 0.03 : 0), 0);
      const kopf = Math.abs(w) > Math.PI / 2 ? -1 : 1; g.scale(1, kopf); kasten(g, -0.32, -0.29, 0.34, 0.58, 0.2, R ? "#17171d" : "#262b42"); eck(g, [[-0.12, -0.3], [1.02, -0.24], [1.02, 0.24], [-0.12, 0.3]], R ? "#22222a" : "#3b4364"); eck(g, [[-0.12, -0.3], [1.02, -0.24], [1.02, -0.08], [-0.12, -0.1]], R ? "#2f2f39" : "#5a658f");
      kasten(g, -0.02, -0.32, 0.12, 0.64, 0.04, R ? "#33333d" : "#d59c33"); kasten(g, 0.94, -0.32, 0.2, 0.64, 0.06, R ? "#33333d" : "#e6b04a"); kasten(g, 0.94, -0.32, 0.2, 0.2, 0.06, R ? "#3d3d49" : "#ffdc86"); oval(g, 1.14, 0, 0.05, 0.22, "#14172a");
      // Die drei Kugeln im Rohr: so viele Schüsse sind noch da
      for (let i = 0; i < K.MAG; i += 1) { const cx = 0.25 + i * 0.265, da = i < S.mag, letzt = da && S.mag === 1 && Math.sin(state.zeit * 16) > 0; rund(g, cx, 0, 0.142, "#161a2e"); if (da) { rund(g, cx, 0, 0.112, letzt ? "#ff6a3a" : "#ffd45e"); rund(g, cx - 0.03, -0.035, 0.042, "#fff8dc"); } }
      g.restore();
    };
    g.save(); g.translate(x, y); g.scale(s * 1.1, s * 1.1); g.rotate(fig.neig + (o.dreh || 0));
    if (fig.duck > 0) { const k = Math.sin(fig.duck * fig.duck * Math.PI) * 0.17; g.rotate(fig.duckW); g.scale(1 - k, 1 + k * 0.8); g.rotate(-fig.duckW); }
    if (hoch) rohr();
    // Beine: Sie strampelt, wenn sie fällt, und lässt sie baumeln, wenn sie sitzt
    const z = state.zeit; for (const k of [-1, 1]) { const schwung = S.sitzt ? 0.12 * Math.sin(z * 3 + k) : faellt ? 0.5 * Math.sin(z * 17 + k * 1.6) : clamp(-S.vy * 0.02, -0.1, 0.16) + 0.08 * Math.sin(z * 4 + k); const kx = k * 0.17 + schwung * 0.2, fx = k * 0.2 + schwung * 0.6 - S.vx * 0.012, fy = S.sitzt ? 0.72 : 0.86 - Math.abs(schwung) * 0.12; linie(g, [[k * 0.15, 0.42], [kx, 0.62], [fx, fy - 0.08]], 0.19, hose); oval(g, fx + 0.05 * k, fy, 0.16, 0.1, R ? "#0f0f14" : "#1c2136"); }
    // Rumpf mit Knöpfen, Gürtel, Schulterklappen
    kasten(g, -0.39, -0.12, 0.78, 0.68, 0.27, dunkel); kasten(g, -0.39, -0.14, 0.7, 0.66, 0.27, jacke); kasten(g, -0.15, -0.1, 0.3, 0.6, 0.1, hell); if (!R) { for (let i = 0; i < 3; i += 1) for (const k of [-1, 1]) rund(g, k * 0.2, 0.03 + i * 0.16, 0.036, "#f7c04a"); } kasten(g, -0.39, 0.36, 0.78, 0.12, 0.04, R ? "#111116" : "#28202e"); kasten(g, -0.09, 0.345, 0.18, 0.15, 0.03, R ? "#3d3d49" : "#f7c04a"); for (const k of [-1, 1]) oval(g, k * 0.33, -0.08, 0.13, 0.07, R ? "#3d3d49" : "#f7c04a");
    // Kopf: zwei Zöpfe, Helm, Augen in Richtung Rohr
    const zopf = clamp(S.vy * 0.035, -0.35, 0.35), haar = R ? "#121217" : "#7a3f22"; for (const k of [-1, 1]) { linie(g, [[k * 0.27, -0.42], [k * 0.42, -0.3 + zopf], [k * (0.46 + Math.abs(zopf) * 0.3), -0.08 + zopf * 1.7]], 0.12, haar); rund(g, k * (0.46 + Math.abs(zopf) * 0.3), -0.06 + zopf * 1.7, 0.07, R ? "#26262e" : "#2ba39b"); }
    rund(g, 0, -0.43, 0.32, haut); if (!R) { oval(g, -0.19, -0.35, 0.065, 0.04, "#ee9f86"); oval(g, 0.19, -0.35, 0.065, 0.04, "#ee9f86"); }
    const ex = Math.cos(w) * 0.045, ey = Math.sin(w) * 0.045, zu = fig.blinz < 0 && !o.gross, gr = o.gross || (faellt && S.mag === 0 ? 1.25 : 1); for (const k of [-1, 1]) if (zu) linie(g, [[k * 0.12 - 0.05, -0.45], [k * 0.12 + 0.05, -0.45]], 0.03, R ? "#e8e4da" : "#3a2622"); else { oval(g, k * 0.12, -0.46, 0.075 * gr, 0.09 * gr, "#fff"); rund(g, k * 0.12 + ex, -0.46 + ey, 0.042, "#2a1c22"); }
    if (o.gross || (faellt && S.mag === 0)) oval(g, 0, -0.26, 0.06, 0.08, R ? "#e8e4da" : "#7c2a24"); else if (S.vy > 2 && S.los) { g.fillStyle = "#7c2a24"; g.beginPath(); g.arc(0, -0.31, 0.09, 0, Math.PI); g.fill(); } else linie(g, [[-0.06, -0.28], [0, -0.265], [0.07, -0.29]], 0.035, R ? "#e8e4da" : "#7c2a24");
    if (!o.ohneHelm) { g.save(); g.translate(0, -0.6 - 0.05 * fig.duck); maleHelm(g, R); g.restore(); }
    if (!hoch) rohr();
    // Die Hände am Rohr
    if (!o.ohneRohr) { const c = Math.cos(w), t = Math.sin(w), z0 = 0.26 * weich(fig.stoss); for (const [k, l] of [[-1, 0.12], [1, 0.52]]) { const hx = c * (l - z0) - t * 0.24 * -k, hy = 0.27 + t * (l - z0) + c * 0.24 * -k * 0.5; linie(g, [[k * 0.34, 0.02], [hx, hy]], 0.15, dunkel); rund(g, hx, hy, 0.09, R ? "#33333d" : "#fff8ea"); } }
    else for (const k of [-1, 1]) { const a = o.arme ?? 0; linie(g, [[k * 0.34, 0.02], [k * 0.62, 0.02 - 0.34 * Math.sin(a + k)]], 0.15, dunkel); rund(g, k * 0.62, 0.02 - 0.34 * Math.sin(a + k), 0.09, R ? "#33333d" : "#fff8ea"); }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Das Ende, je Grund: Nur das Unglück läuft noch, die Welt steht.
  // ---------------------------------------------------------------------------
  function maleEnde(S, t) {
    const [x, y] = zuBild(S.x, S.y), s = view.s, boden = view.cssH;
    if (S.grund === "unten" || S.grund === "leer") {
      // Unter dem Bildrand ist sie aufgeschlagen: Es rumst, dann kommt der Helm noch einmal hoch.
      const bx = clamp(x, view.ox - 4.2 * s, view.ox + 4.2 * s), k = t - 0.32; if (k < 0) return;
      if (S.grund === "leer") { const hoch = weich(k / 0.22) * 1.35 * s, fahne = weich((k - 0.35) / 0.25); g.save(); g.translate(bx, boden + 0.75 * s - hoch); g.rotate(-Math.PI / 2 + 0.12); g.scale(s, s); eck(g, [[-0.3, -0.3], [0.9, -0.24], [0.9, 0.24], [-0.3, 0.3]], "#3b4364"); eck(g, [[-0.3, -0.3], [0.9, -0.24], [0.9, -0.08], [-0.3, -0.1]], "#5a658f"); kasten(g, 0.82, -0.32, 0.2, 0.64, 0.06, "#e6b04a"); for (let i = 0; i < 3; i += 1) rund(g, 0.13 + i * 0.265, 0, 0.142, "#161a2e"); g.restore(); if (fahne > 0) { const fy = boden + 0.75 * s - hoch - 1.05 * s; linie(g, [[bx + 0.13 * s, fy], [bx + 0.2 * s, fy - 1.3 * s * fahne]], 0.06 * s, "#a9745a"); g.save(); g.translate(bx + 0.2 * s, fy - 1.3 * s * fahne); g.scale(fahne * (bx > view.ox ? -1 : 1), 1); g.rotate(Math.sin(t * 7) * 0.05); eck(g, [[0, 0], [1.7 * s, 0.06 * s], [1.62 * s, 0.4 * s], [1.72 * s, 0.76 * s], [0, 0.72 * s]], "#fff8ea"); g.scale(bx > view.ox ? -1 : 1, 1); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#c8322b"; g.font = `800 ${Math.round(0.5 * s)}px ${schriftArt()}`; g.fillText("LEER", (bx > view.ox ? -0.83 : 0.83) * s, 0.4 * s); g.restore(); } }
      const hx = clamp(bx + (S.grund === "leer" ? -1.3 : 0.3) * s * Math.min(1, k) * (bx > view.ox ? -1 : 1), view.ox - 4.7 * s, view.ox + 4.7 * s), hy = boden + 0.4 * s - (7.6 * k - 5.2 * k * k) * s; if (hy < boden + s) { g.save(); g.translate(hx, hy); g.scale(1.25 * s, 1.25 * s); g.rotate(k * 7); maleHelm(g); g.restore(); }
      return;
    }
    if (S.grund === "blitz") {
      const an = t < 0.62, knochen = an && Math.floor(t * 16) % 2 === 0; if (knochen) { maleKnochen(x, y); return; }
      const faellt = Math.max(0, t - 1.35), auf = Math.floor(t * 3.2) % 3 !== 0; const fy = y + 18 * faellt * faellt * s; if (!an) { g.globalAlpha = 0.8; lege(B.licht, x, fy, 0.8); g.globalAlpha = 1; } maleFigur(S, x, fy, { russ: !an, gross: an || auf ? 1.35 : 0, dreh: faellt * 0.7 }); if (!an && Math.random() < 0.4) rauch(S.x + zufallig(-0.2, 0.2), S.y + 0.9 - 18 * faellt * faellt, 1, 0.5, "#4a4a55", { vy: 1 }); return;
    }
    if (S.grund === "rabe") { const v = 2.2 * t - 11 * t * t; maleFigur(S, x + S.vx * 0.12 * t * s, y - v * s, { ohneHelm: t > 0.12, gross: 1.3, dreh: t * 4.5 }); return; }
    if (S.grund === "satellit") { const q = S.feind.find((f) => f.id === state.wer) || S.feind[0]; if (!q) return; const d = t * 1.1, qx = view.ox + (q.x + q.vx * 0.55 * d) * s, qy = view.uy - (q.y - view.cam + 0.25 * d) * s, w = t * t * 1.6; maleSatellit(q, qx, qy, w); g.save(); g.translate(qx, qy); g.rotate(w); maleFigur(S, 0, -0.55 * s, { gross: 1.3, ohneRohr: true, arme: t * 13 }); g.restore(); }
  }
  // Vom Blitz durchleuchtet
  function maleKnochen(x, y) {
    g.save(); g.translate(x, y); g.scale(view.s, view.s); const W = "#f4f0ff", D = "#241a4a"; g.globalAlpha = 0.9; lege0(1.7); g.globalAlpha = 1; kasten(g, -0.45, -0.2, 0.9, 0.82, 0.28, D); rund(g, 0, -0.45, 0.42, D); linie(g, [[-0.15, 0.5], [-0.3, 0.95]], 0.26, D); linie(g, [[0.15, 0.5], [0.3, 0.95]], 0.26, D); linie(g, [[-0.3, 0], [-0.85, -0.42]], 0.24, D); linie(g, [[0.3, 0], [0.85, -0.42]], 0.24, D);
    rund(g, 0, -0.48, 0.27, W); kasten(g, -0.14, -0.32, 0.28, 0.17, 0.05, W); for (const k of [-1, 1]) { rund(g, k * 0.11, -0.47, 0.08, D); linie(g, [[k * 0.14, 0.45], [k * 0.2, 0.68], [k * 0.3, 0.93]], 0.08, W); linie(g, [[k * 0.26, -0.03], [k * 0.55, -0.12], [k * 0.83, -0.42]], 0.08, W); } linie(g, [[0, -0.15], [0, 0.42]], 0.07, W); for (let i = 0; i < 4; i += 1) linie(g, [[-0.24 + i * 0.02, i * 0.1 - 0.02], [0.24 - i * 0.02, i * 0.1 - 0.02]], 0.055, W); for (let i = -1; i < 2; i += 1) linie(g, [[i * 0.07, -0.28], [i * 0.07, -0.18]], 0.02, D); g.restore();
  }
  const lege0 = (k) => { g.drawImage(B.licht.c, -2 * k, -2 * k, 4 * k, 4 * k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  let bildZeit = 0;
  function zeichnen() {
    if (!g || !view.cssW || !B) return; const S = lauf(); if (!S) return; const dt = clamp(state.zeit - bildZeit, 0, 0.05); bildZeit = state.zeit;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); state.f = f; view.cam = lerp(S.pcam, S.cam, f);
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0; g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.textAlign = "center";
    const H = maleHimmel(); if (wackel) g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, Math.cos(state.zeit * 57) * wackel * view.dpr);
    reihenLicht(S, dt); maleWelt(S, f, H, dt); maleTeile(); g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); maleZahlen();
  }
  const feindBild = (q, f) => { const [x, y] = zuBild(lerp(q.px, q.x, f), lerp(q.py, q.y, f)); if (q.art === "satellit") maleSatellit(q, x, y); else maleRabe(q, x, y, state.endet && S0().grund === "rabe" && q.id === state.wer && state.zeit - state.endet > 0.12); };
  const S0 = () => lauf();
  function maleWelt(S, f, H, dt) {
    const t = state.endet ? state.zeit - state.endet : 0; maleHeiss(S, f); for (const q of S.feind) if (q.warte > 0) feindBild(q, f); maleWaende(H); if (S.wolke.length) maleBlitze(S);
    if (!S.los && !state.demo && state.phase === "spiel") maleFingerzeig(S);
    maleBallone(S, f); for (const q of S.feind) if (!q.warte && !(t && S.grund === "satellit" && q.id === state.wer)) feindBild(q, f);
    maleStrahl(dt); if (t) maleEnde(S, t); else { const [x, y] = zuBild(lerp(S.px, S.x, f), lerp(S.py, S.y, f)); g.globalAlpha = 0.55; lege(inGroesse(B.licht, 0.62), x, y); g.globalAlpha = 1; maleSchal(); maleFigur(S, x, y); }
    schubSpur(S, dt); maleFahrt(S); maleWolken(S, f); maleWetter(S, H, dt); if (state.blitz > 0) { g.globalAlpha = state.blitz * (ruhig() ? 0.12 : 0.4); g.fillStyle = "#efeaff"; g.fillRect(-20, -20, view.cssW + 40, view.cssH + 40); g.globalAlpha = 1; }
  }
  // Im grossen Flug: Rauch hinter ihr her, und der Himmel zieht in langen Strichen vorbei
  let spurZ = 0;
  function schubSpur(S, dt) {
    if (!S.schub || S.vy <= K.RAMMT || S.aus) return; spurZ += dt * (ruhig() ? 14 : 34);
    while (spurZ >= 1) { spurZ -= 1; const k = clamp(S.vy / 20, 0.3, 1); rauch(S.x + zufallig(-0.16, 0.16), S.y - 0.75, 1, 0.35, Math.random() < 0.3 ? "#ffd08a" : "#fff6e4", { vy: -1.5, r: 0.1 + 0.13 * k, leben: 0.7 }); if (Math.random() < 0.6 * k) teil(S.x + zufallig(-0.2, 0.2), S.y - 0.7, zufallig(-1.4, 1.4), -zufallig(3, 8), zufallig(0.2, 0.45), 0.07, STOFF[1][Math.random() < 0.5 ? 0 : 1]); }
  }
  function maleFahrt(S) {
    const k = clamp((S.vy - 9) / 10, 0, 1) * (S.schub && !S.aus ? 1 : 0); if (k < 0.05) return; g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineWidth = Math.max(1, 0.055 * view.s); g.globalAlpha = 0.5 * k; g.beginPath();
    for (let i = 0; i < 16; i += 1) { const u = streu(i * 3.1), l = (1.2 + 2.4 * k) * (0.6 + 0.7 * streu(i + 60)) * view.s, x = view.ox + (u * 2 - 1) * Math.min(view.breit, 7) * view.s, h = view.cssH + 5 * view.s, y = ((streu(i + 200) * h + view.cam * view.s * (1.1 + 0.5 * streu(i + 90))) % h + h) % h - 3 * view.s; if (Math.abs(x - zuBild(S.x, 0)[0]) < 0.8 * view.s) continue; g.moveTo(x, y); g.lineTo(x, y - l); } g.stroke(); g.globalAlpha = 1;
  }
  // Wind als lange Striche, Regen im Gewitter
  const STRICHE = Array.from({ length: 14 }, (_, i) => ({ x: streu(i) * 2 - 1, y: streu(i + 40), v: 0.7 + 0.6 * streu(i + 80), l: 0.6 + streu(i + 120) }));
  function maleWetter(S, H, dt) {
    const stark = Math.min(1, Math.abs(S.wind) / 4); if (stark > 0.08) { g.strokeStyle = H.i === 1 ? "#fff" : "#dfe6ff"; g.lineCap = "round"; g.lineWidth = Math.max(1, 0.05 * view.s); g.globalAlpha = 0.55 * stark; g.beginPath(); for (const p of STRICHE) { p.x += S.wind * p.v * 1.6 * dt / view.breit; if (p.x > 1.3) { p.x = -1.3; p.y = Math.random(); } if (p.x < -1.3) { p.x = 1.3; p.y = Math.random(); } const x = view.ox + p.x * view.breit * view.s, y = ((p.y * view.cssH + view.cam * view.s * 0.8) % view.cssH + view.cssH) % view.cssH, l = p.l * 1.8 * view.s * Math.sign(S.wind); g.moveTo(x - l, y); g.quadraticCurveTo(x - l * 0.4, y - 0.14 * view.s, x, y); } g.stroke(); g.globalAlpha = 1; }
    if (H.i === 3) { const n = Math.round(view.cssW * view.cssH / 9000), k = S.wind * 0.03 + 0.05; g.strokeStyle = "rgba(190,205,255,.4)"; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < n; i += 1) { const u = streu(i * 1.7), l = (10 + 12 * streu(i + 9)) * (view.s / 38), y = (streu(i + 300) * view.cssH + state.zeit * (560 + 240 * u) + view.cam * view.s) % (view.cssH + 40) - 20, x = (u * view.cssW + y * k * 2) % view.cssW; g.moveTo(x, y); g.lineTo(x + l * k * 2, y + l); } g.stroke(); }
  }
  // Vor dem ersten Schuss: Ein Finger tippt auf die zwei Ballone, die untereinander stehen.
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
      else if (e.art === "gegend") { state.schild = { text: S.gegend < 6 ? GEGENDEN[e.ort].name : GEGENDEN[e.ort].nachts, t: state.zeit }; zahl(`+${e.gibt}`, 0, S.cam + 12.2, "#ffe27a", 0.72); ton("rueckstoss.gegend"); zittern(12); }
      else if (e.art === "feind") ton(e.sat ? "rueckstoss.funk" : "rueckstoss.rabe", { hoehe: zufallig(0.94, 1.08) }, 200);
      else if (e.art === "los") ton("rueckstoss.fluegel", { hoehe: e.sat ? 0.7 : 1 });
      else if (e.art === "rammt") { feindWeg(e.f); ruck(0.5); zittern(20); }
      else if (e.art === "gepickt") { fetzen(e.b); ton("rueckstoss.platz", { hoehe: 0.8 }); }
      else if (e.art === "rand") { rauch(e.s * 4.9, S.y, 6, 1.6, S.gegend % 6 === 5 ? "#6b7dc4" : GEGENDEN[S.gegend % 6].wolke[0]); ton("rueckstoss.rand", { hoehe: clamp(1.3 - e.v * 0.04, 0.8, 1.2) }, 120); }
      else if (e.art === "laden") ton("rueckstoss.laden", {}, 150);
      else if (e.art === "blitz") { if (!state.stumm) state.blitz = 1; ruck(0.5); ton("rueckstoss.blitz", { hoehe: zufallig(0.92, 1.08) }, 150); }
      else if (e.art === "wind") ton("rueckstoss.boee", { laut: 0.5 }, 600);
      else if (e.art === "landung") { fig.duck = 1; fig.duckW = Math.PI / 2; ton("rueckstoss.landung"); zittern(10); rauch(S.x, S.y - 0.6, 6, 1.2, "#fff"); }
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  function fetzen(b) { const f = b.wert > 1 ? ["#d5dce9", "#fff", "#e4483d"] : [STOFF[b.f % 5][0], STOFF[b.f % 5][1], STOFF[b.f % 5][2]]; funken(b.x, b.y, 11, 5, f, { eckig: true, r: 0.12, leben: 0.6, fall: 7, bremse: 2.2 }); funken(b.x, b.y, 5, 3.2, "#fff", { r: 0.07, leben: 0.25 }); }
  function feindWeg(f) { if (f.art === "rabe") { funken(f.x, f.y, 13, 3.4, ["#23232f", "#3b3c50", "#5b5d78"], { eckig: true, r: 0.15, leben: 1, fall: 2.4, bremse: 3 }); ton("rueckstoss.federn"); } else { funken(f.x, f.y, 14, 5, ["#e4ad3d", "#3f62c9", "#dfe5f0"], { eckig: true, r: 0.13, leben: 0.9, bremse: 1 }); ton("rueckstoss.blech"); } zahl("+2", f.x, f.y + 0.4, "#ffe27a", 0.66); }
  function schussBild(S, e) {
    const n = e.bal.length; fig.w = fig.ziel = -e.w; fig.stoss = 1; fig.duck = 1; fig.duckW = -e.w; if (!state.stumm) STRAHL.push({ x: e.x, y: e.y, w: e.w, t: 0, dick: 1 + 0.45 * e.hub, lang: 0.16 + 0.05 * e.hub }); ruck(0.3 + Math.min(0.4, n * 0.08) + 0.08 * e.hub);
    const mx = e.x + e.dx * 1.2, my = e.y + e.dy * 1.2, viel = ruhig() ? 8 : 20; rauch(mx, my, 5, 1.4, "#fff6e4", { vx: e.dx * 2, vy: e.dy * 2 });
    for (let i = 0; i < viel; i += 1) { const w = e.w + zufallig(-0.12, 0.12), v = zufallig(7, 21); teil(mx, my, Math.cos(w) * v, Math.sin(w) * v, zufallig(0.3, 0.75), zufallig(0.05, 0.1), STOFF[i % 5][i % 3 ? 0 : 1], { eckig: true, fall: 6, bremse: 2.4, w: Math.random() * 6, wd: zufallig(-16, 16) }); }
    // Der grosse Stoss: ein Ring aus Rauch bleibt stehen, wo sie eben noch war, und der Knall ist tiefer.
    if (e.hub) { const m = (ruhig() ? 5 : 8) + 3 * e.hub; for (let i = 0; i < m; i += 1) { const w = i / m * TAU, v = 2.6 + 0.9 * e.hub; rauch(e.x + Math.cos(w) * 0.4, e.y - 0.5 + Math.sin(w) * 0.15, 1, 0.3, i % 3 ? "#fff6e4" : "#ffd9a0", { vx: Math.cos(w) * v, vy: Math.sin(w) * v * 0.3 - 1.2, r: 0.16 + 0.03 * e.hub, leben: 0.75 }); } ton("rueckstoss.boee", { laut: 0.35 + 0.12 * e.hub, hoehe: 0.9 + 0.1 * e.hub }, 200); }
    ton("rueckstoss.schuss", { hoehe: zufallig(0.95, 1.06) - 0.07 * e.hub }, 20); zittern(e.hub ? [18, 20, 20 + 10 * e.hub] : n > 1 ? [14, 20, 22] : 9);
    for (const b of e.bal) fetzen(b); for (const f of e.feind) feindWeg(f);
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
    ruck(e.grund === "unten" || e.grund === "leer" ? 0.3 : 0.9); STRAHL.length = 0;
    if (e.grund === "unten" || e.grund === "leer") { ton("rueckstoss.fall"); state.nach = { t: state.zeit + 0.32, f: () => { ruck(0.9); ton("rueckstoss.ende"); rauch(clamp(S.x, -4.2, 4.2), S.cam + 0.1, 16, 3.4, "#fff3dc", { vy: 2, leben: 1.1, r: 0.22 }); funken(clamp(S.x, -4.2, 4.2), S.cam + 0.1, 18, 6, STOFF.map((f) => f[0]), { eckig: true, vy: 6, fall: 11, leben: 1.2, r: 0.1 }); } }; }
    else if (e.grund === "rabe") { ton("rueckstoss.federn"); ton("rueckstoss.rabe", { hoehe: 0.85 }); funken(S.x, S.y, 16, 4, ["#23232f", "#5b5d78", "#fff"], { eckig: true, r: 0.14, leben: 1.2, fall: 2, bremse: 3 }); state.nach = { t: state.zeit + 0.9, f: () => ton("rueckstoss.rabe", { hoehe: 1.05 }) }; }
    else if (e.grund === "satellit") { ton("rueckstoss.blech"); funken(S.x, S.y, 12, 4, ["#ffd45e", "#fff"], { leben: 0.5 }); state.nach = { t: state.zeit + 0.7, f: () => ton("rueckstoss.funk", { hoehe: 0.8 }) }; }
    else if (e.grund === "blitz") { state.nach = { t: state.zeit + 0.62, f: () => { ton("rueckstoss.ende", { hoehe: 0.8 }); rauch(S.x, S.y, 14, 2.2, "#3d3d49", { leben: 1.1, r: 0.22 }); } }; }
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
    if (!handle(TU.TIPP, p) && !state.endet) { fig.ziel = -p / K.KREIS * TAU; fig.leer = 0.3; const w = fig.ziel; rauch(state.S.x + Math.cos(w) * 1.1, state.S.y - Math.sin(w) * 1.1, 3, 0.8, "#c9cede"); ton("rueckstoss.leer"); }
  }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const [x, y] = ortIm(event); mausOrt(event, x, y);
    // Der erste Tipp beginnt nur: Sie schwebt, bis der erste Schuss fällt.
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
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
    if (event.code !== "Space" && event.code !== "Enter") return;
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
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; STRAHL.length = 0; state.schild = null; state.nach = null; bildZeit = state.zeit; fig.w = fig.ziel = Math.PI / 2; fig.stoss = fig.duck = fig.leer = fig.neig = 0; fig.schal.length = 0;
    if (S) { view.cam = S.cam; S.px = S.x; S.py = S.y; }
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
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false, wer: null });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt rks-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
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
        { was: "Ballone", mal: String(S.zahl.ballone), punkte: punkte - S.zahl.feinde * 2 - S.gegend * K.BONUS },
        S.zahl.feinde ? { was: S.gegend < 5 ? "Raben" : "Raben und Satelliten", mal: String(S.zahl.feinde), punkte: S.zahl.feinde * 2 } : null,
        S.gegend ? { was: S.gegend === 1 ? "Neue Gegend" : "Neue Gegenden", mal: String(S.gegend), punkte: S.gegend * K.BONUS } : null,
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
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "recoil", fassung: "z2", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "recoil", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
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
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, maus, fig, richtung, zuBild, zuWelt, anfang, schluss, GEGENDEN, reihenLicht,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
