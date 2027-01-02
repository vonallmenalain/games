/*
 * duenneseis.js – Dünnes Eis.
 * ---------------------------------------------------------------------------
 * Nacht auf einem Bergsee. Eine Schlittschuhläuferin fährt über das schwarze
 * Eis, der Mond steht über den Bergen, am Himmel zieht ein Nordlicht. Hinter
 * ihr bricht das Eis: Eine Bruchkante folgt ihr und wird immer schneller.
 * Gesehen wird sie von hinten, sie fährt von unten nach oben ins Bild.
 *
 * Eine Regel: Links halten fährt einen Bogen nach links, rechts halten nach
 * rechts (am Rechner Pfeiltasten oder A und D). Wer nichts hält, fährt
 * geradeaus.
 *
 *   Laterne       Ein Punkt – und ein Schub. Nur mit Laternen bleibt sie der
 *                 Kante voraus: Punkte und Überleben hängen zusammen.
 *   dünnes Eis    dunkel, mit weissen Rissen: Es trägt, aber es bremst.
 *   Wasserloch    schwarz, mit Scherben am Rand: Wer hineinfährt, bricht ein.
 *   Bruchkante    hinter ihr. Holt sie die Läuferin ein, ist die Runde vorbei.
 *
 * Jeder Bogen kostet ein wenig Tempo, der Uferschnee viel. Wer eine Laterne
 * neben dem Weg holt, fährt einen Umweg – und bekommt einen Schub.
 *
 * Der See entsteht aus dem Zufall (zufall.js): ohne Turnier jedes Mal ein
 * anderer, im Turnier für alle im selben Versuch derselbe. Er ist immer zu
 * schaffen: Zuerst entsteht ein Weg (pfadNeu), der nie enger dreht, als sie
 * fahren kann, und kein Wasserloch kommt ihm näher als eine Armlänge
 * (abstandBei). Neues kommt einzeln: zuerst nur Laternen, dann dünnes Eis,
 * dann Wasserlöcher, dann Lochfelder mit einer Durchfahrt, zuletzt Felder mit
 * einer zweiten, lockenden Durchfahrt, hinter der es eng wird.
 *
 * Gezeichnet wird mit WebGL 2 (ohne Bibliothek), wie im Heckenläufer: Das Eis
 * ist eine einzige Fläche, deren Programm Löcher, Risse, Spiegelungen und die
 * Bruchkante selbst rechnet (EIS_FS); die Ufer entstehen in Stücken, wenn sie
 * in Sicht kommen (uferBauen); die Läuferin bekommt in jedem Bild ein neues
 * Netz aus ihrer Haltung (figurBauen).
 *
 * Die Gegner (geist.js) fahren als Figuren aus Licht mit. Die besten Läufe
 * lassen sich anschauen (?zuschauen=), auf dem See von damals.
 *
 * Masse in Metern. x zeigt nach rechts (Osten), z voraus (Norden), y hoch.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "duenneseis") return;

  const host = document.querySelector("#di-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur der See zieht daraus – Weg, Laternen, Löcher, dünnes
  // Eis. Ufer, Bäume, Funkeln und Spritzer hängen an festen Zahlen oder an
  // Math.random.
  const zufall = window.LernappZufall?.fuer?.("thinIce") || {
    neu() {},
    zahl: () => Math.random(),
    halte() {},
  };

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const B = 7.5;                   // halbe Breite des Eises; dahinter Uferschnee
  const R = 0.3;                   // so breit ist sie (halb)
  // Lenken: so schnell dreht sie, wenn ein Finger liegt (Bogenmass je
  // Sekunde), so schnell schwenkt sie um, und so schnell richtet sie sich
  // ohne Finger wieder geradeaus.
  const DREH = 2.1;
  const DREH_TAU = 0.08;
  const ZURUECK = 3.0;
  const PHI_MAX = 1.0;             // weiter quer als knapp 60° fährt sie nicht
  // Die Kante: von 4,2 Metern in der Sekunde gegen 11 (nach 70 Sekunden
  // hat sie gut die Hälfte davon zugelegt).
  const VK0 = 4.2;
  const VK1 = 11;
  const TK = 70;
  // Ohne Laternen gleitet sie so viel langsamer als die Kante – anfangs
  // 1,25 Meter in der Sekunde, später 1,8.
  const DEF0 = 1.25;
  const DEF1 = 1.8;
  const TDEF = 90;
  const TAU_AB = 2.6;              // so schnell verfliegt ein Schub
  const TAU_AUF = 0.8;             // so schnell kommt sie mit ihren Schritten wieder in Fahrt
  const SCHUB = 2.4;               // was eine Laterne bringt (m/s)
  const UEBER = 4.5;               // schneller als die Kante plus so viel wird sie nicht
  const K_BOGEN = 0.06;            // was ein Bogen kostet
  const BREMS = 0.9;               // dünnes Eis bremst
  const UFER_BREMS = 2.6;          // Uferschnee bremst mehr
  const KANTE0 = 15;               // so weit hinter ihr beginnt die Kante
  const GUMMI = 16;                // ab so viel Vorsprung holt die Kante auf …
  const GUMMI_K = 0.35;            // … um so viel je Meter darüber
  const FANG = 1.2;                // so nah muss sie an eine Laterne
  const ABSTAND1 = 14;             // so weit stehen die Laternen später auseinander (anfangs 11 m)
  const ZOLL = 0.12;               // wie oft weiter hinten dünnes Eis auf dem Weg liegt
  const V_START = 2.5;             // mit so viel Anlauf fährt sie los
  const GNADE = 0.22;              // so viel vom Rand eines Lochs trägt noch
  // Was wann dazukommt (Meter).
  const Z_DUENN = 70;
  const Z_LOCH = 140;
  const Z_FELD = 240;
  const Z_FALLE = 360;
  const HART = 220;                // so schnell wird der See schwer (Meter)
  const FREI1 = 0.9;               // so viel Platz bleibt zuletzt zwischen Weg und Loch
  const LUECKE1 = 2.2;             // so breit ist zuletzt die Durchfahrt in einem Lochfeld
  const WEIT0 = 2.6;               // so weit schwenkt der Weg anfangs (bis zu den Löchern)
  const NEBEN0 = 0.3;              // so oft steht anfangs eine Laterne neben dem Weg …
  const NEBEN1 = 0.55;             // … und später
  const SEG = 6;
  const TAKT = 1 / 120;
  const STURZ_MS = 1500;
  const TOP_COUNT = 5;
  const FL_MAX = 40;               // so viele Löcher und Flecken rechnet das Eis zugleich
  const LAT_MAX = 8;

  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.duenneseis", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Kleine Rechnungen
  // ---------------------------------------------------------------------------
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const kantenTempo = (t) => VK0 + (VK1 - VK0) * (1 - Math.exp(-Math.max(0, t) / TK));
  const gleitBei = (t) => kantenTempo(t) - (DEF0 + (DEF1 - DEF0) * (1 - Math.exp(-Math.max(0, t) / TDEF)));
  // Wie schwer der See an dieser Stelle ist: 0 bis zu den ersten Löchern,
  // dann langsam gegen 1.
  const hartBei = (z) => 1 - Math.exp(-Math.max(0, z - Z_LOCH) / HART);
  // So viel Platz bleibt zwischen dem Weg und dem Rand eines Lochs.
  const abstandBei = (z) => lerp(1.7, FREI1, hartBei(z));
  // So breit ist die Durchfahrt in einem Lochfeld (Rand zu Rand).
  const lueckeBei = (z) => lerp(4.0, LUECKE1, hartBei(z));

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (noch nichts gedrückt), "spiel", "zuschauen", "ende"
  // schritt: "start" (sie steht), "lauf", "sturz"
  const neueLaeuferin = () => ({
    x: 0, z: 0,
    phi: 0,              // Richtung: 0 voraus, positiv nach rechts
    w: 0,                // wie schnell sie dreht
    v: 0,
    lenk: 0,             // -1 links, 0 nichts, 1 rechts
    duenn: false,        // auf dünnem Eis
    ufer: false,         // im Uferschnee
    schritt: 0,          // der Schritt (Bogenmass)
  });

  const state = {
    phase: "bereit",
    schritt: "start",
    punkte: 0,
    lf: neueLaeuferin(),
    kante: -KANTE0,      // so weit ist die Bruchkante
    uhr: 0,              // die Uhr der Rechnung
    zeit: 0,             // die Uhr der Bilder
    sturz: null,
    teile: [],
    spur: [],            // die Kratzspur: [x, z, alter] …
    stoss: 0,
    weit: 0,             // so weit ist sie gefahren (Meter, voraus)
    duennMeter: 0,
    hinweis: 0,          // für Neulinge: welche Seite jetzt zu halten wäre
    neuling: false,
    blitz: 0,            // eine Laterne leuchtet auf
  };

  // Der See: der Weg, die Laternen, die Löcher und Flecken.
  const welt = { pfad: [], lat: [], fl: [], bis: 0, nextL: 0, nextW: Z_FELD, ruhe: 0, ersteD: true, ersteL: true, ersteW: true, pfadI: 0 };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let g = null;
  let gl = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let wind = null;
  let kufen = null;
  let bogenKlang = null;
  let bruch = null;
  let pilotAn = null;

  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, pw: 2, ph: 2, guete: 1, fest: false, langsam: 0, schnell: 0 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Der See
  // ---------------------------------------------------------------------------
  // Der Weg: Punkte alle 12 bis 18 Meter, dazwischen weich verbunden. Er
  // schwenkt nie weiter, als sie in der Zeit quer fahren kann, und bleibt gut
  // zwei Meter vom Ufer.
  function pfadNeu() {
    const p = welt.pfad;
    const letzter = p[p.length - 1];
    const z = letzter.z + (letzter.z < 40 ? 15 : 12 + 6 * zufall.zahl());
    const weit = letzter.z < Z_LOCH ? WEIT0 : 4.6;
    let x = letzter.x + (zufall.zahl() * 2 - 1) * weit;
    const grenze = B - 2.2;
    if (x > grenze) x = grenze - (x - grenze);
    if (x < -grenze) x = -grenze - (x + grenze);
    p.push({ z, x: clamp(x, -grenze, grenze) });
  }

  function pfadBis(z) {
    while (welt.pfad[welt.pfad.length - 1].z < z) pfadNeu();
  }

  function pfadX(z) {
    const p = welt.pfad;
    pfadBis(z + 1);
    let i = clamp(welt.pfadI, 0, p.length - 2);
    while (i > 0 && p[i].z > z) i -= 1;
    while (i < p.length - 2 && p[i + 1].z <= z) i += 1;
    welt.pfadI = i;
    const a = p[i];
    const b = p[i + 1];
    const k = glatt((z - a.z) / Math.max(1e-6, b.z - a.z));
    return a.x + (b.x - a.x) * k;
  }

  // Wie weit der Rand einer Ellipse mindestens vom Weg entfernt ist (grob,
  // eher zu wenig).
  function wegAbstand(x, z, rx, rz) {
    let min = Infinity;
    for (let zz = z - rz - 3; zz <= z + rz + 3; zz += 0.4) {
      const px = pfadX(zz);
      const e = Math.hypot((px - x) / rx, (zz - z) / rz);
      min = Math.min(min, (e - 1) * Math.min(rx, rz));
    }
    return min;
  }

  // Die Löcher und Flecken liegen nach z geordnet: So findet sich schnell,
  // was um eine Stelle herum liegt. Keiner ist grösser als RMAX.
  const RMAX = 3;

  function abZ(liste, z) {
    let lo = 0;
    let hi = liste.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (liste[m].z < z) lo = m + 1;
      else hi = m;
    }
    return lo;
  }

  function einreihen(liste, ding) {
    liste.push(ding);
    let i = liste.length - 1;
    while (i > 0 && liste[i - 1].z > ding.z) { liste[i] = liste[i - 1]; i -= 1; }
    liste[i] = ding;
  }

  // Ein Loch, dessen Rand näher als rand bei (x, z) liegt.
  function lochBei(x, z, rand = 0) {
    const fl = welt.fl;
    for (let i = abZ(fl, z - RMAX - rand); i < fl.length; i += 1) {
      const f = fl[i];
      if (f.z > z + RMAX + rand) break;
      if (f.art !== "loch") continue;
      const e = Math.hypot((x - f.x) / f.rx, (z - f.z) / f.rz);
      if ((e - 1) * Math.min(f.rx, f.rz) < rand) return f;
    }
    return null;
  }

  function laterneBei(x, z, rand) {
    const lat = welt.lat;
    for (let i = abZ(lat, z - rand); i < lat.length && lat[i].z <= z + rand; i += 1) {
      if (Math.hypot(lat[i].x - x, lat[i].z - z) < rand) return lat[i];
    }
    return null;
  }

  function fleckNeu(art, x, z, rx, rz, extra = {}) {
    einreihen(welt.fl, { art, x, z, rx, rz, ...extra });
  }

  // Ein Wasserloch irgendwo, nicht zu nah am Weg.
  function lochSetzen(z0, z1, h, erst = false) {
    for (let n = 0; n < 8; n += 1) {
      const z = z0 + (z1 - z0) * zufall.zahl();
      const rx = (0.9 + 1.2 * zufall.zahl()) * (erst ? 1.25 : 0.7 + 0.3 * h + 0.3);
      const rz = rx * (0.65 + 0.35 * zufall.zahl());
      let x = (zufall.zahl() * 2 - 1) * (B + 0.5);
      if (erst) {
        const px = pfadX(z);
        const seite = px > 0 ? -1 : 1;
        x = px + seite * (rx + abstandBei(z) + 0.9);
      }
      if (wegAbstand(x, z, rx, rz) < abstandBei(z) + (erst ? 0.6 : 0)) continue;
      if (lochBei(x, z, Math.max(rx, rz) + 0.4)) continue;
      if (laterneBei(x, z, Math.max(rx, rz) + 0.8)) continue;
      fleckNeu("loch", x, z, rx, rz);
      return true;
    }
    return false;
  }

  function duennSetzen(z0, z1, h, erst = false) {
    for (let n = 0; n < 8; n += 1) {
      const z = z0 + (z1 - z0) * zufall.zahl();
      const rx = 1.3 + 1.4 * zufall.zahl();
      const rz = rx * (0.6 + 0.4 * zufall.zahl());
      const px = pfadX(z);
      let x = (zufall.zahl() * 2 - 1) * B;
      // Weiter hinten liegt es auch einmal auf dem Weg: ein Zoll, kein Ende.
      const zoll = z > Z_FELD && zufall.zahl() < ZOLL * h;
      if (zoll) x = px + (zufall.zahl() - 0.5) * 1.2;
      if (erst) x = px + (px > 0 ? -1 : 1) * (rx * 0.6);
      if (!zoll && !erst && wegAbstand(x, z, rx, rz) < lerp(0.9, 0.1, h)) continue;
      if (lochBei(x, z, Math.max(rx, rz) + 0.3)) continue;
      fleckNeu("duenn", x, z, rx, rz);
      return { x, z, rx, rz };
    }
    return null;
  }

  // Ein Lochfeld quer über den See, mit einer Durchfahrt auf dem Weg – und
  // weiter hinten manchmal einer zweiten, mit einer Laterne darin, die weit
  // vom Weg wegführt.
  function wandSetzen(zw, h) {
    const W = welt.ersteW ? 4.2 : lueckeBei(zw);
    const gx = pfadX(zw);
    const luecken = [[gx - W / 2, gx + W / 2]];
    let falle = null;
    if (!welt.ersteW && zw >= Z_FALLE && zufall.zahl() < 0.3 + 0.35 * h) {
      const seite = gx > 0 ? -1 : gx < 0 ? 1 : (zufall.zahl() < 0.5 ? -1 : 1);
      const fx = clamp(gx + seite * (4.6 + 2.4 * zufall.zahl()), -B + 1.4, B - 1.4);
      if (Math.abs(fx - gx) >= 4.2) {
        const fw = W * 0.85;
        luecken.push([fx - fw / 2, fx + fw / 2]);
        falle = fx;
      }
    }
    welt.ersteW = false;
    const frei = (a, b) => luecken.every(([l, r]) => b <= l || a >= r);
    // Von links nach rechts, Loch an Loch.
    let x = -B - 1.6;
    while (x < B + 1.6) {
      const rx = 1.2 + 0.8 * zufall.zahl();
      const rz = 0.8 + 0.6 * zufall.zahl();
      const z = zw + (zufall.zahl() - 0.5) * 1.2;
      let cx = x + rx;
      const luecke = luecken.find(([l, r]) => cx + rx > l && cx - rx < r);
      if (luecke) {
        // Die Lücke frei lassen: Dieses Loch endet vor ihr, das nächste beginnt hinter ihr.
        const platz = luecke[0] - x;
        if (platz > 0.9) {
          const kleiner = platz / 2;
          cx = x + kleiner;
          if (frei(cx - kleiner, cx + kleiner) && wegAbstand(cx, z, kleiner, rz) >= W / 2 - 0.15) fleckNeu("loch", cx, z, kleiner, rz, { wand: zw });
        }
        x = luecke[1];
        continue;
      }
      if (frei(cx - rx, cx + rx) && wegAbstand(cx, z, rx, rz) >= W / 2 - 0.15) fleckNeu("loch", cx, z, rx, rz, { wand: zw });
      x = cx + rx * 0.55;
    }
    // Hinter der zweiten Durchfahrt wird es eng: ein Loch in ihrer Flucht.
    if (falle !== null) {
      const z = zw + 6 + 2 * zufall.zahl();
      const rx = 1.1 + 0.5 * zufall.zahl();
      const rz = 0.9 + 0.3 * zufall.zahl();
      const x = falle + (zufall.zahl() - 0.5) * 0.8;
      if (wegAbstand(x, z, rx, rz) >= abstandBei(z) && !lochBei(x, z, Math.max(rx, rz) + 0.3)) fleckNeu("loch", x, z, rx, rz);
    }
    // In der Durchfahrt auf dem Weg weiter hinten manchmal dünnes Eis.
    if (zw > Z_FELD + 120 && zufall.zahl() < ZOLL * 1.2 * h) {
      const r = W * 0.42;
      fleckNeu("duenn", gx, zw + 0.3, r, 1.1);
    }
    return falle;
  }

  function laterneSetzen(z, h, x0 = null, falle = false) {
    const px = pfadX(z);
    let x = px;
    if (x0 !== null) x = x0;
    else if (z > 40 && zufall.zahl() < lerp(NEBEN0, NEBEN1, h)) {
      x = px + (zufall.zahl() < 0.5 ? -1 : 1) * (1.4 + 2.2 * zufall.zahl());
    }
    x = clamp(x, -B + 1, B - 1);
    if (lochBei(x, z, 0.8)) x = px;
    einreihen(welt.lat, { x, z, i: welt.lat.length, geholt: false, seit: 0, falle });
  }

  // Ein Abschnitt des Sees: SEG Meter.
  function segment(z0, z1) {
    pfadBis(z1 + 40);
    const h = hartBei(z0);
    if (z0 >= welt.nextW && z0 >= Z_FELD) {
      const zw = z0 + 3;
      const falle = wandSetzen(zw, h);
      if (falle !== null) laterneSetzen(zw + 2.2, h, falle, true);
      welt.nextW = z0 + lerp(30, 17, h) * (0.85 + 0.3 * zufall.zahl());
      welt.ruhe = z0 + 9;
    } else if (z0 >= welt.ruhe && !(welt.ersteW && z0 >= welt.nextW - 12)) {
      // (Vor dem ersten Lochfeld bleibt es still: Es soll allein kommen.)
      if (z0 >= Z_LOCH) {
        if (welt.ersteL) {
          if (lochSetzen(z0 + 2, z1, h, true)) { welt.ersteL = false; welt.ruhe = z0 + 18; }
        } else {
          if (zufall.zahl() < 0.28 + 0.45 * h) lochSetzen(z0, z1, h);
          if (zufall.zahl() < 0.3 * h) lochSetzen(z0, z1, h);
        }
      }
      if (z0 >= Z_DUENN && z0 >= welt.ruhe) {
        if (welt.ersteD) {
          const d = duennSetzen(z0 + 2, z0 + 3, h, true);
          if (d) {
            welt.ersteD = false;
            welt.ruhe = z0 + 16;
            // Dahinter eine Laterne: Wer sie holt, merkt, dass es bremst.
            welt.nextL = Math.max(welt.nextL, d.z + d.rz + 1.2);
          }
        } else if (zufall.zahl() < 0.3 + 0.25 * h) duennSetzen(z0, z1, h);
      }
    }
    const abstand = lerp(11, ABSTAND1, 1 - Math.exp(-z0 / 600));
    while (welt.nextL < z1) {
      laterneSetzen(welt.nextL, h);
      welt.nextL += abstand;
    }
  }

  function weltBis(z) {
    while (welt.bis < z) {
      segment(welt.bis, welt.bis + SEG);
      welt.bis += SEG;
    }
  }

  function weltNeu() {
    welt.pfad = [{ z: -40, x: 0 }, { z: 0, x: 0 }, { z: 34, x: 0 }];
    welt.lat = [];
    welt.fl = [];
    welt.bis = 0;
    welt.nextL = 12;
    welt.nextW = Z_FELD;
    welt.ruhe = 0;
    welt.ersteD = true;
    welt.ersteL = true;
    welt.ersteW = true;
    welt.pfadI = 0;
    ufer.forEach((u) => uferWeg(u));
    ufer.clear();
    weltBis(150);
  }

  // Der See als Text – für die Prüfung, dass zwei im selben Versuch
  // denselben bekommen.
  function kursText(meter = 400) {
    weltBis(meter + 10);
    const r = (v) => v.toFixed(2);
    const pfad = welt.pfad.filter((p) => p.z <= meter).map((p) => `${r(p.x)}@${r(p.z)}`).join(" ");
    const lat = welt.lat.filter((l) => l.z <= meter).map((l) => `${r(l.x)}/${r(l.z)}`).join(" ");
    const fl = welt.fl.filter((f) => f.z <= meter).map((f) => `${f.art[0]}${r(f.x)}/${r(f.z)}/${r(f.rx)}/${r(f.rz)}`).join(" ");
    return `${pfad} | ${lat} | ${fl}`;
  }

  // Was im Weg steht – Löcher und dünnes Eis um z herum.
  function fleckenUm(z, weit, aus) {
    aus.length = 0;
    const fl = welt.fl;
    for (let i = abZ(fl, z - weit - RMAX); i < fl.length && fl[i].z <= z + weit + RMAX; i += 1) {
      const f = fl[i];
      if (Math.abs(f.z - z) <= weit + Math.max(f.rx, f.rz)) aus.push(f);
    }
    return aus;
  }

  // Ob ein Punkt auf dünnem Eis liegt oder in einem Loch (mit Gnade).
  function imFleck(f, x, z, rand) {
    const rx = f.rx - rand;
    const rz = f.rz - rand;
    if (rx <= 0 || rz <= 0) return false;
    const dx = (x - f.x) / rx;
    const dz = (z - f.z) / rz;
    return dx * dx + dz * dz < 1;
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  function klangAn() {
    wind = klang()?.kulisse("duenneseis.wind") || null;
    wind?.setze(0.35);
    wind?.laut(0.45);
    kufen = klang()?.kulisse("duenneseis.kufen", { laut: 0 }) || null;
    bogenKlang = klang()?.kulisse("duenneseis.bogen", { laut: 0 }) || null;
    bruch = klang()?.kulisse("duenneseis.bruch", { laut: 0 }) || null;
  }

  function klangStellen() {
    const lf = state.lf;
    const faehrt = state.schritt === "lauf";
    kufen?.setze(clamp(lf.v / 10, 0, 1));
    kufen?.laut(faehrt ? 0.35 + 0.3 * clamp(lf.v / 10, 0, 1) : 0);
    bogenKlang?.setze(clamp(Math.abs(lf.w) / DREH, 0, 1));
    bogenKlang?.laut(faehrt ? clamp(Math.abs(lf.w) / DREH, 0, 1) * 0.55 + (lf.ufer ? 0.5 : 0) : 0);
    const nah = clamp(1 - (lf.z - state.kante) / 12, 0, 1);
    bruch?.setze(nah);
    bruch?.laut(faehrt ? 0.15 + 0.75 * nah : 0);
  }

  function klangAus() {
    kufen?.stop();
    bogenKlang?.stop();
    bruch?.stop();
    wind?.stop();
    kufen = null;
    bogenKlang = null;
    bruch = null;
    wind = null;
  }

  // ---------------------------------------------------------------------------
  // Was stiebt: Schnee, Wasser, Eis, Funken
  // ---------------------------------------------------------------------------
  function teile(x, y, z, anzahl, art, wucht = 1, vx0 = 0, vz0 = 0) {
    if (ruhig()) anzahl = Math.ceil(anzahl / 3);
    for (let i = 0; i < anzahl && state.teile.length < 220; i += 1) {
      const w = Math.random() * Math.PI * 2;
      const r = (0.3 + Math.random() * 1.4) * wucht;
      state.teile.push({
        x, y, z, art,
        vx: Math.sin(w) * r + vx0,
        vy: (art === "schnee" ? 0.8 : art === "funke" ? 1.8 : 2.2) * wucht * (0.4 + Math.random()),
        vz: Math.cos(w) * r + vz0,
        leben: 0.4 + Math.random() * (art === "funke" ? 0.9 : 0.6),
        alt: 0,
        gross: art === "schnee" ? 0.06 + Math.random() * 0.07 : art === "funke" ? 0.05 + Math.random() * 0.06 : 0.05 + Math.random() * 0.09,
        ton: Math.random(),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Die Rechnung
  // ---------------------------------------------------------------------------
  const STURZ_ART = ["loch", "kante"];
  const umHer = [];

  // Was in der Aufzeichnung steht (c): 0 steht, 1 fährt, 2 auf dünnem Eis,
  // dazu 4 mal der Sturz (Platz in STURZ_ART + 1). Wo sie ist: a die Strecke
  // voraus (cm), b quer (cm).
  function ortC(sturzArt = 0) {
    const lf = state.lf;
    const wie = state.schritt === "start" ? 0 : lf.duenn ? 2 : 1;
    return wie + 4 * sturzArt;
  }

  function sturz(warum, nurBild = false) {
    if (state.schritt === "sturz") return;
    const lf = state.lf;
    if (state.phase === "spiel") {
      gegner?.takt(state.punkte, { a: Math.round(lf.z * 100), b: Math.round(lf.x * 100), c: ortC(STURZ_ART.indexOf(warum) + 1) });
    }
    state.schritt = "sturz";
    state.sturz = { warum, zeit: 0, x: lf.x, z: lf.z, phi: lf.phi, v: lf.v };
    state.stoss = 1;
    state.hinweis = 0;
    klangAus();
    if (warum === "loch") {
      klang()?.ton?.("duenneseis.einbruch");
      teile(lf.x, 0.1, lf.z, 30, "wasser", 1.8, Math.sin(lf.phi) * lf.v * 0.3, Math.cos(lf.phi) * lf.v * 0.3);
      teile(lf.x, 0.1, lf.z, 12, "eis", 1.4);
    } else {
      klang()?.ton?.("duenneseis.kante");
      teile(lf.x, 0.1, lf.z - 0.4, 26, "eis", 1.6);
      teile(lf.x, 0.1, lf.z, 22, "wasser", 1.5);
    }
    kids()?.vibrate?.([30, 40, 80]);
    if (nurBild || state.phase === "zuschauen") return;
    stepTimer = window.setTimeout(finish, ruhig() ? 600 : STURZ_MS);
  }

  function laterneHolen(l, ton = true) {
    l.geholt = true;
    l.seit = state.zeit;
    state.blitz = 1;
    if (ton) klang()?.ton?.("duenneseis.laterne");
    teile(l.x, 0.9, l.z, 16, "funke", 1.1);
    kids()?.vibrate?.(10);
  }

  function schrittEins(h) {
    const lf = state.lf;
    state.uhr += h;
    const t = state.uhr;

    // Lenken: Ein Finger zieht die Drehung zu sich, ohne Finger richtet sie
    // sich geradeaus.
    const wZiel = lf.lenk ? lf.lenk * DREH : clamp(-lf.phi * ZURUECK, -DREH, DREH);
    lf.w += (wZiel - lf.w) * (1 - Math.exp(-h / DREH_TAU));
    lf.phi += lf.w * h;
    if (lf.phi > PHI_MAX) { lf.phi = PHI_MAX; if (lf.w > 0) lf.w = 0; }
    if (lf.phi < -PHI_MAX) { lf.phi = -PHI_MAX; if (lf.w < 0) lf.w = 0; }

    // Das Tempo.
    const vk = kantenTempo(t);
    const vG = gleitBei(t);
    let duenn = false;
    fleckenUm(lf.z, 3, umHer);
    for (const f of umHer) {
      if (f.art === "duenn" && imFleck(f, lf.x, lf.z, 0)) duenn = true;
    }
    if (duenn && !lf.duenn) {
      klang()?.ton?.("duenneseis.duenn");
      teile(lf.x, 0.05, lf.z, 6, "eis", 0.6);
    }
    lf.duenn = duenn;
    if (duenn) {
      lf.v -= BREMS * lf.v * h;
      state.duennMeter += lf.v * h;
    } else if (lf.v < vG) lf.v += (vG - lf.v) * (1 - Math.exp(-h / TAU_AUF));
    else lf.v += (vG - lf.v) * (1 - Math.exp(-h / TAU_AB));
    lf.v -= K_BOGEN * Math.abs(lf.w) * lf.v * h;
    const ufer = Math.abs(lf.x) > B - R;
    if (ufer && !lf.ufer) {
      klang()?.ton?.("duenneseis.ufer");
      teile(lf.x, 0.1, lf.z, 10, "schnee", 1.2);
    }
    lf.ufer = ufer;
    if (ufer) {
      lf.v -= UFER_BREMS * lf.v * h;
      // Der Schnee drückt sie zurück aufs Eis.
      const innen = -Math.sign(lf.x);
      lf.phi += innen * 1.6 * h;
      lf.x = clamp(lf.x, -(B + 0.4), B + 0.4);
    }
    lf.v = Math.max(lf.v, 0.4);

    // Fahren.
    lf.x += Math.sin(lf.phi) * lf.v * h;
    lf.z += Math.cos(lf.phi) * lf.v * h;
    lf.schritt += (lf.v * h) / 2.6 * Math.PI * 2;
    state.weit = Math.max(state.weit, lf.z);

    // Die Kante holt auf.
    const vorsprung = lf.z - state.kante;
    const mehr = vorsprung > GUMMI ? (vorsprung - GUMMI) * GUMMI_K : 0;
    state.kante += (vk + mehr) * h;
    if (state.kante >= lf.z - R) { sturz("kante"); return; }

    // Laternen.
    const lat = welt.lat;
    for (let i = state.latI; i < lat.length; i += 1) {
      const l = lat[i];
      if (l.z > lf.z + FANG + 0.5) break;
      if (l.z < lf.z - 4) { state.latI = i + 1; continue; }
      if (l.geholt) continue;
      if (Math.hypot(l.x - lf.x, l.z - lf.z) < FANG) {
        laterneHolen(l);
        lf.v = Math.min(lf.v + SCHUB, vk + UEBER);
        state.punkte += 1;
        shell?.setCount(state.punkte);
      }
    }

    // Löcher.
    for (const f of umHer) {
      if (f.art === "loch" && imFleck(f, lf.x, lf.z, GNADE)) { sturz("loch"); return; }
    }
  }

  function physik(dt) {
    const n = Math.max(1, Math.ceil(dt / TAKT - 1e-9));
    const h = dt / n;
    weltBis(state.lf.z + 140);
    for (let i = 0; i < n; i += 1) {
      if (state.schritt !== "lauf") return;
      if (pilotAn) pilotLenken();
      schrittEins(h);
    }
  }

  // ---------------------------------------------------------------------------
  // Der Autopilot – für die Vorführung und die Prüfung
  // ---------------------------------------------------------------------------
  // Er fährt den Weg nach; Laternen daneben holt er, wenn nichts dazwischen
  // liegt (gier). verzug und streu machen ihn menschlich: Er sieht den See
  // um verzug Sekunden zu spät, und sein Ziel liegt um streu Meter daneben –
  // ein Fehler, der langsam wandert (wie bei einem Menschen, nicht wie ein
  // Zittern). Einen Druck hält er mindestens eine Zehntelsekunde.
  const pilot = { verzug: 0, streu: 0, gier: 1, plan: [], fehler: 0, saat: 1, seit: 0, lenk: 0 };

  function pilotZahl() {
    pilot.saat = (pilot.saat * 1664525 + 1013904223) >>> 0;
    return pilot.saat / 4294967296;
  }

  function linieFrei(x0, z0, x1, z1, rand) {
    const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6));
    for (let k = 1; k <= n; k += 1) {
      const t = k / n;
      if (lochBei(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, rand)) return false;
    }
    return true;
  }

  function pilotZiel(lf, blick) {
    const RAND = R + 0.4;
    // Zurück zum Weg – auf einen Punkt, zu dem nichts im Weg liegt.
    let zx = pfadX(lf.z + blick);
    if (Math.abs(zx - lf.x) > 0.4 && !linieFrei(lf.x, lf.z, zx, lf.z + blick, RAND)) {
      for (let b = blick + 2; b <= blick + 26; b += 2) {
        const x = pfadX(lf.z + b);
        if (linieFrei(lf.x, lf.z, x, lf.z + b, RAND)) { zx = lf.x + ((x - lf.x) * blick) / b; break; }
      }
    }
    // Eine Laterne voraus holen, wenn der Weg zu ihr frei ist – nicht die
    // in der zweiten Durchfahrt: Wer sie kennt, lässt sie liegen.
    if (pilot.gier > 0) {
      for (let i = state.latI; i < welt.lat.length; i += 1) {
        const l = welt.lat[i];
        const dz = l.z - lf.z;
        if (dz < 1) continue;
        if (dz > 16) break;
        if (l.geholt || l.falle) continue;
        const dx = l.x - lf.x;
        if (Math.abs(dx) > dz * 0.7 * pilot.gier + 0.4) continue;
        // Nichts dazwischen, und dahinter wieder zurück zum Weg.
        if (!linieFrei(lf.x, lf.z, l.x, l.z, RAND)) continue;
        const zr = l.z + Math.max(6, lf.v * 1.2);
        if (!linieFrei(l.x, l.z, pfadX(zr), zr, RAND)) continue;
        zx = lf.x + dx * Math.min(1, blick / dz);
        break;
      }
    }
    return zx;
  }

  function pilotLenken() {
    const lf = state.lf;
    if (pilot.streu > 0) {
      const tau = 0.7;
      const n = Math.sqrt(-2 * Math.log(Math.max(1e-9, pilotZahl()))) * Math.cos(2 * Math.PI * pilotZahl());
      pilot.fehler += (-pilot.fehler / tau) * TAKT + pilot.streu * Math.sqrt((2 * TAKT) / tau) * n;
    }
    // Was er sieht, sieht er um verzug zu spät: Er plant mit dem Ort von
    // damals – auf einen Punkt so weit voraus, dass er jetzt noch vor ihr liegt.
    const blick = Math.max(3.2, lf.v * 0.75);
    const zZiel = lf.z + blick + pilot.verzug * lf.v;
    pilot.plan.push({ t: state.uhr, zZiel, zx: pilotZiel(lf, zZiel - lf.z) + pilot.fehler * Math.max(1, lf.v / 6) });
    while (pilot.plan.length > 1 && pilot.plan[1].t <= state.uhr - pilot.verzug) pilot.plan.shift();
    const plan = pilot.plan[0];
    const soll = Math.atan2(plan.zx - lf.x, Math.max(1.5, plan.zZiel - lf.z));
    const fehler = soll - lf.phi - lf.w * 0.12;
    const tot = 0.05;
    const lenk = fehler > tot ? 1 : fehler < -tot ? -1 : 0;
    if (lenk !== pilot.lenk && (pilot.streu === 0 || state.uhr - pilot.seit >= 0.1)) {
      pilot.lenk = lenk;
      pilot.seit = state.uhr;
    }
    lf.lenk = pilot.lenk;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Programme
  // ---------------------------------------------------------------------------
  // Der Nachthimmel als Farbverlauf – für den Himmel, den Dunst und die
  // Spiegelung im Eis. Der Mond steht voraus, etwas rechts, über den Bergen.
  const GEMEINSAM = `
    const vec3 MOND = vec3(0.2, 0.165, 0.9658);
    vec3 verlauf(vec3 d) {
      float h = clamp(d.y, 0.0, 1.0);
      float m = max(dot(d, MOND), 0.0);
      vec3 zenit = vec3(0.003, 0.006, 0.026);
      vec3 mitte = vec3(0.007, 0.016, 0.048);
      vec3 hor = vec3(0.018, 0.032, 0.07);
      vec3 c = mix(mitte, zenit, smoothstep(0.0, 0.75, h));
      c = mix(c, hor, pow(1.0 - h, 6.0));
      c += vec3(0.16, 0.19, 0.27) * pow(m, 24.0) * 0.6 + vec3(0.06, 0.08, 0.13) * pow(m, 5.0) * 0.35;
      return c;
    }
    vec3 belichte(vec3 c) {
      c = 1.0 - exp(-c * 2.3);
      return pow(c, vec3(0.4545));
    }`;

  // Das Eis: eine Fläche, die alles selbst rechnet.
  const EIS_VS = `#version 300 es
    layout(location = 0) in vec3 aOrt;
    uniform mat4 uPV;
    uniform vec3 uKam;
    out vec3 vRel;
    out vec3 vWelt;
    void main() {
      vWelt = aOrt;
      vRel = aOrt - uKam;
      gl_Position = uPV * vec4(vRel, 1.0);
    }`;

  const EIS_FS = `#version 300 es
    precision highp float;
    in vec3 vRel;
    in vec3 vWelt;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform float uZeit;
    uniform float uKante;
    uniform vec4 uFl[${FL_MAX}];     // x, z, rx, rz (rz < 0: dünnes Eis)
    uniform int uFlZahl;
    uniform vec4 uLat[${LAT_MAX}];   // Ort zur Kamera, Stärke
    uniform int uLatZahl;
    ${GEMEINSAM}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.3)); }
    // Wie nah p an der Grenze zweier Zellen liegt: Eis bricht in Platten.
    float zellKante(vec2 p) {
      vec2 zi = floor(p);
      float f1 = 9.0;
      float f2 = 9.0;
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec2 z = zi + vec2(float(i), float(j));
          float d = length(p - z - hash2(z) * 0.8 - 0.1);
          if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
        }
      }
      return f2 - f1;
    }
    // Risse: eckige Sprünge, grob und fein, leicht verbogen. Weiter weg
    // werden die Linien breiter und blasser, damit sie nicht flimmern.
    float risse(vec2 q, float s, float weit) {
      vec2 w = (texture(uRausch, q * 0.06).rg - 0.5) * 0.7;
      float e1 = zellKante(q * 0.8 * s + w);
      float e2 = zellKante(q * 2.3 * s + w * 2.5 + 7.3);
      float a = weit * 0.004;
      float blass = 1.0 / (1.0 + weit * 0.03);
      float fein = smoothstep(0.45, 0.7, texture(uRausch, q * 0.13 + 0.5).g);
      return max(1.0 - smoothstep(0.0, 0.04 + a, e1), (1.0 - smoothstep(0.0, 0.028 + a * 2.3, e2)) * 0.5 * blass * fein);
    }
    void main() {
      vec2 q = vWelt.xz;
      vec3 blick = normalize(vRel);
      float weit = length(vRel);
      vec4 r1 = texture(uRausch, q * 0.045);
      vec4 r2 = texture(uRausch, q * 0.21 + r1.rg * 0.3);
      vec4 r3 = texture(uRausch, q * 1.3);
      // Schneestaub, vom Wind in Schlieren gelegt.
      float schl = texture(uRausch, vec2(q.x * 0.09 + q.y * 0.03, q.y * 0.018)).b;
      float schnee = smoothstep(0.62, 0.88, schl * 0.75 + r2.r * 0.4) * 0.6;
      vec3 nrm = normalize(vec3((r3.r - 0.5) * 0.045, 1.0, (r3.g - 0.5) * 0.045));
      vec3 sp = reflect(blick, nrm);
      float fres = 0.07 + 0.93 * pow(1.0 - max(dot(-blick, nrm), 0.0), 4.0);
      // Schwarzes Eis: tief, mit Luftblasen.
      vec3 eis = mix(vec3(0.004, 0.012, 0.024), vec3(0.012, 0.035, 0.055), r2.g);
      eis += vec3(0.25, 0.32, 0.4) * smoothstep(0.93, 0.99, r3.b) * 0.15;
      vec3 c = eis + verlauf(sp) * fres * 0.9;
      // Der Mond im Eis: eine glitzernde Strasse.
      float m = max(dot(sp, MOND), 0.0);
      c += vec3(1.0, 0.95, 0.82) * (pow(m, 900.0) * 6.0 + pow(m, 90.0) * 0.5) * (1.0 - schnee);
      // Das Licht des Mondes auf dem Schnee.
      vec3 weiss = vec3(0.13, 0.16, 0.23) * (0.75 + 0.35 * r3.b);
      float glitzer = step(0.985, hash(floor(q * 26.0))) * pow(max(dot(sp, MOND), 0.0), 6.0);
      c = mix(c, weiss + glitzer * 2.5, schnee);

      // Löcher und dünnes Eis.
      float loch = 0.0;
      float rand = 0.0;
      float duenn = 0.0;
      float naheRiss = 0.0;
      for (int i = 0; i < ${FL_MAX}; i++) {
        if (i >= uFlZahl) break;
        vec4 f = uFl[i];
        vec2 d = (q - f.xy) / vec2(f.z, abs(f.w));
        float e = length(d);
        if (e > 1.7) continue;
        float zack = (texture(uRausch, q * 0.55 + f.xy * 0.37).r - 0.5) * 0.18;
        float ee = e + zack;
        if (f.w > 0.0) {
          loch = max(loch, 1.0 - smoothstep(0.96, 1.0, ee));
          rand = max(rand, (1.0 - smoothstep(1.02, 1.14, ee)) * smoothstep(0.94, 1.0, ee));
          naheRiss = max(naheRiss, 1.0 - smoothstep(1.0, 1.6, ee));
        } else {
          duenn = max(duenn, 1.0 - smoothstep(0.9, 1.0, ee));
          naheRiss = max(naheRiss, (1.0 - smoothstep(1.0, 1.4, ee)) * 0.6);
        }
      }
      // Die Bruchkante: Vor ihr springen Risse durch das Eis.
      float kz = uKante + (texture(uRausch, vec2(q.x * 0.07, 0.37)).r - 0.5) * 3.0;
      float vor = q.y - kz;
      float vorRiss = (1.0 - smoothstep(0.0, 9.0, vor)) * step(0.0, vor);
      float riss = 0.0;
      if (duenn > 0.0 || naheRiss > 0.0 || vorRiss > 0.0) riss = risse(q, 1.0, weit);
      if (duenn > 0.0) {
        // Dünn: dunkler, durchsichtig – und voller weisser Risse.
        vec3 dc = vec3(0.002, 0.006, 0.014) + verlauf(sp) * fres * 0.6;
        float rs = max(riss, risse(q * 2.2 + 3.1, 1.0, weit) * 0.8);
        dc += vec3(0.26, 0.31, 0.4) * rs;
        c = mix(c, dc, duenn);
      }
      c += vec3(0.25, 0.3, 0.4) * riss * naheRiss * 0.6 * (1.0 - loch);
      c += vec3(0.4, 0.48, 0.6) * riss * vorRiss * 0.9;
      float offen = 1.0 - smoothstep(-0.12, 0.12, vor);
      vec3 wasser = vec3(0.0);
      float scholle = 0.0;
      if (offen > 0.0 || loch > 0.0) {
        vec2 wn = vec2(sin(q.x * 3.1 + uZeit * 1.3) + sin(q.y * 4.7 - uZeit), cos(q.y * 3.3 + uZeit * 1.1)) * 0.03;
        vec3 wsp = reflect(blick, normalize(vec3(wn.x, 1.0, wn.y)));
        float wm = max(dot(wsp, MOND), 0.0);
        wasser = vec3(0.0, 0.002, 0.006) + verlauf(wsp) * 0.3 + vec3(1.0, 0.95, 0.8) * (pow(wm, 300.0) * 3.0 + pow(wm, 40.0) * 0.15);
      }
      if (offen > 0.0) {
        // Schollen treiben, je weiter hinter der Kante, desto weniger.
        vec2 p = q * 0.62 + vec2(0.0, uZeit * 0.04);
        vec2 zi = floor(p);
        float f1 = 9.0;
        float f2 = 9.0;
        vec2 beste = zi;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 z = zi + vec2(float(i), float(j));
            vec2 o = z + hash2(z) * 0.8 + 0.1;
            float dd = length(p - o);
            if (dd < f1) { f2 = f1; f1 = dd; beste = z; } else if (dd < f2) f2 = dd;
          }
        }
        float da = exp(vor * 0.22);
        scholle = smoothstep(0.06, 0.12, f2 - f1) * step(hash(beste + 5.0), 0.15 + 0.75 * da);
        vec3 sc = vec3(0.018, 0.025, 0.042) * (0.7 + 0.6 * hash(beste)) + verlauf(sp) * 0.35 + vec3(0.06, 0.08, 0.11) * smoothstep(0.12, 0.22, f2 - f1) * 0.3;
        vec3 wc = mix(wasser, sc, scholle);
        // Schaum an der Kante.
        wc += vec3(0.35, 0.42, 0.5) * exp(-abs(vor) * 3.0) * (0.5 + 0.5 * r3.r);
        c = mix(c, wc, offen);
      }
      // Ein Loch: schwarzes Wasser, am Rand weisse Scherben.
      c = mix(c, wasser, loch);
      float scherbe = 0.55 + 0.6 * smoothstep(0.45, 0.7, texture(uRausch, q * 1.7).r);
      c = mix(c, vec3(0.3, 0.36, 0.46) * scherbe * (0.7 + 0.5 * r3.g), rand * (1.0 - loch) * 0.85);

      // Die Laternen: ein warmer Fleck auf dem Eis, ihr Licht im Spiegel.
      vec3 warm = vec3(0.0);
      for (int i = 0; i < ${LAT_MAX}; i++) {
        if (i >= uLatZahl) break;
        vec4 l = uLat[i];
        vec3 zu = l.xyz - vRel;
        float d2 = dot(zu.xz, zu.xz);
        warm += vec3(1.0, 0.55, 0.2) * (l.w * 0.8 / (1.0 + d2 * 1.1));
        float k = max(dot(sp, normalize(zu)), 0.0);
        warm += vec3(1.0, 0.7, 0.35) * l.w * (pow(k, 2500.0) * 4.0 + pow(k, 160.0) * 0.6) * (1.0 - schnee * 0.7);
      }
      c += warm * (1.0 - loch * 0.6) * (1.0 - offen * 0.5);

      float nebel = 1.0 - exp(-weit * 0.016);
      vec3 fern = verlauf(normalize(vec3(blick.x, 0.04, blick.z)));
      c = mix(c, fern * 0.9, nebel * 0.9);
      aus = vec4(belichte(c), 1.0);
    }`;

  const WELT_VS = `#version 300 es
    layout(location = 0) in vec3 aOrt;
    layout(location = 1) in vec4 aFarbe;   // Farbe, Art der Fläche
    uniform mat4 uPV;
    uniform vec3 uKam;
    out vec3 vRel;
    out vec3 vWelt;
    out vec3 vFarbe;
    out float vArt;
    void main() {
      vWelt = aOrt;
      vRel = aOrt - uKam;
      vFarbe = aFarbe.rgb;
      vArt = aFarbe.a;
      gl_Position = uPV * vec4(vRel, 1.0);
    }`;

  // Die Arten: 0 matt (Stoff, Holz), 1 Schnee, 2 Nadeln, 3 leuchtet, 4 Fels,
  // 5 Metall (Kufen), 6 Spur.
  const WELT_FS = `#version 300 es
    precision highp float;
    in vec3 vRel;
    in vec3 vWelt;
    in vec3 vFarbe;
    in float vArt;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform float uZeit;
    uniform vec4 uLampe[4];
    uniform float uGeist;
    uniform vec3 uGeistFarbe;
    uniform float uHell;
    ${GEMEINSAM}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec3 n = normalize(cross(dFdx(vRel), dFdy(vRel)));
      vec3 blick = normalize(vRel);
      if (dot(n, blick) > 0.0) n = -n;
      if (uGeist > 0.0) {
        float randL = pow(1.0 - abs(dot(n, blick)), 2.0);
        float deck = 0.55 * uGeist;
        aus = vec4(uGeistFarbe * (0.55 + 0.75 * randL) * deck, deck * 0.55);
        return;
      }
      float art = floor(vArt + 0.5);
      vec3 alb = vFarbe * vFarbe;
      if (art == 3.0) {
        aus = vec4(belichte(alb * 3.2), 1.0);
        return;
      }
      if (art == 6.0) {
        // Die Kratzspur: hell, und wo das Mondlicht trifft, glitzert sie.
        float k = 0.6 + 0.4 * texture(uRausch, vWelt.xz * 2.7).r;
        float gl = step(0.82, hash(floor(vWelt.xz * 36.0))) * (0.5 + 0.5 * sin(uZeit * 6.0 + vWelt.z * 3.0));
        aus = vec4(belichte(alb * k + vec3(0.6, 0.65, 0.75) * gl * sqrt(alb.b)), 1.0);
        return;
      }
      vec2 uv = abs(n.y) > 0.6 ? vWelt.xz : (abs(n.x) > abs(n.z) ? vWelt.zy : vWelt.xy);
      vec4 r1 = texture(uRausch, uv * 0.31);
      vec4 r2 = texture(uRausch, uv * 1.7 + r1.rg * 0.2);
      float zusatz = uHell;
      if (art == 1.0) {
        alb *= 0.82 + 0.28 * r1.r;
        n = normalize(n + (r2.rgb - 0.5) * 0.25);
      } else if (art == 2.0) {
        float b = r1.g * 0.5 + r2.b * 0.5;
        alb *= 0.35 + 1.2 * b * b;
        n = normalize(n + (r2.rgb - 0.5) * 0.9);
      } else if (art == 4.0) {
        alb *= 0.55 + 0.6 * r2.r;
      }
      float oben = n.y * 0.5 + 0.5;
      vec3 licht = mix(vec3(0.01, 0.014, 0.03), vec3(0.03, 0.045, 0.1), oben);
      licht += vec3(0.22, 0.27, 0.38) * (0.75 * max(dot(n, MOND), 0.0));
      vec3 warm = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec3 l = uLampe[i].xyz - vRel;
        float d2 = dot(l, l);
        float w = max(dot(n, l) * inversesqrt(d2) * 0.7 + 0.3, 0.0);
        warm += vec3(1.0, 0.56, 0.22) * (uLampe[i].w * w / (1.0 + d2 * 0.12));
      }
      licht += warm + zusatz;
      vec3 c = alb * licht;
      if (art == 1.0) {
        // Schnee glitzert im Mondlicht.
        float gl = step(0.992, hash(floor(vWelt.xz * 31.0 + vWelt.y * 17.0)));
        c += vec3(0.9, 0.95, 1.0) * gl * pow(max(dot(reflect(blick, n), MOND), 0.0), 3.0) * 2.5;
      } else if (art == 5.0 || art == 7.0) {
        vec3 sp = reflect(blick, n);
        float glanz = art == 7.0 ? 25.0 : 60.0;
        c += verlauf(sp) * 0.9 + vec3(1.0, 0.95, 0.85) * pow(max(dot(sp, MOND), 0.0), glanz) * 2.0;
      }
      float nebel = 1.0 - exp(-length(vRel) * 0.016);
      vec3 fern = verlauf(normalize(vec3(blick.x, 0.04, blick.z)));
      c = mix(c, fern * 0.9, nebel * 0.9);
      aus = vec4(belichte(c), 1.0);
    }`;

  const HIMMEL_VS = `#version 300 es
    uniform vec3 uRechts;
    uniform vec3 uOben;
    uniform vec3 uVor;
    uniform vec2 uTan;
    out vec3 vRichtung;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
      vRichtung = uVor + uRechts * (p.x * uTan.x) + uOben * (p.y * uTan.y);
      gl_Position = vec4(p, 0.99999, 1.0);
    }`;

  const HIMMEL_FS = `#version 300 es
    precision highp float;
    in vec3 vRichtung;
    out vec4 aus;
    uniform sampler2D uRausch;
    uniform float uZeit;
    ${GEMEINSAM}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main() {
      vec3 d = normalize(vRichtung);
      vec3 c = verlauf(d);
      float az = atan(d.x, d.z);
      // Das Nordlicht: grüne Vorhänge, die langsam wandern.
      float hb = d.y;
      if (hb > 0.05) {
        float wel = az * 2.2 + sin(az * 3.0 + uZeit * 0.05) * 0.8;
        float vh = texture(uRausch, vec2(wel * 0.35 + uZeit * 0.006, 0.2)).r;
        float streifen = texture(uRausch, vec2(wel * 2.4 + uZeit * 0.015, hb * 0.6)).g;
        float band = smoothstep(0.12, 0.3, hb) * (1.0 - smoothstep(0.42 + 0.2 * vh, 0.75, hb));
        float vorhang = band * smoothstep(0.35, 0.75, vh) * (0.45 + 0.75 * streifen);
        vec3 farbe = mix(vec3(0.05, 0.85, 0.48), vec3(0.35, 0.25, 0.85), smoothstep(0.3, 0.7, hb));
        c += farbe * vorhang * 0.42 * smoothstep(-0.4, 0.6, d.z);
      }
      // Sterne.
      if (d.y > 0.03) {
        vec2 q = d.xz / (d.y + 0.5) * 46.0;
        vec2 zelle = floor(q);
        float h1 = hash(zelle);
        if (h1 > 0.9) {
          vec2 m = zelle + 0.5 + (vec2(hash(zelle + 3.1), hash(zelle + 7.7)) - 0.5) * 0.7;
          float r = length(q - m);
          float fl = 0.7 + 0.3 * sin(uZeit * (1.5 + h1 * 9.0) + h1 * 60.0);
          c += vec3(0.85, 0.9, 1.0) * (smoothstep(0.12, 0.0, r) * fl * smoothstep(0.03, 0.25, d.y) * (0.4 + 7.0 * (h1 - 0.9)));
        }
      }
      // Der Vollmond.
      float md = distance(d, MOND);
      c += vec3(1.0, 0.97, 0.88) * 2.6 * smoothstep(0.042, 0.038, md);
      vec2 mq = vec2(d.x - MOND.x, d.y - MOND.y) / 0.04;
      float meer = smoothstep(0.5, 0.68, texture(uRausch, mq * 0.22 + vec2(0.31, 0.57)).r) * 0.55 + smoothstep(0.55, 0.75, texture(uRausch, mq * 0.5 + 0.13).g) * 0.25;
      c -= vec3(0.9, 0.9, 0.8) * meer * smoothstep(0.042, 0.038, md);
      c += vec3(0.45, 0.5, 0.7) * (0.22 * exp(-md * 9.0));
      // Die Berge: zwei Ketten, vorne dunkel, hinten im Mondlicht verschneit.
      float g1 = texture(uRausch, vec2(az * 0.45, 0.61)).r;
      float g2 = 1.0 - abs(texture(uRausch, vec2(az * 1.6, 0.11)).g * 2.0 - 1.0);
      float g3 = 1.0 - abs(texture(uRausch, vec2(az * 4.3, 0.29)).b * 2.0 - 1.0);
      float k1 = 0.025 + 0.06 * g1 + 0.045 * g2 * g2 + 0.018 * g3;
      float k2 = 0.012 + 0.035 * texture(uRausch, vec2(az * 0.8 + 0.4, 0.83)).b + 0.012 * texture(uRausch, vec2(az * 3.1, 0.47)).r;
      vec3 hinten = mix(vec3(0.02, 0.03, 0.06), vec3(0.2, 0.24, 0.34), smoothstep(k1 - 0.04, k1 - 0.004, d.y) * smoothstep(0.35, 0.8, texture(uRausch, vec2(az * 5.0, d.y * 11.0)).g));
      c = mix(c, hinten, step(d.y, k1));
      vec3 vorne = vec3(0.006, 0.009, 0.02) + vec3(0.02, 0.03, 0.045) * smoothstep(k2 - 0.015, k2, d.y);
      c = mix(c, vorne, step(d.y, k2));
      aus = vec4(belichte(c), 1.0);
    }`;

  // Funken: alles, was leuchtet oder stiebt – ein Fleck, zur Kamera gedreht
  // oder flach am Boden. Über null deckt er, unter null leuchtet er.
  const FUNKE_VS = `#version 300 es
    layout(location = 0) in vec3 aMitte;
    layout(location = 1) in vec3 aEcke;
    layout(location = 2) in float aGross;
    layout(location = 3) in vec4 aFarbe;
    uniform mat4 uPV;
    uniform vec3 uKam;
    uniform vec3 uRechts;
    uniform vec3 uOben;
    out vec2 vEcke;
    out vec4 vFarbe;
    out float vRing;
    void main() {
      vec3 p = aMitte - uKam;
      if (aEcke.z > 0.5) p += vec3(aEcke.x, 0.0, aEcke.y) * aGross;
      else p += (uRechts * aEcke.x + uOben * aEcke.y) * aGross;
      vEcke = aEcke.xy;
      vFarbe = aFarbe;
      vRing = step(1.5, aEcke.z);
      gl_Position = uPV * vec4(p, 1.0);
    }`;

  const FUNKE_FS = `#version 300 es
    precision mediump float;
    in vec2 vEcke;
    in vec4 vFarbe;
    in float vRing;
    out vec4 aus;
    void main() {
      float r = length(vEcke);
      float a = max(0.0, 1.0 - r);
      // Ein Ring (Wellen auf dem Wasser): nur ein schmales Band.
      if (vRing > 0.5) a = max(0.0, 1.0 - abs(r - 0.82) * 9.0);
      if (vFarbe.a >= 0.0) {
        float d = smoothstep(0.0, 0.7, a) * vFarbe.a;
        aus = vec4(vFarbe.rgb * d, d);
      } else {
        float d = a * a * (0.35 + 0.65 * a) * -vFarbe.a;
        aus = vec4(vFarbe.rgb * d, 0.0);
      }
    }`;

  const bild = { ok: false, verloren: false, prog: {}, rausch: null, leer: null, eis: null, figur: null, geister: null, funken: null, dinge: null };

  function programm(name, vs, fs) {
    const baue = (art, quelle) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, quelle);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Dünnes Eis, Programm «${name}»: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, baue(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, baue(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Dünnes Eis, Programm «${name}»: ${gl.getProgramInfoLog(p)}`);
    const orte = new Map();
    return {
      p,
      ort(u) {
        if (!orte.has(u)) orte.set(u, gl.getUniformLocation(p, u));
        return orte.get(u);
      },
    };
  }

  function puffer(teile, ecken, art, daten = null) {
    const breite = teile.reduce((s, t) => s + t, 0);
    const vao = gl.createVertexArray();
    const p = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, p);
    if (daten) gl.bufferData(gl.ARRAY_BUFFER, daten, art);
    else gl.bufferData(gl.ARRAY_BUFFER, ecken * breite * 4, art);
    let ab = 0;
    teile.forEach((t, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, t, gl.FLOAT, false, breite * 4, ab * 4);
      ab += t;
    });
    gl.bindVertexArray(null);
    return { vao, p, breite, platz: ecken };
  }

  // Ein Bild aus Rauschen, das sich nahtlos wiederholt.
  function rauschBild() {
    const N = 256;
    let saat = 24680;
    const zahl = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
    const lage = (stufen) => {
      const h = new Float32Array(N * N);
      let amp = 0.5;
      for (let o = 0, p = 4; o < stufen; o += 1, p *= 2) {
        const raster = new Float32Array(p * p);
        for (let i = 0; i < p * p; i += 1) raster[i] = zahl();
        for (let y = 0; y < N; y += 1) {
          const fy = (y / N) * p;
          const y0 = Math.floor(fy);
          const ty = fy - y0;
          const sy = ty * ty * (3 - 2 * ty);
          for (let x = 0; x < N; x += 1) {
            const fx = (x / N) * p;
            const x0 = Math.floor(fx);
            const tx = fx - x0;
            const sx = tx * tx * (3 - 2 * tx);
            const a = raster[(y0 % p) * p + (x0 % p)];
            const b = raster[(y0 % p) * p + ((x0 + 1) % p)];
            const c = raster[((y0 + 1) % p) * p + (x0 % p)];
            const d = raster[((y0 + 1) % p) * p + ((x0 + 1) % p)];
            h[y * N + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
          }
        }
        amp *= 0.62;
      }
      let min = Infinity;
      let max = -Infinity;
      for (const w of h) { min = Math.min(min, w); max = Math.max(max, w); }
      for (let i = 0; i < h.length; i += 1) h[i] = (h[i] - min) / (max - min);
      return h;
    };
    const A = lage(5);
    const Bl = lage(6);
    const C = lage(6);
    const px = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i += 1) {
      px[i * 4] = Math.round(A[i] * 255);
      px[i * 4 + 1] = Math.round(Bl[i] * 255);
      px[i * 4 + 2] = Math.round(C[i] * 255);
      px[i * 4 + 3] = 255;
    }
    return { N, px };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Netze
  // ---------------------------------------------------------------------------
  function kugelFlaechen(n) {
    const norm = (p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
    const halb = (p, q) => norm([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]);
    let flaechen = [];
    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], x = [-1, 0, 0], y = [0, -1, 0], z = [0, 0, -1];
    for (const o of [Y, y]) for (const [p, q] of [[X, Z], [Z, x], [x, z], [z, X]]) flaechen.push([o, p, q]);
    for (let i = 0; i < n; i += 1) {
      const neu = [];
      for (const [p, q, r] of flaechen) {
        const pq = halb(p, q), qr = halb(q, r), rp = halb(r, p);
        neu.push([p, pq, rp], [pq, q, qr], [rp, qr, r], [pq, qr, rp]);
      }
      flaechen = neu;
    }
    return flaechen;
  }
  const KUGEL = kugelFlaechen(1);

  // Dreiecke mit Ort (Welt), Farbe und Art.
  function netzBauer(anfang = 9000) {
    let daten = new Float32Array(7 * anfang);
    let n = 0;
    let fr = 1, fg = 1, fb = 1, art = 0;
    const platz = (mehr) => {
      if (n + mehr <= daten.length) return;
      const neu = new Float32Array(Math.max(daten.length * 2, n + mehr));
      neu.set(daten);
      daten = neu;
    };
    const ecke = (p) => {
      daten[n] = p[0]; daten[n + 1] = p[1]; daten[n + 2] = p[2];
      daten[n + 3] = fr; daten[n + 4] = fg; daten[n + 5] = fb; daten[n + 6] = art;
      n += 7;
    };
    const b = {
      leer() { n = 0; },
      farbe(c, a = 0) { fr = c[0]; fg = c[1]; fb = c[2]; art = a; },
      drei(p, q, r) { platz(21); ecke(p); ecke(q); ecke(r); },
      vier(p, q, r, s) { platz(42); ecke(p); ecke(q); ecke(r); ecke(p); ecke(r); ecke(s); },
      kasten(x0, x1, y0, y1, z0, z1) {
        const a = Math.min(x0, x1), e = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1);
        b.vier([a, y0, c], [a, y1, c], [e, y1, c], [e, y0, c]);
        b.vier([a, y0, d], [a, y1, d], [e, y1, d], [e, y0, d]);
        b.vier([a, y0, c], [a, y1, c], [a, y1, d], [a, y0, d]);
        b.vier([e, y0, c], [e, y1, c], [e, y1, d], [e, y0, d]);
        b.vier([a, y1, c], [e, y1, c], [e, y1, d], [a, y1, d]);
      },
      kugel(m, rx, ry = rx, rz = rx) {
        for (const [p, q, s] of KUGEL) {
          b.drei([m[0] + p[0] * rx, m[1] + p[1] * ry, m[2] + p[2] * rz], [m[0] + q[0] * rx, m[1] + q[1] * ry, m[2] + q[2] * rz], [m[0] + s[0] * rx, m[1] + s[1] * ry, m[2] + s[2] * rz]);
        }
      },
      kegel(x, y, z, r, h, ecken = 7, dreh = 0) {
        for (let j = 0; j < ecken; j += 1) {
          const a0 = dreh + (j / ecken) * Math.PI * 2;
          const a1 = dreh + ((j + 1) / ecken) * Math.PI * 2;
          b.drei([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x, y + h, z]);
        }
      },
      daten: () => daten.subarray(0, n),
      ecken: () => n / 7,
    };
    return b;
  }

  const bauer = netzBauer(30000);
  const figurBauer = netzBauer(4000);
  const geistBauer = netzBauer(12000);
  const dingBauer = netzBauer(6000);

  // Die Farben (im Programm quadriert).
  const SCHNEE = [0.86, 0.9, 0.97];
  const NADEL = [0.16, 0.3, 0.24];
  const STAMM = [0.3, 0.22, 0.17];
  const FELS = [0.36, 0.37, 0.42];
  const EISEN = [0.13, 0.14, 0.17];
  const HOLZ = [0.42, 0.3, 0.2];
  const GLAS = [1.0, 0.78, 0.42];

  // Das Ufer: Schneewälle, Tannen und Felsen in Stücken zu 30 Metern.
  const UFER_L = 30;
  const ufer = new Map();

  function uferWeg(u) {
    if (u?.netz && gl) { gl.deleteBuffer(u.netz.p); gl.deleteVertexArray(u.netz.vao); }
  }

  function uferBauen(k) {
    const z0 = k * UFER_L;
    const z1 = z0 + UFER_L;
    bauer.leer();
    // Der Schneewall: vom Eis hinauf, gegen aussen höher.
    const PROFIL = [[-0.35, -0.03], [0.25, 0.22], [1.2, 0.55], [3, 0.95], [6.5, 1.4], [14, 2.4], [30, 3.6], [60, 5]];
    const SCHRITT = 3;
    for (const seite of [-1, 1]) {
      bauer.farbe(SCHNEE, 1);
      for (let z = z0; z < z1; z += SCHRITT) {
        for (let j = 0; j < PROFIL.length - 1; j += 1) {
          const ort = (zz, i) => {
            const wob = (hash01(Math.round(zz * 3.1) * 7.3 + i * 13.1 + seite * 5.7) - 0.5) * (i > 0 ? 0.35 : 0.05);
            return [seite * (B + PROFIL[i][0]), PROFIL[i][1] + wob, zz];
          };
          bauer.vier(ort(z, j), ort(z, j + 1), ort(z + SCHRITT, j + 1), ort(z + SCHRITT, j));
        }
      }
      // Tannen.
      const zahl = 7;
      for (let i = 0; i < zahl; i += 1) {
        const a = hash01(k * 31.7 + i * 7.1 + seite * 3.3);
        const b2 = hash01(k * 11.3 + i * 5.9 + seite * 9.1);
        const z = z0 + (i + a * 0.9) * (UFER_L / zahl);
        const aussen = 3.5 + b2 * 14;
        const x = seite * (B + aussen);
        const boden = lerp(0.9, 2.6, clamp(aussen / 16, 0, 1));
        const hoch = 3.5 + hash01(k * 3.7 + i * 1.3 + seite) * 5;
        const r = hoch * 0.27;
        bauer.farbe(STAMM, 0);
        bauer.kasten(x - 0.12, x + 0.12, boden - 0.2, boden + 0.6, z - 0.12, z + 0.12);
        for (let s = 0; s < 3; s += 1) {
          const y = boden + 0.4 + s * hoch * 0.24;
          const rr = r * (1 - s * 0.24);
          bauer.farbe(NADEL, 2);
          bauer.kegel(x, y, z, rr, hoch * 0.42, 8, a * 3);
          bauer.farbe(SCHNEE, 1);
          bauer.kegel(x, y + hoch * 0.2, z, rr * 0.55, hoch * 0.22, 8, a * 3);
        }
      }
      // Felsen am Eisrand.
      for (let i = 0; i < 2; i += 1) {
        const a = hash01(k * 17.9 + i * 3.7 + seite * 1.9);
        const z = z0 + (i + 0.2 + a * 0.6) * (UFER_L / 2);
        const x = seite * (B + 0.6 + a * 1.2);
        const r = 0.5 + a * 0.6;
        bauer.farbe(FELS, 4);
        bauer.kugel([x, 0.1, z], r, r * 0.7, r * 0.9);
        bauer.farbe(SCHNEE, 1);
        bauer.kugel([x, 0.1 + r * 0.45, z], r * 0.75, r * 0.32, r * 0.7);
      }
    }
    const d = bauer.daten();
    const netz = puffer([3, 4], 0, gl.STATIC_DRAW, new Float32Array(d));
    netz.n = bauer.ecken();
    return { k, netz };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Läuferin
  // ---------------------------------------------------------------------------
  const HAUT = [0.93, 0.76, 0.64];
  const JACKE = [0.12, 0.36, 0.52];
  const HOSE = [0.16, 0.16, 0.22];
  const MUETZE = [0.94, 0.94, 0.96];
  const SCHAL = [0.86, 0.18, 0.2];
  const SCHUH = [0.93, 0.92, 0.9];
  const KUFE = [0.75, 0.78, 0.82];
  const HAAR = [0.45, 0.28, 0.16];

  // f: { x, y, z, gier, roll, nick, schritt, v, ruhe (0 fährt … 1 steht), fall }
  function figurBauen(Bd, f) {
    const sg = Math.sin(f.gier);
    const cg = Math.cos(f.gier);
    const cr = Math.cos(f.roll);
    const sr = Math.sin(f.roll);
    const cn = Math.cos(f.nick);
    const sn = Math.sin(f.nick);
    const py = 0.9 - 0.1 * (1 - f.ruhe);
    // Lokal: lx nach rechts, ly hoch, lz voraus. Erst geneigt (in den Bogen),
    // dann genickt (um die Hüfte), dann gedreht.
    const W = (lx, ly, lz) => {
      const x1 = lx * cr + ly * sr;
      const y1 = -lx * sr + ly * cr;
      const dy = y1 - py;
      const y2 = py + dy * cn - lz * sn;
      const z2 = lz * cn + dy * sn;
      return [f.x + cg * x1 + sg * z2, f.y + y2, f.z - sg * x1 + cg * z2];
    };
    const R0 = [cg, 0, -sg];
    const glied = (a, b, ax, az, bx, bz) => {
      let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      let tx = R0[1] * dz - R0[2] * dy, ty = R0[2] * dx - R0[0] * dz, tz = R0[0] * dy - R0[1] * dx;
      let tl = Math.hypot(tx, ty, tz);
      if (tl < 1e-4) { tx = 0; ty = 0; tz = 1; tl = 1; }
      tx /= tl; ty /= tl; tz /= tl;
      // die zweite Querachse
      const qx = dy * tz - dz * ty, qy = dz * tx - dx * tz, qz = dx * ty - dy * tx;
      const e = (p, sx, sz, hx, hz) => [p[0] + qx * sx * hx + tx * sz * hz, p[1] + qy * sx * hx + ty * sz * hz, p[2] + qz * sx * hx + tz * sz * hz];
      const a0 = e(a, -1, -1, ax, az), a1 = e(a, 1, -1, ax, az), a2 = e(a, 1, 1, ax, az), a3 = e(a, -1, 1, ax, az);
      const b0 = e(b, -1, -1, bx, bz), b1 = e(b, 1, -1, bx, bz), b2 = e(b, 1, 1, bx, bz), b3 = e(b, -1, 1, bx, bz);
      Bd.vier(a0, a1, b1, b0);
      Bd.vier(a1, a2, b2, b1);
      Bd.vier(a2, a3, b3, b2);
      Bd.vier(a3, a0, b0, b3);
      Bd.vier(a0, a1, a2, a3);
      Bd.vier(b0, b1, b2, b3);
    };
    // Zwei Knochen: das Knie liegt dort, wo beide Längen passen, nach vorn
    // geknickt.
    const knie = (hx, hy, hz, fx, fy, fz, L1, L2, vor = 1) => {
      const dx = fx - hx, dy = fy - hy, dz = fz - hz;
      const d = Math.min(L1 + L2 - 1e-3, Math.hypot(dx, dy, dz));
      const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
      const hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const ux = dx / d, uy = dy / d, uz = dz / d;
      // senkrecht dazu, möglichst nach vorn
      let px = -ux * uz, py2 = -uy * uz, pz = 1 - uz * uz;
      const pl = Math.hypot(px, py2, pz) || 1;
      px /= pl; py2 /= pl; pz /= pl;
      return [hx + ux * a + px * hgt * vor, hy + uy * a + py2 * hgt * vor, hz + uz * a + pz * hgt * vor];
    };
    const s = Math.sin(f.schritt);
    const ruhe = f.ruhe;
    const fahrt = 1 - ruhe;
    const lean = 0.5 * fahrt + 0.04;

    // Beine: das eine trägt, unter der Hüfte, das andere stösst zur Seite
    // und nach hinten ab.
    const huefteX = -0.06 * s * fahrt;
    [-1, 1].forEach((seite) => {
      const stoss = Math.max(0, seite * s) * fahrt;
      const hx = huefteX + seite * 0.1;
      const fx = seite * (0.13 + 0.42 * stoss) + huefteX * 0.4;
      const fy = 0.08 + 0.07 * stoss * stoss;
      const fz = 0.06 - 0.32 * stoss;
      const k = knie(hx, py, 0, fx, fy, fz, 0.44, 0.44);
      Bd.farbe(HOSE);
      glied(W(hx, py + 0.02, 0), W(k[0], k[1], k[2]), 0.082, 0.09, 0.066, 0.072);
      glied(W(k[0], k[1], k[2]), W(fx, fy + 0.12, fz), 0.064, 0.07, 0.055, 0.06);
      // Der Schuh und die Kufe.
      Bd.farbe(SCHUH);
      glied(W(fx, fy + 0.16, fz - 0.06), W(fx, fy + 0.02, fz + 0.02), 0.055, 0.075, 0.05, 0.075);
      glied(W(fx, fy + 0.03, fz - 0.08), W(fx, fy + 0.03, fz + 0.16), 0.045, 0.04, 0.04, 0.035);
      Bd.farbe(KUFE, 5);
      glied(W(fx, fy - 0.02, fz - 0.12), W(fx, fy - 0.035, fz + 0.2), 0.008, 0.03, 0.008, 0.03);
    });
    // Rumpf: nach vorn geneigt.
    const ny = py + 0.5 * Math.cos(lean);
    const nz = 0.5 * Math.sin(lean);
    const sx = huefteX * 0.6;
    Bd.farbe(HOSE);
    glied(W(huefteX, py - 0.05, 0), W(huefteX, py + 0.1 * Math.cos(lean), 0.1 * Math.sin(lean)), 0.15, 0.1, 0.155, 0.105);
    Bd.farbe(JACKE);
    glied(W(huefteX, py + 0.06 * Math.cos(lean), 0.06 * Math.sin(lean)), W(sx, ny, nz), 0.165, 0.115, 0.2, 0.12);
    // Arme: Sie schwingen quer, gegen die Beine.
    [-1, 1].forEach((seite) => {
      const schwung = -seite * s * fahrt;
      const schx = sx + seite * 0.22;
      const schy = ny - 0.06;
      let ex = schx + seite * (0.12 + 0.1 * Math.max(0, schwung));
      let ey = schy - 0.25 + 0.06 * fahrt;
      let ez = nz + 0.05 + 0.2 * schwung * fahrt;
      let hx2 = ex + seite * (0.06 + 0.12 * Math.max(0, schwung));
      let hy2 = ey - 0.2 + 0.08 * fahrt;
      let hz2 = ez + 0.1 + 0.12 * schwung;
      // Im Wasser: die Arme hoch und rudernd, Halt suchend.
      const hoch = f.arme || 0;
      if (hoch > 0) {
        const ruder = Math.sin(f.zeit * 7 + seite * 1.9);
        ex = lerp(ex, schx + seite * 0.3, hoch);
        ey = lerp(ey, schy + 0.1 + 0.05 * ruder, hoch);
        ez = lerp(ez, nz + 0.12, hoch);
        hx2 = lerp(hx2, schx + seite * (0.5 + 0.06 * ruder), hoch);
        hy2 = lerp(hy2, schy + 0.32 + 0.12 * ruder, hoch);
        hz2 = lerp(hz2, nz + 0.25 + 0.1 * Math.cos(f.zeit * 7 + seite), hoch);
      }
      Bd.farbe(JACKE);
      glied(W(schx, schy, nz), W(ex, ey, ez), 0.058, 0.06, 0.05, 0.052);
      glied(W(ex, ey, ez), W(hx2, hy2, hz2), 0.05, 0.052, 0.042, 0.044);
      Bd.farbe(SCHAL);
      Bd.kugel(W(hx2, hy2 - 0.04, hz2 + 0.02), 0.05);
    });
    // Kopf, Haar, Mütze mit Bommel.
    const ky = ny + 0.19;
    const kz = nz + 0.06;
    Bd.farbe(HAUT);
    glied(W(sx, ny, nz), W(sx, ky - 0.05, kz), 0.05, 0.05, 0.05, 0.05);
    Bd.kugel(W(sx, ky, kz), 0.125);
    Bd.farbe(HAAR);
    Bd.kugel(W(sx, ky - 0.02, kz - 0.05), 0.13, 0.12, 0.12);
    glied(W(sx, ky - 0.05, kz - 0.1), W(sx, ky - 0.28, kz - 0.17 - 0.05 * fahrt), 0.07, 0.05, 0.04, 0.03);
    Bd.farbe(MUETZE);
    Bd.kugel(W(sx, ky + 0.055, kz - 0.01), 0.135, 0.1, 0.135);
    Bd.kugel(W(sx, ky + 0.19, kz - 0.03), 0.06);
    // Der Schal: um den Hals, und ein Ende flattert hinterher.
    Bd.farbe(SCHAL);
    glied(W(sx - 0.1, ny + 0.02, nz), W(sx + 0.1, ny + 0.02, nz), 0.06, 0.06, 0.06, 0.06);
    let ax = sx + 0.06;
    let ay = ny;
    let az = nz - 0.06;
    for (let i = 0; i < 3; i += 1) {
      const flatter = Math.sin(f.zeit * 11 + i * 1.4) * 0.05 * (0.3 + fahrt);
      const bx = ax + flatter;
      const by = ay - 0.06 + 0.04 * fahrt;
      const bz = az - 0.13 - 0.06 * fahrt;
      glied(W(ax, ay, az), W(bx, by, bz), 0.05, 0.015, 0.045, 0.012);
      ax = bx; ay = by; az = bz;
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Kamera
  // ---------------------------------------------------------------------------
  // Sie fährt hinter ihr her, ein wenig erhöht, und dreht nur ein Stück mit
  // ihr mit: So bleibt voraus, wo der See hingeht. Kommt die Kante nah, weicht
  // sie zurück – dann sieht man sie.
  const KAM_HINTEN = 6.2;
  const KAM_HOCH = 3.4;
  const kam = {
    x: 0, y: KAM_HOCH, z: -KAM_HINTEN, gier: 0, nick: -0.2, hinten: KAM_HINTEN, neu: true,
    r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], tanX: 1, tanY: 1,
    pv: new Float32Array(16),
  };

  function kameraStellen(dt) {
    const lf = state.lf;
    const k = (tau) => (kam.neu ? 1 : 1 - Math.exp(-dt / tau));
    if (state.schritt !== "sturz") {
      const vorsprung = lf.z - state.kante;
      const hinten = KAM_HINTEN + 2.6 * glatt((11 - vorsprung) / 7) * (state.phase === "bereit" ? 0 : 1);
      kam.hinten += (hinten - kam.hinten) * k(0.5);
      kam.gier += (lf.phi * 0.32 - kam.gier) * k(0.35);
      const quer = clamp((1.15 - view.cssH / Math.max(1, view.cssW)) / 0.6, 0, 1);
      const zx = lf.x - Math.sin(kam.gier) * kam.hinten;
      const zz = lf.z - Math.cos(kam.gier) * (kam.hinten + 0.8 * quer);
      kam.x += (zx - kam.x) * k(0.12);
      kam.z = zz;
      kam.y = KAM_HOCH + 0.25 * (kam.hinten - KAM_HINTEN);
      const weit = kam.hinten + 9;
      const nick = -Math.atan2(kam.y - 0.6, weit);
      kam.nick += (nick - kam.nick) * k(0.3);
      kam.neu = false;
    } else if (state.sturz) {
      // Die Kamera kommt näher und schaut auf sie hinab.
      const sz = state.sturz;
      const kk = Math.hypot(sz.x - kam.x, sz.z - kam.z) > 16 ? 1 : 1 - Math.exp(-dt * 2.2);
      const tx = sz.x - Math.sin(kam.gier) * 4.6;
      const tz = sz.z - Math.cos(kam.gier) * 4.6;
      kam.x += (tx - kam.x) * kk;
      kam.z += (tz - kam.z) * kk;
      kam.y += (2.7 - kam.y) * kk;
      const zuIhr = Math.atan2(sz.x - kam.x, sz.z - kam.z);
      let dw = zuIhr - kam.gier;
      dw = Math.atan2(Math.sin(dw), Math.cos(dw));
      kam.gier += dw * kk;
      kam.nick += (-Math.atan2(kam.y + 0.3, Math.hypot(sz.x - kam.x, sz.z - kam.z) + 0.8) - kam.nick) * kk;
    }
    const beben = ruhig() ? 0 : state.stoss * state.stoss * 0.045;
    const gier = kam.gier + Math.sin(state.zeit * 61) * beben;
    const nick = kam.nick + Math.sin(state.zeit * 47) * beben;
    const cn = Math.cos(nick);
    const f = kam.f;
    f[0] = Math.sin(gier) * cn; f[1] = Math.sin(nick); f[2] = Math.cos(gier) * cn;
    const r = kam.r;
    r[0] = Math.cos(gier); r[1] = 0; r[2] = -Math.sin(gier);
    const u = kam.u;
    u[0] = f[1] * r[2] - f[2] * r[1];
    u[1] = f[2] * r[0] - f[0] * r[2];
    u[2] = f[0] * r[1] - f[1] * r[0];
    const hoch = view.cssH / Math.max(1, view.cssW);
    const fov = clamp(lerp(52, 74, (hoch - 0.55) / 1.15), 52, 74) * Math.PI / 180;
    kam.tanY = Math.tan(fov / 2);
    kam.tanX = kam.tanY / hoch;
    const nah = 0.2;
    const fern = 700;
    const A = (fern + nah) / (nah - fern);
    const m = kam.pv;
    m[0] = r[0] / kam.tanX; m[1] = u[0] / kam.tanY; m[2] = -A * f[0]; m[3] = f[0];
    m[4] = r[1] / kam.tanX; m[5] = u[1] / kam.tanY; m[6] = -A * f[1]; m[7] = f[1];
    m[8] = r[2] / kam.tanX; m[9] = u[2] / kam.tanY; m[10] = -A * f[2]; m[11] = f[2];
    m[12] = 0; m[13] = 0; m[14] = (2 * fern * nah) / (nah - fern); m[15] = 0;
  }

  function imBild(x, y, z) {
    const dx = x - kam.x, dy = y - kam.y, dz = z - kam.z;
    const tief = dx * kam.f[0] + dy * kam.f[1] + dz * kam.f[2];
    if (tief < 0.3) return null;
    const qx = (dx * kam.r[0] + dy * kam.r[1] + dz * kam.r[2]) / (tief * kam.tanX);
    const qy = (dx * kam.u[0] + dy * kam.u[1] + dz * kam.u[2]) / (tief * kam.tanY);
    return { x: (0.5 + 0.5 * qx) * view.cssW, y: (0.5 - 0.5 * qy) * view.cssH, tief };
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: ein Bild
  // ---------------------------------------------------------------------------
  const FUNKEN_MAX = 900;
  const funkenFeld = new Float32Array(FUNKEN_MAX * 6 * 11);
  let funkenZahl = 0;
  const ECKEN6 = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];

  function funke(x, y, z, gross, r, gr, b, a, flach = 0) {
    if (funkenZahl >= FUNKEN_MAX) return;
    let n = funkenZahl * 66;
    for (let i = 0; i < 6; i += 1) {
      funkenFeld[n] = x; funkenFeld[n + 1] = y; funkenFeld[n + 2] = z;
      funkenFeld[n + 3] = ECKEN6[i * 2]; funkenFeld[n + 4] = ECKEN6[i * 2 + 1]; funkenFeld[n + 5] = flach;
      funkenFeld[n + 6] = gross;
      funkenFeld[n + 7] = r; funkenFeld[n + 8] = gr; funkenFeld[n + 9] = b; funkenFeld[n + 10] = a;
      n += 11;
    }
    funkenZahl += 1;
  }

  function farbeAus(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return [0.85, 0.8, 1];
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  const figur = { x: 0, y: 0, z: 0, gier: 0, roll: 0, nick: 0, schritt: 0, ruhe: 1, zeit: 0, arme: 0 };
  const geistFigur = { x: 0, y: 0, z: 0, gier: 0, roll: 0, nick: 0, schritt: 0, ruhe: 0, zeit: 0, arme: 0 };
  const geisterOrte = [];
  const geisterTeile = [];
  const geistVorher = new Map();
  const lampen = new Float32Array(16);
  const flFeld = new Float32Array(FL_MAX * 4);
  const latFeld = new Float32Array(LAT_MAX * 4);
  const eisEcken = new Float32Array(18);
  const sichtbar = [];
  const sichtLoecher = [];

  // Die Haltung der Läuferin aus dem, was sie gerade tut.
  function figurStellen() {
    const lf = state.lf;
    const f = figur;
    f.zeit = state.zeit;
    f.schritt = lf.schritt;
    if (state.schritt === "sturz" && state.sturz) {
      const sz = state.sturz;
      const t = sz.zeit;
      f.gier = sz.phi;
      f.ruhe = 0.4;
      const weiter = Math.min(sz.v * 0.25, 1.2) * (1 - Math.exp(-t * 3));
      f.x = sz.x + Math.sin(sz.phi) * weiter;
      f.z = sz.z + Math.cos(sz.phi) * weiter;
      const schaukeln = 0.05 * Math.sin(t * 3.2) * glatt((t - 0.6) / 0.4);
      if (sz.warum === "loch") {
        // Vornüber ins Wasser, bis zu den Schultern – dann rudert sie.
        f.nick = 0.7 * glatt(t / 0.25) - 0.45 * glatt((t - 0.3) / 0.5);
        f.y = -1.02 * glatt((t - 0.06) / 0.45) + schaukeln;
      } else {
        // Das Eis bricht unter ihr weg: rücklings hinein.
        f.nick = -0.65 * glatt(t / 0.25) + 0.45 * glatt((t - 0.3) / 0.5);
        f.y = -1.0 * glatt((t - 0.04) / 0.45) + schaukeln;
      }
      f.arme = glatt((t - 0.25) / 0.35);
      f.roll *= Math.exp(-t * 4);
      return;
    }
    f.arme = 0;
    f.x = lf.x;
    f.z = lf.z;
    f.y = 0;
    f.gier = lf.phi;
    f.nick = 0;
    f.ruhe = state.schritt === "start" ? 1 : clamp(1 - state.uhr / 0.6, 0, 1);
    // In den Bogen gelegt.
    const roll = clamp(lf.w * lf.v * 0.075, -0.45, 0.45);
    f.roll += (roll - f.roll) * 0.25;
  }

  function funkenSammeln() {
    funkenZahl = 0;
    const t = state.zeit;
    const lf = state.lf;
    // Ihr Schatten.
    if (!(state.schritt === "sturz" && state.sturz?.zeit > 0.25)) funke(figur.x, 0.02, figur.z, 0.55, 0, 0, 0.02, 0.45, 1);
    // Die Laternen: ein Schein um das Glas und ihr Spiegelbild.
    for (const l of sichtbar) {
      if (l.geholt) {
        const k = (t - l.seit) / 0.7;
        if (k < 1) funke(l.x, 0.95 + k * 1.4, l.z, 0.9 * (1 - k) + 0.2, 1.0, 0.7, 0.3, -1.2 * (1 - k));
        continue;
      }
      const fl = 0.9 + 0.1 * Math.sin(t * 9 + l.i * 2.1);
      funke(l.x, 0.95, l.z, 1.0, 1.0, 0.58, 0.22, -0.55 * fl);
      funke(l.x, 0.95, l.z, 0.32, 1.0, 0.88, 0.6, -1.0);
      funke(l.x, 0.02, l.z, 1.3, 1.0, 0.55, 0.2, -0.22 * fl, 1);
    }
    // Diamantstaub: Eiskristalle in der Luft, um die Kamera.
    const zahl = ruhig() ? 10 : 34;
    for (let j = 0; j < zahl; j += 1) {
      const a = hash01(j * 3.7);
      const b = hash01(j * 9.1);
      const c = hash01(j * 5.3);
      const zz = kam.z + 2 + ((c * 30 - (state.weit * 0.4 + t * 0.6)) % 30 + 30) % 30;
      const xx = kam.x + (a - 0.5) * 16 + Math.sin(t * 0.3 + j) * 0.6;
      const yy = 0.3 + b * 4.5 + Math.sin(t * 0.5 + j * 1.7) * 0.3;
      const an = Math.max(0, Math.sin(t * (2 + c * 4) + a * 30));
      if (an > 0.3) funke(xx, yy, zz, 0.04, 0.85, 0.92, 1.0, -0.9 * an);
    }
    // Die Gegner: ein Schein, damit man sie auch von weitem sieht.
    for (const gt of geisterTeile) funke(gt.x, 1.0, gt.z, 1.0, gt.farbe[0], gt.farbe[1], gt.farbe[2], -0.14 * gt.blass);
    for (const p of state.teile) {
      const k = 1 - p.alt / p.leben;
      if (p.art === "schnee") funke(p.x, p.y, p.z, p.gross * (1 + p.alt * 2), 0.8, 0.85, 0.95, 0.55 * k);
      else if (p.art === "eis") funke(p.x, p.y, p.z, p.gross * 1.2, 0.7, 0.8, 0.95, 0.85 * Math.min(1, k * 3));
      else if (p.art === "funke") funke(p.x, p.y, p.z, p.gross * 1.6, 1.0, 0.72, 0.3, -1.1 * k);
      else funke(p.x, p.y, p.z, p.gross * 1.5, 0.62, 0.72, 0.85, 0.7 * Math.min(1, k * 2));
    }
    // Wo sie eingebrochen ist, laufen Wellen über das Wasser.
    if (state.schritt === "sturz" && state.sturz && !ruhig()) {
      const sz = state.sturz;
      for (let j = 0; j < 3; j += 1) {
        const k = ((sz.zeit + j * 0.45) % 1.35) / 1.35;
        if (sz.zeit < j * 0.45) continue;
        funke(figur.x, 0.015, figur.z, 0.4 + k * 1.8, 0.7, 0.8, 0.95, 0.45 * (1 - k), 2);
      }
    }
    // Was die Kufen aufwerfen: im Bogen mehr.
    if (state.schritt === "lauf" && !ruhig()) {
      const quer = Math.abs(lf.w) / DREH;
      state.staub = (state.staub || 0) + 0.3 + quer * 2.5 + (lf.ufer ? 3 : 0);
      while (state.staub >= 1) {
        state.staub -= 1;
        const seite = lf.w >= 0 ? -1 : 1;
        state.teile.push({
          x: lf.x + Math.cos(lf.phi) * seite * 0.15 + (Math.random() - 0.5) * 0.2, y: 0.05, z: lf.z - Math.sin(lf.phi) * seite * 0.15 + (Math.random() - 0.5) * 0.2,
          art: "schnee", vx: Math.cos(lf.phi) * seite * (0.5 + quer * 2) + (Math.random() - 0.5) * 0.5, vy: 0.4 + Math.random() * 0.6 * (0.3 + quer), vz: -Math.sin(lf.phi) * seite * (0.5 + quer * 2) + (Math.random() - 0.5) * 0.5,
          leben: 0.3 + Math.random() * 0.3, alt: 0, gross: 0.05 + Math.random() * 0.06, ton: 0,
        });
      }
    }
    // An der Kante stiebt es.
    if (!ruhig() && state.phase !== "bereit") {
      for (let j = 0; j < 3; j += 1) {
        if (Math.random() < 0.5) continue;
        const x = kam.x + (Math.random() - 0.5) * 14;
        state.teile.push({ x, y: 0.05, z: state.kante + (Math.random() - 0.5) * 1.5, art: "wasser", vx: (Math.random() - 0.5) * 0.6, vy: 0.8 + Math.random() * 1.4, vz: Math.random() * 0.6, leben: 0.35 + Math.random() * 0.4, alt: 0, gross: 0.06 + Math.random() * 0.08, ton: 0 });
      }
    }
  }

  // Am Rand eines Lochs stehen Scherben auf, zum Wasser hin gekippt: So
  // sieht man ein Loch schon von weitem.
  const SCHERBE = [0.42, 0.52, 0.64];

  function scherbenBauen(f) {
    const n = clamp(Math.round((f.rx + f.rz) * 3.4), 6, 18);
    const saat = f.x * 13.7 + f.z * 7.3;
    dingBauer.farbe(SCHERBE, 7);
    for (let j = 0; j < n; j += 1) {
      const h1 = hash01(saat + j * 1.37);
      const h2 = hash01(saat + j * 2.91 + 5);
      const h3 = hash01(saat + j * 4.13 + 9);
      if (h3 < 0.22) continue;
      const a = ((j + h1 * 0.7) / n) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ex = f.x + ca * f.rx * 1.04;
      const ez = f.z + sa * f.rz * 1.04;
      let nx = ca / f.rx;
      let nz = sa / f.rz;
      const nl = Math.hypot(nx, nz) || 1;
      nx /= nl;
      nz /= nl;
      const w = 0.16 + 0.26 * h2;
      const hoch = 0.08 + 0.26 * h1 * h3;
      const kipp = 0.3 + 0.5 * h2;
      const sx = (h1 - 0.5) * w;
      dingBauer.drei(
        [ex + nz * w, 0.01, ez - nx * w],
        [ex - nz * w, 0.01, ez + nx * w],
        [ex - nz * sx - nx * hoch * kipp, hoch, ez + nx * sx - nz * hoch * kipp],
      );
      if (h3 > 0.6) {
        const w2 = w * 0.6;
        const ox = ex + nx * 0.18 - nz * w * 0.8;
        const oz = ez + nz * 0.18 + nx * w * 0.8;
        dingBauer.drei([ox + nz * w2, 0.01, oz - nx * w2], [ox - nz * w2, 0.01, oz + nx * w2], [ox - nx * hoch * 0.4, hoch * 0.55, oz - nz * hoch * 0.4]);
      }
    }
  }

  // Die Laternen als Netz: Pfahl, Arm, Gehäuse mit leuchtendem Glas.
  function dingeBauen() {
    dingBauer.leer();
    for (const f of sichtLoecher) scherbenBauen(f);
    for (const l of sichtbar) {
      if (l.geholt) continue;
      const { x, z } = l;
      dingBauer.farbe(SCHNEE, 1);
      dingBauer.kugel([x, 0, z], 0.32, 0.12, 0.32);
      dingBauer.farbe(HOLZ);
      dingBauer.kasten(x - 0.04, x + 0.04, 0, 0.78, z - 0.04, z + 0.04);
      dingBauer.farbe(EISEN);
      dingBauer.kasten(x - 0.13, x + 0.13, 0.76, 0.8, z - 0.13, z + 0.13);
      dingBauer.kasten(x - 0.13, x + 0.13, 1.1, 1.14, z - 0.13, z + 0.13);
      dingBauer.kegel(x, 1.14, z, 0.16, 0.12, 4, Math.PI / 4);
      dingBauer.farbe(GLAS, 3);
      dingBauer.kasten(x - 0.1, x + 0.1, 0.8, 1.1, z - 0.1, z + 0.1);
    }
    // Die Kratzspur: ein dünnes, helles Band, das nach hinten verblasst.
    const sp = state.spur;
    for (let i = 1; i < sp.length; i += 1) {
      const a = sp[i - 1];
      const b = sp[i];
      if (b[3] !== a[3]) continue;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      const nx = (-dz / l) * 0.022;
      const nz = (dx / l) * 0.022;
      const hell = 0.32 * clamp(1 - (state.lf.z - b[1]) / 28, 0, 1);
      if (hell <= 0.01) continue;
      dingBauer.farbe([hell * 1.2, hell * 1.3, hell * 1.5], 6);
      dingBauer.vier([a[0] - nx, 0.006, a[1] - nz], [a[0] + nx, 0.006, a[1] + nz], [b[0] + nx, 0.006, b[1] + nz], [b[0] - nx, 0.006, b[1] - nz]);
    }
  }

  function zeichneWelt() {
    if (!bild.ok || bild.verloren) return;
    const lf = state.lf;
    weltBis(lf.z + 140);

    // Was zu sehen ist: Laternen, Löcher und Flecken voraus.
    sichtbar.length = 0;
    for (let i = Math.max(0, state.latI - 4); i < welt.lat.length; i += 1) {
      const l = welt.lat[i];
      if (l.z < kam.z - 2) continue;
      if (l.z > kam.z + 110) break;
      sichtbar.push(l);
    }
    let nFl = 0;
    sichtLoecher.length = 0;
    for (let i = abZ(welt.fl, kam.z - 1 - RMAX); i < welt.fl.length && nFl < FL_MAX; i += 1) {
      const f = welt.fl[i];
      if (f.z - f.rz > kam.z + 95) break;
      if (f.art === "loch" && f.z - f.rz < kam.z + 70) sichtLoecher.push(f);
      if (f.z + f.rz < kam.z - 1 || f.z - f.rz > kam.z + 95) continue;
      flFeld[nFl * 4] = f.x;
      flFeld[nFl * 4 + 1] = f.z;
      flFeld[nFl * 4 + 2] = f.rx;
      flFeld[nFl * 4 + 3] = f.art === "loch" ? f.rz : -f.rz;
      nFl += 1;
    }
    let nLat = 0;
    for (const l of sichtbar) {
      if (nLat >= LAT_MAX) break;
      if (l.geholt) continue;
      latFeld[nLat * 4] = l.x - kam.x;
      latFeld[nLat * 4 + 1] = 0.95 - kam.y;
      latFeld[nLat * 4 + 2] = l.z - kam.z;
      latFeld[nLat * 4 + 3] = 0.9 + 0.1 * Math.sin(state.zeit * 9 + l.i * 2.1);
      nLat += 1;
    }
    // Die vier nächsten Laternen beleuchten sie und das Ufer.
    const nahe = sichtbar.filter((l) => !l.geholt).map((l) => ({ l, d: Math.hypot(l.x - figur.x, l.z - figur.z) })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < 4; i += 1) {
      const e = nahe[i];
      lampen[i * 4] = e ? e.l.x - kam.x : 0;
      lampen[i * 4 + 1] = e ? 0.95 - kam.y : -100;
      lampen[i * 4 + 2] = e ? e.l.z - kam.z : 0;
      lampen[i * 4 + 3] = e ? 1.4 : 0;
    }

    // Die Ufer, so weit man sieht.
    const k0 = Math.floor((kam.z - 10) / UFER_L);
    const k1 = Math.floor((kam.z + 150) / UFER_L);
    for (let k = k0; k <= k1; k += 1) if (!ufer.has(k)) ufer.set(k, uferBauen(k));
    for (const [k, u] of ufer) if (k < k0 - 1 || k > k1 + 1) { uferWeg(u); ufer.delete(k); }

    figurStellen();
    figurBauer.leer();
    figurBauen(figurBauer, figur);

    // Die Gegner (geist.js): Figuren aus Licht.
    geisterOrte.length = 0;
    geisterTeile.length = 0;
    geistBauer.leer();
    if (gegner && state.phase !== "bereit") {
      (window.LernappGeist?.orte?.(gegner) || []).forEach((o, nr) => {
        geisterOrte.push(o);
        if (o.ziel) return;
        if (geisterTeile.length >= 6) return;
        const z = o.a / 100;
        const x = o.b / 100;
        if (z < kam.z - 2 || z > kam.z + 80) return;
        const c = Math.max(0, Math.round(o.c));
        const vorher = geistVorher.get(nr);
        let gier = vorher ? vorher.gier : 0;
        if (vorher && Math.hypot(x - vorher.x, z - vorher.z) > 0.05) gier = Math.atan2(x - vorher.x, z - vorher.z);
        geistVorher.set(nr, { x, z, gier });
        const gf = geistFigur;
        gf.x = x;
        gf.z = z;
        gf.y = 0;
        gf.gier = gier;
        gf.roll = 0;
        gf.nick = 0;
        gf.zeit = state.zeit;
        gf.schritt = z / 2.6 * Math.PI * 2 + nr * 1.7;
        gf.ruhe = (c & 3) === 0 ? 1 : 0;
        gf.arme = 0;
        if (c >> 2) { gf.y = -1.0; gf.nick = 0.25; gf.arme = 1; }
        const start = geistBauer.ecken();
        figurBauen(geistBauer, gf);
        geisterTeile.push({ start, zahl: geistBauer.ecken() - start, farbe: farbeAus(o.farbe), blass: o.blass, x, z, name: o });
      });
    }

    dingeBauen();
    funkenSammeln();

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.clearColor(0.02, 0.03, 0.07, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, bild.rausch);

    // Das Eis.
    const E = bild.prog.eis;
    gl.useProgram(E.p);
    const ex0 = -B - 2.5;
    const ex1 = B + 2.5;
    const ez0 = kam.z - 4;
    const ez1 = kam.z + 260;
    eisEcken.set([ex0, 0, ez0, ex1, 0, ez0, ex1, 0, ez1, ex0, 0, ez0, ex1, 0, ez1, ex0, 0, ez1]);
    gl.uniformMatrix4fv(E.ort("uPV"), false, kam.pv);
    gl.uniform3f(E.ort("uKam"), kam.x, kam.y, kam.z);
    gl.uniform1i(E.ort("uRausch"), 0);
    gl.uniform1f(E.ort("uZeit"), state.zeit);
    gl.uniform1f(E.ort("uKante"), state.kante);
    gl.uniform4fv(E.ort("uFl"), flFeld);
    gl.uniform1i(E.ort("uFlZahl"), nFl);
    gl.uniform4fv(E.ort("uLat"), latFeld);
    gl.uniform1i(E.ort("uLatZahl"), nLat);
    gl.bindVertexArray(bild.eis.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.eis.p);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, eisEcken);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    const P = bild.prog.welt;
    gl.useProgram(P.p);
    gl.uniformMatrix4fv(P.ort("uPV"), false, kam.pv);
    gl.uniform3f(P.ort("uKam"), kam.x, kam.y, kam.z);
    gl.uniform1i(P.ort("uRausch"), 0);
    gl.uniform1f(P.ort("uZeit"), state.zeit);
    gl.uniform4fv(P.ort("uLampe"), lampen);
    gl.uniform1f(P.ort("uGeist"), 0);
    gl.uniform1f(P.ort("uHell"), 0);
    for (const u of ufer.values()) {
      gl.bindVertexArray(u.netz.vao);
      gl.drawArrays(gl.TRIANGLES, 0, u.netz.n);
    }
    const dd = dingBauer.daten();
    if (dd.length) {
      gl.bindVertexArray(bild.dinge.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.dinge.p);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dd.subarray(0, Math.min(dd.length, bild.dinge.platz * 7)));
      gl.drawArrays(gl.TRIANGLES, 0, Math.min(dingBauer.ecken(), bild.dinge.platz));
    }
    // Die Läuferin: etwas heller als die Nacht, damit sie nie untergeht.
    const fd = figurBauer.daten();
    gl.bindVertexArray(bild.figur.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.figur.p);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, fd);
    gl.uniform1f(P.ort("uHell"), 0.14);
    gl.drawArrays(gl.TRIANGLES, 0, figurBauer.ecken());

    // Der Himmel, hinter allem.
    const H = bild.prog.himmel;
    gl.useProgram(H.p);
    gl.uniform3fv(H.ort("uRechts"), kam.r);
    gl.uniform3fv(H.ort("uOben"), kam.u);
    gl.uniform3fv(H.ort("uVor"), kam.f);
    gl.uniform2f(H.ort("uTan"), kam.tanX, kam.tanY);
    gl.uniform1i(H.ort("uRausch"), 0);
    gl.uniform1f(H.ort("uZeit"), state.zeit);
    gl.depthMask(false);
    gl.bindVertexArray(bild.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (geisterTeile.length) {
      gl.useProgram(P.p);
      const gd = geistBauer.daten();
      gl.bindVertexArray(bild.geister.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.geister.p);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, gd.subarray(0, Math.min(gd.length, bild.geister.platz * 7)));
      for (const gt of geisterTeile) {
        if (gt.start + gt.zahl > bild.geister.platz) continue;
        gl.uniform1f(P.ort("uGeist"), gt.blass);
        gl.uniform3f(P.ort("uGeistFarbe"), gt.farbe[0], gt.farbe[1], gt.farbe[2]);
        gl.drawArrays(gl.TRIANGLES, gt.start, gt.zahl);
      }
    }
    if (funkenZahl) {
      const F = bild.prog.funke;
      gl.useProgram(F.p);
      gl.uniformMatrix4fv(F.ort("uPV"), false, kam.pv);
      gl.uniform3f(F.ort("uKam"), kam.x, kam.y, kam.z);
      gl.uniform3fv(F.ort("uRechts"), kam.r);
      gl.uniform3fv(F.ort("uOben"), kam.u);
      gl.bindVertexArray(bild.funken.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bild.funken.p);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, funkenFeld.subarray(0, funkenZahl * 66));
      gl.drawArrays(gl.TRIANGLES, 0, funkenZahl * 6);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  const FIGUR_ECKEN = 3200;
  const DINGE_ECKEN = 24000;

  function grafikBauen() {
    bild.prog.eis = programm("Eis", EIS_VS, EIS_FS);
    bild.prog.welt = programm("Welt", WELT_VS, WELT_FS);
    bild.prog.himmel = programm("Himmel", HIMMEL_VS, HIMMEL_FS);
    bild.prog.funke = programm("Funke", FUNKE_VS, FUNKE_FS);
    bild.eis = puffer([3], 6, gl.DYNAMIC_DRAW);
    bild.figur = puffer([3, 4], FIGUR_ECKEN, gl.DYNAMIC_DRAW);
    bild.geister = puffer([3, 4], FIGUR_ECKEN * 6, gl.DYNAMIC_DRAW);
    bild.dinge = puffer([3, 4], DINGE_ECKEN, gl.DYNAMIC_DRAW);
    bild.funken = puffer([3, 3, 1, 4], FUNKEN_MAX * 6, gl.STREAM_DRAW);
    bild.leer = gl.createVertexArray();
    const r = rauschBild();
    bild.rausch = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, bild.rausch);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, r.N, r.N, 0, gl.RGBA, gl.UNSIGNED_BYTE, r.px);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    bild.ok = true;
  }

  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "di-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "di-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    try {
      gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      bild.ok = false;
    }
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      bild.ok = false;
      bild.verloren = true;
      ufer.clear();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      bild.prog = {};
      try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); }
    });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Namen, Hinweise, die Kante
  // ---------------------------------------------------------------------------
  let hudVoll = false;

  // Für Neulinge: Welche Seite jetzt zu halten wäre – eine Hand, die drückt.
  function zeichneHinweis() {
    const seite = state.hinweis;
    if (!seite) return;
    const gross = clamp(Math.min(view.cssW, view.cssH) * 0.1, 30, 58);
    const cx = seite < 0 ? gross * 1.3 : view.cssW - gross * 1.3;
    const cy = view.cssH - gross * 2.2;
    const k = (state.zeit * 1.6) % 1;
    g.save();
    g.globalAlpha = 0.85 * (0.55 + 0.45 * Math.sin(k * Math.PI * 2));
    g.beginPath();
    g.arc(cx, cy, gross * (0.62 + 0.12 * Math.sin(k * Math.PI * 2)), 0, Math.PI * 2);
    g.fillStyle = "rgba(255, 255, 255, 0.18)";
    g.fill();
    g.lineWidth = gross * 0.08;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.beginPath();
    g.moveTo(cx - seite * gross * 0.22, cy - gross * 0.3);
    g.lineTo(cx + seite * gross * 0.16, cy);
    g.lineTo(cx - seite * gross * 0.22, cy + gross * 0.3);
    g.lineJoin = "round";
    g.lineCap = "round";
    g.lineWidth = gross * 0.12;
    g.stroke();
    g.restore();
  }

  // Kommt die Kante nah, wird der untere Rand kalt und hell.
  function zeichneKante() {
    if (state.phase === "bereit") return false;
    const lf = state.lf;
    const nah = state.schritt === "sturz" ? 0 : clamp(1 - (lf.z - state.kante - 2) / 7, 0, 1);
    if (nah <= 0.01) return false;
    const hoch = view.cssH * (0.2 + 0.18 * nah);
    const fl = 0.85 + 0.15 * Math.sin(state.zeit * 23);
    const v = g.createLinearGradient(0, view.cssH, 0, view.cssH - hoch);
    v.addColorStop(0, `rgba(190, 225, 255, ${0.55 * nah * fl})`);
    v.addColorStop(1, "rgba(190, 225, 255, 0)");
    g.fillStyle = v;
    g.fillRect(0, view.cssH - hoch, view.cssW, hoch);
    return true;
  }

  function zeichneNamen() {
    if (!geisterOrte.length || !window.LernappGeist?.namen) return;
    const liste = geisterOrte.map((o) => {
      const gt = geisterTeile.find((e) => e.name === o);
      const p = o.ziel ? imBild(figur.x, figur.y + 2.0, figur.z) : gt ? imBild(gt.x, 2.0, gt.z) : null;
      return { ...o, sx: p ? p.x : view.cssW / 2, sy: p ? p.y : view.cssH + 40, weit: `${Math.max(0, Math.round(o.p ?? 0))}` };
    });
    window.LernappGeist.namen(g, liste, { breit: view.cssW, hoch: view.cssH });
  }

  function zeichneHud() {
    if (!g) return;
    const nah = state.phase !== "bereit" && state.schritt === "lauf" && state.lf.z - state.kante < 9;
    const etwas = Boolean(state.hinweis) || geisterOrte.length > 0 || nah;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    zeichneKante();
    zeichneNamen();
    zeichneHinweis();
  }

  function zeichnen() {
    zeichneWelt();
    zeichneHud();
  }

  // ---------------------------------------------------------------------------
  // Aufbau der Seite
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    feld = shell.el("div", "di-feld");
    feld.append(canvas, hud);
    if (!bild.ok) {
      feld.append(shell.el("p", "di-ohne", "Dieses Spiel braucht WebGL 2 – dieser Browser kann das leider nicht."));
    }
    return feld;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = clamp(shellApi.geraetDpr(), 1, 2);
    const oben = Math.min(cssH * 0.4, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && oben === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = oben;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hw = Math.round(cssW * dpr);
    const hh = Math.round(cssH * dpr);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
  }

  // Flüssig geht vor scharf (wie im Heckenläufer bis Dezember 2026).
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden > 0.027) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden;
    else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) neu = Math.max(0.5, view.guete - 0.15);
    else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu === view.guete) return;
    view.guete = neu;
    view.langsam = 0;
    view.schnell = 0;
    view.cssW = 0;
  }

  // ---------------------------------------------------------------------------
  // Der Hinweis: für Neulinge, solange die ersten Laternen neben der Spur stehen
  // ---------------------------------------------------------------------------
  function hinweisStellen() {
    state.hinweis = 0;
    if (!state.neuling || state.uhr > 25) return;
    const lf = state.lf;
    for (let i = state.latI; i < welt.lat.length; i += 1) {
      const l = welt.lat[i];
      const dz = l.z - lf.z;
      if (dz < 1.5 || l.geholt) continue;
      if (dz > 9) break;
      const vorne = lf.x + Math.sin(lf.phi) * dz;
      if (Math.abs(l.x - vorne) > 0.7) state.hinweis = l.x > vorne ? 1 : -1;
      break;
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  const schau = { erst: true, wie: 1, punkte: 0, t: 0 };

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.schritt = "lauf";
    schau.erst = true;
    schau.wie = 1;
    schau.punkte = 0;
    schau.t = 0;
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    const lf = state.lf;
    if (state.schritt !== "sturz") {
      const c = Math.max(0, Math.round(s.c));
      const wie = c & 3;
      const sturzArt = (c >> 2) & 3;
      const x = s.b / 100;
      const z = s.a / 100;
      const zeit = Math.max(0, s.t / 1000);
      const h = Math.max(1e-4, zeit - schau.t);
      // Wohin sie fährt und wie schnell: aus der Bewegung.
      const va = s.va / 100;
      const vb = s.vb / 100;
      const v = Math.hypot(va, vb);
      const phi = v > 0.3 ? Math.atan2(vb, va) : lf.phi;
      const wNeu = schau.erst ? 0 : clamp((phi - lf.phi) / Math.max(dt, 1e-3), -DREH * 1.5, DREH * 1.5);
      lf.w += (wNeu - lf.w) * 0.3;
      lf.phi = phi;
      lf.x = x;
      lf.z = z;
      lf.v = v;
      lf.schritt += (v * dt) / 2.6 * Math.PI * 2;
      state.weit = Math.max(state.weit, z);
      lf.ufer = Math.abs(x) > B - R;
      const duenn = wie === 2;
      if (duenn && !lf.duenn && !schau.erst) klang()?.ton?.("duenneseis.duenn");
      lf.duenn = duenn;
      state.schritt = wie === 0 ? "start" : "lauf";
      // Die Kante läuft wie damals: mit der Zeit und dem Vorsprung.
      if (wie !== 0) {
        state.uhr = zeit;
        const vorsprung = z - state.kante;
        const mehr = vorsprung > GUMMI ? (vorsprung - GUMMI) * GUMMI_K : 0;
        state.kante = Math.min(state.kante + (kantenTempo(zeit) + mehr) * h, z - R - 0.05);
      }
      schau.t = zeit;
      weltBis(z + 140);
      // Laternen: Steigt die Zahl, war es die nächste bei ihr.
      const punkte = Math.max(0, Math.floor(s.punkte));
      while (schau.punkte < punkte) {
        let beste = null;
        let bd = Infinity;
        for (let i = Math.max(0, state.latI - 3); i < welt.lat.length; i += 1) {
          const l = welt.lat[i];
          if (l.z > z + 3) break;
          if (l.geholt) continue;
          const d = Math.hypot(l.x - x, l.z - z);
          if (d < bd) { bd = d; beste = l; }
        }
        if (beste && bd < 3) laterneHolen(beste, !schau.erst);
        schau.punkte += 1;
      }
      while (state.latI < welt.lat.length && welt.lat[state.latI].z < z - 4) state.latI += 1;
      schau.wie = wie;
      schau.erst = false;
      if (sturzArt) {
        if (STURZ_ART[sturzArt - 1] === "kante") state.kante = z - R;
        sturz(STURZ_ART[sturzArt - 1] || "loch", true);
      } else klangStellen();
    }
    const punkte = Math.max(0, Math.floor(s.punkte));
    if (punkte !== state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
    }
    zuschauer.weiter();
    if (state.schritt !== "sturz" && zuschauer.fertig?.()) klangAus();
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spurNachfuehren() {
    const lf = state.lf;
    const sp = state.spur;
    const letzter = sp[sp.length - 1];
    if (!letzter || Math.hypot(lf.x - letzter[0], lf.z - letzter[1]) > 0.25) {
      // Zwei Kufen, abwechselnd: Die Spur springt mit dem Schritt von einer
      // zur andern.
      const seite = Math.sin(lf.schritt) > 0 ? 1 : -1;
      const ox = Math.cos(lf.phi) * seite * 0.1;
      const oz = -Math.sin(lf.phi) * seite * 0.1;
      sp.push([lf.x + ox, lf.z + oz, state.zeit, seite]);
      while (sp.length > 140) sp.shift();
    }
  }

  function takt(dt) {
    state.zeit += dt;
    const lf = state.lf;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 2.2);
    if (state.blitz > 0) state.blitz = Math.max(0, state.blitz - dt * 3);

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.phase === "spiel" && state.schritt === "lauf") {
      physik(dt);
      if (state.schritt === "lauf") {
        klangStellen();
        hinweisStellen();
        gegner?.takt(state.punkte, { a: Math.round(lf.z * 100), b: Math.round(lf.x * 100), c: ortC() });
      }
    } else if (state.phase === "spiel" && state.schritt === "sturz") {
      // Die Uhr läuft weiter – auch für die Aufzeichnung.
      state.uhr += dt;
    }
    if (state.schritt === "lauf") spurNachfuehren();
    if (state.schritt === "sturz" && state.sturz) state.sturz.zeit += dt;

    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.alt += dt;
      if (t.alt >= t.leben) { state.teile.splice(i, 1); continue; }
      t.vy -= (t.art === "schnee" ? 2.5 : t.art === "funke" ? 0.6 : 9) * dt;
      t.x += t.vx * dt;
      t.y = Math.max(0.02, t.y + t.vy * dt);
      t.z += t.vz * dt;
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = (now - last) / 1000;
    const dt = Math.min(0.05, echt);
    last = now;
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
    messen();
    takt(dt);
    kameraStellen(dt);
    zeichnen();
  }

  // Die Runde beginnt: mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.schritt = "lauf";
    state.lf.v = V_START;
    shell.setPhase("play");
    gegner?.los();
    klangAn();
    kids()?.vibrate?.(8);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  const BERUEHRUNG = window.matchMedia?.("(pointer: coarse)")?.matches;

  function startRun() {
    clearStep();
    stopLoop();
    klangAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.schritt = "start";
    state.punkte = 0;
    state.lf = neueLaeuferin();
    state.lf.lenk = lenkung;
    state.kante = -KANTE0;
    state.uhr = 0;
    state.zeit = 0;
    state.sturz = null;
    state.teile = [];
    state.spur = [];
    state.stoss = 0;
    state.weit = 0;
    state.duennMeter = 0;
    state.latI = 0;
    state.hinweis = 0;
    state.blitz = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    pilot.plan = [];
    pilot.fehler = 0;
    pilot.lenk = 0;
    pilot.seit = 0;
    geistVorher.clear();
    weltNeu();
    kam.neu = true;
    kam.hinten = KAM_HINTEN;
    kam.gier = 0;
    figur.roll = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt di-prompt", BERUEHRUNG
      ? "Links halten – nach links, rechts – nach rechts. Hol die Laternen!"
      : "Pfeil links und rechts halten – lenken. Hol die Laternen!");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 160 + ziel * 12);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const WARUM = {
    loch: "Ins Wasser gefahren",
    kante: "Vom Eis eingeholt",
  };

  function finish() {
    clearStep();
    stopLoop();
    klangAus();
    if (state.phase === "ende" || state.phase === "zuschauen") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const warum = WARUM[state.sturz?.warum] || "";
    shell.showResult({
      label: "Deine Laternen",
      points: punkte,
      detail: `${warum ? `${warum} · ` : ""}${Math.floor(state.weit)} m`,
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  grafikStarten();

  shell = shellApi.mount({
    host,
    title: "Dünnes Eis",
    area: "geschwindigkeit",
    accent: "#5FC8E8",
    accentDark: "#2a87a6",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "thinIce", fassung: "t1", zufall, einheit: "Laternen", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "thinIce", host, art: "tempo", fassung: "t1", alle: true, zufall, uhr: () => state.uhr * 1000 }) || null;
  }

  // Wohin gelenkt wird: -1 links, 0 gar nicht, 1 rechts. Liegen zwei Finger
  // (oder Tasten) auf, gilt der zuletzt gekommene.
  let lenkung = 0;
  const finger = [];

  function lenkeNeu() {
    lenkung = finger.length ? finger[finger.length - 1].r : 0;
    // (Beim Zuschauen lenkt niemand.)
    if (!pilotAn && state.phase !== "zuschauen") state.lf.lenk = lenkung;
  }

  function fingerAuf(id, r) {
    const da = finger.findIndex((f) => f.id === id);
    if (da >= 0) finger.splice(da, 1);
    finger.push({ id, r });
    lenkeNeu();
    if (state.phase === "bereit") losGehts();
  }

  function fingerWeg(id) {
    const da = finger.findIndex((f) => f.id === id);
    if (da < 0) return;
    finger.splice(da, 1);
    lenkeNeu();
  }

  function alleWeg() {
    finger.length = 0;
    lenkeNeu();
  }

  // Für die Prüfskripte: lenken wie mit einem Finger – -1, 0, 1.
  function lenke(r) {
    finger.length = 0;
    if (r) finger.push({ id: "auto", r: Math.sign(r) });
    lenkeNeu();
    if (r && state.phase === "bereit") losGehts();
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const rahmen = (feld || host).getBoundingClientRect();
    fingerAuf(event.pointerId, event.clientX < rahmen.left + rahmen.width / 2 ? -1 : 1);
  });
  window.addEventListener("pointerup", (event) => fingerWeg(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerWeg(event.pointerId));
  window.addEventListener("blur", alleWeg);
  host.addEventListener("touchmove", (event) => { if (!event.target.closest("button, a, input")) event.preventDefault(); }, { passive: false });

  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    return 0;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    const start = event.key === " " || event.key === "Enter";
    if (!r && !start) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (r) fingerAuf(r < 0 ? "taste-l" : "taste-r", r);
    else if (state.phase === "bereit") losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r) fingerWeg(r < 0 ? "taste-l" : "taste-r");
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappDuennesEis = {
    B, R, DREH, PHI_MAX, VK0, VK1, SCHUB, FANG, GNADE, Z_DUENN, Z_LOCH, Z_FELD, Z_FALLE, KANTE0, TAKT,
    state, view, welt, kam, takt, physik, lenke, losGehts, kursText, weltBis, pfadX, kantenTempo, gleitBei, abstandBei, lueckeBei, imFleck,
    halte(saat) { zufall.halte(saat); },
    // Der eingebaute Fahrer: an (mit verzug, streu, gier) oder aus (null).
    autopilot(an) {
      pilotAn = an ? { ...an } : null;
      pilot.verzug = an?.verzug ?? 0;
      pilot.streu = an?.streu ?? 0;
      pilot.gier = an?.gier ?? 1;
      pilot.saat = an?.saat ?? 1;
      pilot.plan = [];
      pilot.fehler = 0;
      pilot.lenk = 0;
      pilot.seit = 0;
      if (!an) state.lf.lenk = lenkung;
    },
    imBild, geister: geisterOrte,
    guete(wert) { view.guete = clamp(wert, 0.5, 1); view.fest = true; view.cssW = 0; },
  };
})();
