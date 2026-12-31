/*
 * nicht-blinzeln.js – Nicht blinzeln
 * ---------------------------------------------------------------------------
 * Ein Nachtwächter steht mitten im Museum, und seine Lampe folgt dem Finger.
 * Was in ihrem Licht steht, erstarrt und zerbröckelt; was im Dunkeln steht,
 * kommt näher, und zwar umso schneller, je länger niemand hinschaut. Eine Figur
 * am Rand zählt einen Punkt, auf dem Teppich zwei, zum Greifen nah drei – und
 * nah zerbröckelt sie auch rascher. Wer wartet, gewinnt mehr, wenn er es sich
 * leisten kann.
 *
 * Alle zwanzig Sekunden schlägt die Uhr, und es geht in den nächsten Saal:
 * Marmor, Ritter (zäher, zählen doppelt), Säulen (dahinter kommt kein Licht
 * hin), ein Skelett, das um einen herumschleicht, Spiegel (werfen das Licht auf
 * die andere Seite), Gemälde (zu dritt aus einem Rahmen), Mumien (setzen sich
 * aus dem Sand wieder zusammen) und Katzen. Dazu ein Blitz, der alles zugleich
 * erstarren lässt, und ein Wackelkontakt in der Lampe. Um sieben geht die Sonne
 * auf; danach beginnt die zweite Nacht.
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

    // Die Eingabe: a ist die Richtung der Lampe (0 bis 1023, im Uhrzeigersinn
    // von rechts aus), b und c bleiben leer. Sie gilt je zwei Schritte.
    //
    // Der Wächter steht im Nullpunkt, x nach rechts, y nach unten. Rundum auf
    // START stehen zwölf Plätze (Sockel, Rahmen, Särge); von dort kommen die
    // Figuren. Wer bis auf FANG heran ist, hat ihn.
    const K = {
      TAKT_MS, EIN, STUFEN: 1024, HALB: 0.3, START: 9.2, FANG: 1.3, NAH: 4.2, MITTE: 6.8, PLAETZE: 12,
      SAAL: Math.round(20 * HZ), WECHSEL: Math.round(1.7 * HZ), MORGEN: Math.round(2.6 * HZ), SAELE: 7,
      SAEULEN: 5, SAEULE_R: 5, SAEULE: 0.62, SCHATTEN: 0.14,
      BLITZ: Math.round(0.9 * HZ), GROLLEN: Math.round(1.1 * HZ), FLACKERN: Math.round(0.9 * HZ), DUNKEL: Math.round(0.7 * HZ),
      SAND: Math.round(2.6 * HZ), KNOCHEN: 7, GLUT: 8,
    };
    // zaeh: so viele Sekunden Licht braucht es am Rand; tempo: wie rasch sie im
    // Dunkeln kommt; wert: mal so viel zählt sie.
    const ART = [
      { name: "marmor", zaeh: 0.8, tempo: 1, wert: 1 },
      { name: "ritter", zaeh: 1.55, tempo: 0.82, wert: 2 },
      { name: "urmensch", zaeh: 0.7, tempo: 1.12, wert: 1 },
      { name: "spiegelbild", zaeh: 0.8, tempo: 1, wert: 1 },
      { name: "gemaelde", zaeh: 0.7, tempo: 0.95, wert: 1 },
      { name: "mumie", zaeh: 0.75, tempo: 0.9, wert: 1 },
      { name: "katze", zaeh: 0.42, tempo: 1.6, wert: 1 },
      { name: "dino", zaeh: 0.5, tempo: 1, wert: 1 },
    ];
    const MARMOR = 0, RITTER = 1, URMENSCH = 2, SPIEGELBILD = 3, GEMAELDE = 4, MUMIE = 5, KATZE = 6, DINO = 7;

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, bilanz: [[0, 0], [0, 0], [0, 0], [0, 0]], aus: false, grund: "", ereignis: [],
        w: -PI / 2, w2: null, an: true,         // Richtung der Lampe, die zweite über den Spiegel, brennt sie?
        saal: 0, t: 0, wechsel: 0, morgen: 0, morgenWar: false, // der wievielte Saal, wie lange schon, unterwegs in den nächsten
        F: [], id: 0, naechste: 40,             // die Figuren und wann die nächste kommt
        blitz: 0, blitzUm: 0, flack: 0, flackUm: 0, dinoUm: 0,
      };
      saalAuf(S); return S;
    }
    const raum = (S) => S.saal % K.SAELE;
    // Wie weit die Nacht ist: 1 je Saal, stufenlos. Danach richtet sich alles.
    const druck = (S) => S.saal + Math.min(1, S.t / K.SAAL);
    // So rasch kommt eine Figur im Dunkeln (Einheiten je Sekunde), bevor sie Fahrt aufnimmt
    const steil = (d) => (d < 4 ? d : 4 + (d - 4) * 0.44);
    const eile = (d) => 1 + 0.21 * steil(d);
    const pause = (d) => 1.9 / (1 + 0.33 * steil(d));
    // Wo die zwölf Plätze stehen; jeder zweite Saal ist etwas gedreht.
    const platzWinkel = (saal, i) => (i * TAU) / K.PLAETZE + (saal % 2 ? 0.26 : 0);
    const saeulenWinkel = (i) => -PI / 2 + ((i + 0.5) * TAU) / K.SAEULEN;
    // Im Spiegelsaal hängen an drei der zwölf Plätze Spiegel.
    const SPIEGEL = [1, 5, 9], imSpiegelsaal = (S) => raum(S) === 4, inSaeulen = (S) => raum(S) === 2;

    function saalAuf(S) {
      const h = raum(S), t = (von, bis) => Math.round((von + S.z() * (bis - von)) * HZ);
      S.t = 0; S.F = []; S.naechste = S.saal ? 26 : 40;
      // Einmal je Saal schlägt vor den Fenstern der Blitz ein (ab der Säulenhalle),
      S.blitzUm = S.saal >= 2 ? t(8, 11) : 0;
      // und ab dem Spiegelsaal hat die Lampe einen Wackelkontakt.
      S.flackUm = S.saal >= 4 ? t(14.5, 16.5) : 0;
      S.dinoUm = h === 3 ? t(3.2, 4.2) : 0; S.blitz = 0; S.flack = 0; S.an = true;
    }

    // Steht eine Säule zwischen Lampe und Ort?
    function imSchatten(S, a, r) {
      if (!inSaeulen(S) || r < K.SAEULE_R + 0.4) return false;
      for (let i = 0; i < K.SAEULEN; i += 1) if (Math.abs(dreh(a, saeulenWinkel(i))) < K.SCHATTEN) return true;
      return false;
    }
    // Trifft Licht auf diesen Ort? Eine Regel für alles: der Kegel, sein
    // Rückwurf im Spiegel, der Blitz und der Morgen.
    function beleuchtet(S, a, r) {
      if (S.blitz > 0 || S.morgen > 0) return true; if (!S.an) return false;
      const breit = K.HALB + 0.35 / r;
      return (Math.abs(dreh(a, S.w)) < breit && !imSchatten(S, a, r)) || (S.w2 !== null && Math.abs(dreh(a, S.w2)) < breit);
    }
    const zone = (r) => (r < K.NAH ? 3 : r < K.MITTE ? 2 : 1);
    const lichtkraft = (r) => (r < K.NAH ? 1.7 : r < K.MITTE ? 1.25 : 1);

    // --- Wer kommt ---
    const frei = (S, a) => !beleuchtet(S, a, K.START) && !S.F.some((f) => f.r > K.START - 2.6 && Math.abs(dreh(f.a, a)) < 0.4);
    function neueFigur(S, art, a, o = {}) {
      const d = druck(S), f = { id: (S.id += 1), art, a, pa: a, r: K.START, pr: K.START, l: 0, weg: 0, hell: false, glut: 0, wach: Math.round((0.95 - 0.03 * Math.min(d, 12)) * HZ), schief: (S.z() - 0.5) * 2 * Math.min(0.1, 0.02 + 0.01 * d), stufe: 0, sand: 0, seite: S.z() < 0.5 ? -1 : 1, zaeh: 1, ...o };
      S.F.push(f); S.ereignis.push({ art: "wach", f }); return f;
    }
    // Ein freier Platz im Dunkeln. nur: welche überhaupt in Frage kommen.
    function platz(S, nur) {
      const l = []; for (let i = 0; i < K.PLAETZE; i += 1) if ((!nur || nur(i)) && frei(S, platzWinkel(S.saal, i))) l.push(i);
      return l.length ? l[Math.floor(S.z() * l.length)] : -1;
    }
    // Setzt die nächsten Gäste und sagt, wie viele Pausen lang danach Ruhe ist (0: kein Platz).
    function kommen(S) {
      const h = raum(S), nacht = Math.floor(S.saal / K.SAELE), q = S.z(), W = (i) => platzWinkel(S.saal, i);
      const einer = (art, nur, o) => { const i = platz(S, nur); if (i < 0) return 0; neueFigur(S, art, W(i), o); return 1; };
      // Keiner steht genau hinter einer Säule oder in einem Spiegel.
      const kein = (i) => { if (h === 4) return !SPIEGEL.includes(i); if (h === 2) for (let j = 0; j < K.SAEULEN; j += 1) if (Math.abs(dreh(W(i), saeulenWinkel(j))) < 0.22) return false; return true; };
      // In der zweiten Nacht mischen sich Gäste aus anderen Sälen darunter.
      if (nacht > 0 && S.z() < 0.3) return einer([RITTER, KATZE, URMENSCH][Math.floor(S.z() * 3)], kein);
      if (h === 1) return q < 0.5 ? einer(RITTER) * 1.35 : einer(MARMOR);
      if (h === 2) {
        // Die Hälfte schleicht sich genau hinter einer Säule an, auch wenn das Licht dort hinzeigt.
        if (q < 0.5) { const l = []; for (let i = 0; i < K.SAEULEN; i += 1) { const a = saeulenWinkel(i); if (!S.F.some((f) => f.r > 6.6 && Math.abs(dreh(f.a, a)) < 0.4)) l.push(a); } if (l.length) { neueFigur(S, MARMOR, l[Math.floor(S.z() * l.length)], { schief: 0 }); return 1; } }
        return q > 0.86 ? einer(RITTER, kein) * 1.35 : einer(MARMOR, kein);
      }
      if (h === 3) return einer(URMENSCH);
      if (h === 4) {
        // Zwei Spiegelbilder zugleich: eins neben einem Spiegel, eins gegenüber. Über den Spiegel trifft das Licht beide.
        if (q < 0.36) { const m = SPIEGEL[Math.floor(S.z() * 3)], s = S.z() < 0.5 ? 1 : -1, i = (m + s + 12) % 12, j = (m + s * 5 + 12) % 12; if (frei(S, W(i)) && frei(S, W(j))) { neueFigur(S, SPIEGELBILD, W(i)); neueFigur(S, SPIEGELBILD, W(j)); return 2; } }
        return einer(SPIEGELBILD, kein);
      }
      if (h === 5) {
        // Ein Gruppenbild: Drei steigen aus demselben Rahmen und gehen auseinander.
        if (q < 0.38) { const i = platz(S); if (i < 0) return 0; for (const s of [-1, 0, 1]) neueFigur(S, GEMAELDE, W(i) + s * 0.17, { schief: s * 0.13, wach: Math.round((0.85 + 0.12 * (s + 1)) * HZ) }); return 1.9; }
        return einer(GEMAELDE);
      }
      if (h === 6) return q < 0.3 ? einer(KATZE) : einer(MUMIE) * 1.2;
      return einer(MARMOR);
    }
    function dinoLos(S) {
      const a = S.w + PI + (S.z() - 0.5) * 1.2, sinn = S.z() < 0.5 ? -1 : 1, teile = [];
      for (let i = 0; i < K.KNOCHEN; i += 1) teile.push({ l: 0, da: true, hell: false, glut: 0 });
      neueFigur(S, DINO, a, { r: K.START + 0.3, pr: K.START + 0.3, sinn, teile, schief: 0 });
    }
    // Wo ein Knochen des Skeletts liegt: Der Schädel führt, der Rest folgt auf der Spirale.
    const knochen = (f, i, a = f.a, r = f.r) => { const q = r + i * 0.1; return { a: a - f.sinn * i * 1.12 / Math.max(2.2, q), r: q }; };

    function punkteFuer(S, f, p, a = f.a, r = f.r, wie = "punkt") { S.punkte += p; const b = S.bilanz[zone(r) - 1]; b[0] += 1; b[1] += p; S.ereignis.push({ art: wie, f, p, a, r }); }
    // Zerbröckelt. Eine Mumie wird erst zu Sand, und der setzt sich wieder zusammen.
    function zerfaellt(S, f) {
      punkteFuer(S, f, zone(f.r) * ART[f.art].wert); f.weg = 0;
      if (f.art === MUMIE && !f.stufe) { f.stufe = 1; f.sand = K.SAND; f.l = 0; f.zaeh = 0.45; return false; }
      return true;
    }
    // Ist der Schädel zerbröckelt, fällt der Rest in sich zusammen (true).
    function dinoSchritt(S, f, kraft) {
      f.hell = false; let los = false;
      for (let i = 0; i < K.KNOCHEN; i += 1) {
        const t = f.teile[i]; t.hell = false; if (!t.da) continue; const o = knochen(f, i); t.hell = beleuchtet(S, o.a, o.r); if (!t.hell) { t.glut = 0; continue; } f.hell = true; t.glut += 1; if (t.glut <= K.GLUT) continue;
        t.l += DT * lichtkraft(o.r) * kraft / (ART[DINO].zaeh * (i ? 1 : 3));
        if (t.l >= 1) { t.da = false; if (i) punkteFuer(S, f, zone(o.r), o.a, o.r, "knochen"); else { punkteFuer(S, f, 2 * zone(o.r), o.a, o.r); los = true; } }
      }
      return los;
    }

    // --- Ein Schritt ---
    function schritt(S, H) {
      if (S.aus) return; S.tick += 1;
      S.w = ((((H.a % K.STUFEN) + K.STUFEN) % K.STUFEN) * TAU) / K.STUFEN;
      for (const f of S.F) { f.pa = f.a; f.pr = f.r; }
      // Unterwegs in den nächsten Saal: Beim Glockenschlag steht alles still.
      if (S.wechsel > 0) { S.w2 = null; S.wechsel -= 1; if (!S.wechsel) { S.saal += 1; saalAuf(S); S.ereignis.push({ art: "da" }); } return; }
      const h = raum(S);
      if (S.morgen > 0) S.morgen -= 1;
      else {
        S.t += 1;
        if (S.t >= K.SAAL) {
          // Nach dem siebten Saal geht die Sonne auf: Was noch steht, zerfällt.
          if (h === K.SAELE - 1 && !S.morgenWar) { S.morgenWar = true; S.morgen = K.MORGEN; S.blitz = 0; S.flack = 0; S.an = true; S.punkte += 10; S.bilanz[3][1] += 10; S.ereignis.push({ art: "morgen", p: 10 }); return; }
          S.morgenWar = false; S.wechsel = K.WECHSEL; S.blitz = 0; S.flack = 0; S.an = true; S.w2 = null; S.ereignis.push({ art: "saal", saal: S.saal + 1 }); return;
        }
      }
      const d = druck(S);
      // Der Blitz: Er grollt, dann steht einen Augenblick lang alles im Licht.
      if (S.blitz > 0) S.blitz -= 1; else if (S.blitzUm && S.t === S.blitzUm) { S.blitz = K.BLITZ; S.ereignis.push({ art: "blitz" }); } else if (S.blitzUm && S.t === S.blitzUm - K.GROLLEN) S.ereignis.push({ art: "grollen" });
      // Der Wackelkontakt: erst flackert sie, dann ist sie kurz weg.
      if (S.flack > 0) { S.flack -= 1; const an = S.flack === 0 || S.flack > K.DUNKEL; if (an !== S.an) { S.an = an; S.ereignis.push({ art: an ? "an" : "weg" }); } }
      else if (S.flackUm && S.t === S.flackUm) { S.flack = K.FLACKERN + K.DUNKEL; S.ereignis.push({ art: "flackern" }); }
      // Der Spiegel wirft den Strahl zurück, über den Wächter hinweg auf die andere Seite.
      S.w2 = null; if (imSpiegelsaal(S) && S.an) for (const i of SPIEGEL) { const m = platzWinkel(S.saal, i); if (Math.abs(dreh(S.w, m)) < 0.32) S.w2 = 2 * m + PI - S.w; }
      const kraft = S.morgen > 0 ? 1.2 : S.blitz > 0 ? 0.5 : 1;

      // Neue Gäste
      if (S.morgen <= 0) {
        if (S.dinoUm && S.t === S.dinoUm) { dinoLos(S); S.naechste += Math.round(1.6 * HZ); }
        S.naechste -= 1;
        if (S.naechste <= 0) { const n = S.F.length < 5 + d ? kommen(S) : 0; S.naechste = n ? Math.max(8, Math.round(pause(d) * n * (0.78 + 0.44 * S.z()) * HZ)) : 8; }
      }

      for (let i = S.F.length - 1; i >= 0; i -= 1) {
        const f = S.F[i], A = ART[f.art];
        if (f.art === DINO) { if (dinoSchritt(S, f, kraft)) { S.ereignis.push({ art: "zusammen", f }); S.F.splice(i, 1); continue; } }
        else {
          f.hell = beleuchtet(S, f.a, f.r); f.glut = f.hell ? f.glut + 1 : 0;
          // Im Licht erstarrt sie sofort; Risse bekommt sie einen Augenblick später.
          if (f.glut > K.GLUT) { f.l += DT * lichtkraft(f.r) * kraft / (A.zaeh * f.zaeh); if (f.l >= 1 && zerfaellt(S, f)) { S.F.splice(i, 1); continue; } }
        }
        if (f.hell) { f.weg = Math.max(0, f.weg - DT * 3); continue; }
        // Im Dunkeln: erst schlägt sie die Augen auf, dann kommt sie, und immer rascher.
        if (f.sand > 0) { f.sand -= 1; if (!f.sand) { f.wach = Math.round(0.45 * HZ); S.ereignis.push({ art: "auf", f }); } continue; }
        if (f.wach > 0) { f.wach -= 1; continue; }
        f.weg += DT; const v = eile(d) * A.tempo * Math.min(2.1, 0.35 + f.weg * 0.55);
        if (f.art === DINO) { f.a += f.sinn * DT * (2.4 + 0.12 * d) * Math.min(1.25, 0.5 + f.weg * 0.5) / Math.max(1.6, f.r); f.r -= DT * v * 0.52; if (f.r < K.FANG + 0.5) { ende(S, A.name, f); return; } continue; }
        // Um eine Säule muss sie herum.
        if (inSaeulen(S) && f.r > K.SAEULE_R && f.r < K.SAEULE_R + 1.25) {
          let quer = 0; for (let j = 0; j < K.SAEULEN; j += 1) { const q = dreh(f.a, saeulenWinkel(j)); if (Math.abs(q) < 0.27) quer = q > 0 ? 1 : q < 0 ? -1 : f.seite; }
          if (quer) { f.a += quer * DT * Math.min(v, 1.3) / f.r; f.weg = Math.min(f.weg, 1.2); continue; }
        }
        f.r -= DT * v; f.a += f.schief * DT;
        if (f.r <= K.FANG) { f.r = K.FANG; ende(S, A.name, f); return; }
      }
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, f = null) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund, f }); }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => {
      let r = 0, a = 0, l = 0; for (const f of S.F) { r += f.r; a += f.a * f.id; l += f.l + f.weg; if (f.teile) for (const t of f.teile) l += t.l; }
      return [S.tick, S.punkte, S.saal, S.t, S.wechsel, S.F.length, S.id, S.naechste, Math.round(r * 1e5), Math.round(a * 1e4), Math.round(l * 1e5), S.blitz, S.flack];
    };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug: Schritte, bis er
    // umschwenkt; fehler: wie weit er daneben zielt; tempo: wie rasch die Hand
    // ist (rad/s); sicht: wie oft er die gefährlichste Figur wirklich erkennt.
    const GUETE = {
      neuling: { verzug: 32, fehler: 0.26, tempo: 5, sicht: 0.55 }, geuebt: { verzug: 20, fehler: 0.17, tempo: 8, sicht: 0.8 },
      koenner: { verzug: 14, fehler: 0.1, tempo: 12, sicht: 0.94 }, perfekt: { verzug: 4, fehler: 0.02, tempo: 30, sicht: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), w: -PI / 2, ziel: 0, neu: 0, seit: 0, dane: 0, H: { a: 768, b: 0, c: 0 } }; }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const d = druck(S), liste = [];
      for (const f of S.F) {
        if (imSchatten(S, f.a, f.r)) continue;
        // Noch so viele Sekunden, bis sie da ist (geschätzt)
        const v = eile(d) * ART[f.art].tempo * (f.art === DINO ? 0.6 : 1.2);
        liste.push({ f, zeit: (f.r - K.FANG) / v + (f.wach + f.sand) * DT + (1 - f.l) * 0.2 });
      }
      liste.sort((x, y) => x.zeit - y.zeit || x.f.id - y.f.id);
      const jetzt = liste.find((e) => e.f.id === P.ziel); let will = liste[0];
      // Angefangenes macht er fertig, wenn nicht anderswo die Hand schon ausgestreckt ist.
      if (jetzt && will && jetzt !== will && (will.zeit > 1.1 || jetzt.f.l > 0.75)) will = jetzt;
      if (will && will.f.id !== P.ziel) {
        if (P.neu !== will.f.id && (!P.neu || !liste.some((e) => e.f.id === P.neu) || will.zeit < 1)) { P.neu = will.f.id; P.seit = S.tick; if (P.z() > P.sicht && liste.length > 1) P.neu = liste[1 + Math.floor(P.z() * (liste.length - 1))].f.id; }
        if (S.tick - P.seit >= P.verzug) { P.ziel = P.neu; P.neu = 0; P.dane = (P.z() + P.z() - 1) * P.fehler * 1.6; }
      }
      const z = liste.find((e) => e.f.id === P.ziel);
      if (z) {
        // Beim Skelett auf den Schädel, zwischen zweien in die Mitte
        let a = z.f.a + P.dane; const auch = P.fehler < 0.12 && liste.find((e) => e !== z && Math.abs(dreh(e.f.a, z.f.a)) < 0.5); if (auch) a = z.f.a + dreh(auch.f.a, z.f.a) / 2;
        // Wer es kann, nimmt den Spiegel, wenn der Strahl so noch jemanden trifft.
        if (P.fehler < 0.12 && imSpiegelsaal(S)) {
          const zaehl = (w) => { let n = 0; const sp = SPIEGEL.map((i) => platzWinkel(S.saal, i)).find((m) => Math.abs(dreh(w, m)) < 0.3); for (const e of liste) if (Math.abs(dreh(e.f.a, w)) < K.HALB || (sp !== undefined && Math.abs(dreh(e.f.a, 2 * sp + PI - w)) < K.HALB)) n += e === z ? 10 : 1; return n; };
          let best = zaehl(a); for (const i of SPIEGEL) { const m = platzWinkel(S.saal, i); for (const w of [2 * m + PI - z.f.a, z.f.a - 0.15, z.f.a + 0.15]) { const n = zaehl(w); if (n > best) { best = n; a = w; } } }
        }
        const q = dreh(a, P.w), m = P.tempo * DT * EIN; P.w += clamp(q, -m, m);
      }
      P.H.a = ((Math.round(P.w * K.STUFEN / TAU) % K.STUFEN) + K.STUFEN) % K.STUFEN; return P.H;
    }

    return { K, ART, DT, HZ, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, raum, druck, eile, pause, platzWinkel, saeulenWinkel, SPIEGEL, imSchatten, beleuchtet, zone, knochen, neueFigur, dinoLos, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("nbl-stage");
  if (document.body.dataset.page !== "nicht-blinzeln" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("dontBlink");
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
    ? cloudApi.register({ key: "lernapp.nichtBlinzeln", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : { read: () => ({ runs: 0, scores: [] }), write: (data) => data, update(fn) { return fn(this.read()); }, onChange: () => () => {} };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null, demo: null,    // der Lauf des Kerns; vor dem Start eine Vorführung
    punkte: 0, grund: "", endet: 0, opfer: null, dauer: 0,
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
  let herz = null, nacht = null;
  function kulissenAn() { kulissenAus(); herz = klang()?.kulisse?.("nichtblinzeln.herz", { laut: 0 }) || null; nacht = klang()?.kulisse?.("nichtblinzeln.nacht", { laut: 0.3 }) || null; kulissen = [herz, nacht]; nacht?.setze?.(0.15); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; herz = nacht = null; }
  // Das Herz klopft, sobald im Dunkeln etwas nah ist.
  function kulissenTakt() { if (!herz) return; const k = state.endet ? 0 : clamp((5.4 - bild.nah) / 3.6, 0, 1); herz.laut?.(k * 0.95); herz.setze?.(0.15 + 0.75 * k); }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 18, ox: 0, oy: 0, oben: 56, mal: 0, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "nbl-platz"); feld = shell.el("div", "nbl-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "nbl-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    // Die Schalter für den Gegner kommen etwas später; auch unter ihnen soll nichts liegen.
    const gleich = cssW === view.cssW && cssH === view.cssH && dpr === view.dpr; if (gleich && (state.phase !== "bereit" || (view.mal = (view.mal + 1) % 20))) return;
    let oben = 56; const rand = feld.getBoundingClientRect().top; for (const e of host.querySelectorAll(".cm-bar, .gs-leiste, .lv-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top < rand + 130) oben = Math.max(oben, Math.min(130, r.bottom - rand)); }
    if (gleich && Math.abs(oben - view.oben) < 3) return; view.oben = oben;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: Der Wächter steht in der Mitte, und rundum ist es
  // auf jedem Bildschirm gleich weit bis zum Rand (SICHT). Was übrig bleibt,
  // füllt der Saal.
  // Figuren und Plätze sind etwas grösser gemalt als gerechnet (FIG): lesbar auch auf dem kleinsten Handy.
  const SICHT = 10.35, FIG = 1.3;
  function planen() {
    const r = Math.min(view.cssW, view.cssH - view.oben) / 2; view.s = r / SICHT;
    // Hochkant etwas über der Mitte: So bleibt unten Platz für die Hand.
    view.ox = view.cssW / 2; view.oy = clamp(view.oben * 0.5 + view.cssH * 0.47, view.oben + r, view.cssH - r);
    BILDER.length = 0; SPRITES.clear();
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function vormalen() { saalBild(state.S ? state.S.saal : 0); }

  // --- Formen (in Einheiten der Welt) ---
  const oval = (q, x, y, rx, ry, f, w = 0) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, rx, ry, w, 0, TAU); q.fill(); };
  const eck = (q, x, y, w, h, r, f) => { q.fillStyle = f; q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
  const vieleck = (q, p, f) => { q.fillStyle = f; q.beginPath(); for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); q.fill(); };
  const linie = (q, p, w, f) => { q.strokeStyle = f; q.lineWidth = w; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); for (let i = 0; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
  const reif = (q, r, w, f) => { q.strokeStyle = f; q.lineWidth = w; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); };
  const rund = (n, f, von = 0) => { for (let i = 0; i < n; i += 1) f(von + (i * TAU) / n, i); };

  // ---------------------------------------------------------------------------
  // Die Säle: Boden, Teppichring, Plätze und was sonst herumsteht
  // ---------------------------------------------------------------------------
  // Der farbige Ring reicht von NAH bis MITTE: Darin zählt eine Figur zwei
  // Punkte, innerhalb drei. Er liegt darum in jedem Saal.
  const SAELE = [
    { name: "Antikensaal", a: "#dccbaa", b: "#c08f66", ring: "#a23345", gold: "#e8b954", mitte: "#eee2c8", zier: "#94503a", nacht: "#6765a6" },
    { name: "Rüstkammer", a: "#a3a6b2", b: "#8d909e", ring: "#6a2c3a", gold: "#b9bfcc", mitte: "#b9bcc7", zier: "#4d5264", nacht: "#6870b2" },
    { name: "Säulenhalle", a: "#cfe0d6", b: "#93b9b1", ring: "#2d6b7c", gold: "#e3d29a", mitte: "#e2eee6", zier: "#3f8a8c", nacht: "#5670a6" },
    { name: "Dinosaal", a: "#d9bb86", b: "#cdac74", ring: "#a5763f", gold: "#f0dca8", mitte: "#e3ca98", zier: "#a87f4b", nacht: "#686aa2" },
    { name: "Spiegelsaal", a: "#cf9a5a", b: "#b67d43", ring: "#4d639c", gold: "#f3cf74", mitte: "#e8d3a4", zier: "#5d74ad", nacht: "#6668ac" },
    { name: "Gemäldegalerie", a: "#c08a5e", b: "#a9744b", ring: "#2e6d50", gold: "#e6bd5c", mitte: "#c08d5c", zier: "#2e6d50", nacht: "#706cb0" },
    { name: "Ägyptensaal", a: "#e2c283", b: "#d2ae6c", ring: "#26888c", gold: "#f2d173", mitte: "#ecd29a", zier: "#c2683c", nacht: "#6668a4" },
  ];
  const UHR = ["Mitternacht", "1 Uhr", "2 Uhr", "3 Uhr", "4 Uhr", "5 Uhr", "6 Uhr"];

  function boden(q, h, R) {
    const F = SAELE[h], z = kern.wuerfel(h * 97 + 11), fleck = (x, y, w, hh, k) => { q.fillStyle = z() < 0.5 ? `rgba(255,250,235,${k * z()})` : `rgba(40,20,20,${k * z()})`; q.fillRect(x, y, w, hh); };
    q.fillStyle = F.a; q.fillRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); q.fillStyle = F.b;
    if (h === 0) { const t = 1.7; for (let i = Math.floor(R.x0 / t); i * t < R.x1; i += 1) for (let j = Math.floor(R.y0 / t); j * t < R.y1; j += 1) { q.fillStyle = (i + j) % 2 ? F.b : F.a; q.fillRect(i * t, j * t, t + 0.02, t + 0.02); fleck(i * t, j * t, t, t, 0.16); if (z() < 0.4) linie(q, [i * t + z() * t, j * t, i * t + z() * t, j * t + t], 0.03, "rgba(255,255,255,.22)"); } }
    if (h === 1 || h === 6) { const t = h === 1 ? 1.35 : 2.1; for (let j = Math.floor(R.y0 / t), n = 0; j * t < R.y1; j += 1, n += 1) for (let x = Math.floor(R.x0 / t) * t - (n % 2) * t * 0.7; x < R.x1; x += t * 1.5) { fleck(x, j * t, t * 1.5, t, 0.2); q.strokeStyle = h === 1 ? "rgba(48,50,66,.5)" : "rgba(130,88,40,.45)"; q.lineWidth = 0.07; q.strokeRect(x, j * t, t * 1.5, t); if (h === 6 && z() < 0.25) linie(q, [x + 0.3, j * t + 0.2, x + 0.8, j * t + 0.8, x + 0.7, j * t + 1.3], 0.04, "rgba(120,80,40,.5)"); } }
    if (h === 2) { const t = 1.5; for (let i = Math.floor(R.x0 / t) - 1; i * t < R.x1 + t; i += 1) for (let j = Math.floor(R.y0 / t) - 1; j * t < R.y1 + t; j += 1) { const x = i * t, y = j * t; vieleck(q, [x, y - t / 2, x + t / 2, y, x, y + t / 2, x - t / 2, y], z() < 0.5 ? F.b : "#a7c8bf"); oval(q, x + t / 2, y + t / 2, 0.13, 0.13, "#2d6b7c"); } }
    if (h === 3) { for (let i = 0; i < 900; i += 1) oval(q, R.x0 + z() * (R.x1 - R.x0), R.y0 + z() * (R.y1 - R.y0), 0.03 + z() * 0.09, 0.03 + z() * 0.05, z() < 0.5 ? "rgba(120,80,40,.35)" : "rgba(255,240,205,.5)"); for (let i = 0; i < 26; i += 1) { const x = R.x0 + z() * (R.x1 - R.x0), y = R.y0 + z() * (R.y1 - R.y0); q.strokeStyle = "rgba(125,84,44,.4)"; q.lineWidth = 0.05; q.beginPath(); q.arc(x, y, 1 + z(), z() * 6, z() * 6 + 1.6); q.stroke(); } }
    if (h === 4) { const b = 1.1, t = 0.52; for (let i = Math.floor(R.x0 / b); i * b < R.x1; i += 1) for (let y = Math.floor(R.y0 / t) * t - 1; y < R.y1 + 1; y += t) { const s = i % 2 ? 0.55 : -0.55, x = i * b; vieleck(q, [x, y, x + b, y + s, x + b, y + s + t, x, y + t], ["#c99250", "#b67d43", "#d5a565", "#bf8849"][Math.floor(z() * 4)]); } q.fillStyle = "rgba(80,45,20,.35)"; for (let i = Math.floor(R.x0 / b); i * b < R.x1; i += 1) q.fillRect(i * b - 0.02, R.y0, 0.04, R.y1 - R.y0); }
    if (h === 5) { const t = 0.72; for (let j = Math.floor(R.y0 / t); j * t < R.y1; j += 1) for (let x = R.x0 - z() * 4; x < R.x1;) { const l = 3 + z() * 3; q.fillStyle = ["#c08a5e", "#a9744b", "#b47f54", "#cb9668"][Math.floor(z() * 4)]; q.fillRect(x, j * t, l, t); q.fillStyle = "rgba(50,24,14,.5)"; q.fillRect(x, j * t, l, 0.04); q.fillRect(x, j * t, 0.05, t); x += l; } }
  }
  function ringe(q, h) {
    const F = SAELE[h];
    // Der Rand der Rotunde: eine Stufe aus Messing
    reif(q, 10.12, 0.42, "rgba(30,16,30,.35)"); reif(q, 10.05, 0.26, F.gold); reif(q, 10.05, 0.05, "rgba(60,30,20,.6)");
    // Der Teppichring, und was darauf gewoben ist
    const m = (K.NAH + K.MITTE) / 2, b = K.MITTE - K.NAH; reif(q, m, b + 0.24, "rgba(25,12,25,.28)"); reif(q, m, b, F.ring); reif(q, m, b * 0.62, "rgba(255,255,255,.07)");
    for (const r of [K.NAH + 0.16, K.MITTE - 0.16]) reif(q, r, 0.13, F.gold); for (const r of [K.NAH + 0.42, K.MITTE - 0.42]) reif(q, r, 0.05, F.gold);
    const an = (w, f) => { q.save(); q.rotate(w); q.translate(m, 0); f(); q.restore(); };
    if (h === 0) rund(26, (w) => an(w, () => linie(q, [-0.5, -0.48, 0.5, -0.48, 0.5, 0.3, -0.2, 0.3, -0.2, -0.12, 0.16, -0.12], 0.1, F.gold)));
    if (h === 1) rund(16, (w, i) => an(w, () => { if (i % 2) { vieleck(q, [0.62, -0.5, 0.62, 0.5, -0.1, 0.5, -0.65, 0, -0.1, -0.5], F.gold); vieleck(q, [0.5, -0.38, 0.5, 0, -0.5, 0, -0.06, -0.38], "#8f3444"); vieleck(q, [0.5, 0, 0.5, 0.38, -0.06, 0.38, -0.5, 0], "#3d4a72"); } else { linie(q, [-0.55, 0, 0.55, 0], 0.1, F.gold); linie(q, [0.25, -0.28, 0.25, 0.28], 0.1, F.gold); } }));
    if (h === 2) rund(30, (w, i) => an(w, () => { q.strokeStyle = F.gold; q.lineWidth = 0.1; q.lineCap = "round"; q.beginPath(); q.arc(0.1, 0, 0.46, -2.2, 1.9); q.stroke(); q.beginPath(); q.arc(0.1, 0.02, 0.2, -1, 2.6); q.stroke(); }));
    if (h === 3) rund(18, (w, i) => an(w, () => { const s = i % 2 ? 0.42 : -0.42; for (const a of [-0.55, 0, 0.55]) oval(q, s + Math.sin(a) * 0.36, -0.12 - Math.cos(a) * 0.3, 0.1, 0.24, "#7d532a", a); oval(q, s, 0.1, 0.2, 0.22, "#7d532a"); }));
    if (h === 4) rund(24, (w, i) => an(w, () => { if (i % 2) { oval(q, 0, 0, 0.3, 0.5, F.gold); oval(q, 0, 0, 0.18, 0.36, F.ring); } else for (const s of [-0.36, 0, 0.36]) oval(q, s, 0, 0.09, 0.09, F.gold); }));
    if (h === 5) rund(20, (w) => an(w, () => { oval(q, 0, 0, 0.18, 0.18, F.gold); rund(4, (v) => oval(q, Math.cos(v) * 0.36, Math.sin(v) * 0.36, 0.2, 0.09, "#c9574e", v)); }));
    if (h === 6) rund(28, (w, i) => an(w, () => { const s = F.gold; if (i % 4 === 0) { oval(q, 0.1, 0, 0.3, 0.22, s); oval(q, 0.1, 0, 0.12, 0.12, F.ring); linie(q, [-0.2, 0.05, -0.5, 0.2], 0.09, s); } else if (i % 4 === 1) { oval(q, 0.42, 0, 0.14, 0.18, s); linie(q, [0.25, 0, -0.55, 0], 0.12, s); linie(q, [0.05, -0.26, 0.05, 0.26], 0.1, s); } else if (i % 4 === 2) for (const y of [-0.35, 0, 0.35]) linie(q, [y, -0.3, y + 0.14, -0.1, y, 0.1, y + 0.14, 0.3], 0.08, s); else vieleck(q, [0.45, 0, -0.45, -0.34, -0.45, 0.34], s); }));
    // Die Mitte, wo der Wächter steht
    oval(q, 0, 0, K.NAH - 0.02, K.NAH - 0.02, F.mitte); reif(q, K.NAH - 0.2, 0.08, F.zier);
    if (h === 3) { q.strokeStyle = F.zier; q.lineCap = "round"; for (let i = 0; i < 90; i += 1) { const w = i * 0.2, r = 0.25 + w * 0.17; q.lineWidth = 0.05 + r * 0.05; q.beginPath(); q.moveTo(Math.cos(w) * r * 0.78, Math.sin(w) * r * 0.78); q.lineTo(Math.cos(w) * r, Math.sin(w) * r); q.stroke(); } }
    else {
      const n = [8, 4, 10, 0, 12, 8, 16][h], r1 = 3.55, r2 = [1.3, 0.9, 1.9, 0, 2.2, 1.7, 2.3][h];
      rund(n, (w) => { const v = w - Math.PI / 2, d = Math.PI / n; vieleck(q, [0, 0, Math.cos(v) * r1, Math.sin(v) * r1, Math.cos(v + d) * r2, Math.sin(v + d) * r2], F.zier); vieleck(q, [0, 0, Math.cos(v) * r1, Math.sin(v) * r1, Math.cos(v - d) * r2, Math.sin(v - d) * r2], h === 1 ? "#737a90" : F.gold); });
      reif(q, r2 * 0.98, 0.07, F.zier); oval(q, 0, 0, r2 * 0.62, r2 * 0.62, F.mitte);
    }
  }
  const schattenOval = (q, x, y, rx, ry) => oval(q, x, y, rx, ry, "rgba(28,14,30,.32)");
  // Ein Platz am Rand, von dem eine Figur herunterkommt (0, 0 ist ihre Körpermitte)
  function malePlatz(q, h, spiegel) {
    schattenOval(q, 0, 1.45, 1.05, 0.38);
    if (h === 0 || h === 2) { eck(q, -0.82, 0.98, 1.64, 0.3, 0.06, "#f4ead6"); eck(q, -0.68, 1.22, 1.36, 0.42, 0.04, "#cfc0a2"); eck(q, 0.1, 1.22, 0.58, 0.42, 0.04, "#b7a688"); eck(q, -0.3, 1.32, 0.6, 0.18, 0.03, "#c8973f"); }
    if (h === 1) { eck(q, -0.8, 1, 1.6, 0.24, 0.05, "#a06a3c"); eck(q, -0.72, 1.2, 1.44, 0.4, 0.05, "#74472a"); eck(q, -0.62, 0.92, 1.24, 0.14, 0.06, "#a23345"); }
    if (h === 3) { vieleck(q, [-1, 1.5, -0.8, 1.02, -0.2, 0.92, 0.5, 0.96, 0.95, 1.2, 1.02, 1.55, 0, 1.72], "#9a8f80"); vieleck(q, [0.2, 0.95, 0.95, 1.2, 1.02, 1.55, 0.3, 1.68], "#766b60"); for (const s of [-0.95, 0.9]) for (const a of [-0.8, -0.3, 0.3]) linie(q, [s, 1.55, s + a, 1.0 - Math.abs(a) * 0.1], 0.1, a > 0 ? "#4f8a4a" : "#6ba35b"); }
    if (h === 4 && !spiegel) { oval(q, 0, 1.12, 1, 0.42, "#e8b954"); oval(q, 0, 1.12, 0.84, 0.32, "#9fc3d8"); linie(q, [-0.4, 1.2, 0.1, 0.95], 0.08, "#e4f3fa"); }
    if (h === 4 && spiegel) {
      eck(q, -1.05, -1.75, 2.1, 3.2, 1.02, "#a2712a"); eck(q, -0.98, -1.7, 1.96, 3.08, 0.96, "#f2cb6a"); eck(q, -0.76, -1.46, 1.52, 2.66, 0.76, "#d3ecf6");
      vieleck(q, [-0.7, 0.5, 0.35, -1.38, 0.62, -1.1, -0.6, 0.98], "#f6fdff"); vieleck(q, [-0.25, 1.1, 0.72, -0.6, 0.74, -0.2, 0.05, 1.14], "#ecf8fd"); rund(8, (w) => oval(q, Math.cos(w) * 0.24, -1.72 + Math.sin(w) * 0.14, 0.12, 0.12, "#ffe08c")); oval(q, 0, -1.72, 0.16, 0.16, "#d9574e");
    }
    if (h === 5) { linie(q, [-0.8, 1.7, 0, -1.6], 0.12, "#5c3a22"); linie(q, [0.8, 1.7, 0, -1.6], 0.12, "#5c3a22"); eck(q, -1.02, -1.62, 2.04, 2.86, 0.06, "#8a5f22"); eck(q, -0.96, -1.56, 1.92, 2.72, 0.05, "#e9bf5e"); eck(q, -0.76, -1.36, 1.52, 2.32, 0.02, "#37503f"); eck(q, -0.76, 0.1, 1.52, 0.86, 0.02, "#5b4a34"); oval(q, 0.35, -0.9, 0.24, 0.24, "#c9c08c"); linie(q, [-0.76, 0.1, -0.3, -0.35, 0.1, 0.02, 0.5, -0.2, 0.76, 0.06], 0.12, "#2b4034"); }
    if (h === 6) { eck(q, -0.92, -1.7, 1.84, 3.3, 0.5, "#a8642e"); eck(q, -0.84, -1.62, 1.68, 3.14, 0.46, "#e7b24c"); eck(q, -0.64, -1.42, 1.28, 2.78, 0.4, "#3a2634"); for (let i = 0; i < 5; i += 1) { eck(q, -0.82, -1.2 + i * 0.56, 0.16, 0.24, 0.04, i % 2 ? "#26888c" : "#b8433a"); eck(q, 0.66, -1.2 + i * 0.56, 0.16, 0.24, 0.04, i % 2 ? "#26888c" : "#b8433a"); } }
  }
  // Was ausserhalb der Rotunde steht: nur Kulisse. i wählt, was es ist.
  function maleDeko(q, h, i) {
    schattenOval(q, 0.1, 0.95, 0.95, 0.34); const w = i % 2;
    const palme = (f1, f2, topf) => { eck(q, -0.42, 0.35, 0.84, 0.62, 0.08, topf); eck(q, -0.5, 0.26, 1, 0.18, 0.06, topf); for (const a of [-1.35, -0.95, -0.5, 0, 0.5, 0.95, 1.35]) { q.save(); q.translate(0, 0.25); q.rotate(a); oval(q, 0, -0.95, 0.15, 0.85, a > 0 ? f2 : f1); q.restore(); } };
    if (h === 0) { if (w) { oval(q, 0, 0.1, 0.62, 0.78, "#b9623b"); eck(q, -0.22, -1.05, 0.44, 0.55, 0.05, "#b9623b"); eck(q, -0.34, -1.12, 0.68, 0.16, 0.06, "#d5804f"); eck(q, -0.3, 0.78, 0.6, 0.2, 0.04, "#8c452a"); linie(q, [-0.55, 0, -0.2, 0.12, 0.2, 0, 0.55, 0.12], 0.1, "#2c1c22"); linie(q, [-0.24, -0.9, -0.62, -0.6, -0.5, -0.3], 0.1, "#8c452a"); linie(q, [0.24, -0.9, 0.62, -0.6, 0.5, -0.3], 0.1, "#8c452a"); } else { eck(q, -0.7, 0.66, 1.4, 0.3, 0.05, "#efe4cd"); eck(q, -0.5, -0.8, 1, 1.5, 0.04, "#ddcfb3"); for (const x of [-0.34, -0.1, 0.14, 0.38]) eck(q, x, -0.8, 0.1, 1.5, 0.04, "#b9a98b"); vieleck(q, [-0.5, -0.78, -0.3, -1.05, -0.05, -0.85, 0.2, -1.15, 0.5, -0.78], "#efe4cd"); } }
    if (h === 1) { if (w) { eck(q, -0.95, 0.4, 1.9, 0.5, 0.05, "#74472a"); for (const x of [-0.65, -0.22, 0.22, 0.65]) { linie(q, [x, 0.6, x, -1.4], 0.09, "#8a5b35"); vieleck(q, [x - 0.14, -1.2, x, -1.75, x + 0.14, -1.2], "#dfe5ee"); if (x > 0) vieleck(q, [x, -1.15, x + 0.34, -1.05, x + 0.34, -0.62, x, -0.72], "#c3cbd8"); } } else { linie(q, [0, 0.95, 0, -1.6], 0.1, "#8a5b35"); linie(q, [-0.6, -1.5, 0.6, -1.5], 0.1, "#8a5b35"); vieleck(q, [-0.56, -1.45, 0.56, -1.45, 0.56, 0.3, 0, -0.05, -0.56, 0.3], "#9d3446"); vieleck(q, [0, -1.45, 0.56, -1.45, 0.56, 0.3, 0, -0.05], "#e0b75c"); } }
    if (h === 2) { if (w) palme("#4c9a6d", "#3a7d5a", "#e8efe8"); else { oval(q, 0, 0.55, 0.9, 0.42, "#e8efe8"); oval(q, 0, 0.42, 0.74, 0.28, "#5fb1c4"); eck(q, -0.1, -0.5, 0.2, 0.9, 0.08, "#e8efe8"); oval(q, 0, -0.5, 0.42, 0.18, "#e8efe8"); for (const s of [-1, 1]) linie(q, [0, -0.62, s * 0.24, -0.9, s * 0.42, -0.4], 0.07, "#bfe6ef"); } }
    if (h === 3) { if (w) palme("#5f9a4d", "#447a3c", "#8d8375"); else { oval(q, 0, 0.62, 1, 0.42, "#8c6a3c"); oval(q, 0, 0.52, 0.8, 0.3, "#5e4526"); for (const x of [-0.42, 0.02, 0.44]) { oval(q, x, 0.22, 0.27, 0.38, "#efe6cf"); oval(q, x - 0.08, 0.1, 0.05, 0.07, "#b9a57c"); oval(q, x + 0.1, 0.32, 0.06, 0.05, "#b9a57c"); } } }
    if (h === 4) { if (w) { linie(q, [0, 0.9, 0, -1.1], 0.14, "#e8b954"); oval(q, 0, 0.9, 0.5, 0.18, "#c8973f"); for (const s of [-0.7, -0.35, 0, 0.35, 0.7]) { linie(q, [0, -0.7, s, -0.6, s, -1.05 - (0.7 - Math.abs(s)) * 0.4], 0.08, "#e8b954"); eck(q, s - 0.07, -1.45 - (0.7 - Math.abs(s)) * 0.4, 0.14, 0.4, 0.03, "#fff8e4"); } } else { eck(q, -0.55, -1.3, 1.1, 1.35, 0.35, "#e8b954"); eck(q, -0.42, -1.16, 0.84, 1.1, 0.26, "#4d639c"); eck(q, -0.62, 0, 1.24, 0.42, 0.12, "#6c83bd"); linie(q, [-0.5, 0.4, -0.55, 0.95], 0.1, "#e8b954"); linie(q, [0.5, 0.4, 0.55, 0.95], 0.1, "#e8b954"); } }
    if (h === 5) { if (w) { eck(q, -1, 0.1, 2, 0.45, 0.14, "#7f2f3c"); eck(q, -1, 0.02, 2, 0.2, 0.1, "#a94453"); for (const x of [-0.8, 0.8]) linie(q, [x, 0.5, x, 0.95], 0.1, "#3a2318"); } else { for (const x of [-0.75, 0.75]) { linie(q, [x, 0.9, x, -0.3], 0.1, "#e6bd5c"); oval(q, x, -0.36, 0.13, 0.13, "#ffe08c"); oval(q, x, 0.92, 0.26, 0.1, "#c8973f"); } q.strokeStyle = "#a92f3f"; q.lineWidth = 0.13; q.beginPath(); q.moveTo(-0.75, -0.2); q.quadraticCurveTo(0, 0.62, 0.75, -0.2); q.stroke(); } }
    if (h === 6) { if (w) { vieleck(q, [-0.42, 0.9, -0.28, -1.3, 0, -1.75, 0.28, -1.3, 0.42, 0.9], "#e2b566"); vieleck(q, [0, -1.75, 0.28, -1.3, 0.42, 0.9, 0.06, 0.9], "#b98a43"); for (let y = -1; y < 0.7; y += 0.42) linie(q, [-0.16, y, 0.02, y + 0.12], 0.07, "#8a5a2c"); } else for (const [x, f] of [[-0.5, "#d5804f"], [0.05, "#efe1bd"], [0.6, "#d5804f"]]) { oval(q, x, 0.42, 0.28, 0.5, f); oval(q, x, -0.18, 0.2, 0.2, "#e7b24c"); vieleck(q, [x - 0.17, -0.25, x - 0.12, -0.55, x - 0.02, -0.3], "#e7b24c"); vieleck(q, [x + 0.17, -0.25, x + 0.12, -0.55, x + 0.02, -0.3], "#e7b24c"); linie(q, [x - 0.2, 0.35, x + 0.2, 0.35], 0.07, "#26888c"); } }
  }
  // Ein Saal, zweimal gemalt: im Licht der Lampe (hell) und bei Nacht
  // (dunkel). Der Kegel zeigt dann nur einen Ausschnitt des hellen.
  const BILDER = [];
  function saalBild(nr) {
    const da = BILDER.find((b) => b.nr === nr); if (da) return da;
    const alt = BILDER.length > 1 ? BILDER.shift() : null, h = nr % K.SAELE, hell = alt?.hell || leinwand(canvas.width, canvas.height), dunkel = alt?.dunkel || leinwand(canvas.width, canvas.height);
    const s = view.s, R = { x0: -view.ox / s - 0.2, y0: -view.oy / s - 0.2, x1: (view.cssW - view.ox) / s + 0.2, y1: (view.cssH - view.oy) / s + 0.2 }, welt = (q) => q.setTransform(s * view.dpr, 0, 0, s * view.dpr, view.ox * view.dpr, view.oy * view.dpr), alles = (q, f) => { q.fillStyle = f; q.fillRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); };
    let q = hell.getContext("2d", { alpha: false }); q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; welt(q);
    boden(q, h, R);
    // Ausserhalb der Rotunde liegt der Boden im Schatten.
    q.fillStyle = "rgba(40,20,45,.3)"; q.beginPath(); q.rect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0); q.arc(0, 0, 10.2, 0, TAU, true); q.fill();
    ringe(q, h);
    const dinge = []; for (let i = 0; i < K.PLAETZE; i += 1) { const w = kern.platzWinkel(nr, i); if (h === 2 && [0, 1, 2, 3, 4].some((j) => Math.abs(kern.dreh(w, kern.saeulenWinkel(j))) < 0.22)) continue; dinge.push({ y: Math.sin(w) * K.START, x: Math.cos(w) * K.START, f: () => malePlatz(q, h, h === 4 && kern.SPIEGEL.includes(i)) }); }
    if (h === 2) for (let j = 0; j < K.SAEULEN; j += 1) { const w = kern.saeulenWinkel(j); dinge.push({ x: Math.cos(w) * K.START, y: Math.sin(w) * K.START, f: () => malePlatz(q, h) }); }
    for (const [r, n, v] of [[12.7, 10, 0.31], [15.8, 14, 0.1], [19.3, 16, 0.2], [23, 20, 0]]) rund(n, (w, i) => dinge.push({ x: Math.cos(w) * r, y: Math.sin(w) * r, f: () => maleDeko(q, h, i + n) }), v);
    dinge.sort((a, b) => a.y - b.y); for (const d of dinge) if (d.x > R.x0 - 2 && d.x < R.x1 + 2 && d.y > R.y0 - 2 && d.y < R.y1 + 2) { q.save(); q.translate(d.x, d.y); q.scale(1.16, 1.16); d.f(); q.restore(); }
    // Die Nacht: dasselbe Bild, blau und dunkel, mit Mondlicht aus hohen Fenstern
    const g2 = dunkel.getContext("2d", { alpha: false }); g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = "source-over"; g2.globalAlpha = 1; g2.drawImage(hell, 0, 0); welt(g2);
    g2.globalCompositeOperation = "multiply"; alles(g2, SAELE[h].nacht);
    let v = g2.createRadialGradient(0, 0, 5, 0, 0, 19); v.addColorStop(0, "#ffffff"); v.addColorStop(0.35, "#e6e2f4"); v.addColorStop(1, "#6d6586"); alles(g2, v);
    g2.globalCompositeOperation = "screen"; for (const [x, y, w] of [[-6.4, -8.6, 0.5], [4.6, 4.4, 0.5], [-13.5, 3.4, 0.5], [12, -7, 0.5], [-3, 12.4, 0.5]]) { g2.save(); g2.translate(x, y); g2.transform(1, 0.12, -w, 1, 0, 0); g2.fillStyle = "rgba(96,118,196,.2)"; for (let i = 0; i < 2; i += 1) for (let j = 0; j < 3; j += 1) g2.fillRect(i * 1.5, j * 1.35, 1.36, 1.2); g2.restore(); }
    g2.globalCompositeOperation = "source-over";
    // Das Licht: warm, und nach aussen schwächer
    q.globalCompositeOperation = "multiply"; v = q.createRadialGradient(0, 0, 0.5, 0, 0, 20); v.addColorStop(0, "#fffaf0"); v.addColorStop(0.3, "#ffefcd"); v.addColorStop(0.5, "#f0d3a0"); v.addColorStop(1, "#7f6448"); alles(q, v); q.globalCompositeOperation = "source-over";
    const b = { nr, hell, dunkel }; BILDER.push(b); return b;
  }

  // ---------------------------------------------------------------------------
  // Die Figuren
  // ---------------------------------------------------------------------------
  // Jede schaut nach rechts (zum Wächter; links von ihm stehend, rechts wird
  // sie gespiegelt). 0, 0 ist die Körpermitte, die Füsse stehen auf 1.05.
  // Haltungen: [Neigung, hinterer Arm (Ober-, Unterarm), vorderer Arm, Kopf]
  const HALTUNG = [
    [0, 1.95, 1.25, 1.25, 1.75, 0],        // steht da, als wäre nichts
    [0.02, 1.9, 1.2, -0.75, -1.5, 0.1],    // winkt
    [0.12, 0.12, -0.12, 0.4, 0.02, 0.05],  // greift nach vorn
    [0, 0.75, -2.0, 0.95, -1.75, 0.16],    // hält sich die Augen zu
    [0.2, 0.35, 1.5, 0.75, 1.75, -0.06],   // schleicht auf Zehenspitzen
    [0.05, -2.0, -1.15, -1.05, -0.45, -0.1], // beide Arme hoch
    [0.1, 1.9, 1.4, 0.02, -0.03, 0.12],    // tippt einem auf die Schulter
  ];
  const TIPPT = 6;
  // Ein Arm aus zwei Stücken; zurück kommt die Hand.
  function arm(q, x, y, a, b, w, f, l = 0.5) { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, hx = ex + Math.cos(b) * l * 0.92, hy = ey + Math.sin(b) * l * 0.92; linie(q, [x, y, ex, ey, hx, hy], w, f); return [hx, hy]; }
  // Der Wächter und sein Spiegelbild tragen dieselbe Uniform.
  const UNIFORM = { rock: "#3a65a4", rockD: "#2a4a80", hose: "#22355e", haut: "#f2c39c", hautD: "#d89f78", kappe: "#25406f", schirm: "#15233f", gold: "#f0c455", bart: "#5b4334", schuh: "#1c1a26" };
  const VERKEHRT = { rock: "#6fc3cf", rockD: "#4596a8", hose: "#3b7387", haut: "#d9f3f3", hautD: "#a3d2d8", kappe: "#4a9db0", schirm: "#235a6d", gold: "#eafcff", bart: "#4f8e9e", schuh: "#235a6d" };

  const MALE = {
    marmor(q, H, form) {
      const A = "#f3eddf", D = "#cfc5af", T = "#a79c84", [n, h1, h2, v1, v2, ko] = H, s = n * 1.2;
      eck(q, -0.6, 0.98, 1.2, 0.2, 0.04, D); eck(q, -0.6, 0.98, 1.2, 0.08, 0.04, A);
      // Der Dame fehlen die Arme, wie es sich für eine berühmte Statue gehört – ausser sie braucht sie.
      const arme = form !== 0 || H === HALTUNG[2] || H === HALTUNG[5] || H === HALTUNG[TIPPT] || H === HALTUNG[3];
      if (arme) arm(q, s - 0.2, -0.6, h1, h2, 0.2, D); else linie(q, [s - 0.26, -0.6, s - 0.4, -0.36], 0.2, D);
      if (form === 2) {
        linie(q, [-0.16, 0.2, -0.26, 0.62, -0.22, 0.98], 0.28, D); linie(q, [0.16, 0.2, 0.3 + s * 0.4, 0.6, 0.2, 0.98], 0.28, A);
        vieleck(q, [s - 0.44, -0.72, s + 0.44, -0.72, 0.28, 0.14, -0.28, 0.14], A); vieleck(q, [-0.34, 0.08, 0.34, 0.08, 0.42, 0.46, 0.1, 0.38, -0.1, 0.5, -0.42, 0.42], D); linie(q, [s, -0.62, 0.02, -0.02], 0.04, T); linie(q, [s - 0.3, -0.36, s + 0.3, -0.36], 0.04, T); linie(q, [-0.2, -0.12, 0.2, -0.12], 0.035, T);
      } else {
        const b = form ? 0.56 : 0.5; q.fillStyle = A; q.beginPath(); q.moveTo(s - 0.36, -0.74); q.quadraticCurveTo(-0.34, -0.1, -b, 1); q.lineTo(b, 1); q.quadraticCurveTo(0.36, -0.1, s + 0.36, -0.74); q.closePath(); q.fill();
        for (const x of [-0.3, -0.12, 0.08, 0.28]) linie(q, [s * 0.4 + x * 0.6, 0.0, x * 1.25, 0.94], 0.045, D);
        if (form) { vieleck(q, [s - 0.36, -0.76, s - 0.1, -0.8, 0.46, 0.26, 0.4, 0.5], D); linie(q, [s - 0.3, -0.7, 0.42, 0.38], 0.04, T); } else { linie(q, [s * 0.5 - 0.3, -0.12, s * 0.5 + 0.3, -0.12], 0.08, D); oval(q, s - 0.14, -0.45, 0.14, 0.13, D); oval(q, s + 0.17, -0.45, 0.14, 0.13, D); oval(q, s - 0.13, -0.47, 0.12, 0.11, A); oval(q, s + 0.18, -0.47, 0.12, 0.11, A); }
      }
      const kx = s * 1.5 + 0.02, ky = -1.2; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.4); eck(q, -0.1, 0.2, 0.2, 0.3, 0.05, D); oval(q, 0, 0, 0.31, 0.37, A);
      if (form === 0) { oval(q, -0.05, -0.22, 0.33, 0.22, D); oval(q, -0.32, -0.12, 0.17, 0.17, D); oval(q, 0.02, -0.02, 0.27, 0.26, A); } else if (form === 1) { for (const [x, y] of [[-0.26, -0.2], [-0.1, -0.32], [0.1, -0.33], [-0.32, 0]]) oval(q, x, y, 0.13, 0.13, D); for (const [x, y] of [[-0.12, 0.26], [0.06, 0.34], [0.2, 0.24], [0.04, 0.22]]) oval(q, x, y, 0.13, 0.15, D); } else { oval(q, -0.05, -0.2, 0.3, 0.2, D); for (let i = 0; i < 5; i += 1) oval(q, -0.28 + i * 0.13, -0.18 - Math.sin(i * 0.8) * 0.09, 0.09, 0.05, T, -0.7 + i * 0.3); }
      linie(q, [0.01, -0.03, 0.09, -0.03], 0.05, T); linie(q, [0.19, -0.03, 0.26, -0.03], 0.05, T); linie(q, [0.15, 0, 0.2, 0.1, 0.14, 0.11], 0.035, T); linie(q, [0.08, 0.2, 0.2, 0.19], 0.04, "#7d725c"); q.restore();
      if (arme) arm(q, s + 0.24, -0.58, v1, v2, 0.2, A); else { linie(q, [s + 0.28, -0.6, s + 0.42, -0.4], 0.2, A); oval(q, s + 0.43, -0.38, 0.08, 0.09, T); }
      return [kx + 0.14, ky - 0.02];
    },
    ritter(q, H) {
      const A = "#b9c4d6", B = "#e6edf7", D = "#7f8ba1", T = "#4a5368", [n, h1, h2, v1, v2, ko] = H, s = n * 1.2;
      const [sx, sy] = arm(q, s - 0.34, -0.55, h1, h2, 0.24, D); q.save(); q.translate(sx, sy); vieleck(q, [-0.3, -0.42, 0.3, -0.42, 0.3, 0.05, 0, 0.5, -0.3, 0.05], "#8f3444"); vieleck(q, [0, -0.42, 0.3, -0.42, 0.3, 0.05, 0, 0.5], "#e0b75c"); q.restore();
      linie(q, [-0.18, 0.2, -0.24, 0.98], 0.32, D); linie(q, [0.18, 0.2, 0.26, 0.98], 0.32, A); for (const x of [-0.22, 0.24]) { oval(q, x, 0.55, 0.19, 0.15, B); eck(q, x - 0.2, 0.9, 0.46, 0.2, 0.08, T); }
      vieleck(q, [-0.4, 0.05, 0.4, 0.05, 0.46, 0.42, 0, 0.32, -0.46, 0.42], D); eck(q, s * 0.7 - 0.46, -0.82, 0.92, 0.98, 0.26, A); eck(q, s * 0.7 + 0.02, -0.76, 0.36, 0.84, 0.18, B); linie(q, [s * 0.7 + 0.02, -0.72, s * 0.5, 0.08], 0.04, T); eck(q, -0.42, 0, 0.84, 0.14, 0.05, "#8a5b35");
      oval(q, s - 0.46, -0.62, 0.25, 0.22, A); const kx = s * 1.4 + 0.02, ky = -1.2; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.3);
      linie(q, [-0.05, -0.36, -0.28, -0.66, -0.56, -0.62, -0.68, -0.38], 0.2, "#c7333f"); eck(q, -0.33, -0.4, 0.66, 0.76, 0.24, A); vieleck(q, [0, -0.38, 0.3, -0.24, 0.46, 0.04, 0.3, 0.34, 0, 0.34], B); eck(q, -0.02, -0.12, 0.42, 0.11, 0.03, "#141523"); for (const x of [0.12, 0.22, 0.32]) linie(q, [x, 0.1, x, 0.24], 0.035, T); oval(q, -0.04, -0.04, 0.07, 0.07, T); q.restore();
      const [hx, hy] = arm(q, s + 0.42, -0.55, v1, v2, 0.24, A); oval(q, s + 0.46, -0.64, 0.27, 0.23, B); q.save(); q.translate(hx, hy); q.rotate(H === HALTUNG[TIPPT] ? 3.3 : v2 * 0.35 + 0.1); vieleck(q, [-0.08, 0, -0.07, -1.25, 0, -1.42, 0.07, -1.25, 0.08, 0], B); vieleck(q, [0, 0, 0, -1.42, 0.07, -1.25, 0.08, 0], D); linie(q, [-0.24, 0, 0.24, 0], 0.1, "#e0b75c"); linie(q, [0, 0, 0, 0.24], 0.1, "#6a4a2c"); q.restore(); oval(q, hx, hy, 0.14, 0.14, T);
      return [kx + 0.2, ky - 0.07];
    },
    urmensch(q, H) {
      const A = "#c98d62", D = "#9e6843", P = "#7a4e2c", PD = "#5a3820", [n, h1, h2, v1, v2, ko] = H, s = n * 1.3 + 0.05;
      arm(q, s - 0.36, -0.45, h1, h2, 0.27, D, 0.52); linie(q, [-0.24, 0.3, -0.3, 0.72, -0.22, 1], 0.28, D); linie(q, [0.22, 0.3, 0.32, 0.7, 0.26, 1], 0.28, A); for (const x of [-0.16, 0.34]) oval(q, x, 1.02, 0.22, 0.1, x > 0 ? A : D);
      q.fillStyle = P; q.beginPath(); q.moveTo(s - 0.5, -0.66); q.lineTo(s + 0.46, -0.7); q.lineTo(0.5, 0.5); q.lineTo(0.3, 0.36); q.lineTo(0.1, 0.58); q.lineTo(-0.12, 0.38); q.lineTo(-0.34, 0.56); q.lineTo(-0.5, 0.34); q.closePath(); q.fill(); vieleck(q, [s + 0.02, -0.74, s + 0.5, -0.74, s + 0.44, -0.3], A); for (const [x, y] of [[-0.25, -0.2], [0.1, 0.05], [0.28, -0.12], [-0.12, 0.2], [-0.32, 0.12], [0.3, 0.26]]) oval(q, x + s * 0.4, y, 0.075, 0.06, PD);
      const kx = s * 1.5 + 0.08, ky = -1.05; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.4); for (let i = 0; i < 9; i += 1) { const w = 2.4 + i * 0.42; vieleck(q, [Math.cos(w - 0.25) * 0.32, Math.sin(w - 0.25) * 0.32, Math.cos(w) * 0.62, Math.sin(w) * 0.6, Math.cos(w + 0.25) * 0.32, Math.sin(w + 0.25) * 0.32], PD); } oval(q, -0.03, 0.02, 0.4, 0.4, PD); oval(q, 0.1, 0.05, 0.3, 0.32, A); oval(q, 0.14, -0.1, 0.32, 0.1, D); oval(q, 0.28, 0.08, 0.13, 0.1, D); oval(q, 0.12, 0.3, 0.28, 0.2, PD); linie(q, [0.1, 0.24, 0.28, 0.22], 0.07, "#f0e4cc"); oval(q, 0.06, 0.0, 0.05, 0.05, "#2a1810"); oval(q, 0.26, 0.0, 0.05, 0.05, "#2a1810"); q.restore();
      const [hx, hy] = arm(q, s + 0.38, -0.45, v1, v2, 0.27, A, 0.52); q.save(); q.translate(hx, hy); q.rotate(H === HALTUNG[TIPPT] ? 2.6 : v2 * 0.3 + 0.35); linie(q, [0, 0.2, 0, -0.45], 0.14, "#8a5b35"); q.fillStyle = "#8a5b35"; q.beginPath(); q.moveTo(-0.08, -0.3); q.quadraticCurveTo(-0.32, -0.95, 0, -1.12); q.quadraticCurveTo(0.32, -0.95, 0.08, -0.3); q.fill(); for (const [x, y] of [[-0.08, -0.8], [0.1, -0.68], [0.02, -0.95]]) oval(q, x, y, 0.05, 0.05, "#5a3820"); q.restore(); oval(q, hx, hy, 0.16, 0.16, A);
      return [kx + 0.17, ky];
    },
    spiegelbild(q, H, form, F = VERKEHRT) {
      const [n, h1, h2, v1, v2, ko] = H, s = n * 1.2;
      arm(q, s - 0.32, -0.45, h1, h2, 0.23, F.rockD); linie(q, [-0.17, 0.4, -0.2, 0.96], 0.29, F.hose); linie(q, [0.17, 0.4, 0.22, 0.96], 0.29, F.hose); oval(q, -0.16, 1.02, 0.22, 0.1, F.schuh); oval(q, 0.27, 1.02, 0.22, 0.1, F.schuh);
      eck(q, s * 0.6 - 0.45, -0.72, 0.9, 1.22, 0.32, F.rock); eck(q, s * 0.6 - 0.45, 0.16, 0.9, 0.13, 0.03, F.schirm); eck(q, s * 0.6 + 0.02, 0.15, 0.16, 0.15, 0.03, F.gold); for (const y of [-0.42, -0.14]) oval(q, s * 0.7 + 0.14, y, 0.05, 0.05, F.gold); eck(q, s * 0.8 - 0.28, -0.42, 0.18, 0.2, 0.04, F.gold);
      const kx = s * 1.4 + 0.03, ky = -1.03; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.3); oval(q, 0, 0, 0.36, 0.38, F.haut); oval(q, -0.3, 0.04, 0.08, 0.11, F.hautD); oval(q, 0.24, 0.05, 0.1, 0.08, F.hautD); oval(q, 0.1, -0.02, 0.045, 0.06, "#1b1420"); oval(q, 0.29, -0.02, 0.045, 0.06, "#1b1420"); q.strokeStyle = F.bart; q.lineWidth = 0.05; q.beginPath(); q.arc(0.17, 0.1, 0.19, 0.3, 2.7); q.stroke(); linie(q, [0.04, 0.15, 0.32, 0.14], 0.1, F.bart); q.fillStyle = F.kappe; q.beginPath(); q.moveTo(-0.4, -0.16); q.quadraticCurveTo(-0.5, -0.56, -0.05, -0.55); q.quadraticCurveTo(0.42, -0.6, 0.38, -0.18); q.closePath(); q.fill(); vieleck(q, [0.02, -0.22, 0.42, -0.24, 0.56, -0.1, 0.06, -0.12], F.schirm); oval(q, 0.14, -0.38, 0.08, 0.08, F.gold); q.restore();
      arm(q, s + 0.34, -0.45, v1, v2, 0.23, F.rock); return [kx + 0.2, ky - 0.02];
    },
    gemaelde(q, H, form) {
      const [n, h1, h2, v1, v2, ko] = H, s = n * 1.2, haut = "#f4d6bf", hautD = "#dcae94";
      const F = [["#d98aa4", "#b8607f", "#f3e3ea"], ["#33303f", "#211e2b", "#b8433a"], ["#3f5aa0", "#2c4079", "#e8b954"]][form];
      arm(q, s - 0.26, -0.55, h1, h2, 0.2, F[1]);
      if (form === 0) { q.fillStyle = F[0]; q.beginPath(); q.moveTo(-0.2, -0.14); q.bezierCurveTo(-0.95, 0.1, -0.98, 0.7, -0.9, 1.05); q.lineTo(0.9, 1.05); q.bezierCurveTo(0.98, 0.7, 0.95, 0.1, 0.2, -0.14); q.fill(); vieleck(q, [-0.14, -0.1, 0.14, -0.1, 0.42, 1.05, -0.42, 1.05], F[2]); for (const x of [-0.7, -0.48, 0.48, 0.7]) linie(q, [x * 0.4, 0, x, 1], 0.05, F[1]); for (let i = 0; i < 9; i += 1) oval(q, -0.84 + i * 0.21, 1.02, 0.12, 0.07, F[2]); vieleck(q, [s - 0.32, -0.7, s + 0.32, -0.7, 0.2, -0.06, -0.2, -0.06], F[0]); }
      else { linie(q, [-0.16, 0.3, -0.2, 0.96], 0.22, form === 1 ? "#ddd6c8" : "#efe9da"); linie(q, [0.16, 0.3, 0.22, 0.96], 0.22, form === 1 ? "#ddd6c8" : "#efe9da"); for (const x of [-0.2, 0.22]) eck(q, x - 0.17, 0.86, 0.42, 0.2, 0.08, "#2a2028"); if (form === 1) { oval(q, -0.2, 0.32, 0.32, 0.26, F[0]); oval(q, 0.2, 0.32, 0.32, 0.26, F[0]); } vieleck(q, [s - 0.42, -0.74, s + 0.42, -0.74, 0.36, 0.3, -0.4, 0.3], F[0]); vieleck(q, [s, -0.74, s + 0.14, -0.74, 0.1, 0.3, 0, 0.3], F[2]); if (form === 2) { for (const x of [-0.42, 0.42]) { oval(q, s + x, -0.68, 0.2, 0.12, F[2]); for (const k of [-0.1, 0, 0.1]) linie(q, [s + x + k, -0.62, s + x + k, -0.48], 0.05, F[2]); } vieleck(q, [s - 0.4, -0.7, s - 0.2, -0.74, 0.34, 0.12, 0.3, 0.3], "#c7333f"); } }
      const kx = s * 1.4 + 0.02, ky = -1.14; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.3);
      if (form === 1) { oval(q, 0, 0.34, 0.5, 0.17, "#ece7dc"); for (let i = 0; i < 7; i += 1) linie(q, [-0.4 + i * 0.13, 0.28, -0.38 + i * 0.125, 0.44], 0.03, "#b9b2a2"); }
      if (form === 0) for (const [x, y, r] of [[-0.02, -0.62, 0.34], [-0.2, -0.36, 0.28], [0.14, -0.38, 0.26], [-0.36, 0.05, 0.14], [-0.38, 0.28, 0.12]]) oval(q, x, y, r, r, x > 0 ? "#f6f1e8" : "#dcd4c6");
      oval(q, 0.02, 0, 0.29, 0.34, haut); oval(q, 0.22, 0.05, 0.08, 0.07, hautD); oval(q, 0.09, -0.04, 0.045, 0.045, "#2a1c20"); oval(q, 0.25, -0.04, 0.045, 0.045, "#2a1c20"); if (form === 0) { oval(q, 0.02, 0.1, 0.08, 0.06, "#ec9aa4"); oval(q, 0.17, 0.19, 0.07, 0.045, "#c7333f"); oval(q, -0.05, -0.88, 0.12, 0.09, "#c7333f"); } else { linie(q, [0.08, 0.14, 0.3, 0.13], 0.06, "#5b3a26"); linie(q, [0.08, 0.14, 0, 0.06], 0.045, "#5b3a26"); }
      if (form === 1) { vieleck(q, [0.06, 0.2, 0.28, 0.2, 0.18, 0.46], "#5b3a26"); oval(q, -0.02, -0.24, 0.58, 0.11, F[1]); eck(q, -0.28, -0.6, 0.56, 0.4, 0.12, F[0]); linie(q, [-0.2, -0.5, -0.56, -0.72, -0.72, -0.5], 0.12, F[2]); }
      if (form === 2) { for (const y of [0, 0.16]) oval(q, -0.28, y, 0.11, 0.1, "#ece7dc"); q.fillStyle = F[1]; q.beginPath(); q.moveTo(-0.62, -0.1); q.quadraticCurveTo(-0.1, -0.86, 0.6, -0.14); q.quadraticCurveTo(0, -0.34, -0.62, -0.1); q.fill(); linie(q, [-0.56, -0.13, 0, -0.32, 0.54, -0.16], 0.05, F[2]); oval(q, 0.06, -0.42, 0.08, 0.08, "#c7333f"); }
      q.restore(); const [hx, hy] = arm(q, s + 0.28, -0.53, v1, v2, 0.2, F[0]); oval(q, hx, hy, 0.12, 0.12, haut); if (form === 0 && H !== HALTUNG[TIPPT]) { q.save(); q.translate(hx, hy); q.rotate(v2); q.fillStyle = "#e8b954"; q.beginPath(); q.moveTo(0, 0); q.arc(0, 0, 0.46, -0.9, 0.6); q.fill(); q.restore(); }
      return [kx + 0.17, ky - 0.04];
    },
    mumie(q, H) {
      const A = "#e6d8b4", D = "#b7a478", T = "#8b7850", [n, h1, h2, v1, v2, ko] = H, s = n * 1.2;
      linie(q, [s - 0.3, -0.3, -0.72, 0.1, -0.62, 0.5, -0.86, 0.9], 0.1, D); arm(q, s - 0.28, -0.52, h1, h2, 0.25, D); linie(q, [-0.17, 0.3, -0.22, 0.98], 0.32, D); linie(q, [0.17, 0.3, 0.24, 0.98], 0.32, A); eck(q, s * 0.6 - 0.42, -0.78, 0.84, 1.22, 0.24, A);
      for (let i = 0; i < 6; i += 1) linie(q, [s * 0.6 - 0.38, -0.6 + i * 0.19 + (i % 2) * 0.05, s * 0.6 + 0.38, -0.66 + i * 0.19 + ((i + 1) % 2) * 0.09], 0.045, i % 2 ? T : D); for (let i = 0; i < 3; i += 1) { linie(q, [-0.36, 0.5 + i * 0.17, -0.06, 0.54 + i * 0.17], 0.04, T); linie(q, [0.06, 0.54 + i * 0.17, 0.38, 0.5 + i * 0.17], 0.04, D); }
      const kx = s * 1.4 + 0.02, ky = -1.16; q.save(); q.translate(kx, ky); q.rotate(ko + n * 0.3); oval(q, 0, 0, 0.36, 0.4, A); for (const [y, w] of [[-0.24, 0.24], [-0.12, 0.33], [0.14, 0.33], [0.26, 0.24]]) linie(q, [-w, y + 0.03, w, y - 0.05], 0.045, D); eck(q, -0.04, -0.09, 0.4, 0.16, 0.05, "#2c1f2c"); linie(q, [-0.3, 0.1, -0.6, 0.2, -0.66, 0.44], 0.09, A); q.restore();
      const [hx, hy] = arm(q, s + 0.32, -0.5, v1, v2, 0.25, A); linie(q, [hx, hy + 0.04, hx - 0.04, hy + 0.36, hx + 0.08, hy + 0.56], 0.07, D); return [kx + 0.16, ky - 0.02];
    },
    // Der Sandhaufen, aus dem sie wieder aufsteht
    sand(q) { q.fillStyle = "#d9b46c"; q.beginPath(); q.moveTo(-0.95, 1.05); q.quadraticCurveTo(-0.45, 0.85, -0.12, 0.42); q.quadraticCurveTo(0.1, 0.28, 0.3, 0.58); q.quadraticCurveTo(0.55, 0.92, 0.98, 1.05); q.quadraticCurveTo(0, 1.24, -0.95, 1.05); q.fill(); q.fillStyle = "#f0d08c"; q.beginPath(); q.moveTo(0.05, 0.36); q.quadraticCurveTo(0.6, 0.9, 0.9, 1.04); q.quadraticCurveTo(0.3, 1.02, 0.05, 0.36); q.fill(); linie(q, [-0.5, 0.92, -0.2, 0.82, 0.1, 0.95, 0.45, 0.86], 0.09, "#e6d8b4"); linie(q, [-0.1, 0.62, 0.15, 0.7], 0.08, "#e6d8b4"); return [0.05, 0.72]; },
    katze(q, H) {
      const A = "#2c2a3d", D = "#1c1a29", G = "#f0c455", springt = H === HALTUNG[2] || H === HALTUNG[5] || H === HALTUNG[4] || H === HALTUNG[TIPPT];
      let kx, ky;
      if (springt) { linie(q, [-0.7, 0.35, -1.1, 0.05, -1.05, -0.4], 0.11, D); linie(q, [-0.5, 0.45, -0.75, 0.75, -0.55, 1], 0.16, D); linie(q, [-0.4, 0.5, -0.45, 0.8, -0.25, 1], 0.16, A); linie(q, [0.4, 0.4, 0.62, 0.75, 0.85, 0.98], 0.15, D); linie(q, [0.45, 0.35, 0.8, 0.6, 1.05, 0.82], 0.15, A); q.fillStyle = A; q.beginPath(); q.ellipse(-0.05, 0.38, 0.68, 0.3, -0.12, 0, TAU); q.fill(); kx = 0.68; ky = 0.02; }
      else { linie(q, [-0.4, 0.95, -0.8, 0.9, -0.75, 0.5], 0.12, D); q.fillStyle = A; q.beginPath(); q.moveTo(-0.5, 1.04); q.quadraticCurveTo(-0.6, 0.35, -0.05, -0.2); q.lineTo(0.3, -0.2); q.quadraticCurveTo(0.36, 0.5, 0.36, 1.04); q.closePath(); q.fill(); linie(q, [0.2, 0.2, 0.24, 1], 0.15, "#3b3850"); kx = 0.16; ky = -0.42; }
      q.save(); q.translate(kx, ky); eck(q, -0.22, 0.18, 0.44, 0.13, 0.05, G); vieleck(q, [-0.3, -0.08, -0.26, -0.56, -0.02, -0.24], A); vieleck(q, [0.3, -0.08, 0.28, -0.56, 0.04, -0.24], A); oval(q, 0, 0, 0.32, 0.28, A); oval(q, 0.18, 0.1, 0.17, 0.12, "#3b3850"); oval(q, 0.05, -0.02, 0.06, 0.08, G); oval(q, 0.23, -0.02, 0.06, 0.08, G); q.strokeStyle = G; q.lineWidth = 0.05; q.beginPath(); q.arc(-0.28, -0.3, 0.09, 0, TAU); q.stroke(); q.restore();
      return [kx + 0.14, ky - 0.02];
    },
  };
  // Die Knochen des Skeletts, von oben gesehen; vorn ist rechts.
  function maleKnochen(q, i) {
    const A = "#f3e8cd", D = "#c4ad80", T = "#6b5636", wirbel = (x, r) => { oval(q, x, 0, r, r * 0.8, A); oval(q, x - r * 0.2, 0, r * 0.35, r * 0.35, D); };
    if (i === 0) { q.fillStyle = D; q.beginPath(); q.moveTo(-0.55, -0.5); q.quadraticCurveTo(0.3, -0.62, 1.15, -0.2); q.quadraticCurveTo(1.3, 0, 1.15, 0.2); q.quadraticCurveTo(0.3, 0.62, -0.55, 0.5); q.fill(); for (let k = 0; k < 6; k += 1) for (const s of [-1, 1]) vieleck(q, [0.25 + k * 0.16, s * (0.46 - k * 0.045), 0.39 + k * 0.16, s * (0.42 - k * 0.045), 0.35 + k * 0.16, s * (0.66 - k * 0.05)], "#fffaf0"); q.fillStyle = A; q.beginPath(); q.moveTo(-0.6, -0.36); q.quadraticCurveTo(0.3, -0.52, 1.05, -0.14); q.quadraticCurveTo(1.18, 0, 1.05, 0.14); q.quadraticCurveTo(0.3, 0.52, -0.6, 0.36); q.fill(); for (const s of [-1, 1]) { oval(q, 0.02, s * 0.24, 0.2, 0.13, T, s * 0.2); oval(q, 0.86, s * 0.08, 0.07, 0.04, T); } linie(q, [-0.4, 0, 0.6, 0], 0.05, D); return; }
    if (i === 1) { wirbel(0.32, 0.22); wirbel(-0.05, 0.25); wirbel(-0.42, 0.26); for (const s of [-1, 1]) linie(q, [-0.1, s * 0.2, 0.2, s * 0.62, 0.52, s * 0.6], 0.13, A); return; }
    if (i === 2 || i === 3) { for (const x of [0.4, 0.02, -0.36]) for (const s of [-1, 1]) { q.strokeStyle = x > 0.1 ? A : D; q.lineWidth = 0.13; q.lineCap = "round"; q.beginPath(); q.moveTo(x, s * 0.1); q.quadraticCurveTo(x + 0.16, s * (i === 2 ? 0.85 : 0.6), x - 0.14, s * (i === 2 ? 0.92 : 0.66)); q.stroke(); } for (const x of [0.4, 0.02, -0.36]) wirbel(x, 0.24); if (i === 3) for (const s of [-1, 1]) { linie(q, [-0.2, s * 0.3, -0.1, s * 0.95, 0.4, s * 1.1], 0.2, A); for (const k of [-0.18, 0, 0.18]) linie(q, [0.4, s * 1.1, 0.72, s * 1.1 + k], 0.09, "#fffaf0"); } return; }
    const g3 = 0.24 - (i - 4) * 0.055; for (const x of [0.4, 0.02, -0.36]) { linie(q, [x, -g3 * 1.7, x, g3 * 1.7], 0.09, D); wirbel(x, g3); }
  }

  // Aus einer Zeichnung werden zwei Bilder: im Licht (mit Umriss und Schatten)
  // und im Dunkeln (ein Schattenriss mit Mondlicht am Rand). Später können an
  // dieser Stelle gemalte Bilder stehen.
  const SPRITES = new Map(), BREIT = 2.6, HOCH = 2.75;
  function sprite(name, form, hal, hell) {
    const id = `${name}/${form}/${hal}/${hell ? 1 : 0}`, da = SPRITES.get(id); if (da) return da;
    if (SPRITES.size > 110) SPRITES.delete(SPRITES.keys().next().value);
    const m = view.s * view.dpr * FIG, w = Math.ceil(BREIT * 2 * m), h = Math.ceil(HOCH * 2 * m), roh = leinwand(w, h), q = roh.getContext("2d"); let kopf = [0, 0];
    q.setTransform(m, 0, 0, m, w / 2, h / 2); if (name === "dino") maleKnochen(q, form); else if (name === "saeule") maleSaeule(q); else kopf = MALE[name](q, HALTUNG[hal], form);
    q.globalCompositeOperation = "source-atop"; const v = q.createLinearGradient(name === "dino" ? 0 : -0.75, name === "dino" ? 0.9 : 0.4, name === "dino" ? 0 : 0.6, name === "dino" ? -0.9 : -0.2); v.addColorStop(0, "rgba(52,24,60,.5)"); v.addColorStop(0.55, "rgba(52,24,60,.06)"); v.addColorStop(1, "rgba(255,244,214,.12)"); q.fillStyle = v; q.fillRect(-BREIT, -HOCH, BREIT * 2, HOCH * 2);
    const riss = (farbe) => { const c = leinwand(w, h), p = c.getContext("2d"); p.drawImage(roh, 0, 0); p.globalCompositeOperation = "source-in"; p.fillStyle = farbe; p.fillRect(0, 0, w, h); return c; };
    const bild = leinwand(w, h), p = bild.getContext("2d"), d = Math.max(1, 0.055 * m);
    if (hell) { const u = riss("#2a1628"); rund(8, (a) => p.drawImage(u, Math.cos(a) * d, Math.sin(a) * d)); p.drawImage(roh, 0, 0); }
    else if (name === "saeule") { p.drawImage(roh, 0, 0); p.globalCompositeOperation = "source-atop"; p.fillStyle = "rgba(30,30,78,.74)"; p.fillRect(0, 0, w, h); }
    else { const u = riss("#93a4e2"); rund(8, (a) => p.drawImage(u, Math.cos(a) * d * 0.9, Math.sin(a) * d * 0.9 - d * 0.35)); p.drawImage(riss("#19122b"), 0, 0); p.globalAlpha = 0.16; p.drawImage(roh, 0, 0); }
    const fertig = { bild, w, h, kopf: [kopf[0] * FIG, kopf[1] * FIG] }; SPRITES.set(id, fertig); return fertig;
  }
  function maleSaeule(q) {
    eck(q, -0.86, -0.02, 1.72, 0.5, 0.08, "#c5d2c9"); eck(q, -0.86, -0.02, 1.72, 0.2, 0.08, "#eff5ee"); eck(q, -0.62, -2.15, 1.24, 2.2, 0.04, "#dfe9e0"); for (const x of [-0.46, -0.2, 0.06, 0.32]) eck(q, x, -2.15, 0.13, 2.18, 0.05, "#b3c5ba");
    eck(q, -0.8, -2.3, 1.6, 0.24, 0.07, "#eff5ee"); for (const s of [-1, 1]) { oval(q, s * 0.66, -2.12, 0.2, 0.18, "#cfdcd1"); oval(q, s * 0.66, -2.12, 0.08, 0.07, "#8fa99b"); } eck(q, -0.88, -2.5, 1.76, 0.24, 0.05, "#f7fbf4");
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
  // Nur fürs Bild: wo die Kamera ist, was seit dem letzten Schlag geschah, Staub
  const bild = { zoom: 1, zx: 0, zy: 0, blitz: 0, an: 1, seitSaal: 9, schritte: new Map(), riss: 0, nah: 99, dreh: 0 };
  const STAUB = []; for (let i = 0; i < 46; i += 1) STAUB.push({ x: zufallig(-9, 9), y: zufallig(-9, 9), v: zufallig(0, 6), r: zufallig(0.03, 0.08) });
  const ortVon = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  // Zeichnet in Einheiten der Welt um einen Ort herum
  function an(x, y, f, drehung = 0) { const [bx, by] = zuBild(x, y); g.save(); g.translate(bx, by); if (drehung) g.rotate(drehung); g.scale(view.s, view.s); f(g); g.restore(); }
  // Wie weit der alte Saal schon hinausgeglitten ist (0 bis 1): Erst schlägt die
  // Uhr, und alles steht still, dann geht es weiter.
  const gleiten = (S, f) => (S.wechsel > 0 ? weich(clamp(((K.WECHSEL - S.wechsel + f) / K.WECHSEL - 0.24) / 0.7, 0, 1)) : 0);

  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0;
    const z = bild.zoom, [zx, zy] = zuBild(bild.zx, bild.zy), mx = z > 1 ? view.cssW / 2 : zx, my = z > 1 ? lerp(zy, view.oben + (view.cssH - view.oben) * 0.5, weich((z - 1) / 1.2)) : zy, tx = lerp(zx, mx, weich((z - 1) / 1.2));
    g.setTransform(view.dpr * z, 0, 0, view.dpr * z, (tx - zx * z + Math.sin(state.zeit * 71) * wackel) * view.dpr, (my - zy * z + Math.cos(state.zeit * 57) * wackel) * view.dpr);
    maleWelt(S, f); if (!state.endet || state.demo) { maleTeile(); maleZahlen(); maleStunde(S, f); }
  }
  // Der Lichtkegel: ein Ausschnitt des hellen Saals, am Rand in Stufen weicher
  function kegel(w, breit, weit = 60) { const [x, y] = zuBild(Math.cos(w) * 0.75, Math.sin(w) * 0.75), r = weit * view.s; g.beginPath(); g.moveTo(x - Math.sin(w - breit) * 0, y); g.lineTo(x + Math.cos(w - breit) * r, y + Math.sin(w - breit) * r); g.lineTo(x + Math.cos(w + breit) * r, y + Math.sin(w + breit) * r); g.closePath(); }
  function maleLicht(hell, dx, w, stark, breit = K.HALB) {
    for (const [mehr, a] of [[0.075, 0.26], [0.035, 0.42], [-0.01, 1]]) { g.save(); kegel(w, breit + mehr); g.clip(); g.globalAlpha = stark * a; g.drawImage(hell, dx, 0, view.cssW, view.cssH); g.restore(); }
    // Der Strahl selbst: Staub in der Luft, ganz schwach
    kegel(w, breit * 0.82, 11); g.fillStyle = `rgba(255,240,196,${0.09 * stark})`; g.fill(); kegel(w, breit * 0.45, 9); g.fill();
  }
  // Wo hinter den Säulen kein Licht hinkommt
  function maleSchatten(S, dunkel, dx) {
    for (let i = 0; i < K.SAEULEN; i += 1) {
      const c = kern.saeulenWinkel(i); if (Math.abs(kern.dreh(c, S.w)) > K.HALB + K.SCHATTEN + 0.1) continue; const [x, y] = ortVon(c, K.SAEULE_R), b = K.SCHATTEN, r = 60, q = (w, l) => zuBild(...ortVon(w, l));
      g.save(); g.beginPath(); for (const [px, py] of [q(c - b, K.SAEULE_R), q(c - b, r), q(c + b, r), q(c + b, K.SAEULE_R)]) g.lineTo(px, py); g.closePath(); g.clip(); g.globalAlpha = 0.94; g.drawImage(dunkel, dx, 0, view.cssW, view.cssH); g.restore(); if (!x && !y) return;
    }
  }
  const gangVon = (f) => K.START - f.r + f.id * 0.37;
  const phase = (f) => Math.floor(gangVon(f) / 0.85);
  // Welche Haltung sie hat: Sie wechselt nur, wenn sie im Dunkeln vorgerückt ist.
  const haltung = (f, r) => { if (r > K.START - 0.25) return 0; const n = phase(f) + f.id * 3; return r < 3.6 ? [2, 5, 2][n % 3] : r < 6.4 ? [4, 1, 5, 2, 4, 3][n % 6] : [3, 4, 0, 1, 3, 4][n % 6]; };
  const FORMEN = { marmor: 3, gemaelde: 3 };
  const AUGE = { marmor: "#ffe9b0", ritter: "#ff7a4e", urmensch: "#ffd166", spiegelbild: "#9ff2ff", gemaelde: "#ffc7d4", mumie: "#d6ff8a", katze: "#c8ff5e", dino: "#ff9a4e" };
  const nameVon = (f) => (f.sand > 0 ? "sand" : kern.ART[f.art].name);
  function legeSprite(s, x, y, spiegeln, w = 0, a = 1) { const [bx, by] = zuBild(x, y), b = s.w / view.dpr, h = s.h / view.dpr; g.save(); g.globalAlpha = a; g.translate(bx, by); if (w) g.rotate(w); if (spiegeln) g.scale(-1, 1); g.drawImage(s.bild, -b / 2, -h / 2, b, h); g.restore(); }
  function maleRisse(f, l, x, y, spiegeln) {
    if (l < 0.12) return; const n = Math.floor(l * 8);
    an(x, y, (q) => { q.scale(spiegeln ? -FIG : FIG, FIG); q.lineCap = "round"; for (const [w, farbe] of [[0.075, "rgba(42,22,34,.9)"], [0.025, "rgba(255,250,235,.8)"]]) { q.strokeStyle = farbe; q.lineWidth = w; for (let i = 0; i < n; i += 1) { const a = f.id * 1.7 + i * 2.4, ox = Math.cos(a) * 0.12, oy = Math.sin(a * 1.3) * 0.5 - 0.25; q.beginPath(); q.moveTo(ox, oy); q.lineTo(ox + Math.cos(a + 0.4) * 0.2, oy + Math.sin(a + 0.4) * 0.22); q.lineTo(ox + Math.cos(a) * 0.34, oy + Math.sin(a) * 0.4); q.stroke(); } } });
  }
  function maleAugen(x, y, gr, farbe, auf = 1, bx = 0, by = 0) {
    g.fillStyle = farbe; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * gr * 1.35, y, gr, gr * 0.86 * auf, 0, 0, TAU); g.fill(); } if (auf < 0.5) return;
    g.fillStyle = "#1a0f1c"; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * gr * 1.35 + bx * gr * 0.4, y + by * gr * 0.4, gr * 0.42, 0, TAU); g.fill(); }
  }
  // Am Schluss tritt sie neben ihn, auf ihrer Seite, eine Armlänge weit.
  const opferSeite = (f) => (Math.cos(f.a) > 0 ? 1 : -1);
  function opferOrt(f) { const k = weich((state.zeit - state.endet) / 0.28), [x, y] = ortVon(f.a, f.r); return f.art === 7 ? [x, y] : [lerp(x, opferSeite(f) * 2.1, k), lerp(y, 0.1, k)]; }
  function maleFigur(S, f, a, r, dx) {
    const [x0, y0] = ortVon(a, r), x = x0 + dx / view.s, name = nameVon(f), hell = f.hell && !S.wechsel, t = state.zeit, links = x0 > 0, wackeln = hell ? Math.sin(t * 58 + f.id) * 0.045 * Math.min(1, f.l * 1.4) : 0;
    const geht = !hell && !f.sand && !f.wach && !S.aus && !S.wechsel, hop = geht ? Math.abs(Math.sin(gangVon(f) * 3.7)) * 0.09 : 0, kipp = geht ? Math.sin(gangVon(f) * 3.7) * 0.05 : 0;
    const packt = S.aus && f === state.opfer, h = packt ? TIPPT : haltung(f, r), form = f.id % (FORMEN[name] || 1);
    // Eine neue Figur steht erst als Schatten auf ihrem Platz.
    const da = !hell && r >= K.START - 0.01 && f.wach > 0 && !f.stufe ? clamp(1.4 - f.wach * kern.DT * 1.3, 0.25, 1) : 1;
    if (packt) { const [ox, oy] = opferOrt(f); legeSprite(sprite(name, form, h, true), ox, oy, links, 0, 1); return; }
    legeSprite(sprite(name, form, h, hell), x + wackeln, y0 - hop, links, kipp, da); if (hell && !f.sand) maleRisse(f, f.l, x + wackeln, y0, links);
    if (!hell && f.l > 0.15 && !f.sand) maleRisse(f, f.l * 0.8, x, y0 - hop, links);
  }
  // Die Augen im Dunkeln liegen über allem: Sie sind die Warnung.
  function maleBlicke(S, f, a, r, dx) {
    if (f.hell && !S.wechsel) return; const name = nameVon(f), t = state.zeit + f.id * 1.7;
    if (f.art === 7) { if (!f.teile[0].da) return; const [x, y] = ortVon(a, r), w = a + f.sinn * Math.PI / 2, [bx, by] = zuBild(x, y), m = view.s; g.fillStyle = AUGE.dino; for (const s of [-1, 1]) { g.beginPath(); g.arc(bx + dx + (Math.cos(w) * 0.05 - Math.sin(w) * s * 0.31) * m, by + (Math.sin(w) * 0.05 + Math.cos(w) * s * 0.31) * m, 0.15 * m, 0, TAU); g.fill(); } return; }
    if (f.sand > 0) { if (f.sand * kern.DT > 0.8) return; const [x, y] = zuBild(...ortVon(a, r)); maleAugen(x + dx, y + 0.94 * view.s, 0.13 * view.s, AUGE.mumie, clamp(1.1 - f.sand * kern.DT, 0.1, 1)); return; }
    const s = sprite(name, f.id % (FORMEN[name] || 1), haltung(f, r), false), [x0, y0] = ortVon(a, r), sp = x0 > 0 ? -1 : 1, [x, y] = zuBild(x0 + sp * s.kopf[0], y0 + s.kopf[1]), nah = clamp(1.25 - r / 14, 0.6, 1.15);
    const auf = f.wach > 0 && !f.stufe ? clamp(1.6 - f.wach * kern.DT * 2, 0, 1) : Math.sin(t * 1.25) > 0.985 ? 0.12 : 1; if (auf <= 0.02) return;
    maleAugen(x + dx, y, 0.15 * view.s * nah * (name === "katze" ? 1.1 : 1), AUGE[name], auf, sp, -y0 / 9);
  }
  function maleDino(S, f, a, r, dx) {
    for (let i = K.KNOCHEN - 1; i >= 0; i -= 1) {
      const t = f.teile[i]; if (!t.da) continue; const o = kern.knochen(f, i, a, r), [x, y] = ortVon(o.a, o.r), hell = t.hell && !S.wechsel, w = o.a + f.sinn * Math.PI / 2 + (f.hell ? 0 : Math.sin(f.a * 9 + i) * 0.07);
      legeSprite(sprite("dino", i, 0, hell || (S.aus && f === state.opfer)), x + dx / view.s + (hell ? Math.sin(state.zeit * 58 + i) * 0.04 * t.l : 0), y, false, w);
      if (hell && t.l > 0.15) an(x + dx / view.s, y, (q) => { q.rotate(w); q.scale(FIG, FIG); for (let k = 0; k < Math.floor(t.l * 6); k += 1) linie(q, [Math.cos(k * 2.4) * 0.1, Math.sin(k * 2.4) * 0.1, Math.cos(k * 2.4 + 0.4) * 0.32, Math.sin(k * 2.4 + 0.4) * 0.28, Math.cos(k * 2.4) * 0.5, Math.sin(k * 2.4) * 0.42], 0.05, "rgba(42,22,34,.85)"); });
    }
  }
  // Der Nachtwächter. w: wohin die Lampe zeigt; ende: Sekunden seit dem Unglück.
  function maleWaechter(S, w, ende = -1) {
    const F = UNIFORM, cx = Math.cos(w), cy = Math.sin(w), links = cx < 0 ? -1 : 1, hinten = cy < -0.45, t = state.zeit, angst = clamp((4.6 - bild.nah) / 3, 0, 1), geht = S.wechsel > 0 && gleiten(S, 0) > 0 && gleiten(S, 0) < 1, schreck = ende >= 0 ? Math.sin(clamp(ende / 0.4, 0, 1) * Math.PI) * 0.34 : 0;
    const zitter = ende < 0 && angst > 0.3 ? Math.sin(t * 47) * 0.02 * angst : 0, fuss = geht ? Math.sin(t * 13) : 0, hop = geht ? Math.abs(Math.sin(t * 13)) * 0.09 : Math.sin(t * 2.2) * 0.015;
    const lampe = (q) => { if (ende > 0.5) return; q.save(); q.translate(links * 0.18, -0.12); const [hx, hy] = arm(q, links * 0.12, -0.12, Math.atan2(cy * 0.6 + 0.35, cx), w, 0.23, F.rock, 0.38); q.translate(hx, hy); q.rotate(w); eck(q, -0.12, -0.12, 0.6, 0.24, 0.06, "#2b2b36"); eck(q, 0.42, -0.19, 0.2, 0.38, 0.05, "#454553"); eck(q, 0.6, -0.17, 0.07, 0.34, 0.03, S.an ? "#fff6cf" : "#6d6672"); q.restore(); oval(q, links * 0.18 + hx, -0.12 + hy, 0.13, 0.12, F.haut); };
    an(zitter, 0, (q) => {
      q.scale(FIG, FIG);
      schattenOval(q, 0, 1.08, 0.62, 0.22); q.translate(0, -hop - schreck); if (hinten) lampe(q);
      for (const s of [-1, 1]) { linie(q, [s * 0.18, 0.4, s * 0.2, 0.92 - Math.max(0, s * fuss) * 0.18 + schreck * 0.6], 0.3, F.hose); oval(q, s * 0.2 + links * 0.07, 1.0 - Math.max(0, s * fuss) * 0.18 + schreck * 0.6, 0.23, 0.11, F.schuh); }
      if (ende < 0) linie(q, [-links * 0.36, -0.42, -links * 0.56, 0.0, -links * 0.4, 0.3], 0.23, F.rockD); else for (const s of [-1, 1]) linie(q, [s * 0.34, -0.45, s * 0.62, -0.75, s * 0.52, -1.16], 0.22, F.rockD);
      eck(q, -0.47, -0.72, 0.94, 1.24, 0.34, F.rock); q.globalAlpha = 0.5; eck(q, links > 0 ? -0.47 : 0.17, -0.7, 0.3, 1.2, 0.3, F.rockD); q.globalAlpha = 1; eck(q, -0.47, 0.18, 0.94, 0.13, 0.03, F.schirm);
      if (!hinten) { const bx = cx * 0.16; eck(q, bx - 0.09, 0.17, 0.18, 0.15, 0.03, F.gold); for (const y of [-0.44, -0.16]) oval(q, bx, y, 0.05, 0.05, F.gold); eck(q, bx + links * 0.2 - 0.07, -0.42, 0.14, 0.16, 0.04, F.gold); }
      const kx = cx * 0.07, ky = -1.03, gx = cx * 0.13, gy = cy * 0.05; q.save(); q.translate(kx, ky); oval(q, 0, 0, 0.37, 0.38, hinten ? "#6b4d38" : F.haut);
      if (!hinten) {
        for (const s of [-1, 1]) oval(q, s * 0.35 - gx * 0.6, 0.04, 0.07, 0.11, F.hautD); const weit = ende >= 0 ? 1.5 : 1 + angst * 0.35;
        for (const s of [-1, 1]) { oval(q, gx + s * 0.13, -0.03 + gy, 0.095 * weit, 0.11 * weit, "#fffdf6"); oval(q, gx + s * 0.13 + cx * 0.035, -0.03 + gy + cy * 0.04, 0.047, 0.055, "#231a22"); }
        oval(q, gx * 1.3, 0.1 + gy, 0.085, 0.07, F.hautD); if (ende >= 0) oval(q, gx, 0.26 + gy, 0.09, 0.11, "#7c2a2a"); for (const s of [-1, 1]) oval(q, gx + s * 0.1, 0.17 + gy, 0.13, 0.055, F.bart, s * 0.2);
        if (angst > 0.35 && ende < 0) oval(q, -links * 0.3, -0.12 + ((t * 0.9) % 1) * 0.3, 0.045, 0.07, "#bfe6ff");
      }
      q.restore();
      // Die Mütze fliegt ihm vor Schreck vom Kopf.
      q.save(); q.translate(kx, ky - (ende >= 0 ? Math.min(0.75, ende * 3.2) - Math.max(0, ende - 0.35) * 0.5 : 0)); if (ende >= 0) q.rotate(-links * Math.min(0.5, ende)); q.fillStyle = F.kappe; q.beginPath(); q.moveTo(-0.4, -0.14); q.quadraticCurveTo(-0.52, -0.58, 0, -0.58); q.quadraticCurveTo(0.52, -0.58, 0.4, -0.14); q.closePath(); q.fill(); if (!hinten) { q.beginPath(); q.ellipse(gx * 1.4, -0.15 + Math.max(0, gy), 0.4, 0.1, 0, 0, TAU); q.fillStyle = F.schirm; q.fill(); oval(q, gx, -0.36, 0.085, 0.085, F.gold); } else eck(q, -0.4, -0.24, 0.8, 0.11, 0.04, F.schirm); q.restore();
      if (!hinten) lampe(q);
    });
  }
  // Die Wand zwischen zwei Sälen, mit der Tür, durch die er geht
  function maleTuer(x) {
    const s = view.s, b = 0.55 * s, oben = view.oy - 2.9 * s, unten = view.oy + 2.1 * s; for (const [y, h] of [[0, oben], [unten, view.cssH - unten]]) { g.fillStyle = "#1c1430"; g.fillRect(x - b, y, 2 * b, h); g.fillStyle = "#4b3f6e"; g.fillRect(x - b, y, 0.16 * s, h); g.fillStyle = "#2c2247"; g.fillRect(x + b - 0.16 * s, y, 0.16 * s, h); }
    g.fillStyle = "#8a6a3c"; g.fillRect(x - b * 1.35, oben - 0.35 * s, b * 2.7, 0.42 * s); g.fillRect(x - b * 1.35, unten - 0.1 * s, b * 2.7, 0.3 * s);
  }
  const flackern = (S) => { if (!S.an) return 0; if (S.flack <= 0) return 1; const t = (S.flack - K.DUNKEL) * kern.DT; return ruhig() ? 0.7 : 0.62 + 0.38 * Math.cos(t * 15); };

  function maleWelt(S, f) {
    const p = gleiten(S, f), dx = -p * view.cssW, jetzt = saalBild(S.saal), W = view.cssW, H = view.cssH, ende = state.endet && !state.demo ? state.zeit - state.endet : -1, L = S.wechsel > 0 ? 1 - weich(p * 5) + weich(p * 5 - 4) : flackern(S);
    // Der nächste Saal wird gemalt, solange beim Glockenschlag alles stillsteht: Da fällt ein Stocken nicht auf.
    if (S.wechsel > 0) saalBild(S.saal + 1);
    const licht = ende >= 0 ? (ende < 0.95 ? 1 : ende < 1.12 ? 0.45 : ende < 1.2 ? 0.8 : 0) : L, w = ende >= 0 && state.opfer ? S.w + kern.dreh(Math.atan2(...opferOrt(state.opfer).reverse()), S.w) * weich(ende / 0.22) : S.w;
    if (p > 0) { const naechst = saalBild(S.saal + 1); g.drawImage(jetzt.dunkel, dx, 0, W, H); g.drawImage(naechst.dunkel, dx + W, 0, W, H); maleTuer(dx + W); if (licht > 0) maleLicht((p < 0.5 ? jetzt : naechst).hell, p < 0.5 ? dx : dx + W, w, licht); }
    else {
      g.drawImage(jetzt.dunkel, 0, 0, W, H); if (licht > 0) { maleLicht(jetzt.hell, 0, w, licht); if (kern.raum(S) === 2) maleSchatten({ w }, jetzt.dunkel, 0); if (S.w2 !== null) maleLicht(jetzt.hell, 0, S.w2, licht * 0.92); }
      // Blitz und Morgen: der ganze Saal auf einmal im Licht
      const hell = Math.max(S.blitz > 0 ? 0.85 * Math.min(1, S.blitz / 24) : 0, S.morgen > 0 ? Math.min(1, (K.MORGEN - S.morgen) / 40) : 0);
      if (hell > 0) { g.globalAlpha = hell; g.drawImage(jetzt.hell, 0, 0, W, H); g.globalAlpha = 1; g.fillStyle = S.blitz > 0 ? `rgba(190,214,255,${0.3 * hell})` : `rgba(255,190,96,${0.24 * hell})`; g.fillRect(0, 0, W, H); }
    }
    // Staub im Strahl
    if (licht > 0 && !p) { g.fillStyle = "#fff4cf"; for (const q of STAUB) { const d = Math.sqrt(q.x * q.x + q.y * q.y); if (d < 1 || Math.abs(kern.dreh(Math.atan2(q.y, q.x), w)) > K.HALB) continue; const [x, y] = zuBild(q.x, q.y); g.globalAlpha = licht * (0.35 + 0.3 * Math.sin(state.zeit * 2 + q.v)); g.beginPath(); g.arc(x, y, q.r * view.s, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    // Die Stunde läuft auf dem Messingrand herum.
    const teil = S.wechsel > 0 ? 1 - p : clamp((S.t + f) / K.SAAL, 0, 1); if (teil > 0.004) { const [x, y] = zuBild(0, 0); g.strokeStyle = "rgba(255,244,196,.8)"; g.lineWidth = Math.max(1.5, 0.1 * view.s); g.beginPath(); g.arc(x + dx, y, 10.05 * view.s, -Math.PI / 2, -Math.PI / 2 + teil * TAU); g.stroke(); }
    // Schlagschatten hinter allem, was im Licht steht
    const liste = S.F.map((q) => ({ q, a: q.pa + (q.a - q.pa) * f, r: lerp(q.pr, q.r, f) }));
    if (!p) for (const { q, a, r } of liste) if (q.hell && q.art !== 7 && !q.sand) { const [x, y] = ortVon(a, r), sx = -Math.sin(a) * 0.5, sy = Math.cos(a) * 0.5, ux = Math.cos(a), uy = Math.sin(a), l = q.art === 6 ? 1.6 : 3.1; g.fillStyle = "rgba(24,10,30,.42)"; g.beginPath(); for (const [px, py] of [[x + sx, y + 1 + sy], [x + sx * 1.8 + ux * l, y + 1 + sy * 1.8 + uy * l], [x - sx * 1.8 + ux * l, y + 1 - sy * 1.8 + uy * l], [x - sx, y + 1 - sy]]) { const [bx, by] = zuBild(px, py); g.lineTo(bx, by); } g.closePath(); g.fill(); }
    // Von hinten nach vorn
    const stehen = liste.map((e) => ({ y: Math.sin(e.a) * e.r, f: () => (e.q.art === 7 ? maleDino(S, e.q, e.a, e.r, dx) : maleFigur(S, e.q, e.a, e.r, dx)) }));
    for (const [nr, vx] of p > 0 ? [[S.saal, dx], [S.saal + 1, dx + W]] : [[S.saal, 0]]) if (nr % K.SAELE === 2) for (let i = 0; i < K.SAEULEN; i += 1) { const a = kern.saeulenWinkel(i), [x, y] = ortVon(a, K.SAEULE_R), hell = !p && (S.blitz > 0 || S.morgen > 0 || (licht > 0.5 && Math.abs(kern.dreh(a, w)) < K.HALB + 0.1)); stehen.push({ y: y + 0.1, f: () => legeSprite(sprite("saeule", 0, 0, hell), x + vx / view.s, y, false) }); }
    if (S.w2 !== null && !p && licht > 0) for (const i of kern.SPIEGEL) { const m = kern.platzWinkel(S.saal, i); if (Math.abs(kern.dreh(S.w, m)) < 0.33) { const [x, y] = ortVon(m, K.START); stehen.push({ y: y - 0.5, f: () => an(x, y, (q) => { q.globalAlpha = 0.75; oval(q, 0, -0.16, 0.84, 1.48, "#fffdf0"); q.globalAlpha = 0.35; oval(q, 0, -0.16, 1.45, 2.1, "#fff2c0"); q.globalAlpha = 1; }) }); } }
    if (ende < 0 || !state.opfer) stehen.push({ y: 0, f: () => maleWaechter(S, w) }); else { stehen.push({ y: 0, f: () => maleWaechter(S, w, ende) }); }
    stehen.sort((a, b) => a.y - b.y); for (const e of stehen) e.f();
    if (ende < 0 || licht > 0) for (const { q, a, r } of liste) if (q !== state.opfer) maleBlicke(S, q, a, r, dx);
    if (ende >= 0) maleEnde(S, ende, licht, liste);
  }
  // Der Schluss: Es tippt ihm jemand auf die Schulter, die Lampe fällt, und im
  // Dunkeln bleiben zwei Augenpaare. Eins davon zwinkert.
  function maleEnde(S, t, licht, liste) {
    const o = state.opfer; if (!o) return; const [ox, oy] = opferOrt(o), links = ox < 0 ? -1 : 1;
    if (licht <= 0) { g.fillStyle = "rgba(14,8,22,.96)"; g.fillRect(-view.cssW, -view.cssH, view.cssW * 3, view.cssH * 3); for (const { q, a, r } of liste) if (q !== o) maleBlicke(S, q, a, r, 0); }
    if (t > 0.5) { const k = Math.min(1, (t - 0.5) / 0.42); an(links * -0.7 - links * k * 0.5, lerp(-0.1, 1.5, k * k), (q) => { q.scale(FIG, FIG); q.rotate(k * 5.2 * -links); eck(q, -0.3, -0.12, 0.6, 0.24, 0.06, "#2b2b36"); eck(q, 0.24, -0.19, 0.2, 0.38, 0.05, "#454553"); if (licht > 0) eck(q, 0.42, -0.17, 0.08, 0.34, 0.03, "#fff6cf"); }); }
    if (licht > 0) return;
    const schaut = t > 1.5 ? 1 : 0, [ax, ay] = zuBild(Math.cos(o.a) * 0.13 * FIG, -1.06 * FIG), zu = t > 1.62 && t < 1.74 ? 0.1 : 1; maleAugen(ax, ay, 0.19 * view.s, "#fffdf6", zu, schaut * links * 1.2, 0);
    if (o.art === 7) { maleBlicke({ ...S, wechsel: 1 }, o, o.a, o.r, 0); return; }
    const name = kern.ART[o.art].name, s = sprite(name, o.id % (FORMEN[name] || 1), TIPPT, true), sp = ox > 0 ? -1 : 1, [bx, by] = zuBild(ox + sp * s.kopf[0], oy + s.kopf[1]), gr = 0.18 * view.s, zwinkert = t > 1.95;
    g.fillStyle = AUGE[name]; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(bx + e * gr * 1.35, by, gr, gr * (zwinkert && e === sp ? 0.14 : 0.86), 0, 0, TAU); g.fill(); if (!(zwinkert && e === sp)) { g.fillStyle = "#1a0f1c"; g.beginPath(); g.arc(bx + e * gr * 1.35 + sp * gr * 0.4, by, gr * 0.42, 0, TAU); g.fill(); g.fillStyle = AUGE[name]; } }
  }
  // Welche Stunde schlägt, und wie der Saal heisst: nur am Anfang und unterwegs
  function maleStunde(S, f) {
    let a = 0, nr = S.saal; if (S.wechsel > 0) { a = clamp((K.WECHSEL - S.wechsel) / 14, 0, 1); nr += 1; } else { const t = (S.t + f) * kern.DT; a = clamp((S.saal ? 0.5 : 1.9) - t, 0, 0.4) / 0.4; }
    if (S.morgen > 0) a = clamp((K.MORGEN - S.morgen) / 14, 0, 1); if (a <= 0 || state.phase === "bereit") return;
    const [x, y] = zuBild(0, -5.4), h = nr % K.SAELE, gr = clamp(view.s * 1.5, 22, 46), oben = S.morgen > 0 ? "7 Uhr" : UHR[h], unten = S.morgen > 0 ? "Die Sonne geht auf  +10" : nr >= K.SAELE && !h ? "Die zweite Nacht".replace("zweite", ["", "zweite", "dritte", "vierte"][Math.min(3, nr / K.SAELE)]) : SAELE[h].name;
    g.globalAlpha = a; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = "rgba(20,12,30,.85)";
    g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = gr * 0.2; g.strokeText(oben, x, y); g.fillStyle = "#ffe9b0"; g.fillText(oben, x, y);
    g.font = `700 ${Math.round(gr * 0.56)}px ${schriftArt()}`; g.lineWidth = gr * 0.14; g.strokeText(unten, x, y + gr * 0.92); g.fillStyle = "#fff"; g.fillText(unten, x, y + gr * 0.92); g.globalAlpha = 1;
  }

  // Was sich nur im Bild tut: Staub, Risse, Schritte im Dunkeln
  const STEIN = { marmor: ["#f3eddf", "#cfc5af", "#a79c84"], ritter: ["#b9c4d6", "#7f8ba1", "#e6edf7"], urmensch: ["#c98d62", "#7a4e2c", "#5a3820"], spiegelbild: ["#d9f3f3", "#6fc3cf", "#ffffff"], gemaelde: ["#e8b954", "#d98aa4", "#3f5aa0"], mumie: ["#e6d8b4", "#d9b46c", "#b7a478"], katze: ["#3b3850", "#1c1a29", "#f0c455"], dino: ["#f3e8cd", "#c4ad80", "#fffaf0"] };
  function weltTakt(dt) {
    const S = lauf(); if (!S || state.stumm) return; bild.seitSaal += dt;
    for (const q of STAUB) { q.x += Math.sin(state.zeit * 0.3 + q.v) * dt * 0.22; q.y -= dt * 0.12; if (q.y < -9.5) q.y = 9.5; }
    if (state.endet && !state.demo) { const t = state.zeit - state.endet; bild.zoom = 1 + 1.2 * weich(t / 0.7); return; }
    let nah = 99, risse = 0; for (const f of S.F) {
      const name = kern.ART[f.art].name; if (!f.hell && !f.sand && !f.wach) nah = Math.min(nah, f.r);
      if (f.hell && !S.wechsel) { risse += 1; if (Math.random() < dt * 16) { const o = f.teile ? ortVon(f.a, f.r) : ortVon(f.a, f.r); teil(o[0] + zufallig(-0.4, 0.4), o[1] + zufallig(-0.9, 0.5), zufallig(-0.5, 0.5), 0.4, 0.5, zufallig(0.05, 0.1), STEIN[name][Math.floor(Math.random() * 3)], { fall: 9, eckig: true }); } }
      // Im Dunkeln hört man sie rücken, sobald sie die Haltung wechseln.
      const n = phase(f); if (!f.hell && !f.wach && !f.sand && bild.schritte.get(f.id) !== n) { if (bild.schritte.has(f.id) && f.r < 6.6) { const laut = clamp(1.05 - f.r / 8, 0.2, 0.9), hoehe = 1.2 - f.r * 0.03; if (f.art === 1) ton("nichtblinzeln.blech", { laut: laut * 0.8, hoehe }, 130); else if (f.art === 7) ton("nichtblinzeln.knochen", { laut: laut * 0.8, hoehe }, 130); else if (f.art !== 6) ton("nichtblinzeln.schritt", { laut, hoehe }, 110); } bild.schritte.set(f.id, n); }
    }
    bild.nah = nah; if (risse && (bild.riss -= dt) < 0) { bild.riss = zufallig(0.09, 0.17); ton("nichtblinzeln.riss", { laut: 0.55 }, 60); }
    if (bild.schritte.size > 60) bild.schritte.clear();
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "punkt" || e.art === "knochen") {
        const name = kern.ART[e.f.art].name, F = STEIN[name], [x, y] = ortVon(e.a, e.r), viel = e.art === "knochen" ? 7 : name === "katze" ? 9 : 15;
        for (const farbe of F) funken(x, y - 0.1, viel / 2, 4.2, farbe, { eckig: true, r: 0.17, fall: 13, wd: zufallig(-9, 9), leben: 0.75 }); funken(x, y + 0.7, 7, 1.7, "rgba(222,212,196,.26)", { r: 0.5, leben: 0.6, bremse: 3 });
        zahl(`+${e.p}`, x, y - 1.6, e.p >= 3 ? "#ffd36b" : "#fff6de", 0.75 + Math.min(e.p, 6) * 0.13); ruck(0.2 + 0.07 * Math.min(e.p, 5)); zittern(8);
        if (name === "ritter") ton("nichtblinzeln.blech", { laut: 1.1, hoehe: 0.8 }, 40); else if (name === "dino") ton("nichtblinzeln.knochen", { hoehe: e.art === "knochen" ? 1 : 0.7 }, 40); else if (name === "mumie") ton("nichtblinzeln.sand", {}, 40); else ton("nichtblinzeln.brocken", { hoehe: name === "katze" ? 1.3 : 0.92 + e.p * 0.04 }, 40);
      }
      if (e.art === "zusammen") { for (let i = 1; i < K.KNOCHEN; i += 1) if (e.f.teile[i].da) { const o = kern.knochen(e.f, i), [x, y] = ortVon(o.a, o.r); for (const farbe of STEIN.dino) funken(x, y, 4, 3, farbe, { eckig: true, r: 0.17, fall: 9, wd: 6, leben: 0.8 }); } ton("nichtblinzeln.knochen", { hoehe: 0.62, laut: 1.2 }, 0); ruck(0.6); }
      if (e.art === "auf") ton("nichtblinzeln.sand", { laut: 0.6, hoehe: 1.3 }, 60);
      if (e.art === "saal") { ton("nichtblinzeln.glocke", {}, 0); ton("nichtblinzeln.glocke", { verzoegerung: 0.62, laut: 0.8 }, 0); }
      if (e.art === "da") { bild.schritte.clear(); bild.seitSaal = 0; }
      if (e.art === "grollen") ton("nichtblinzeln.donner", { laut: 0.45, hoehe: 0.7 }, 0);
      if (e.art === "blitz") { ton("nichtblinzeln.donner", {}, 0); ruck(0.5); }
      if (e.art === "flackern") ton("nichtblinzeln.lampe", {}, 0);
      if (e.art === "an") ton("nichtblinzeln.lampe", { laut: 0.5, hoehe: 1.3 }, 0);
      if (e.art === "morgen") ton("nichtblinzeln.morgen", {}, 0);
      if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.5;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; state.opfer = e.f || null;
    if (e.f) { bild.zx = e.f.art === 7 ? ortVon(e.f.a, e.f.r * 0.5)[0] : opferSeite(e.f) * 1.05; bild.zy = -0.2; }
    allesLos();
    if (state.stumm) return;
    if (e.f) { ruck(0.8); ton("nichtblinzeln.ende", {}, 0); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Die Lampe zeigt vom Wächter zum Finger, sofort. Losgelassen bleibt sie, wo
  // sie ist. Die Maus führt auch ohne Klick, A und D oder die Pfeile drehen.
  const finger = { id: null, x: 0, y: 0, neu: false }, tasten = { links: false, rechts: false, w: null };
  const allesLos = () => { finger.id = null; finger.neu = false; tasten.links = tasten.rechts = false; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y) { finger.id = id; finger.x = x; finger.y = y; finger.neu = true; }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; finger.neu = true; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event)); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && state.phase === "spiel" && !state.endet) { finger.x = ortIm(event)[0]; finger.y = ortIm(event)[1]; finger.neu = true; return; }
    fingerZug(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const TASTE = { ArrowLeft: "links", KeyA: "links", ArrowRight: "rechts", KeyD: "rechts" };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const seite = TASTE[event.code];
    if (seite && (state.phase === "spiel" || state.phase === "bereit")) event.preventDefault();
    if (event.repeat) return;
    if (seite && state.phase === "spiel" && !state.endet) { tasten[seite] = true; return; }
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
  });
  document.addEventListener("keyup", (event) => { const seite = TASTE[event.code]; if (seite) tasten[seite] = false; });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 768, b: 0, c: 0 };
  const TASTEN_TEMPO = 5.4; // rad/s
  function handLesen(H) {
    const d = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0);
    if (d) { finger.neu = false; tasten.w = (tasten.w ?? H.a) + d * TASTEN_TEMPO * kern.DT * K.EIN * K.STUFEN / TAU; H.a = ((Math.round(tasten.w) % K.STUFEN) + K.STUFEN) % K.STUFEN; return; }
    tasten.w = null; if (!finger.neu) return; if (finger.id === null) finger.neu = false;
    // Ganz nah am Wächter hiesse ein Zittern schon eine halbe Drehung.
    const x = finger.x - view.ox, y = finger.y - view.oy; if (x * x + y * y < 64) return;
    H.a = ((Math.round(Math.atan2(y, x) * K.STUFEN / TAU) % K.STUFEN) + K.STUFEN) % K.STUFEN;
  }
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
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst im zweiten Saal.
  const DEMO_SAATEN = [4, 7, 11], DEMO_S = 40, demoDa = (S) => S.saal >= 1 && !S.wechsel && S.t > 200;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0, H: { a: 768, b: 0, c: 0 } };
    for (let n = 0; n < 6000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang() { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; bild.zoom = 1; bild.nah = 99; bild.schritte.clear(); }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    teileTakt(dt); weltTakt(dt); if (!state.demo) kulissenTakt();
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, opfer: null, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = 768; hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt nbl-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Führ die Lampe: Im Licht zerbröckeln Statuen, im Dunkeln kommen sie näher. Nah zählt mehr.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", marmor: "Eine Statue war schneller", ritter: "Ein Ritter war schneller", urmensch: "Der Urmensch war schneller", spiegelbild: "Vom eigenen Spiegelbild erwischt", gemaelde: "Aus dem Rahmen gestiegen und zugepackt", mumie: "Eine Mumie war schneller", katze: "Die Katze war schneller", dino: "Das Skelett war schneller" };
  // Wie die Zahl zustande kam: wie nah man sie herankommen liess
  const rechnungVon = (S) => { const l = [["am Rand", 0], ["auf dem Teppich", 1], ["zum Greifen nah", 2]].map(([was, i]) => ({ was, mal: S.bilanz[i][0] ? `${S.bilanz[i][0]}×` : "", punkte: S.bilanz[i][1] })); if (S.bilanz[3][1]) l.push({ was: "Sonnenaufgang", mal: "", punkte: S.bilanz[3][1] }); const da = l.filter((z) => z.punkte); return da.length > 1 ? da : null; };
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
      rechnung: rechnungVon(S),
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Nicht blinzeln", area: "geschwindigkeit", accent: "#D9B45A", accentDark: "#1c2440", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "dontBlink", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "dontBlink", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 12) { const S = kern.neuerLauf(state.S.W), l = [], H = { a: 768, b: 0, c: 0 }; for (let i = 0; i < 900 && l.length < n && !S.aus; i += 1) { kern.schritt(S, H); for (const e of S.ereignis) if (e.art === "wach") l.push(`${S.tick}:${kern.ART[e.f.art].name}@${Math.round(e.f.a * 100)}`); S.ereignis.length = 0; } return l.join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappNichtBlinzeln = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, SICHT, bild, tasten, hand, sprite, saalBild, haltung,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
