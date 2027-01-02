/*
 * amor.js – Amor
 * ---------------------------------------------------------------------------
 * Abend im Stadtpark. Der steinerne Amor auf dem Brunnen wird lebendig, und
 * jeder Pfeil muss zwei Herzen treffen: Er geht schnurgerade durch den Ersten
 * hindurch und bleibt im Zweiten stecken. Tragen beide dieselbe Farbe, sind sie
 * ein Paar – je weiter sie auseinander waren, desto mehr Punkte (1 bis 30), mal
 * Serie (bis × 5, solange kein Pfeil danebengeht). Passen sie nicht zusammen,
 * gibt es eine Ohrfeige, und ein Herz bricht. Auch wer zu lange allein bleibt,
 * geht irgendwann mit gebrochenem Herzen heim. Drei gebrochene Herzen, und der
 * Abend ist gelaufen; ein Paar quer durch den ganzen Park macht eines wieder ganz.
 *
 * Unterwegs: mehr Leute, mehr Farben (zwei bis fünf), jemand, der es eilig hat,
 * ein Hund, der seine Leine anführt, die Kapelle als wandernde Mauer, Regen,
 * in dem alle schneller gehen, Nacht und Schnee.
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
    const TU = { START: 0, PFEIL: 1, SCHLUSS: 7 };
    /*
     * Amor steht im Nullpunkt, y geht in den Park hinein, x zur Seite. Wo jemand
     * «ist», da ist seine Brust: Auf ihrer Höhe fliegt der Pfeil, und dort hat
     * jeder einen Kreis von R, in dem er getroffen wird.
     */
    const K = {
      TAKT_MS, B: 4.35, Y0: 2.5, Y1: 13.1, R: 0.62,
      DRINX: 4.75, DRINY: 13.7,         // so weit drin, und der Pfeil trifft
      SCHRITT: 1.05, WEIT: 10,          // so viele Schritte rennen sie aufeinander zu, höchstens zehn
      PUNKTE: [0, 1, 2, 3, 5, 7, 10, 14, 18, 24, 30],
      HEILT: 7,                         // ab so vielen Schritten macht ein Paar ein gebrochenes Herz wieder ganz
      SERIE: 5, HERZEN: 3,
      WMAX: 1.3, FEIN: 20000,           // wohin Amor zielen kann (rad), in so vielen Stufen
      NACH: 8,                          // Schritte, bis der nächste Pfeil auf der Sehne liegt
      ANDRANG: 3,                       // wer Erfolg hat, lockt mehr Leute an: je vier Paare jemand, höchstens so viele
      ABSTAND: 1.65, SCHEU: 3.4,                       // so weit gehen sich zwei derselben Farbe aus dem Weg
      VERZ: 210,                        // so lange schmachtet, wer allein getroffen wurde
      BAND: 5, BANDWEIT: 1.75, BANDR: 0.5,
    };
    const LAGE = { KOMMT: 0, GEHT: 1, TRAURIG: 2, VERZUECKT: 3, LAEUFT: 4 };
    // Wie es schwerer wird: [Sekunde, Wert], dazwischen gerade
    const KURVE = {
      leute: [[0, 2], [2.5, 5], [7, 7], [20, 7.4], [40, 8.2], [60, 9], [80, 10], [100, 11], [130, 12], [180, 13]],
      rast: [[0, 2.6], [30, 2], [80, 1.3], [150, 0.7]],
      tempo: [[0, 0.8], [20, 0.95], [60, 1.3], [110, 1.75], [170, 2.3], [240, 3]],
      geduld: [[0, 25], [30, 21], [60, 17], [100, 13], [150, 9.5], [210, 6.5]],
      zoegert: [[0, 0.25], [40, 0.45], [120, 0.8]],
      abstand: [[0, 6.5], [40, 5], [90, 2.8], [160, 1.4], [220, 0.6]],   // nie alle auf einmal: so viel Zeit liegt zwischen zwei Traurigen
      trauer: [[0, 7], [60, 5.5], [120, 4.5], [200, 4]],
    };
    const FARBEN = [0, 0, 18, 46, 92];                    // ab wann (s) die zweite, dritte … Farbe dabei ist
    const WETTER = [[0, "abend"], [34, "daemmerung"], [82, "regen"], [108, "nacht"], [150, "schnee"]];
    const DAZU = { lauf: 30, hund: 58, band: 70 };        // ab wann jemand rennt, am Hund hängt, die Kapelle kommt
    const wert = (l, t) => { let i = 0; while (i + 1 < l.length && t >= l[i + 1][0]) i += 1; if (i + 1 >= l.length) return l[i][1]; const a = l[i], b = l[i + 1]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); };
    const wetterBei = (t) => { let w = WETTER[0][1]; for (const q of WETTER) if (t >= q[0]) w = q[1]; return w; };
    const winkelAus = (p) => (clamp(p, 0, K.FEIN) / K.FEIN * 2 - 1) * K.WMAX;
    const pAus = (w) => Math.round((clamp(w, -K.WMAX, K.WMAX) / K.WMAX + 1) / 2 * K.FEIN);
    // Der Winkel von Amor aus: 0 geradeaus in den Park, nach rechts positiv
    const wo = (q) => winkel(q.x, q.y);

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [], letzte: null,
        leute: [], nr: 0, herzen: K.HERZEN, serie: 0, wieder: 0, farben: 2, wetter: "abend",
        paare: 0, schritte: 0, grund1: 0, geheilt: 0, weitestes: 0, pfeile: 0, naechst: 0, neue: [], band: null, trauerAb: 0, bandAb: DAZU.band * HZ, laufAb: DAZU.lauf * HZ, hundAb: DAZU.hund * HZ, hunde: 0, laeufer: 0, baende: 0,
      };
      // Zwei Rote, die einander gleich auf einer Linie haben: der erste Pfeil.
      const s = S.z() < 0.5 ? -1 : 1, a = person(S, 0, 1.5 * s, 4.7 + S.z() * 0.5), b = person(S, 0, -1.9 * s, 9.6 + S.z() * 0.6);
      Object.assign(a, { lage: LAGE.GEHT, zx: -2.9 * s, zy: 5.2, v: 0.72 }); Object.assign(b, { lage: LAGE.GEHT, zx: 3.1 * s, zy: 9.9, v: 0.66 });
      S.leute.push(a, b); return S;
    }
    function person(S, f, x, y) { S.nr += 1; return { nr: S.nr, f, dame: S.z() < 0.5, art: "geht", x, y, px: x, py: y, zx: x, zy: y, v: 1, lage: LAGE.KOMMT, rast: 0, bis: 0, seit: 0, allein: 0, hx: 0, hy: 0, phx: 0, phy: 0, zug: 0, hw: 0 }; }
    const zeitVon = (S) => S.tick / HZ;
    const frei = (q) => q.lage === LAGE.GEHT || q.lage === LAGE.TRAURIG || q.lage === LAGE.LAEUFT;
    const drin = (q) => q.x > -K.DRINX && q.x < K.DRINX && q.y < K.DRINY && q.y > 0.5;
    const trifft = (q) => frei(q) && drin(q);
    const bandOrt = (B, i) => [B.x - B.d * i * K.BANDWEIT, B.y + 0.35 * sinus((B.x - B.d * i * K.BANDWEIT) * 0.7)];

    // Was der Pfeil in Richtung w trifft: die ersten zwei, die allein sind. Die
    // Kapelle hält ihn auf. bis: so weit fliegt er; was: wen er trifft.
    function linie(S, w) {
      const dx = sinus(w), dy = cosinus(w), l = [];
      for (const q of S.leute) if (trifft(q)) { const t = q.x * dx + q.y * dy, s = q.x * dy - q.y * dx; if (t > 0 && s < K.R && s > -K.R) l.push({ t, q }); }
      let wand = 1e9, wer = -1; if (S.band) for (let i = 0; i < K.BAND; i += 1) { const [x, y] = bandOrt(S.band, i), t = x * dx + y * dy, s = x * dy - y * dx; if (t > 0 && s < K.BANDR && s > -K.BANDR && t < wand) { wand = t; wer = i; } }
      l.sort((a, b) => a.t - b.t || a.q.nr - b.q.nr); const was = l.filter((e) => e.t < wand).slice(0, 2);
      return { was: was.map((e) => e.q), bis: was.length === 2 ? was[1].t : wand < 1e9 ? wand : 0, band: was.length < 2 ? wer : -1 };
    }
    const schritteVon = (a, b) => clamp(Math.round(laenge(a.x - b.x, a.y - b.y) / K.SCHRITT), 1, K.WEIT);

    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }
    function bricht(S, grund, letzte) { S.herzen -= 1; S.letzte = letzte; S.ereignis.push({ art: "herz", herzen: S.herzen, grund }); if (S.herzen <= 0) ende(S, grund); }
    const weg = (S, q) => { const i = S.leute.indexOf(q); if (i >= 0) S.leute.splice(i, 1); };

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art !== TU.PFEIL || !(p >= 0 && p <= K.FEIN) || S.tick < S.wieder) return false;
      const w = winkelAus(p), L = linie(S, w), [a, b] = L.was; S.wieder = S.tick + K.NACH; S.pfeile += 1;
      const e = { art: "daneben", w, bis: L.bis, band: L.band, a, b }; S.ereignis.push(e);
      if (!a) { e.art = L.band >= 0 ? "blech" : "daneben"; S.serie = 0; return true; }
      // Nur einer: Er verliebt sich in die Luft und fällt eine Weile aus.
      if (!b) { e.art = "einzel"; S.serie = 0; if (a.lage === LAGE.LAEUFT) return true; a.lage = LAGE.VERZUECKT; a.bis = S.tick + K.VERZ; a.seit = S.tick; return true; }
      weg(S, a); weg(S, b); S.naechst = Math.min(S.naechst, S.tick + 20);
      if (a.f === b.f) {
        S.serie = Math.min(K.SERIE, S.serie + 1); const d = schritteVon(a, b), n = K.PUNKTE[d] * S.serie;
        Object.assign(e, { art: "paar", d, wert: K.PUNKTE[d], mal: S.serie, punkte: n }); S.punkte += n; S.paare += 1; S.schritte += d; S.grund1 += K.PUNKTE[d]; if (d > S.weitestes) S.weitestes = d;
        if (d >= K.HEILT && S.herzen < K.HERZEN) { S.herzen += 1; S.geheilt += 1; e.heilt = S.herzen; }
      } else { e.art = "falsch"; S.serie = 0; bricht(S, "falsch", { a: { f: a.f, dame: a.dame, x: a.x, y: a.y }, b: { f: b.f, dame: b.dame, x: b.x, y: b.y } }); }
      return true;
    }

    // Wohin als Nächstes: irgendwohin – oder dorthin, wo jemand derselben Farbe
    // auf derselben Linie steht, nur viel näher oder viel weiter weg.
    function neuesZiel(S, q, zu = null) {
      const o = zu || (S.z() < 0.8 ? waehle(S, S.leute.filter((e) => e !== q && e.f === q.f && e.lage !== LAGE.LAEUFT)) : null);
      for (let n = 0; n < 9; n += 1) {
        const u = S.z(), k = S.z(), y = u < 0.46 ? lerp(K.Y0, K.Y0 + 3, k) : u < 0.92 ? lerp(K.Y1 - 3.8, K.Y1, k) : lerp(K.Y0, K.Y1, k), b = breite(y); let x = (S.z() * 2 - 1) * b;
        if (o) { if (Math.abs(y - o.y) < 4.5) continue; x = o.x / Math.max(1, o.y) * y + (S.z() - 0.5) * 0.5; if (x < -b || x > b) continue; }
        if (!zu && laenge(x - q.x, y - q.y) < 2.6) continue; q.zx = x; q.zy = y; return;
      }
      q.zy = clamp(K.Y0 + K.Y1 - q.y, K.Y0, K.Y1); q.zx = clamp(-q.x * 0.8, -breite(q.zy), breite(q.zy));
    }
    // So weit zur Seite: Ganz vorn geht niemand weit aussen, hinter ihm wäre nichts mehr.
    const breite = (y) => Math.min(K.B, 1.1 + y * 0.66);
    const waehle = (S, l) => (l.length ? l[Math.floor(S.z() * l.length)] : null);

    // Jemand Neues kommt von der Seite herein. Hinten liegt der See.
    function kommt(S, f, art = "geht", zu = null) {
      const t = zeitVon(S), s = S.z() < 0.5 ? -1 : 1, q = person(S, f, 5.6 * s, lerp(3.6, 12.8, S.z()));
      q.art = art; q.v = wert(KURVE.tempo, t) * (0.82 + 0.36 * S.z());
      if (art === "lauf") { q.lage = LAGE.LAEUFT; q.v = Math.min(5.2, 2.5 + 0.28 * S.laeufer); q.zx = -6.2 * s; q.zy = clamp(q.y + (S.z() - 0.5) * 5, 3.2, 12.6); S.laeufer += 1; }
      else neuesZiel(S, q, zu);
      if (art === "hund") { q.hx = q.phx = q.x - s * 0.6; q.hy = q.phy = q.y; S.hunde += 1; }
      S.leute.push(q); S.ereignis.push({ art: "kommt", was: art, q }); return q;
    }
    // Welche Farbe fehlt: Wer allein mit seiner Farbe ist, bekommt jemanden.
    function neueFarbe(S) {
      if (S.neue.length) return S.neue.shift(); const n = [0, 0, 0, 0, 0]; for (const q of S.leute) if (q.lage !== LAGE.LAEUFT) n[q.f] += 1;
      const einzel = [], da = []; for (let f = 0; f < S.farben; f += 1) { if (n[f] === 1) einzel.push(f); da.push(f); if (n[f] === 0) da.push(f); }
      return einzel.length && S.z() < 0.72 ? waehle(S, einzel) : waehle(S, da);
    }

    // Stehen zwei derselben Farbe auf einer Linie, werfen sie sich einen Blick zu
    // und trödeln: So bleibt die Linie einen Augenblick länger offen.
    function blickt(S, q) { for (const o of S.leute) if (o !== q && o.f === q.f && o.lage === LAGE.GEHT && o.art === "geht") { const s = q.x * o.y - q.y * o.x, d = laenge(q.x, q.y) + laenge(o.x, o.y); if (s < 0.28 * d && s > -0.28 * d) return true; } return false; }
    function geh(S, q, v) {
      const dx = q.zx - q.x, dy = q.zy - q.y, d = laenge(dx, dy), s = v * DT; if (d <= s) { q.x = q.zx; q.y = q.zy; return true; }
      q.x += dx / d * s; q.y += dy / d * s; return false;
    }
    // Am Hund: Er will dorthin, dann dahin, und wer die Leine hält, muss mit.
    function anDerLeine(S, q, v) {
      q.phx = q.hx; q.phy = q.hy; if (S.tick >= q.zug) { q.zug = S.tick + Math.round((0.9 + 1.1 * S.z()) * HZ); const x = clamp(q.x + (S.z() * 2 - 1) * 4.5, -K.B, K.B), y = clamp(q.y + (S.z() * 2 - 1) * 4, K.Y0, K.Y1); q.zx = x; q.zy = y; q.hw = S.tick + 14; S.ereignis.push({ art: "zerrt", q }); }
      if (S.tick >= q.hw) { const dx = q.zx - q.hx, dy = q.zy - q.hy, d = laenge(dx, dy), s = Math.min(d, 4.6 * DT); if (d > 0.05) { q.hx += dx / d * s; q.hy += dy / d * s; } }
      const lx = q.hx - q.x, ly = q.hy - q.y, l = laenge(lx, ly); if (l > 1.15) { const s = Math.min((l - 1.15) * 0.25, (v * 1.1 + 1.3) * DT); q.x += lx / l * s; q.y += ly / l * s; } if (l > 1.9) { q.hx = q.x + lx / l * 1.9; q.hy = q.y + ly / l * 1.9; }
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; const t = zeitVon(S), w = wetterBei(t); if (w !== S.wetter) { S.wetter = w; S.ereignis.push({ art: "wetter", was: w }); }
      while (S.farben < 5 && t >= FARBEN[S.farben]) { S.neue.push(S.farben, S.farben); S.farben += 1; }
      const eile = w === "regen" ? 1.25 : 1;
      // Die Kapelle zieht quer durch den Park.
      if (S.band) { const B = S.band; B.px = B.x; B.x += B.d * B.v * DT; if (B.x * B.d > 6.4 + K.BAND * K.BANDWEIT) { S.band = null; S.bandAb = S.tick + Math.round((26 + 10 * S.z()) * HZ); } }
      else if (S.tick >= S.bandAb) { const d = S.z() < 0.5 ? -1 : 1; S.band = { d, x: -6.3 * d, px: -6.3 * d, y: 6.2 + 2.4 * S.z(), v: 1.15 + 0.12 * S.baende }; S.baende += 1; S.ereignis.push({ art: "band" }); }
      for (let i = S.leute.length - 1; i >= 0; i -= 1) {
        const q = S.leute[i]; q.px = q.x; q.py = q.y;
        if (q.lage === LAGE.LAEUFT) { if (geh(S, q, q.v)) S.leute.splice(i, 1); continue; }
        if (q.lage === LAGE.KOMMT) { geh(S, q, Math.max(1.7, q.v * 1.5)); q.phx = q.hx; q.phy = q.hy; if (q.art === "hund") { const s = q.x > 0 ? 1 : -1; q.hx = q.x - s * 0.9; q.hy = q.y + 0.2; } if (q.x > -4.5 && q.x < 4.5 && q.y < 13.4) q.lage = LAGE.GEHT; continue; }
        if (q.lage === LAGE.VERZUECKT) { q.phx = q.hx; q.phy = q.hy; if (S.tick >= q.bis) { q.lage = LAGE.GEHT; neuesZiel(S, q); } continue; }
        if (q.lage === LAGE.TRAURIG) { q.phx = q.hx; q.phy = q.hy; if (S.tick >= q.bis) { weg(S, q); S.ereignis.push({ art: "heim", q }); S.naechst = Math.min(S.naechst, S.tick + 20); bricht(S, "heim", { a: { f: q.f, dame: q.dame, x: q.x, y: q.y } }); if (S.aus) return; } continue; }
        // Wer allein unterwegs ist, hat nicht ewig Geduld.
        q.allein += 1; if (q.allein >= q.geduld && S.tick >= S.trauerAb) { traurig(S, q, t); S.trauerAb = S.tick + Math.round(wert(KURVE.abstand, t) * HZ); continue; } if (!q.geduld) q.geduld = Math.round(wert(KURVE.geduld, t) * (0.85 + 0.3 * S.z()) * HZ);
        if (q.art === "hund") anDerLeine(S, q, q.v * eile);
        else if (q.rast > 0) { q.rast -= 1; if (!q.rast) neuesZiel(S, q); } else if (geh(S, q, q.v * eile * (blickt(S, q) ? wert(KURVE.zoegert, t) : 1))) q.rast = Math.round(wert(KURVE.rast, t) * (0.5 + S.z()) * HZ);
      }
      abstand(S);
      // Nachschub
      let n = 0; for (const q of S.leute) if (q.lage !== LAGE.LAEUFT) n += 1;
      if ((n < Math.floor(wert(KURVE.leute, t) + Math.min(K.ANDRANG, S.paare / 4)) || S.neue.length) && S.tick >= S.naechst) { S.naechst = S.tick + 26; const hund = S.tick >= S.hundAb; if (hund) S.hundAb = S.tick + Math.round(Math.max(9, 24 - t / 10) * HZ); kommt(S, neueFarbe(S), hund ? "hund" : "geht"); }
      if (S.tick >= S.laufAb) { S.laufAb = S.tick + Math.round((7 + 7 * S.z()) * HZ); const o = waehle(S, S.leute.filter((q) => q.lage === LAGE.GEHT)); kommt(S, o ? o.f : 0, "lauf"); }
    }
    // Zu lange allein: Er bleibt stehen und lässt den Kopf hängen. Wer seine Farbe trägt, kommt auf seine Linie.
    function traurig(S, q, t) {
      q.lage = LAGE.TRAURIG; q.seit = S.tick; q.bis = S.tick + Math.round(wert(KURVE.trauer, t) * HZ); S.ereignis.push({ art: "traurig", q });
      let o = null, nah = 1e9; for (const e of S.leute) if (e !== q && e.f === q.f && (e.lage === LAGE.GEHT || e.lage === LAGE.KOMMT) && e.art === "geht") { const d = laenge(e.x - q.x, e.y - q.y); if (d < nah) { nah = d; o = e; } }
      if (o) { neuesZiel(S, o, q); o.rast = 0; o.allein = Math.min(o.allein, Math.max(0, (o.geduld || 1e9) - Math.round(5 * HZ))); } else { const e = kommt(S, q.f, "geht", q); e.v = Math.max(e.v, 1.5); }
    }
    // Niemand steht im andern drin, und wer dieselbe Farbe trägt, geht einander
    // schüchtern aus dem Weg: Nebeneinander stehen sie selten.
    function abstand(S) {
      const L = S.leute; for (let i = 0; i < L.length; i += 1) for (let j = i + 1; j < L.length; j += 1) {
        const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, d = laenge(dx, dy); const nah = a.f === b.f ? K.SCHEU : K.ABSTAND; if (d >= nah || d < 0.001) continue; const k = (d < K.ABSTAND ? Math.min(0.034, (K.ABSTAND - d) * 0.05 + 0.01) : Math.min(0.02, (nah - d) * 0.012)) / d, fa = a.lage === LAGE.GEHT ? 1 : 0, fb = b.lage === LAGE.GEHT ? 1 : 0;
        a.x -= dx * k * fa; a.y -= dy * k * fa; b.x += dx * k * fb; b.y += dy * k * fb;
      }
      for (const q of L) if (q.lage === LAGE.GEHT) { q.x = clamp(q.x, -4.5, 4.5); q.y = clamp(q.y, K.Y0 - 0.1, K.Y1 + 0.2); if (S.band) for (let i = 0; i < K.BAND; i += 1) { const [x, y] = bandOrt(S.band, i), dy = q.y - y, d = laenge(q.x - x, dy); if (d < 1.15) q.y += (dy > 0 ? 1 : -1) * (1.15 - d) * 0.14; } }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => { let a = 0, b = 0, c = 0; for (const q of S.leute) { a += Math.round(q.x * 1e5); b += Math.round(q.y * 1e5) * (q.f + 1); c += (q.lage + 1) * q.nr + q.allein; } return [S.tick, S.punkte, S.herzen, S.serie, S.paare, S.leute.length, a, b, c, S.band ? Math.round(S.band.x * 1e5) : 0]; };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug: Schritte von «gesehen»
    // bis «geschossen» · fehler: wie weit er danebenzielt (rad) · blick: wie oft
    // er jemanden dazwischen bemerkt · weit: so viele Sekunden denkt er voraus ·
    // umsicht: so lange braucht er, bis er die nächste Linie gefunden hat
    const GUETE = {
      neuling: { verzug: 33, fehler: 0.04, blick: 0.9, weit: 0, suche: 50, gier: 0.3 }, geuebt: { verzug: 21, fehler: 0.019, blick: 0.975, weit: 0.8, suche: 26, gier: 0.7 },
      koenner: { verzug: 15, fehler: 0.015, blick: 0.99, weit: 1.2, suche: 12, gier: 1 }, perfekt: { verzug: 6, fehler: 0.003, blick: 1, weit: 2, suche: 4, gier: 1 },
      zeigt: { verzug: 26, fehler: 0.004, blick: 1, weit: 1.6, suche: 34, gier: 0.8 },   // für die Vorführung: ruhig und sicher
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, plan: null, w: 0, such: 0 }; }
    // Wo zwei in h Schritten sind, und ob dann eine freie Linie durch beide geht: [Mitte, Breite] oder null
    function fenster(S, P, a, b, h, blick) {
      const ort = (q) => [q.x + (q.x - q.px) * h, q.y + (q.y - q.py) * h], A = ort(a), B = ort(b), da = laenge(A[0], A[1]), db = laenge(B[0], B[1]), wa = winkel(A[0], A[1]), wb = winkel(B[0], B[1]), ra = K.R * 0.92 / da, rb = K.R * 0.92 / db;
      let u = Math.max(wa - ra, wb - rb), o = Math.min(wa + ra, wb + rb); if (o - u < 0.004) return null; const fern = Math.max(da, db);
      const im = (x, y, r) => { const d = laenge(x, y); if (d >= fern) return; const w = winkel(x, y), k = r * 1.06 / d; if (w + k <= u || w - k >= o) return; if (w > (u + o) / 2) o = Math.min(o, w - k); else u = Math.max(u, w + k); };
      for (const q of S.leute) { if (q === a || q === b || !frei(q)) continue; if (blick < 1 && P.z() > blick) continue; const C = ort(q); im(C[0], C[1], K.R); }
      if (S.band) for (let i = 0; i < K.BAND; i += 1) { const [x, y] = bandOrt(S.band, i); im(x + (S.band.x - S.band.px) * h, y, K.BANDR); }
      return o - u < 0.008 ? null : [(u + o) / 2, o - u, laenge(A[0] - B[0], A[1] - B[1])];
    }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (P.plan) {
        const { a, b } = P.plan; if (!trifft(a) || !trifft(b) || !S.leute.includes(a) || !S.leute.includes(b) || S.tick > P.plan.bis) { P.plan = null; P.such = S.tick + P.suche; return []; }
        const F = fenster(S, P, a, b, 0, 1); if (F) P.w = F[0]; if (S.tick < P.plan.ab) return [];
        if (!F && P.z() < P.blick) return []; if (!F) P.w = (wo(a) + wo(b)) / 2; P.plan = null; P.such = S.tick + P.suche; const e = (P.z() + P.z() - 1) * P.fehler; return [{ art: TU.PFEIL, p: pAus(P.w + e) }];
      }
      if (S.tick < P.such || S.tick % 3) return []; let gut = null, bestens = 0; const L = S.leute;
      for (let i = 0; i < L.length; i += 1) for (let j = i + 1; j < L.length; j += 1) {
        const a = L[i], b = L[j]; if (a.f !== b.f || !trifft(a) || !trifft(b)) continue;
        for (let h = 0; h <= P.weit + 0.01; h += 0.3) {
          const F = fenster(S, P, a, b, P.verzug + h * HZ, P.blick); if (!F) continue; const d = clamp(Math.round(F[2] / K.SCHRITT), 1, K.WEIT), not = Math.max(...[a, b].map((q) => (q.lage === LAGE.TRAURIG ? 9 + 9 * (1 - (q.bis - S.tick) / 400) : 0)));
          const v = (1 + (K.PUNKTE[d] - 1) * P.gier + not + (d >= K.HEILT && S.herzen < K.HERZEN ? 30 * P.gier : 0)) * Math.min(1, F[1] / (P.fehler * 1.6 + 0.01)) / (0.5 + h + P.verzug / HZ); if (v > bestens) { bestens = v; gut = { a, b, ab: S.tick + P.verzug + Math.round(h * HZ), bis: S.tick + P.verzug + Math.round(h * HZ) + 40 }; }
        }
      }
      if (gut) P.plan = gut; return [];
    }

    return { K, DT, HZ, TU, LAGE, GUETE, KURVE, FARBEN, WETTER, DAZU, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, wert, wetterBei, winkelAus, pAus, wo, neueWelt, neuerLauf, person, kommt, neuesZiel, trifft, frei, drin, bandOrt, linie, schritteVon, tu, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("amo-stage");
  if (document.body.dataset.page !== "amor" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("cupidArrow");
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
    ? cloudApi.register({ key: "lernapp.amor", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    halt: 0, ruck: 0, neuling: false,
    ziel: { w: 0, an: false, spann: 0 },   // wohin Amor zeigt (rad), ob er zielt, wie weit die Sehne gespannt ist
    dreh: 0, gleich: null, sehne: 0, nachlad: 1, schlag: 0, stein: 0, herzBild: 3, blech: null, dauerSchluss: 2,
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
  // Die Kulisse: Grillen, sobald es dämmert, der Regen – und die Kapelle. Die hört man
  // schon, bevor sie um die Ecke biegt, und sie spielt im Schritt ihrer Musikanten.
  const KULISSEN = ["amor.abend", "amor.regen"]; let laut = [0, 0], gesetzt = [0, 0], halb = -1, marsch = 0;
  function kulissenAn() { kulissenAus(); laut = [0, 0]; gesetzt = [0, 0]; marsch = 0; kulissen = KULISSEN.map((n) => klang()?.kulisse?.(n, { laut: 0 }) || null); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S) {
    if (!kulissen.length || !S) return; const w = S.wetter, B = S.band, bald = clamp(1 - (S.bandAb - S.tick) / 420, 0, 1);
    [S.aus ? 0 : w === "daemmerung" ? 0.1 : w === "nacht" ? 0.16 : 0, S.aus ? 0 : w === "regen" ? 0.42 : 0].forEach((z, i) => { const k = kulissen[i]; if (!k) return; laut[i] += (z - laut[i]) * 0.04; if (Math.abs(laut[i] - gesetzt[i]) > 0.01) { gesetzt[i] = laut[i]; k.laut?.(laut[i]); } });
    const ziel = S.aus ? 0 : B ? clamp(1.3 - Math.abs(B.x - B.d * 3.5) / 9, 0.1, 1) : bald * 0.16; marsch += (ziel - marsch) * 0.03;
    const n = Math.floor(state.zeit * 12.4 / Math.PI); if (n !== halb) { halb = n; if (marsch > 0.02) ton("amor.kapelle", { n: n % 32, laut: marsch * 0.75 }, 0); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo Amor steht. Hochkant
  // geht der Park nach oben, quer nach rechts – derselbe Park, derselbe Pfeil.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "amo-platz"); feld = shell.el("div", "amo-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "amo-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH * 1.08;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt der Welt: überall gleich viel vom Spiel, egal wie das Gerät steht.
  const VORN = 2.15, TIEF = 14.15, HALB = 5.02, HOCH = 1, FUSS = 0.95;
  function planen() {
    const W = view.cssW, H = view.cssH, o = view.oben; view.fuss = 0;
    if (view.quer) { const h = H - o * 0.9; view.s = Math.min(h / (2 * 4.5 + HOCH + FUSS), W / (VORN + TIEF + 0.3)); const rest = W - (VORN + TIEF) * view.s; view.ox = VORN * view.s + rest * 0.36; view.oy = o * 0.9 + h / 2 + (HOCH - FUSS) / 2 * view.s; }
    else { const h = H - o; view.s = Math.min(W / (2 * HALB), h / (VORN + TIEF)); const rest = h - (VORN + TIEF) * view.s; view.ox = W / 2; view.oy = H - VORN * view.s - rest * 0.3; }
  }
  const zuBild = (x, y) => (view.quer ? [view.ox + y * view.s, view.oy + x * view.s] : [view.ox + x * view.s, view.oy - y * view.s]);
  const zuWelt = (x, y) => (view.quer ? [(y - view.oy) / view.s, (x - view.ox) / view.s] : [(x - view.ox) / view.s, (view.oy - y) / view.s]);
  // Eine Richtung der Welt als Richtung im Bild
  const zuRicht = (w) => (view.quer ? [Math.cos(w), Math.sin(w)] : [Math.sin(w), -Math.cos(w)]);
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Ein fester Zufall fürs Bild: dasselbe Blatt am selben Ort
  const streu = (i) => { const x = Math.sin(i * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
  const misch = (a, b, k) => { const p = (f, i) => parseInt(f.slice(i, i + 2), 16); return `#${[1, 3, 5].map((i) => Math.round(lerp(p(a, i), p(b, i), k)).toString(16).padStart(2, "0")).join("")}`; };

  // ---------------------------------------------------------------------------
  // Der Park: fünf Tageszeiten, wie Plakate
  // ---------------------------------------------------------------------------
  const ZEITEN = {
    abend: { himmel: ["#e9744b", "#f6a95c", "#fbd58c"], stern: ["#fff0c2", 0.5, "#ffd98a"], stadt: "#a8525a", stadt2: "#c96e59", see: "#dd8a5c", glanz: "#fbd58c", wiese: "#3f6150", wiese2: "#4c7057", wiese3: "#35544a", weg: "#c99a75", weg2: "#dcb58b", rand: "#8f6a5b", baum: ["#1f3b3c", "#2c4f47", "#4a6b4d", "#d98a50"], beet: ["#b65a63", "#d98d6a"], schatten: "rgba(22,28,48,.34)", lang: 1.7, licht: 0, stein: "#cdb39a" },
    daemmerung: { himmel: ["#3c3a6c", "#a3597e", "#f0946b"], stern: ["#ffd9b0", 0.3, "#f0946b"], stadt: "#5a3c68", stadt2: "#7c4c70", see: "#9a5f80", glanz: "#f5a878", wiese: "#2c4a50", wiese2: "#375a5a", wiese3: "#243f49", weg: "#a07f86", weg2: "#b79694", rand: "#6b5566", baum: ["#17293a", "#213c47", "#335558", "#b5666b"], beet: ["#8c4b68", "#b06c78"], schatten: "rgba(14,16,44,.36)", lang: 1.2, licht: 0.75, stein: "#a8989c" },
    regen: { himmel: ["#34445c", "#586b80", "#8a98a1"], stern: null, stadt: "#3f5066", stadt2: "#52647a", see: "#5c7082", glanz: "#9db0ba", wiese: "#2a4649", wiese2: "#335254", wiese3: "#223b42", weg: "#6f7f8a", weg2: "#8796a0", rand: "#4b5a68", baum: ["#172b36", "#213d44", "#315353", "#5b7378"], beet: ["#6d4b62", "#8a6474"], schatten: "rgba(12,20,36,.3)", lang: 0.5, licht: 0.85, stein: "#8d979e" },
    nacht: { himmel: ["#0f1a3c", "#1d2d5a", "#3c4f82"], stern: ["#fdf6dc", 0.34, "#aebde8"], stadt: "#1a2850", stadt2: "#253665", see: "#22356a", glanz: "#d8defa", wiese: "#1d3646", wiese2: "#254452", wiese3: "#172c3d", weg: "#566488", weg2: "#6b799b", rand: "#36436a", baum: ["#0e1b30", "#15293e", "#214050", "#5d73a8"], beet: ["#4e4070", "#6a5688"], schatten: "rgba(6,10,30,.42)", lang: 0.8, licht: 1, stein: "#8790a8" },
    schnee: { himmel: ["#1b2850", "#35477a", "#6e80ac"], stern: null, stadt: "#263661", stadt2: "#364876", see: "#3c5183", glanz: "#c4d0ee", wiese: "#64799f", wiese2: "#7388ad", wiese3: "#566b92", weg: "#8b9dbf", weg2: "#a0b0cd", rand: "#62749c", baum: ["#1a2a48", "#2b4062", "#8fa3c6", "#dfe7f6"], beet: ["#8093b5", "#93a5c4"], schatten: "rgba(20,28,64,.36)", lang: 0.7, licht: 1, stein: "#98a4bd" },
  };
  // Wege, in Einheiten der Welt: einer schlängelt sich zum See, zwei queren.
  const WEGE = [[[0, -1], [-0.3, 2], [-1.9, 4.6], [-0.5, 7.4], [1.9, 9.4], [1.3, 12], [0, 13.6]], [[-9, 7.6], [-5.5, 7], [-2.4, 5.7], [0.8, 6.6], [3.6, 5.2], [6, 4.4], [9, 4.6]], [[-10, 13.1], [-4, 13.35], [0, 13.2], [4, 13.4], [10, 13.1]], [[-9, 10.6], [-5, 10.2], [-2, 11.6], [0.6, 13.2]]];
  const LATERNEN = [[-3.95, 3.3], [4.05, 6.6], [-4.15, 9.1], [3.7, 11.7]];
  let grund = null, grundAlt = null, grundZeit = "", blende = 1;
  // Eine weiche Linie durch Punkte
  function zug(c, l, zu = false) {
    const n = l.length, P = (i) => (zu ? l[(i + n) % n] : l[clamp(i, 0, n - 1)]); c.moveTo(l[0][0], l[0][1]);
    for (let i = 0; i < (zu ? n : n - 1); i += 1) { const [a, b, d, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
  }
  const oval = (c, x, y, a, b, w = 0) => { c.beginPath(); c.ellipse(x, y, a, b, w, 0, TAU); };
  // Eine Baumkrone aus Wolkenbogen: dunkel, mittel, hell, und ein Saum von der Sonne
  function krone(c, x, y, r, F, nr, hoch = 1) {
    const ball = (dx, dy, k, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 7; i += 1) { const w = i / 7 * TAU + streu(nr + i) * 0.5, q = r * k * (0.56 + streu(nr * 3 + i) * 0.14), px = x + dx * r + Math.cos(w) * r * k * 0.52, py = y + dy * r + Math.sin(w) * r * k * 0.48 * hoch; c.moveTo(px + q, py); c.arc(px, py, q, 0, TAU); } c.fill(); };
    ball(0.05, -0.06, 0.99, misch(F.baum[2], F.baum[3], 0.62)); ball(0, 0, 1, F.baum[0]); ball(0.1, -0.12, 0.76, F.baum[1]); ball(0.24, -0.3, 0.42, F.baum[2]);
  }
  // Ein Ruderboot von der Seite, in Einheiten; mit leuten sitzt ein Paar darin. u: Sekunden
  const wasserFarbe = (F, k, auf = "#14122a") => misch(F.see, auf, k);
  function kahn(c, F, leute = false, u = 0) {
    c.globalAlpha = 0.35; c.fillStyle = wasserFarbe(F, 0.6); oval(c, 0, 0.34, 1.05, 0.13); c.fill(); c.globalAlpha = 1;
    if (leute) { const r = Math.sin(u * 1.5) * 0.16, dunkel = wasserFarbe(F, 0.74), hell = misch(F.glanz, F.see, 0.3); c.lineCap = "round"; c.fillStyle = dunkel; c.save(); c.translate(0.3, 0.02); c.rotate(-r * 0.7); c.beginPath(); c.roundRect(-0.15, -0.5, 0.3, 0.56, 0.12); c.fill(); oval(c, 0, -0.62, 0.12, 0.13); c.fill(); oval(c, 0, -0.7, 0.2, 0.045); c.fill(); c.fillRect(-0.11, -0.84, 0.22, 0.14); c.restore(); c.beginPath(); c.roundRect(-0.58, -0.44, 0.26, 0.5, 0.11); c.fill(); oval(c, -0.45, -0.55, 0.11, 0.12); c.fill(); c.fillStyle = hell; c.beginPath(); c.arc(-0.52, -0.82, 0.4, Math.PI, 0); c.quadraticCurveTo(-0.52, -0.9, -0.92, -0.82); c.fill(); linie2(c, dunkel, 0.035, [-0.52, -1.24, -0.46, -0.3]); linie2(c, hell, 0.05, [0.22, -0.22, -0.02 + r * 2.2, 0.36 - Math.max(0, Math.cos(u * 1.5)) * 0.16]); }
    c.fillStyle = wasserFarbe(F, 0.55, F.stadt); c.beginPath(); c.moveTo(-1.02, -0.12); c.quadraticCurveTo(-0.86, 0.34, -0.3, 0.34); c.lineTo(0.5, 0.34); c.quadraticCurveTo(0.92, 0.3, 1.1, -0.16); c.quadraticCurveTo(0.1, 0.1, -1.02, -0.12); c.fill(); linie2(c, misch(F.weg2, F.see, 0.2), 0.055, [-1.02, -0.12, -0.5, -0.02, 0.1, 0.01, 0.6, -0.05, 1.1, -0.16]);
  }
  const linie2 = (c, f, b, l) => { c.strokeStyle = f; c.lineWidth = b; c.beginPath(); c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.stroke(); };
  function schwan(c, F, u) { const w = misch("#fbf6ec", F.see, 0.16), d = misch("#fbf6ec", F.see, 0.42); c.globalAlpha = 0.3; c.fillStyle = w; oval(c, 0.02, 0.16, 0.36, 0.05); c.fill(); c.globalAlpha = 1; c.lineCap = "round"; c.fillStyle = w; c.beginPath(); c.moveTo(-0.42, -0.14); c.quadraticCurveTo(-0.3, 0.13, 0.02, 0.13); c.quadraticCurveTo(0.32, 0.12, 0.3, -0.06); c.quadraticCurveTo(0, -0.26, -0.42, -0.14); c.fill(); c.fillStyle = d; c.beginPath(); c.moveTo(-0.36, -0.13); c.quadraticCurveTo(-0.1, 0.1, 0.16, -0.06); c.quadraticCurveTo(-0.06, -0.2, -0.36, -0.13); c.fill(); const n = Math.sin(u * 0.7) * 0.02; c.strokeStyle = w; c.lineWidth = 0.085; c.beginPath(); c.moveTo(0.24, -0.02); c.bezierCurveTo(0.44, -0.2, 0.16, -0.34, 0.24 + n, -0.5); c.quadraticCurveTo(0.29 + n, -0.58, 0.36 + n, -0.52); c.stroke(); linie2(c, misch("#e9792f", F.see, 0.15), 0.05, [0.39 + n, -0.5, 0.46 + n, -0.46]); }
  // Auf dem See: quer ein Paar im Ruderboot und zwei Schwäne, hochkant weit draussen ein Segel
  function maleSee(c, u) {
    const F = ZEITEN[grundZeit], s = view.s, W = view.cssW, still = ruhig() ? 0 : 1, t = u * still; if (!F) return;
    if (view.quer) { const ufer = zuBild(0, TIEF + 0.35)[0], a = ufer + 1.9 * s, b = W - 1.3 * s; if (b < a - 0.4 * s) return; const k = Math.sin(t * 0.045 + 0.9), x = b > a ? lerp(a, b, 0.5 + 0.5 * k) : (a + b) / 2, r = Math.cos(t * 0.045 + 0.9) >= 0 ? -1 : 1;
      c.save(); c.translate(x, view.oy + 3.4 * s + Math.sin(t * 1.1) * 0.03 * s); c.scale(s * r, s); kahn(c, F, true, t); if (F.licht > 0.5) { c.fillStyle = "#ffdf9a"; oval(c, 1.04, -0.3, 0.09, 0.11); c.fill(); c.globalAlpha = 0.25; oval(c, 1.04, -0.3, 0.26, 0.28); c.fill(); oval(c, 1.04, 0.46, 0.08, 0.16); c.fill(); c.globalAlpha = 1; } c.restore();
      for (const [dx, dy, g2] of [[0, 0, 1], [-0.9, 0.34, 0.9]]) { const sx = lerp(a, Math.max(a, b), 0.5 + 0.42 * Math.sin(t * 0.03 + 3.4)) + dx * s, rs = Math.cos(t * 0.03 + 3.4) >= 0 ? 1 : -1; if (sx < ufer + 1.2 * s) continue; c.save(); c.translate(sx, view.oy - 1.7 * s + dy * s + Math.sin(t * 0.9 + dx) * 0.03 * s); c.scale(s * g2 * rs, s * g2); schwan(c, F, t + dx); c.restore(); }
    } else { const ufer = zuBild(0, TIEF - 0.1)[1], h = clamp(ufer * 0.34, 10, 90), q = clamp(h * 0.55, 7, 26), x = ((t * 1.6 + W * 0.3) % (W + 60)) - 30, y = ufer - h * 0.42; c.fillStyle = misch("#fff3dc", F.see, 0.25); c.beginPath(); c.moveTo(x, y - q); c.quadraticCurveTo(x + q * 0.5, y - q * 0.5, x + q * 0.55, y - q * 0.1); c.lineTo(x, y - q * 0.1); c.fill(); c.beginPath(); c.moveTo(x - q * 0.07, y - q * 0.8); c.lineTo(x - q * 0.07, y - q * 0.1); c.lineTo(x - q * 0.4, y - q * 0.1); c.fill(); c.fillStyle = wasserFarbe(F, 0.6, F.stadt); c.beginPath(); c.moveTo(x - q * 0.5, y - q * 0.05); c.lineTo(x + q * 0.62, y - q * 0.05); c.lineTo(x + q * 0.45, y + q * 0.13); c.lineTo(x - q * 0.36, y + q * 0.13); c.fill(); }
  }
  // In Häppchen (yield), damit mitten im Spiel nichts ruckelt: siehe zeitTakt.
  function* maleGrund(c, name) {
    const F = ZEITEN[name], W = view.cssW, H = view.cssH, s = view.s, quer = view.quer; c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    // Wo der See beginnt, und wo hinter ihm der Himmel
    const ufer = quer ? zuBild(0, TIEF + 0.35)[0] : zuBild(0, TIEF - 0.1)[1], hor = quer ? Math.max(20, view.oy - 5.5 * s) : Math.max(24, ufer - clamp(ufer * 0.34, 10, 90));
    c.fillStyle = F.wiese; c.fillRect(0, 0, W, H);
    // Die Wiese in grossen Schwüngen
    const fleck = (l, f) => { c.fillStyle = f; c.beginPath(); zug(c, l.map(([x, y]) => zuBild(x, y)), true); c.fill(); };
    fleck([[-9, 8], [-4, 8.6], [-0.5, 10.6], [1, 13], [-4, 15], [-9, 14]], F.wiese2); fleck([[9, 6.5], [4, 7], [2.2, 8.6], [4, 11.4], [9, 12.5]], F.wiese2); fleck([[-9, 0], [-5, 2.6], [-2, 4], [-3, 5.6], [-9, 6.6]], F.wiese2); fleck([[9, -2], [4, 0], [1.6, 3], [3, 4.8], [9, 3.6]], F.wiese3); fleck([[-9, -6], [-3, -2.4], [3, -2.6], [9, -6], [0, -9]], F.wiese3); fleck([[0.5, 7.6], [3.2, 6.2], [9, 5.6], [9, 6.8], [4, 7.6], [2, 8.9]], F.wiese3);
    yield; // Himmel, Stadt und See
    const h = c.createLinearGradient(0, 0, 0, hor); h.addColorStop(0, F.himmel[0]); h.addColorStop(0.55, F.himmel[1]); h.addColorStop(1, F.himmel[2]);
    c.fillStyle = h; c.fillRect(0, 0, W, hor + 1); const sx = quer ? W * 0.86 : W * 0.72;
    if (F.stern) { const r = clamp(hor * F.stern[1], 9, 46), sy = name === "nacht" ? hor * 0.42 : hor - r * 0.15; c.save(); c.beginPath(); c.rect(0, 0, W, hor); c.clip(); c.globalAlpha = 0.28; c.fillStyle = F.stern[2]; for (const k of [2.6, 1.8]) { oval(c, sx, sy, r * k, r * k); c.fill(); } c.globalAlpha = 1; c.fillStyle = F.stern[0]; oval(c, sx, sy, r, r); c.fill(); c.restore(); }
    if (name === "nacht") { c.fillStyle = "#e9eeff"; for (let i = 0; i < 60; i += 1) { c.globalAlpha = 0.3 + streu(i) * 0.6; c.fillRect(streu(i * 3) * W, streu(i * 7) * hor * 0.8, 1.3, 1.3); } c.globalAlpha = 1; }
    for (const [f, n, k] of [[F.stadt2, 26, 1], [F.stadt, 19, 0.66]]) { c.fillStyle = f; c.beginPath(); c.moveTo(0, hor + 1); const b = W / n; for (let i = 0; i < n; i += 1) { const hh = clamp(hor * 0.36, 9, 42) * k * (0.35 + streu(i * 5 + n)), x = i * b; c.lineTo(x, hor - hh); if (streu(i * 11 + n) > 0.8) { c.lineTo(x + b * 0.4, hor - hh); c.lineTo(x + b * 0.5, hor - hh * 1.9); c.lineTo(x + b * 0.6, hor - hh); } c.lineTo(x + b, hor - hh); } c.lineTo(W, hor + 1); c.fill(); }
    if (F.licht > 0.5) { c.fillStyle = "#ffd98a"; for (let i = 0; i < 46; i += 1) { c.globalAlpha = 0.5 + streu(i) * 0.5; c.fillRect(streu(i * 13) * W, hor - 2 - streu(i * 17) * clamp(hor * 0.16, 4, 18), 1.6, 2); } c.globalAlpha = 1; }
    c.fillStyle = F.see; c.beginPath();
    if (quer) { c.moveTo(0, hor); c.lineTo(W, hor); c.lineTo(W, H); zug2(c, [[ufer + 0.9 * s, H + 4], [ufer + 0.1 * s, H * 0.72], [ufer + 0.7 * s, H * 0.45], [ufer - 0.1 * s, hor + 1.1 * s], [ufer - 1.6 * s, hor + 0.5 * s], [0, hor + 0.34 * s]]); } else { c.rect(0, hor, W, ufer - hor); }
    c.fill();
    yield; // Glanz auf dem Wasser
    c.fillStyle = F.glanz; for (let i = 0; i < 46; i += 1) { const y = quer ? hor + 3 + Math.pow(streu(i * 3), 1.3) * (H - hor) : hor + 2 + streu(i * 3) * (ufer - hor - 4), nah = quer ? (y - hor) / (H - hor) : 0.2, b = (6 + streu(i * 5) * 26) * (0.5 + nah), x = sx + (streu(i * 7) - 0.5) * (40 + nah * 130); if (quer && x - b < ufer + 1.1 * s) continue; c.globalAlpha = 0.25 + streu(i * 9) * 0.5; c.beginPath(); c.roundRect(x - b / 2, y, b, 1.2 + nah * 2, 1); c.fill(); } c.globalAlpha = 1;
    // Die Uferkante
    c.strokeStyle = F.rand; c.lineWidth = s * 0.16; c.beginPath(); if (quer) zug(c, [[ufer + 0.9 * s, H + 4], [ufer + 0.1 * s, H * 0.72], [ufer + 0.7 * s, H * 0.45], [ufer - 0.1 * s, hor + 1.1 * s], [ufer - 1.6 * s, hor + 0.5 * s], [0, hor + 0.34 * s]]); else { c.moveTo(0, ufer); c.lineTo(W, ufer); } c.stroke();
    yield; // Quer ist viel Wasser zu sehen: ein Steg mit einem vertäuten Kahn, Schilf am Ufer
    if (quer && W - ufer > 1.8 * s) {
      const halm = misch(F.wiese3, F.see, 0.25); c.lineCap = "round"; for (const [x, y, n] of [[ufer + 1.05 * s, H * 0.97, 15], [ufer + 0.22 * s, H * 0.74, 9], [ufer + 0.5 * s, hor + 2.1 * s, 8]]) for (let i = 0; i < n; i += 1) { const a = x + (streu(i * 3 + n) - 0.3) * 1.3 * s, b = y + (streu(i * 5 + n) - 0.5) * 0.7 * s, l = (0.5 + streu(i * 7 + n) * 0.5) * s, k = (streu(i * 9) - 0.4) * 0.3 * s; c.strokeStyle = halm; c.lineWidth = Math.max(1, 0.05 * s); c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a, b - l * 0.6, a + k, b - l); c.stroke(); if (i % 3 === 0) { c.strokeStyle = misch(F.rand, F.stadt, 0.5); c.lineWidth = Math.max(2, 0.11 * s); c.beginPath(); c.moveTo(a + k * 0.7, b - l * 0.86); c.lineTo(a + k * 0.95, b - l * 0.98); c.stroke(); } }
      const y = view.oy + 1.5 * s, x0 = ufer - 0.5 * s, l = Math.min(3.6 * s, W - ufer - 0.5 * s), holz = misch(F.weg, F.stadt, 0.45), tief = misch(F.see, "#14122a", 0.5); c.fillStyle = tief; c.globalAlpha = 0.45; c.fillRect(x0 + 0.3 * s, y + 0.5 * s, l - 0.3 * s, 0.3 * s); c.globalAlpha = 1; c.fillStyle = tief; for (let k = 1; k <= 4; k += 1) c.fillRect(x0 + l * k / 4 - 0.16 * s, y, 0.12 * s, 0.85 * s); c.fillStyle = misch(holz, "#14122a", 0.35); c.fillRect(x0, y + 0.42 * s, l, 0.14 * s); c.fillStyle = holz; c.fillRect(x0, y, l, 0.44 * s); c.strokeStyle = misch(holz, "#14122a", 0.3); c.lineWidth = Math.max(1, 0.035 * s); c.beginPath(); for (let x = x0 + 0.28 * s; x < x0 + l; x += 0.28 * s) { c.moveTo(x, y); c.lineTo(x, y + 0.43 * s); } c.stroke();
      if (l > 2.4 * s) { c.save(); c.translate(x0 + l - 1.1 * s, y + 1.05 * s); c.scale(s, s); kahn(c, F); c.restore(); }
    }
    yield; // Die Wege: dunkler Saum, Kies, heller Streifen
    c.lineCap = "round"; c.lineJoin = "round"; const wege = (f, b, dx = 0, dy = 0) => { c.strokeStyle = f; WEGE.forEach((l, i) => { c.lineWidth = (i === 2 ? 1.05 : i === 3 ? 1.1 : 1.45) * s * b; c.beginPath(); zug(c, l.map(([x, y]) => { const [a, e] = zuBild(x, y); return [a + dx * s, e + dy * s]; })); c.stroke(); }); };
    const platz = (k, f) => { c.fillStyle = f; oval(c, view.ox, view.oy + 1.05 * s, 3.05 * s * k, 1.62 * s * k); c.fill(); };
    wege(F.rand, 1.12, 0, 0.05); platz(1.05, F.rand); wege(F.weg, 1); platz(1, F.weg); wege(F.weg2, 0.5, 0.1, -0.1); platz(0.84, F.weg2); platz(0.7, F.weg);
    if (name === "regen") { c.fillStyle = F.glanz; for (let i = 0; i < 9; i += 1) { const l = WEGE[i % 2], [x, y] = zuBild(...l[1 + (i * 2) % (l.length - 2)]); c.globalAlpha = 0.4; oval(c, x + (streu(i) - 0.5) * s, y + (streu(i * 3) - 0.5) * s * 0.6, s * (0.3 + streu(i * 5) * 0.4), s * (0.1 + streu(i * 5) * 0.12)); c.fill(); } c.globalAlpha = 1; }
    yield; // Ein paar Grasbüschel, Kies und Blumen, leise
    const kies = []; WEGE.forEach((l) => l.forEach((p, i) => { if (i) for (let k = 0; k <= 1; k += 0.2) kies.push([lerp(l[i - 1][0], p[0], k), lerp(l[i - 1][1], p[1], k)]); }));
    for (let i = 0; i < 150; i += 1) { const x = (streu(i * 3 + 1) * 2 - 1) * 6, y = streu(i * 7 + 2) * 15 - 2, [a, b] = zuBild(x, y); if (Math.hypot(a - view.ox, (b - view.oy - s) * 1.8) < 3.5 * s || kies.some((p) => Math.hypot(p[0] - x, p[1] - y) < 1.15)) continue; if (!quer && b < ufer + 4) continue; if (quer && (a > ufer - s || b < hor + s)) continue; c.strokeStyle = i % 2 ? F.wiese2 : F.wiese3; c.lineWidth = Math.max(1, s * 0.045); c.beginPath(); for (const k of [-1, 0, 1]) { c.moveTo(a + k * s * 0.05, b); c.lineTo(a + k * s * 0.11, b - s * (0.16 - Math.abs(k) * 0.05)); } c.stroke(); }
    const beet = (x, y, r, nr) => { const [a, b] = zuBild(x, y); c.fillStyle = F.wiese3; oval(c, a, b, r * s, r * s * 0.6); c.fill(); for (let i = 0; i < 22; i += 1) { const w = streu(nr + i) * TAU, q = Math.sqrt(streu(nr * 3 + i)) * 0.86; c.fillStyle = F.beet[i % 2]; oval(c, a + Math.cos(w) * q * r * s, b + Math.sin(w) * q * r * s * 0.58, s * 0.07, s * 0.06); c.fill(); } };
    beet(3.2, 8.9, 0.62, 5); beet(-3.1, 7.5, 0.55, 9); beet(3.9, 2.0, 0.7, 17);
    yield; // Das Licht der Laternen auf dem Boden
    if (F.licht > 0) for (const [x, y] of LATERNEN) { const [a, b] = zuBild(x, y), v = c.createRadialGradient(0, 0, 0, 0, 0, 2.5 * s); v.addColorStop(0, `rgba(255,214,130,${0.5 * F.licht})`); v.addColorStop(0.45, `rgba(255,196,110,${0.22 * F.licht})`); v.addColorStop(1, "rgba(255,190,110,0)"); c.save(); c.translate(a, b + 0.86 * s); c.scale(1, 0.62); c.fillStyle = v; c.beginPath(); c.arc(0, 0, 2.5 * s, 0, TAU); c.fill(); c.restore(); }
    yield; // Die Bäume am Rand, mit ihren Schatten über der Wiese
    const B = []; for (let i = 0; i < 9; i += 1) for (const q of [-1, 1]) B.push([q * (6.25 + streu(i * 2 + q) * 0.9), -2.6 + i * 1.95 + streu(i * 5 + q) * 0.8, 1.15 + streu(i * 7 + q) * 0.45]);
    for (let i = 0; i < 7; i += 1) B.push([-6 + i * 2 + streu(i * 3) * 0.6, -3.9 - streu(i * 9) * 0.8, 1.3 + streu(i * 4) * 0.4]); for (let i = 0; i < 12; i += 1) for (const q of [-1, 1]) B.push([q * (8.2 + streu(i * 21 + q) * 1.2), -5 + i * 1.8, 1.5 + streu(i * 17 + q) * 0.5], [q * (10.6 + streu(i * 23 + q)), -5 + i * 1.9, 1.7]);
    if (quer) for (let i = 0; i < 8; i += 1) for (let k = 0; k < 3; k += 1) B.push([-6.6 + i * 1.9 + streu(i + k * 9) * 0.8, -5.6 - k * 1.9 - streu(i * 3 + k) * 0.7, 1.45 + streu(i * 6 + k) * 0.4]);
    const baum = B.map(([x, y, r], i) => { const [a, b] = zuBild(x, y); return [a, b, r * s, i]; }).filter(([a, b, r]) => a > -r * 2 && a < W + r * 2 && b > -r && b < H + r * 2 && (quer ? a < ufer + 0.6 * s : b > ufer + 0.1 * s)).filter(([, b, r]) => !(quer && b < view.oy && b + r < hor + s * 0.3)).sort((p, q) => p[1] - q[1]);
    c.save(); c.beginPath(); c.rect(0, quer ? hor + s * 0.5 : ufer, W, H); c.clip(); c.fillStyle = F.schatten; for (const [a, b, r, i] of baum) { c.beginPath(); c.ellipse(a - r * 0.5 * F.lang, b + r * 0.55, r * (0.9 + 0.5 * F.lang), r * 0.62, -0.18, 0, TAU); c.fill(); } c.restore();
    for (const [a, b, r, i] of baum) { krone(c, a, b - r * 0.25, r, F, i * 13 + 3, 0.92); yield; }
    // Ein Hauch Korn, wie auf einem Steindruck
    for (let i = 0; i < W * H / 190; i += 1) { if (i % 300 === 0) { yield; c.globalAlpha = 0.05; } c.fillStyle = i % 2 ? "#ffffff" : "#000000"; c.fillRect(streu(i * 1.7) * W, streu(i * 2.3 + 9) * H, 1.2, 1.2); } c.globalAlpha = 1;
  }
  const zug2 = (c, l) => { const n = l.length, P = (i) => l[clamp(i, 0, n - 1)]; c.lineTo(l[0][0], l[0][1]); for (let i = 0; i < n - 1; i += 1) { const [a, b, d, e] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); } };
  function beginneGrund(name) { const c = leinwand(canvas.width, canvas.height); return { name, c, mehr: maleGrund(c.getContext("2d"), name), fertig: false }; }
  const fertigMalen = (k) => { while (!k.fertig) k.fertig = k.mehr.next().done; return k.c; }, neuerGrund = (name) => fertigMalen(beginneGrund(name));
  function vormalen() { FIGUR.clear(); grund = neuerGrund(grundZeit || "abend"); grundZeit ||= "abend"; grundAlt = null; blende = 1; kommend = null; }
  // Die nächste Tageszeit wird ein paar Sekunden vorher gemalt und dann langsam eingeblendet.
  let kommend = null;
  function zeitTakt(S, dt) {
    if (!S || !grund) return; if (S.wetter !== grundZeit) { grundAlt = grund; grund = kommend && kommend.name === S.wetter ? fertigMalen(kommend) : neuerGrund(S.wetter); kommend = null; grundZeit = S.wetter; blende = 0; }
    if (blende < 1) { blende = Math.min(1, blende + dt / 3.5); if (blende >= 1) grundAlt = null; }
    else if (!kommend && state.phase !== "bereit") { const n = kern.WETTER.find((w) => w[0] * HZ > S.tick); if (n && n[0] * HZ - S.tick < 12 * HZ) kommend = beginneGrund(n[1]); }
    else if (kommend && !kommend.fertig) { const ab = performance.now(); do kommend.fertig = kommend.mehr.next().done; while (!kommend.fertig && performance.now() - ab < 1.5); g.drawImage(kommend.c, 0, 0, 1, 1, -3, -3, 1, 1); }
    const F = ZEITEN[grundZeit]; licht += (F.licht - licht) * Math.min(1, dt * 0.9); lang += (F.lang - lang) * Math.min(1, dt * 0.6);
  }
  let licht = 0, lang = 1.7;

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Jede Farbe hat ihren Hut und ihr Muster: Auch wer Rot und Grün nicht
  // unterscheidet, sieht, wer zusammengehört. Rot: breiter Hut, glatter Stoff.
  // Blau: Melone, Nadelstreifen. Gelb: Kreissäge, Punkte. Grün: Jägerhut mit
  // Feder, Karo. Weiss: Zylinder, dunkle Knöpfe.
  const STOFF = [
    { n: "Rot", f: "#dc3d2c", d: "#a3242a", h: "#f2674a", band: "#3b1626" }, { n: "Blau", f: "#2f74d0", d: "#1d4b98", h: "#6ba6ee", band: "#12264e" }, { n: "Gelb", f: "#f9c62e", d: "#d08d1c", h: "#ffe07c", band: "#7c3b1e" },
    { n: "Grün", f: "#2fb47f", d: "#17795c", h: "#7be0ae", band: "#0f4539" }, { n: "Weiss", f: "#f8f0e0", d: "#c9bcae", h: "#ffffff", band: "#2a2430" },
  ];
  const HAUT = ["#f2c9a4", "#e0a77e", "#b9784f", "#8a5436"], HAAR = ["#3a2420", "#7a4526", "#1f1a22", "#c98a3e"], DUNKEL = "#231c2c";
  const FIGUR = new Map();
  // Vorgemalte Teile, je Farbe, Gestalt und Ansicht: [Breite halb, oben, unten] in Einheiten
  function teilBild(name, m, male) { let b = FIGUR.get(name); if (b) return b; const s = view.s * view.dpr; b = leinwand(Math.ceil(2 * m[0] * s), Math.ceil((m[1] + m[2]) * s)); const c = b.getContext("2d"); c.setTransform(s, 0, 0, s, m[0] * s, m[1] * s); male(c); b.m = [m[0], m[1], b.width / s, b.height / s]; FIGUR.set(name, b); return b; }
  const lege = (c, b) => c.drawImage(b, -b.m[0], -b.m[1], b.m[2], b.m[3]);
  const linieW = (c, f, b, l) => { c.strokeStyle = f; c.lineWidth = b; c.beginPath(); c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.stroke(); };
  function mantelForm(c, dame, sicht) {
    c.beginPath();
    if (dame && sicht !== "seite") { c.moveTo(-0.13, -0.5); c.quadraticCurveTo(-0.36, -0.46, -0.34, -0.3); c.quadraticCurveTo(-0.22, -0.1, -0.21, 0.02); c.quadraticCurveTo(-0.34, 0.3, -0.56, 0.5); c.quadraticCurveTo(0, 0.68, 0.56, 0.5); c.quadraticCurveTo(0.34, 0.3, 0.21, 0.02); c.quadraticCurveTo(0.22, -0.1, 0.34, -0.3); c.quadraticCurveTo(0.36, -0.46, 0.13, -0.5); }
    else if (dame) { c.moveTo(-0.07, -0.5); c.quadraticCurveTo(-0.26, -0.42, -0.24, -0.24); c.quadraticCurveTo(-0.2, -0.08, -0.19, 0.02); c.quadraticCurveTo(-0.36, 0.3, -0.58, 0.47); c.quadraticCurveTo(-0.1, 0.66, 0.4, 0.5); c.quadraticCurveTo(0.24, 0.24, 0.17, 0.02); c.quadraticCurveTo(0.27, -0.2, 0.21, -0.36); c.quadraticCurveTo(0.17, -0.48, 0.1, -0.5); }
    else if (sicht !== "seite") { c.moveTo(-0.12, -0.5); c.quadraticCurveTo(-0.42, -0.48, -0.42, -0.28); c.lineTo(-0.34, 0.06); c.quadraticCurveTo(-0.38, 0.3, -0.45, 0.52); c.quadraticCurveTo(0, 0.62, 0.45, 0.52); c.quadraticCurveTo(0.38, 0.3, 0.34, 0.06); c.lineTo(0.42, -0.28); c.quadraticCurveTo(0.42, -0.48, 0.12, -0.5); }
    else { c.moveTo(-0.08, -0.5); c.quadraticCurveTo(-0.32, -0.44, -0.3, -0.2); c.quadraticCurveTo(-0.28, 0.1, -0.44, 0.5); c.quadraticCurveTo(-0.06, 0.62, 0.36, 0.53); c.quadraticCurveTo(0.28, 0.2, 0.26, 0); c.quadraticCurveTo(0.34, -0.24, 0.24, -0.4); c.quadraticCurveTo(0.18, -0.5, 0.1, -0.5); }
    c.closePath();
  }
  function muster(c, f) {
    const T = STOFF[f]; if (f === 1) { c.strokeStyle = T.h; c.lineWidth = 0.03; c.beginPath(); for (let x = -0.55; x < 0.6; x += 0.135) { c.moveTo(x * 0.55, -0.5); c.lineTo(x, 0.66); } c.stroke(); }
    else if (f === 2) { c.fillStyle = "#fff6d8"; for (let y = -0.4, k = 0; y < 0.66; y += 0.17, k += 1) for (let x = -0.56 + (k % 2) * 0.1; x < 0.6; x += 0.2) { c.beginPath(); c.arc(x, y, 0.045, 0, TAU); c.fill(); } }
    else if (f === 3) { c.strokeStyle = T.d; c.globalAlpha = 0.75; c.lineWidth = 0.05; c.beginPath(); for (let q = -1.3; q < 1.3; q += 0.24) { c.moveTo(q - 0.6, -0.6); c.lineTo(q + 0.6, 0.7); c.moveTo(q + 0.6, -0.6); c.lineTo(q - 0.6, 0.7); } c.stroke(); c.globalAlpha = 1; }
  }
  function rumpf(c, f, dame, sicht) {
    const T = STOFF[f]; mantelForm(c, dame, sicht); c.fillStyle = T.f; c.fill(); c.save(); c.clip(); muster(c, f);
    // Abendlicht von rechts, links der Schatten
    c.fillStyle = T.d; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(-0.7, -0.6); c.lineTo(-0.16, -0.6); c.quadraticCurveTo(-0.05, 0, -0.2, 0.7); c.lineTo(-0.7, 0.7); c.fill(); c.fillStyle = T.h; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(0.3, -0.6); c.quadraticCurveTo(0.12, 0, 0.42, 0.7); c.lineTo(0.7, 0.7); c.lineTo(0.7, -0.6); c.fill(); c.globalAlpha = 1;
    c.fillStyle = T.band; if (dame) c.fillRect(-0.3, -0.02, 0.6, 0.085); c.restore();
    c.lineCap = "round"; if (sicht === "vorn") { // Revers und Knöpfe
      c.fillStyle = f === 4 ? T.band : T.d; c.beginPath(); c.moveTo(-0.14, -0.5); c.lineTo(0, -0.14); c.lineTo(0.14, -0.5); c.lineTo(0.06, -0.5); c.lineTo(-0.06, -0.5); c.fill(); c.fillStyle = f === 4 ? "#f8f0e0" : "#fbf1dc"; c.beginPath(); c.moveTo(-0.08, -0.5); c.lineTo(0, -0.28); c.lineTo(0.08, -0.5); c.fill(); c.fillStyle = T.band; for (const y of [0.14, 0.28]) { c.beginPath(); c.arc(0, y, 0.034, 0, TAU); c.fill(); }
    } else if (sicht === "hinten") linieW(c, T.d, 0.035, [0, 0.1, 0, 0.56]);
  }
  // Der Kopf, Ursprung im Nacken: sicht vorn, seite (schaut nach rechts), hinten
  function kopf(c, f, dame, sicht, nr) {
    const T = STOFF[f], haut = HAUT[nr % 4], haar = HAAR[(nr * 3 + 1) % 4], v = sicht === "vorn", h = sicht === "hinten"; c.lineCap = "round";
    c.fillStyle = haut; c.fillRect(-0.06, -0.12, 0.12, 0.16); if (dame) { c.fillStyle = haar; c.beginPath(); c.ellipse(v || h ? 0 : -0.05, -0.2, 0.235, 0.22, 0, 0, TAU); c.fill(); }
    c.fillStyle = h ? haar : haut; c.beginPath(); c.ellipse(v || h ? 0 : 0.03, -0.215, 0.175, 0.2, 0, 0, TAU); c.fill();
    if (!h && !v) { c.beginPath(); c.moveTo(0.17, -0.27); c.lineTo(0.255, -0.19); c.lineTo(0.17, -0.155); c.fill(); }
    if (!h) { c.fillStyle = haar; if (!dame) { c.beginPath(); if (v) { c.ellipse(-0.17, -0.24, 0.04, 0.1, 0, 0, TAU); c.ellipse(0.17, -0.24, 0.04, 0.1, 0, 0, TAU); } else c.ellipse(-0.11, -0.23, 0.08, 0.14, 0, 0, TAU); c.fill(); }
      else { c.beginPath(); if (v) { c.ellipse(-0.17, -0.2, 0.06, 0.15, 0.1, 0, TAU); c.ellipse(0.17, -0.2, 0.06, 0.15, -0.1, 0, TAU); } else c.ellipse(-0.1, -0.19, 0.11, 0.18, 0, 0, TAU); c.fill(); }
      c.fillStyle = DUNKEL; for (const x of v ? [-0.07, 0.07] : [0.11]) { c.beginPath(); c.ellipse(x, -0.22, 0.022, 0.03, 0, 0, TAU); c.fill(); }
      if (dame) { c.fillStyle = "#b3202e"; c.beginPath(); c.ellipse(v ? 0 : 0.15, -0.1, 0.045, 0.022, 0, 0, TAU); c.fill(); } else if (nr % 3) linieW(c, haar, 0.045, v ? [-0.07, -0.115, 0, -0.14, 0.07, -0.115] : [0.1, -0.125, 0.2, -0.125]); else linieW(c, "#8e4a3c", 0.025, v ? [-0.04, -0.1, 0.04, -0.1] : [0.12, -0.1, 0.18, -0.1]); }
    const y = -0.33, band = (x, yy, b, hh) => { c.fillStyle = T.band; c.fillRect(x - b, yy - hh, 2 * b, hh); };
    if (f === 0) { c.save(); c.translate(0, y); c.rotate(-0.1); c.fillStyle = T.d; c.beginPath(); c.ellipse(0, 0.035, 0.56, 0.12, 0, 0, TAU); c.fill(); c.fillStyle = T.f; c.beginPath(); c.ellipse(0, 0, 0.56, 0.115, 0, 0, TAU); c.fill(); c.fillStyle = T.f; c.beginPath(); c.moveTo(-0.22, 0); c.quadraticCurveTo(-0.2, -0.24, 0, -0.24); c.quadraticCurveTo(0.2, -0.24, 0.22, 0); c.fill(); band(0, 0.01, 0.215, 0.075); c.fillStyle = T.h; c.beginPath(); c.ellipse(0.3, -0.02, 0.17, 0.035, 0.1, 0, TAU); c.fill(); c.restore(); }
    else if (f === 1) { c.fillStyle = T.d; c.beginPath(); c.ellipse(0, y + 0.02, 0.31, 0.065, 0, 0, TAU); c.fill(); c.fillStyle = T.f; c.beginPath(); c.moveTo(-0.225, y); c.bezierCurveTo(-0.25, y - 0.37, 0.25, y - 0.37, 0.225, y); c.fill(); band(0, y + 0.01, 0.222, 0.065); c.fillStyle = T.h; c.beginPath(); c.ellipse(0.1, y - 0.18, 0.05, 0.07, 0.4, 0, TAU); c.fill(); }
    else if (f === 2) { c.fillStyle = T.d; c.beginPath(); c.ellipse(0, y + 0.03, 0.42, 0.08, 0, 0, TAU); c.fill(); c.fillStyle = T.h; c.beginPath(); c.ellipse(0, y, 0.42, 0.075, 0, 0, TAU); c.fill(); c.fillStyle = T.f; c.fillRect(-0.24, y - 0.2, 0.48, 0.2); c.fillStyle = T.h; c.beginPath(); c.ellipse(0, y - 0.2, 0.24, 0.05, 0, 0, TAU); c.fill(); band(0, y, 0.24, 0.085); }
    else if (f === 3) { c.fillStyle = T.d; c.beginPath(); c.ellipse(0.02, y + 0.02, 0.33, 0.07, -0.06, 0, TAU); c.fill(); c.fillStyle = T.f; c.beginPath(); c.moveTo(-0.24, y); c.lineTo(-0.15, y - 0.25); c.quadraticCurveTo(0, y - 0.17, 0.12, y - 0.24); c.lineTo(0.24, y); c.fill(); band(0, y + 0.01, 0.235, 0.06); c.save(); c.translate(-0.2, y - 0.04); c.rotate(-0.42); c.fillStyle = "#fff3cf"; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-0.16, -0.26, 0.02, -0.54); c.quadraticCurveTo(0.14, -0.24, 0, 0); c.fill(); linieW(c, T.band, 0.025, [0, 0, 0.01, -0.46]); c.restore(); }
    else { c.fillStyle = T.d; c.beginPath(); c.ellipse(0, y + 0.025, 0.34, 0.07, 0, 0, TAU); c.fill(); c.fillStyle = T.f; c.beginPath(); c.moveTo(-0.2, y); c.lineTo(-0.23, y - 0.42); c.lineTo(0.23, y - 0.42); c.lineTo(0.2, y); c.fill(); c.fillStyle = T.h; c.beginPath(); c.ellipse(0, y - 0.42, 0.23, 0.05, 0, 0, TAU); c.fill(); band(0, y + 0.01, 0.205, 0.11); c.fillStyle = "rgba(120,100,110,.25)"; c.fillRect(-0.215, y - 0.41, 0.12, 0.3); }
  }
  // Wer traurig ist, hat auch keine Farbe mehr im Gesicht: Ein blauer Schatten liegt auf ihm.
  const trueb = (c) => { c.globalCompositeOperation = "source-atop"; c.fillStyle = "rgba(48,54,104,.34)"; c.fillRect(-2, -2, 4, 4); c.globalCompositeOperation = "source-over"; };
  const rumpfBild = (f, d, a) => teilBild(`r${f}${d ? 1 : 0}${a}`, [0.66, 0.56, 0.72], (c) => rumpf(c, f, d, a));
  const kopfBild = (f, d, a, nr) => teilBild(`k${f}${d ? 1 : 0}${a}${nr % 12}`, [0.64, 0.98, 0.1], (c) => kopf(c, f, d, a, nr % 12));
  /*
   * Eine ganze Person, Ursprung auf der Brust, in Einheiten.
   *   q      { f, dame, nr }
   *   sicht  vorn | seite | hinten, dreh: -1 schaut nach links
   *   gang   Phase des Schritts, weite: wie weit sie ausschreitet
   *   haengt 0 … 1: lässt den Kopf hängen; neig: Lage des Körpers
   *   arme   [linke Hand, rechte Hand] als Punkte – sonst schwingen sie
   */
  const GROSS = 1.12;
  function person(c, q, o) {
    const T = STOFF[q.f], sicht = o.sicht || "vorn", d = o.dreh || 1, w = o.weite ?? 0, g1 = o.gang || 0, ha = o.haengt || 0, hub = Math.abs(Math.sin(g1)) * 0.06 * Math.min(1, w * 3), hose = q.dame ? HAUT[q.nr % 4] : misch(T.band, "#2a2430", 0.5);
    c.save(); c.scale(d * GROSS, GROSS); c.lineCap = "round"; c.lineJoin = "round";
    // Beine
    for (const k of [-1, 1]) { const a = Math.sin(g1 + (k > 0 ? Math.PI : 0)), heb = Math.max(0, Math.cos(g1 + (k > 0 ? Math.PI : 0))) * 0.13 * Math.min(1, w * 3), x0 = sicht === "seite" ? 0 : k * 0.15, x1 = sicht === "seite" ? a * w : k * 0.16, y1 = 0.88 - heb - (sicht === "seite" ? 0 : a * w * 0.22);
      linieW(c, hose, q.dame ? 0.1 : 0.16, [x0, 0.44 - hub, (x0 + x1) / 2 + (sicht === "seite" ? 0.05 : 0), 0.66 - hub * 0.5 - heb * 0.3, x1, y1]); c.fillStyle = q.dame ? T.band : DUNKEL; c.beginPath(); c.ellipse(x1 + (sicht === "seite" ? 0.06 : 0), y1 + 0.02, sicht === "seite" ? 0.13 : 0.085, 0.055, 0, 0, TAU); c.fill(); }
    c.translate(0, 0.5 - hub); c.rotate((o.neig || 0) * d); c.translate(0, -0.5); if (ha) { c.translate(0, 0.05 * ha); c.scale(1 - 0.03 * ha, 1 - 0.05 * ha); }
    const B = q.dame ? 0.28 : 0.35, arm = (k, hand) => { const sx = sicht === "seite" ? 0.02 : k * B, sy = -0.36 + 0.05 * ha, e = hand || [sicht === "seite" ? Math.sin(g1 + (k > 0 ? 0 : Math.PI)) * w * 0.9 + 0.03 : k * (B + 0.1 - ha * 0.06), 0.1 + 0.05 * ha - (sicht === "seite" ? Math.abs(Math.sin(g1)) * 0.06 : Math.max(0, Math.sin(g1 * k)) * 0.08 * Math.min(1, w * 3))], mx = (sx + e[0]) / 2 + (sicht === "seite" ? -0.06 : k * 0.07), my = (sy + e[1]) / 2 + 0.03; c.strokeStyle = T.d; c.lineWidth = 0.165; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(mx, my, e[0], e[1]); c.stroke(); c.strokeStyle = T.f; c.lineWidth = 0.115; c.stroke(); c.fillStyle = HAUT[q.nr % 4]; c.beginPath(); c.arc(e[0], e[1], 0.062, 0, TAU); c.fill(); };
    const A = o.arme; if (sicht === "seite") arm(-1, A && A[0]); if (sicht === "hinten") { arm(-1, A && A[0]); arm(1, A && A[1]); } lege(c, rumpfBild(q.f, q.dame, sicht)); if (sicht === "vorn") { arm(-1, A && A[0]); arm(1, A && A[1]); }
    // Kopf und Hut
    c.save(); c.translate(0.02 + 0.07 * ha * (sicht === "seite" ? 1 : 0), -0.48 + ha * 0.07); c.rotate((o.kopf || 0) + ha * (sicht === "seite" ? 0.5 : 0.16)); lege(c, kopfBild(q.f, q.dame, sicht, q.nr)); c.restore();
    if (sicht === "seite") arm(1, A && A[1]); c.restore();
  }
  // Zu lange allein: Er sitzt auf seinem Koffer, den Kopf in den Händen. k: wie weit er
  // schon sitzt (0 … 1), rest: Sekunden, bis er geht; am Schluss schluchzt er.
  function sitzend(c, q, k, rest, u) {
    const T = STOFF[q.f], d = q.nr % 2 ? 1 : -1, sch = rest < 3 ? Math.max(0, Math.sin(u * 11)) * (rest < 1.6 ? 0.05 : 0.028) : 0, haut = misch(HAUT[q.nr % 4], "#303668", 0.35), hose = q.dame ? haut : misch(T.band, "#303668", 0.3);
    c.save(); c.scale(d * GROSS, GROSS); c.lineCap = "round"; c.lineJoin = "round"; c.translate(-0.08, 0);
    c.fillStyle = "#6b4030"; c.beginPath(); c.roundRect(-0.36, 0.42, 0.62, 0.46, 0.05); c.fill(); c.fillStyle = "#8a5840"; c.beginPath(); c.roundRect(-0.36, 0.42, 0.62, 0.14, 0.05); c.fill(); c.fillStyle = "#3c241f"; c.fillRect(-0.24, 0.42, 0.06, 0.46); c.fillRect(0.08, 0.42, 0.06, 0.46);
    linieW(c, hose, q.dame ? 0.11 : 0.17, [0, 0.38, 0.4, 0.36, 0.38, 0.84]); c.fillStyle = misch(T.band, "#231c2c", 0.5); c.beginPath(); c.ellipse(0.45, 0.87, 0.13, 0.055, 0, 0, TAU); c.fill();
    c.translate(0, 0.34 * k + sch); c.save(); c.translate(0, 0.1); c.rotate(0.3 * k); c.scale(0.94, 0.72); lege(c, teilBild(`t${q.f}${q.dame ? 1 : 0}`, [0.66, 0.56, 0.72], (e) => { rumpf(e, q.f, q.dame, "seite"); trueb(e); })); c.restore();
    c.save(); c.translate(0.18 * k, -0.24 + 0.02 * k); c.rotate(0.62 * k + sch * 1.5); lege(c, teilBild(`u${q.f}${q.dame ? 1 : 0}${q.nr % 12}`, [0.64, 0.98, 0.1], (e) => { kopf(e, q.f, q.dame, "seite", q.nr % 12); trueb(e); })); c.restore();
    const A = misch(T.d, "#303668", 0.35), B = misch(T.f, "#303668", 0.42); for (const [f, b] of [[A, 0.17], [B, 0.12]]) linieW(c, f, b, [0.04, -0.12, 0.3, 0.2, 0.38, -0.22]); c.fillStyle = haut; c.beginPath(); c.arc(0.38, -0.25, 0.075, 0, TAU); c.fill();
    // Tränen fallen neben den Koffer.
    if (k > 0.8) { c.fillStyle = "#bfe3f7"; const n = rest < 3 ? 2 : 1; for (let i = 0; i < n; i += 1) { const t = (u * 0.9 + i * 0.5 + q.nr * 0.3) % 1; c.beginPath(); c.ellipse(0.5, -0.18 + t * t * 1.0, 0.04, 0.062, 0, 0, TAU); c.fill(); } }
    c.restore();
  }
  // Ein Schirm in der eigenen Farbe
  function schirm(c, q, k, wind = 0) {
    const b = teilBild(`s${q.f}`, [0.86, 0.66, 0.16], (e) => { const T = STOFF[q.f]; e.fillStyle = T.f; const form = () => { e.beginPath(); e.moveTo(-0.8, 0); e.bezierCurveTo(-0.74, -0.74, 0.74, -0.74, 0.8, 0); for (let i = 3; i >= 0; i -= 1) { const x = -0.8 + i * 0.4; e.quadraticCurveTo(x + 0.2, -0.13, x, 0); } e.closePath(); }; form(); e.fill(); e.save(); e.clip(); e.save(); e.scale(1.5, 0.95); muster(e, q.f); e.restore(); e.fillStyle = T.d; e.globalAlpha = 0.5; e.beginPath(); e.moveTo(-0.9, 0.1); e.quadraticCurveTo(-0.7, -0.6, 0, -0.6); e.quadraticCurveTo(-0.3, -0.3, -0.34, 0.1); e.fill(); e.globalAlpha = 1; e.restore(); e.strokeStyle = T.d; e.lineWidth = 0.025; for (const x of [-0.4, 0, 0.4]) { e.beginPath(); e.moveTo(0, -0.56); e.quadraticCurveTo(x * 0.9, -0.44, x, -0.02); e.stroke(); } linieW(e, DUNKEL, 0.04, [0, -0.56, 0, -0.64]); });
    c.save(); c.translate(0.05, -0.95); c.rotate(wind); c.scale(0.3 + 0.7 * k, 0.55 + 0.45 * k); linieW(c, DUNKEL, 0.04, [0, -0.5, 0.06, 0.95]); lege(c, b); c.restore();
  }
  // Der Schatten fällt vom Abendlicht weg, lang und schräg.
  function schattenVon(c, x, y, k = 1, hoch = 1) { const s = view.s, L = lang * hoch; c.beginPath(); c.moveTo(x - 0.16 * s * k, y); c.lineTo(x + 0.2 * s * k, y + 0.05 * s); c.quadraticCurveTo(x - 0.25 * L * s, y + 0.44 * L * s, x - 0.95 * L * s, y + 0.52 * L * s); c.quadraticCurveTo(x - 1.25 * L * s, y + 0.46 * L * s, x - 1.05 * L * s, y + 0.3 * L * s); c.quadraticCurveTo(x - 0.5 * L * s, y + 0.02 * L * s, x - 0.16 * s * k, y); c.fill(); c.beginPath(); c.ellipse(x, y + 0.02 * s, 0.34 * s * k, 0.11 * s * k, 0, 0, TAU); c.fill(); }

  // ---------------------------------------------------------------------------
  // Amor auf seinem Brunnen
  // ---------------------------------------------------------------------------
  const HERZ = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y + r * 0.95); c.bezierCurveTo(x - r * 1.35, y + r * 0.05, x - r * 0.95, y - r * 0.95, x - r * 0.42, y - r * 0.85); c.quadraticCurveTo(x - r * 0.1, y - r * 0.8, x, y - r * 0.42); c.quadraticCurveTo(x + r * 0.1, y - r * 0.8, x + r * 0.42, y - r * 0.85); c.bezierCurveTo(x + r * 0.95, y - r * 0.95, x + r * 1.35, y + r * 0.05, x, y + r * 0.95); c.closePath(); };
  const HERZORT = [[-1.12, 1.56], [0, 1.8], [1.12, 1.56]];
  function maleBrunnen(S) {
    const s = view.s, F = ZEITEN[grundZeit], st = F.stein, hell = misch(st, "#ffffff", 0.3), dkl = misch(st, "#1b1d3a", 0.42); g.save(); g.translate(view.ox, view.oy); g.scale(s, s);
    g.fillStyle = F.schatten; oval(g, -0.35 * lang, 1.5, 1.9, 0.68, -0.04); g.fill(); g.fillStyle = dkl; oval(g, 0, 1.4, 1.75, 0.63); g.fill(); g.fillStyle = st; oval(g, 0, 1.28, 1.75, 0.6); g.fill(); g.fillStyle = hell; oval(g, 0, 1.25, 1.68, 0.55); g.fill();
    g.fillStyle = misch(F.see, "#123a5a", 0.35); oval(g, 0, 1.27, 1.5, 0.45); g.fill(); g.strokeStyle = misch(F.see, "#ffffff", 0.5); g.lineWidth = 0.025; for (let i = 0; i < 2; i += 1) { const k = (state.zeit * 0.5 + i / 2) % 1; g.globalAlpha = 0.7 * (1 - k); oval(g, 0, 1.25, 0.5 + k * 0.9, 0.15 + k * 0.28); g.stroke(); } g.globalAlpha = 1;
    // Die Strahlen: Je länger die Serie, desto mehr springen.
    wasser += (S.serie - wasser) * 0.12; g.lineCap = "round"; for (let i = 0; i < 10; i += 1) { const k = clamp(wasser - Math.floor(i / 2), 0, 1); if (k < 0.04) continue; const q = i % 2 ? 1 : -1, j = Math.floor(i / 2), w = 0.32 + j * 0.27, h = (0.5 + j * 0.16) * k, b = q * w * 1.05, y1 = 1.24 + 0.16 * Math.sin(j * 1.7); g.strokeStyle = "rgba(226,240,255,.5)"; g.lineWidth = 0.05; g.setLineDash([0.16, 0.06]); g.lineDashOffset = -state.zeit * 2.6 - i; g.beginPath(); g.moveTo(q * 0.3, 1.12); g.quadraticCurveTo(q * (0.3 + w * 0.5), 1.1 - h * 1.7, q * 0.3 + b, y1); g.stroke(); } g.setLineDash([]);
    g.fillStyle = dkl; g.beginPath(); g.moveTo(-0.42, 1.3); g.lineTo(-0.3, 0.86); g.lineTo(0.3, 0.86); g.lineTo(0.42, 1.3); g.quadraticCurveTo(0, 1.42, -0.42, 1.3); g.fill(); g.fillStyle = st; g.beginPath(); g.moveTo(-0.1, 1.36); g.lineTo(-0.06, 0.86); g.lineTo(0.3, 0.86); g.lineTo(0.42, 1.3); g.quadraticCurveTo(0.2, 1.38, -0.1, 1.36); g.fill(); g.fillStyle = hell; oval(g, 0, 0.86, 0.34, 0.1); g.fill(); g.restore();
  }
  let wasser = 0;
  // Die drei Herzen aus Glas auf dem Brunnenrand: So viele dürfen noch brechen.
  function maleHerzen(S) {
    const s = view.s, da = state.herzBild; for (let i = 0; i < K.HERZEN; i += 1) { const [x, y] = [view.ox + HERZORT[i][0] * s, view.oy + HERZORT[i][1] * s], r = 0.3 * s, ganz = i < da, t = state.zeit - (bruch[i] || -9);
      g.fillStyle = "rgba(10,12,34,.45)"; oval(g, x, y + r * 1.02, r * 0.75, r * 0.2); g.fill();
      if (ganz) { const k = 1 + 0.05 * Math.sin(state.zeit * 2.4 + i * 1.3) + (t < 0.5 ? 0.5 * (1 - t * 2) : 0), v = g.createRadialGradient(x, y, 0, x, y, r * 2.5); v.addColorStop(0, "rgba(255,90,70,.5)"); v.addColorStop(1, "rgba(255,90,70,0)"); g.fillStyle = v; g.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5); HERZ(g, x, y, r * k); g.fillStyle = "#e2342f"; g.fill(); g.fillStyle = "#ff7c5c"; oval(g, x - r * 0.38, y - r * 0.38, r * 0.3, r * 0.2, -0.6); g.fill(); g.fillStyle = "#ffd9b8"; oval(g, x + r * 0.1, y + r * 0.12, r * 0.24, r * 0.3); g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1; }
      else { // Scherben im eisernen Halter
        g.fillStyle = "rgba(40,24,48,.85)"; HERZ(g, x, y, r * 0.96); g.fill(); g.strokeStyle = "rgba(255,160,150,.38)"; g.lineWidth = Math.max(1, s * 0.03); HERZ(g, x, y, r * 0.96); g.stroke(); g.beginPath(); g.moveTo(x - r * 0.05, y - r * 0.42); g.lineTo(x + r * 0.2, y - r * 0.1); g.lineTo(x - r * 0.18, y + r * 0.16); g.lineTo(x + r * 0.06, y + r * 0.9); g.stroke(); } }
  }
  const bruch = [-9, -9, -9];
  // stein: 0 lebendig, 1 wieder aus Stein. w: wohin er zielt (Bild), spann: die Sehne
  function maleAmor(wBild, spann, stein) {
    const s = view.s, st = misch(ZEITEN[grundZeit].stein, "#8a95a8", 0.62), m = (f, k = 0) => (stein > 0 ? misch(f, misch(st, "#1b1d3a", k), stein) : f), haut = m("#f6d3ae", 0.02), haut2 = m("#dca27c", 0.24), haar = m("#e0a03c", 0.3), haarH = m("#f9cd6a", 0.1), fl = m("#fff6e6", 0), fl2 = m("#e5cdb4", 0.2), tuch = m("#fbf3e4", 0.04), tuch2 = m("#d8b9a4", 0.26);
    const r = Math.cos(wBild) >= 0 ? 1 : -1, u = state.zeit * (1 - stein), atem = Math.sin(u * 2.2) * 0.014, flug = stein > 0.5 ? -0.3 : Math.sin(u * 3.1) * 0.13 + spann * 0.3 + state.schlag * 0.7, von = Math.sin(wBild) < -0.35;
    g.save(); g.translate(view.ox, view.oy); g.scale(s, s); g.translate(0, atem + stein * 0.02); g.lineCap = "round"; g.lineJoin = "round";
    const fluegel = (q) => { g.save(); g.translate(q * 0.13, -0.06); g.scale(q, 1); g.rotate(-flug); for (const [k, f] of [[1, fl2], [0.84, fl]]) { g.fillStyle = f; g.beginPath(); g.moveTo(0, 0.1); g.bezierCurveTo(0.12 * k, -0.5 * k, 0.62 * k, -0.72 * k, 0.94 * k, -0.52 * k); g.quadraticCurveTo(0.9 * k, -0.3 * k, 0.76 * k, -0.24 * k); g.quadraticCurveTo(0.78 * k, -0.06 * k, 0.58 * k, -0.02 * k); g.quadraticCurveTo(0.56 * k, 0.14 * k, 0.36 * k, 0.14 * k); g.quadraticCurveTo(0.2 * k, 0.24 * k, 0, 0.1); g.fill(); } g.strokeStyle = fl2; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0.16, -0.06); g.quadraticCurveTo(0.4, -0.3, 0.7, -0.36); g.moveTo(0.14, 0.02); g.quadraticCurveTo(0.34, -0.12, 0.54, -0.14); g.stroke(); g.restore(); };
    if (!von) { fluegel(-1); fluegel(1); }
    // Beine, Lendentuch, Rumpf
    for (const [x0, x1, kx] of [[-0.11, -0.15, -0.16], [0.12, 0.17, 0.24]]) { linieW(g, haut2, 0.2, [x0, 0.36, kx, 0.6, x1, 0.8]); linieW(g, haut, 0.15, [x0 + 0.02, 0.36, kx + 0.02, 0.6, x1 + 0.02, 0.8]); g.fillStyle = haut; oval(g, x1 + 0.04 * r, 0.83, 0.12, 0.06); g.fill(); }
    g.fillStyle = haut2; g.beginPath(); g.moveTo(-0.24, -0.2); g.quadraticCurveTo(-0.3, 0.14, -0.22, 0.42); g.lineTo(0.22, 0.42); g.quadraticCurveTo(0.3, 0.14, 0.24, -0.2); g.quadraticCurveTo(0, -0.34, -0.24, -0.2); g.fill(); g.fillStyle = haut; g.beginPath(); g.moveTo(-0.13, -0.24); g.quadraticCurveTo(-0.18, 0.14, -0.1, 0.42); g.lineTo(0.22, 0.42); g.quadraticCurveTo(0.3, 0.14, 0.24, -0.2); g.quadraticCurveTo(0.06, -0.32, -0.13, -0.24); g.fill();
    g.fillStyle = tuch2; g.beginPath(); g.moveTo(-0.26, 0.24); g.quadraticCurveTo(0, 0.36, 0.27, 0.2); g.lineTo(0.3, 0.46); g.quadraticCurveTo(0.06, 0.62, -0.28, 0.5); g.fill(); g.fillStyle = tuch; g.beginPath(); g.moveTo(-0.1, 0.3); g.quadraticCurveTo(0.1, 0.32, 0.27, 0.2); g.lineTo(0.3, 0.44); g.quadraticCurveTo(0.12, 0.56, -0.08, 0.53); g.fill();
    if (von) { fluegel(-1); fluegel(1); }
    // Kopf: Er schaut dem Pfeil nach.
    const kx = Math.cos(wBild) * 0.07, ky = -0.5 + Math.max(0, Math.sin(wBild)) * 0.03; const k2 = () => { g.fillStyle = haut2; g.fillRect(-0.06, -0.36, 0.12, 0.14); g.fillStyle = haut; oval(g, kx, ky, 0.2, 0.215); g.fill(); if (!von) { g.fillStyle = m("#3a2420", 0.5); for (const q of [-1, 1]) { const x = kx + Math.cos(wBild) * 0.07 + q * 0.075; if (Math.abs(x - kx) > 0.17) continue; oval(g, x, ky + 0.01, 0.022, stein > 0.5 ? 0.012 : 0.03); g.fill(); } } g.fillStyle = haar; for (let i = 0; i < 9; i += 1) { const w = Math.PI * (von ? i / 4.5 : 1 + (i - 0.5) / 8), q = von ? 0.15 : 0.19; oval(g, kx + Math.cos(w) * q - (von ? 0 : Math.cos(wBild) * 0.03), ky - 0.03 + Math.sin(w) * (von ? 0.15 : 0.17), 0.085, 0.085); g.fill(); } if (von) { oval(g, kx, ky - 0.02, 0.18, 0.19); g.fill(); } g.fillStyle = haarH; for (let i = 0; i < 4; i += 1) { oval(g, kx + 0.02 + i * 0.045, ky - 0.19 + i * i * 0.014, 0.04, 0.035); g.fill(); } linieW(g, m("#5f8a4e", 0.4), 0.04, [kx - 0.18, ky - 0.1, kx, ky - 0.135, kx + 0.18, ky - 0.1]); };
    if (!von) k2();
    // Arme und Bogen: genau dorthin, wo der Pfeil fliegt
    const senk = stein * 0.9; g.save(); g.translate(0, 0.02); g.rotate(wBild + senk * r); const zieh = -0.06 - spann * 0.34, holz = m("#7c3f22", 0.5), holzH = m("#c47a3a", 0.3);
    linieW(g, haut2, 0.15, [-0.02, 0.07, 0.3, 0.05, 0.6, 0]); linieW(g, haut, 0.11, [-0.02, 0.05, 0.3, 0.035, 0.6, 0]);
    g.strokeStyle = holz; g.lineWidth = 0.085; g.beginPath(); const tx = 0.5 - spann * 0.09, ty = 0.74 - spann * 0.05; g.moveTo(tx, -ty); g.bezierCurveTo(tx + 0.05, -ty * 0.72, 0.72, -0.36, 0.64, 0); g.bezierCurveTo(0.72, 0.36, tx + 0.05, ty * 0.72, tx, ty); g.stroke(); g.strokeStyle = holzH; g.lineWidth = 0.035; g.stroke();
    g.strokeStyle = m("#fff3d6", 0.1); g.lineWidth = 0.022; const sh = state.sehne > 0 ? Math.sin(state.zeit * 130) * state.sehne * 0.07 : 0; g.beginPath(); g.moveTo(tx, -ty); g.quadraticCurveTo(spann > 0.05 ? zieh : tx + sh, 0, spann > 0.05 ? zieh : tx + sh * 2, 0); g.lineTo(tx, ty); g.stroke();
    if (stein < 0.6 && state.nachlad >= 1) pfeil(g, zieh + 1.08, 0, 1.06);
    linieW(g, haut2, 0.14, [-0.06, -0.06, -0.24 - spann * 0.1, 0.1, zieh - 0.02, 0.01]); linieW(g, haut, 0.1, [-0.06, -0.07, -0.24 - spann * 0.1, 0.085, zieh - 0.02, 0]); g.fillStyle = haut; oval(g, zieh, 0, 0.07, 0.065); g.fill(); oval(g, 0.63, 0, 0.07, 0.075); g.fill(); g.restore();
    if (von) k2(); g.restore();
  }
  // Ein Pfeil, die Spitze bei (x, y), er zeigt nach +x
  function pfeil(c, x, y, l) { linieW(c, "#f4e3c0", 0.045, [x - l, y, x - 0.08, y]); c.fillStyle = "#f2b63c"; HERZ2(c, x - 0.07, y, 0.1); c.fill(); c.fillStyle = "#e2342f"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x - l, y); c.lineTo(x - l - 0.09, y + q * 0.1); c.lineTo(x - l + 0.13, y + q * 0.1); c.lineTo(x - l + 0.2, y); c.fill(); } }
  const HERZ2 = (c, x, y, r) => { c.beginPath(); c.moveTo(x + r * 1.2, y); c.quadraticCurveTo(x + r * 0.1, y - r * 1.1, x - r * 0.7, y - r * 0.8); c.quadraticCurveTo(x - r * 0.9, y - r * 0.2, x - r * 0.4, y); c.quadraticCurveTo(x - r * 0.9, y + r * 0.2, x - r * 0.7, y + r * 0.8); c.quadraticCurveTo(x + r * 0.1, y + r * 1.1, x + r * 1.2, y); };

  // ---------------------------------------------------------------------------
  // Teilchen (nur fürs Bild, in Einheiten, von Amor aus)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 220; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    state.ruck = Math.max(0, state.ruck - dt * 2.8);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const x = view.ox + p.x * view.s, y = view.oy + p.y * view.s, r = Math.max(0.6, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.beginPath(); g.moveTo(-r, -r * 0.5); g.lineTo(r * 0.9, -r * 0.3); g.lineTo(r * 0.1, r); g.fill(); g.restore(); } else { g.beginPath(); g.ellipse(x, y, r, r * 0.6, p.w, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Was jemand im Bild gerade tut: Schrittphase, Blickrichtung, Kopfhängen
  const TUT = new Map();
  // Kleine Szenen, die nach dem Treffer von selbst ablaufen: Paare, Streit, Heimweg
  const SZENEN = [], PFEILE = [];
  const sichtVon = (dx, dy, alt) => { const q = Math.abs(dx), h = Math.abs(dy); if (q + h < 1e-5) return alt || { sicht: "vorn", dreh: 1 }; if (alt && alt.sicht === "seite" ? q > h * 0.55 : q > h * 0.85) return { sicht: "seite", dreh: dx < 0 ? -1 : 1 }; return { sicht: dy < 0 ? "hinten" : "vorn", dreh: 1 }; };
  // Eine Bewegung der Welt als Bewegung im Bild (in Einheiten)
  const bildRicht = (dx, dy) => (view.quer ? [dy, dx] : [dx, -dy]);
  function leuteTakt(S, dt) {
    for (const q of S.leute) {
      let A = TUT.get(q.nr); if (!A) { A = { gang: q.nr, weite: 0, sicht: "vorn", dreh: 1, schirm: S.wetter === "regen" ? 1 : 0, neig: 0 }; TUT.set(q.nr, A); }
      const [dx, dy] = bildRicht(q.x - q.px, q.y - q.py), v = S.aus ? 0 : Math.hypot(dx, dy) * HZ, lauf = q.lage === kern.LAGE.LAEUFT || v > 2.4;
      if (v > 0.25) { Object.assign(A, sichtVon(dx, dy, A)); A.steht = 0; } else { A.steht = (A.steht || 0) + dt; if (A.steht > 0.5 && A.sicht === "hinten") A.sicht = "vorn"; }
      const mit = 1 - Math.exp(-dt * 12); A.gang += v * dt * (lauf ? 3.9 : 5.6); A.weite += ((v < 0.12 ? 0 : lauf ? 0.36 : 0.2) - A.weite) * mit; A.neig += ((lauf ? 0.2 : 0) * (A.sicht === "seite" ? 1 : 0) - A.neig) * mit; A.lauf = lauf;
      A.schirm += ((S.wetter === "regen" ? 1 : 0) - A.schirm) * (1 - Math.exp(-dt * (2 + q.nr % 3)));
    }
    if (TUT.size > S.leute.length + 24) for (const nr of TUT.keys()) if (!S.leute.some((q) => q.nr === nr)) TUT.delete(nr);
  }
  const inBild = (X, Y, male) => { g.save(); g.translate(X, Y); g.scale(view.s, view.s); male(g); g.restore(); };
  function maleJemand(S, q, X, Y) {
    const A = TUT.get(q.nr); if (!A) return; const u = state.zeit, L = kern.LAGE, traurig = q.lage === L.TRAURIG, verz = q.lage === L.VERZUECKT, rest = traurig ? (q.bis - S.tick) / HZ : 9;
    const o = { sicht: A.sicht, dreh: A.dreh, gang: A.gang, weite: A.weite, neig: A.neig, kopf: 0 };
    if (A.steht > 0.4 && !verz) { o.kopf = Math.sin(u * 0.9 + q.nr) * 0.09; if (A.sicht === "seite" && Math.sin(u * 0.7 + q.nr * 2) > 0.3) o.sicht = "vorn"; }
    // Verzückt: Er schaut in den Abend und wiegt sich, der Pfeil steckt noch.
    if (verz) { o.sicht = "vorn"; o.neig = Math.sin(u * 2.6) * 0.1; o.kopf = -0.22 + Math.sin(u * 2.6) * 0.1; o.arme = [[-0.05, -0.16], [0.07, -0.13]]; }
    if (traurig) { inBild(X, Y, (c) => { sitzend(c, q, weich((S.tick - q.seit) / 22), rest, u); if (A.schirm > 0.05) { c.translate(0, 0.34); schirm(c, q, A.schirm, q.nr % 2 ? 0.5 : -0.5); } }); return; }
    if (A.lauf && o.sicht === "seite") o.arme = [[-0.3 * Math.sin(A.gang), 0.02], [0.3 * Math.sin(A.gang) + 0.05, -0.02]];
    inBild(X, Y, (c) => { if (A.schirm > 0.05 && !verz && !A.lauf) { o.arme = [o.arme ? o.arme[0] : null, [0.14, -0.12]]; if (!o.arme[0]) o.arme[0] = o.sicht === "seite" ? [0, 0.1] : [-0.38, 0.1]; } person(c, q, o); if (A.schirm > 0.05 && !verz && !A.lauf) schirm(c, q, A.schirm, Math.sin(u * 2 + q.nr) * 0.03); });
    if (verz) inBild(X, Y, (c) => { c.rotate(0.9); pfeil(c, 0.2, 0, 0.75); });
  }
  function maleHund(q, X, Y, HX, HY, f) {
    const s = view.s, [dx, dy] = [HX - X, HY - Y], r = dx < 0 ? -1 : 1, v = Math.hypot(q.hx - q.phx, q.hy - q.phy) * HZ, t = state.zeit * (v > 1 ? 18 : 3), y = HY + 0.72 * s;
    g.strokeStyle = "#3b2622"; g.lineWidth = Math.max(1, s * 0.035); g.beginPath(); g.moveTo(X + 0.2 * r * s, Y + 0.05 * s); g.quadraticCurveTo((X + HX) / 2, (Y + y) / 2 + (v > 1 ? 0.05 : 0.4) * s, HX - 0.12 * r * s, y - 0.12 * s); g.stroke();
    g.fillStyle = ZEITEN[grundZeit].schatten; oval(g, HX - 0.1 * s, y + 0.2 * s, 0.4 * s, 0.09 * s); g.fill(); g.save(); g.translate(HX, y); g.scale(s * r, s); g.lineCap = "round"; for (const [x, p] of [[-0.24, 0], [-0.16, 2], [0.14, 3], [0.22, 1]]) linieW(g, "#4a2a1e", 0.07, [x, 0, x + Math.sin(t + p) * (v > 1 ? 0.13 : 0), 0.19]); g.fillStyle = "#7a4429"; g.beginPath(); g.roundRect(-0.33, -0.13, 0.64, 0.21, 0.1); g.fill(); linieW(g, "#7a4429", 0.06, [-0.3, -0.06, -0.47, -0.22 + Math.sin(state.zeit * 14) * 0.07]); g.beginPath(); g.ellipse(0.36, -0.2, 0.13, 0.11, 0, 0, TAU); g.fill(); g.beginPath(); g.roundRect(0.38, -0.21, 0.22, 0.1, 0.05); g.fill(); g.fillStyle = "#4a2a1e"; g.beginPath(); g.ellipse(0.29, -0.15, 0.06, 0.13, 0.3, 0, TAU); g.fill(); g.fillStyle = "#1d1318"; oval(g, 0.6, -0.18, 0.035, 0.03); g.fill(); oval(g, 0.4, -0.24, 0.018, 0.02); g.fill(); g.restore();
  }
  // Die Kapelle: fünf in dunkler Uniform, Blech vor dem Bauch. i: wer
  const MUSIK = ["trommel", "trompete", "tuba", "klarinette", "tuba"];
  function maleMusiker(i, X, Y, r, u, getroffen) {
    const takt = u * 6.2, hub = Math.abs(Math.sin(takt)) * 0.06; inBild(X, Y, (c) => {
      c.scale(r, 1); c.lineCap = "round"; for (const k of [0, Math.PI]) { const a = Math.sin(takt + k); linieW(c, "#1d1a28", 0.17, [0, 0.4, a * 0.13 + 0.03, 0.64, a * 0.22, 0.88 - Math.max(0, Math.cos(takt + k)) * 0.1]); } c.translate(0, -hub);
      c.fillStyle = "#4a1f38"; c.beginPath(); c.moveTo(-0.12, -0.5); c.quadraticCurveTo(-0.36, -0.44, -0.34, -0.2); c.lineTo(-0.34, 0.46); c.quadraticCurveTo(0, 0.54, 0.34, 0.46); c.lineTo(0.32, -0.24); c.quadraticCurveTo(0.34, -0.46, 0.12, -0.5); c.fill(); c.fillStyle = "#35142a"; c.fillRect(-0.34, -0.3, 0.18, 0.77); linieW(c, "#e3b344", 0.04, [-0.3, 0.02, 0.32, 0.02]); for (const y of [-0.34, -0.22, -0.1]) linieW(c, "#e3b344", 0.03, [0.02, y, 0.2, y]);
      c.fillStyle = HAUT[i % 3]; oval(c, 0.03, -0.68, 0.17, 0.18); c.fill(); c.fillStyle = "#1d1318"; oval(c, 0.11, -0.7, 0.022, 0.026); c.fill(); c.fillStyle = "#2a1526"; c.fillRect(-0.18, -1.12, 0.38, 0.34); c.fillStyle = "#e3b344"; c.fillRect(-0.18, -0.86, 0.38, 0.05); c.fillStyle = "#1d1a28"; c.beginPath(); c.ellipse(0.16, -0.78, 0.15, 0.035, 0.1, 0, TAU); c.fill(); c.fillStyle = "#d8cfc4"; c.beginPath(); c.ellipse(0.0, -1.22 + Math.sin(takt * 2) * 0.01, 0.07, 0.16, 0.15, 0, TAU); c.fill();
      const M = MUSIK[i], G = "#e8b547", D = "#a9762a"; if (M === "trommel") { c.fillStyle = "#c9c0b2"; oval(c, 0.34, 0.06, 0.4, 0.42); c.fill(); c.fillStyle = "#f4ead6"; oval(c, 0.38, 0.06, 0.33, 0.36); c.fill(); c.strokeStyle = G; c.lineWidth = 0.05; oval(c, 0.36, 0.06, 0.38, 0.41); c.stroke(); const k = Math.max(0, Math.sin(takt)); linieW(c, "#5b2444", 0.12, [0.02, -0.34, -0.02, -0.02, 0.24 - k * 0.2, -0.3 - k * 0.1]); linieW(c, "#f0dcb4", 0.045, [0.24 - k * 0.2, -0.3 - k * 0.1, 0.5 - k * 0.14, -0.02 - k * 0.3]); c.fillStyle = "#f0dcb4"; oval(c, 0.5 - k * 0.14, -0.02 - k * 0.3, 0.07, 0.07); c.fill(); }
      else if (M === "tuba") { c.strokeStyle = D; c.lineWidth = 0.22; oval(c, 0.1, 0.02, 0.27, 0.32); c.stroke(); c.strokeStyle = G; c.lineWidth = 0.14; c.stroke(); linieW(c, D, 0.2, [0.34, 0, 0.42, -0.5, 0.36, -0.86]); linieW(c, G, 0.13, [0.34, 0, 0.42, -0.5, 0.36, -0.86]); const gr = 1 + Math.max(0, Math.sin(takt)) * 0.08; c.fillStyle = G; oval(c, 0.38, -0.96, 0.33 * gr, 0.2 * gr, 0.3); c.fill(); c.fillStyle = "#8a5c1e"; oval(c, 0.4, -0.97, 0.24 * gr, 0.13 * gr, 0.3); c.fill(); linieW(c, "#5b2444", 0.12, [0.04, -0.34, 0.16, -0.08, 0.3, 0.06]); }
      else { const lang2 = M === "trompete", h = Math.sin(takt) * 0.05; linieW(c, lang2 ? D : "#2a2428", 0.09, [0.18, -0.6, 0.66, -0.52 + h]); linieW(c, lang2 ? G : "#4a4048", 0.05, [0.18, -0.6, 0.66, -0.52 + h]); c.fillStyle = lang2 ? G : "#2a2428"; c.beginPath(); c.moveTo(0.56, -0.56 + h); c.lineTo(0.78, -0.68 + h); c.lineTo(0.8, -0.34 + h); c.lineTo(0.56, -0.48 + h); c.fill(); linieW(c, "#5b2444", 0.12, [0.04, -0.34, 0.3, -0.24, 0.42, -0.5]); }
      if (getroffen) { c.rotate(-0.5); pfeil(c, 0.12, 0.1, 0.7); } });
  }
  function maleLaterne(x, y) {
    const [X, Y] = zuBild(x, y), s = view.s; g.fillStyle = ZEITEN[grundZeit].schatten; g.beginPath(); g.moveTo(X - 0.05 * s, Y + 0.84 * s); g.lineTo(X + 0.05 * s, Y + 0.88 * s); g.lineTo(X - 1.3 * lang * s, Y + (0.88 + 0.62 * lang) * s); g.lineTo(X - 1.4 * lang * s, Y + (0.84 + 0.6 * lang) * s); g.fill();
    inBild(X, Y, (c) => { c.lineCap = "round"; linieW(c, "#1c2236", 0.07, [0, 0.86, 0, -1.3]); linieW(c, "#1c2236", 0.15, [0, 0.86, 0, 0.66]); linieW(c, "#1c2236", 0.05, [-0.14, -1.28, 0.14, -1.28]); c.fillStyle = licht > 0.1 ? misch("#8d8a86", "#ffe2a0", clamp(licht, 0, 1)) : "#b9b3a4"; c.beginPath(); c.moveTo(-0.12, -1.3); c.lineTo(-0.17, -1.62); c.lineTo(0.17, -1.62); c.lineTo(0.12, -1.3); c.fill(); c.fillStyle = "#1c2236"; c.beginPath(); c.moveTo(-0.22, -1.6); c.lineTo(0, -1.8); c.lineTo(0.22, -1.6); c.fill(); });
    if (licht > 0.05) { const Z = Y - 1.46 * s, r = 1.25 * s, v = g.createRadialGradient(X, Z, 0, X, Z, r); v.addColorStop(0, `rgba(255,224,150,${0.55 * licht})`); v.addColorStop(1, "rgba(255,210,130,0)"); g.fillStyle = v; g.fillRect(X - r, Z - r, 2 * r, 2 * r); }
  }

  // ---- Die kleinen Szenen --------------------------------------------------
  // Ein Paar: Der Pfeil sitzt, beide fahren zusammen, rennen aufeinander zu –
  // je weiter, desto länger –, fallen sich in die Arme und gehen zusammen heim.
  function szene(art, e, o = {}) {
    if (state.stumm) return null; const a = e.a, b = e.b, A = a && zuBild(a.x, a.y), B = b && zuBild(b.x, b.y), z = { art, a, b, t: 0, ...o };
    if (A) { z.ax = (A[0] - view.ox) / view.s; z.ay = (A[1] - view.oy) / view.s; } if (B) { z.bx = (B[0] - view.ox) / view.s; z.by = (B[1] - view.oy) / view.s; z.mx = (z.ax + z.bx) / 2; z.my = (z.ay + z.by) / 2; z.weg = Math.hypot(z.ax - z.bx, z.ay - z.by); }
    SZENEN.push(z); if (SZENEN.length > 14) SZENEN.shift(); return z;
  }
  const rennt = (z) => (z.art === "paar" ? 0.3 + 0.075 * z.weg + (z.d >= K.HEILT ? 0.35 : 0) : 0.22 + 0.032 * z.weg), RUCK = 0.1;
  const dauerVon = (z) => (z.art === "paar" ? RUCK + rennt(z) + 2.4 : z.art === "streit" ? RUCK + rennt(z) + 2.1 : 3.4);
  // Wo die beiden zur Zeit t sind: [ax, ay, bx, by]
  function laufOrt(z) { const r = rennt(z), k = clamp((z.t - RUCK) / r, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k), halb = z.art === "paar" ? 0.2 : 0.46, q = z.ax <= z.bx ? -1 : 1; return [lerp(z.ax, z.mx + halb * q, e), lerp(z.ay, z.my, e), lerp(z.bx, z.mx - halb * q, e), lerp(z.by, z.my + 0.04, e), k]; }
  function szenenTakt(dt) {
    for (let i = SZENEN.length - 1; i >= 0; i -= 1) {
      const z = SZENEN[i], alt = z.t; z.t += dt; const r = z.a && z.b ? RUCK + rennt(z) : 0, um = (t) => alt < t && z.t >= t;
      if (z.art === "paar") { if (um(r)) { ton("amor.umarmt", { hoehe: 1 + 0.06 * Math.min(5, z.mal) }); } if (z.heilt && um(r + HEIM) && !state.endet) { state.herzBild = Math.min(K.HERZEN, state.herzBild + 1); bruch[state.herzBild - 1] = state.zeit; ton("amor.heilt"); } }
      else if (z.art === "streit") { if (um(r + 0.16)) { ton("amor.ohrfeige"); ruck(0.55); state.halt = ruhig() ? 0 : 0.05; herzWeg(); straussFliegt(z); } }
      else if (z.art === "heim" && um(0.02)) herzWeg();
      if (z.t > dauerVon(z)) SZENEN.splice(i, 1);
    }
    for (let i = PFEILE.length - 1; i >= 0; i -= 1) { PFEILE[i].t += dt; if (PFEILE[i].t > 0.5) PFEILE.splice(i, 1); }
  }
  // Ein Glasherz am Brunnen zerspringt.
  function herzWeg() {
    if (state.herzBild <= 0) return; state.herzBild -= 1; const i = state.herzBild, [x, y] = HERZORT[i]; bruch[i] = state.zeit; ton("amor.herz"); ruck(0.7); zittern([20, 30, 40]);
    for (let n = 0; n < 16; n += 1) { const w = Math.random() * TAU, v = zufallig(0.8, 3.4); teil(x, y, Math.cos(w) * v, Math.sin(w) * v - 1.6, zufallig(0.5, 0.9), zufallig(0.05, 0.11), n % 3 ? "#ff7c66" : "#ffe0d0", { fall: 8, bremse: 0.6, eckig: true, w, wd: zufallig(-9, 9) }); }
  }
  function straussFliegt(z) { const F = ["#f6b9c0", "#fff1d8", "#e86a5e", "#f9d26a"]; for (let n = 0; n < 22; n += 1) { const w = -Math.PI / 2 + zufallig(-1.1, 1.1), v = zufallig(1.4, 4.4); teil(z.mx, z.my - 0.4, Math.cos(w) * v, Math.sin(w) * v, zufallig(0.7, 1.2), zufallig(0.09, 0.17), F[n % 4], { fall: 6.5, bremse: 1, w, wd: zufallig(-6, 6), eckig: n % 2 === 0 }); } }
  const ausBlend = (z, ab, d) => 1 - clamp((z.t - ab) / d, 0, 1);
  // Wohin man davongeht: zum näheren Rand – quer liegt rechts der See, da kehrt man um.
  const hinaus = (x, weit) => (view.quer ? (x > TIEF - weit ? -1 : 1) : x < 0 ? -1 : 1), amUfer = (x) => (view.quer ? Math.min(x, TIEF - 0.15) : x);
  function maleSzeneVon(z) {
    const s = view.s, u = state.zeit, P = (x, y, q, o, al = 1) => { const X = view.ox + x * s, Y = view.oy + y * s; if (al <= 0) return; g.globalAlpha = al * 0.9; g.fillStyle = ZEITEN[grundZeit].schatten; schattenVon(g, X, Y + 0.88 * s, 0.9); g.globalAlpha = al; inBild(X, Y, (c) => person(c, q, o)); g.globalAlpha = 1; };
    if (z.art === "heim") { // Mit hängendem Kopf davon, quer hinaus
      const r = hinaus(z.ax, 2.4), x = z.ax + r * z.t * 0.95, al = ausBlend(z, 2.2, 1.1); P(x, z.ay + z.t * 0.12, z.a, { sicht: "seite", dreh: r, gang: z.t * 4.4, weite: 0.13, haengt: 1, neig: 0.1, arme: [[0.05, 0.2], [0.07, 0.22]] }, al); return;
    }
    const [ax, ay, bx, by, k] = laufOrt(z), r = RUCK + rennt(z), da = z.t - r, qa = z.ax <= z.bx ? 1 : -1, gang = z.t * (z.art === "paar" && z.d >= K.HEILT ? 13 : 19);
    if (z.t < RUCK) { const h = Math.sin(z.t / RUCK * Math.PI) * 0.16; P(ax, ay - h, z.a, { sicht: "vorn", arme: [[-0.55, -0.5], [0.55, -0.5]] }); P(bx, by - h, z.b, { sicht: "vorn", arme: [[-0.55, -0.5], [0.55, -0.5]] }); return; }
    if (da < 0) { // Mit offenen Armen
      const hub = Math.abs(Math.sin(gang)) * 0.1, L = (q) => { const [dx, dy] = q ? [-(z.bx - z.ax), -(z.by - z.ay)] : [z.bx - z.ax, z.by - z.ay], S = sichtVon(dx, dy); return { ...S, gang, weite: 0.38, neig: S.sicht === "seite" ? 0.22 : 0, arme: S.sicht === "seite" ? [[0.5, -0.36], [0.56, -0.24]] : [[-0.5, -0.5], [0.5, -0.5]] }; };
      const erst = z.ay > z.by; if (erst) P(bx, by - hub, z.b, L(1)); P(ax, ay - hub, z.a, L(0)); if (!erst) P(bx, by - hub, z.b, L(1)); return;
    }
    if (z.art === "paar") {
      // Erst eine Umarmung, in der sich alles dreht, dann Arm in Arm zum nächsten Ausgang
      const dreht = clamp(da / 0.75, 0, 1), raus = hinaus(z.mx, 4), geh = Math.max(0, da - 0.8), x = z.mx + raus * (geh * 1.25 + geh * geh * 0.3), y = z.my + geh * 0.1, al = ausBlend(z, r + 0.8, 1.5);
      if (geh <= 0) { const w = Math.cos(dreht * Math.PI * 2) * qa, h = Math.sin(dreht * Math.PI) * 0.2, q = w >= 0 ? 1 : -1, l = Math.max(0.35, Math.abs(w)); P(x - 0.17 * w, y - h, z.a, { sicht: "seite", dreh: q, arme: [[0.34, -0.3], [0.36, -0.16]], neig: 0.1, kopf: 0.08, gang: 1.2, weite: z.a.dame ? 0.3 : 0.1 }); P(x + 0.17 * w, y - h, z.b, { sicht: "seite", dreh: -q, arme: [[0.34, -0.24], [0.36, -0.1]], neig: 0.1, kopf: 0.08, gang: 4, weite: z.b.dame ? 0.3 : 0.1 }); }
      else { P(x + raus * 0.24, y - 0.05, z.a, { sicht: "seite", dreh: raus, gang: geh * 7, weite: 0.18, kopf: -0.12 }, al); P(x - raus * 0.2, y, z.b, { sicht: "seite", dreh: raus, gang: geh * 7 + 0.5, weite: 0.18, neig: 0.07, kopf: 0.14, arme: [[0.3, -0.12], [0.34, -0.08]] }, al); }
      return;
    }
    // Streit: sehen, wen man da umarmen wollte – die Ohrfeige – und jeder stampft in seine Richtung davon.
    const schlag = da - 0.16, weg = Math.max(0, da - 0.62), al = ausBlend(z, r + 1.3, 0.75), tx = weg * (1.7 + weg * 0.7), stampf = weg * 13;
    if (weg <= 0) { const aus = clamp(da / 0.16, 0, 1), hau = clamp(schlag / 0.07, 0, 1), flieg = clamp(schlag / 0.3, 0, 1); P(ax, ay, z.a, { sicht: "seite", dreh: qa, neig: lerp(-0.14, 0.24, hau), arme: [[0.1, 0.05], hau > 0 ? [0.62, -0.46] : [lerp(0.1, -0.4, aus), lerp(-0.1, -0.66, aus)]], weite: 0.24, gang: 1.1 }); P(bx + qa * 0.16 * flieg, by - Math.sin(flieg * Math.PI) * 0.12, z.b, { sicht: "seite", dreh: -qa, neig: -0.34 * flieg, kopf: -0.5 * flieg, arme: [[-0.12, -0.42], [0.42, -0.5]], weite: 0.2, gang: 1.1 });
      if (schlag > 0 && schlag < 0.16) { const X = view.ox + (bx - qa * 0.12) * s, Y = view.oy + (by - 0.62) * s; g.strokeStyle = "#fff3cf"; g.lineWidth = s * 0.07; g.lineCap = "round"; g.beginPath(); for (let i = 0; i < 7; i += 1) { const w = i / 7 * TAU + 0.3, a = (0.22 + schlag * 1.6) * s, b = (0.42 + schlag * 2.6) * s; g.moveTo(X + Math.cos(w) * a, Y + Math.sin(w) * a); g.lineTo(X + Math.cos(w) * b, Y + Math.sin(w) * b); } g.stroke(); } }
    else { const h = Math.abs(Math.sin(stampf)) * 0.07; P(amUfer(ax - qa * tx), ay - h, z.a, { sicht: "seite", dreh: -qa, gang: stampf, weite: 0.28, neig: 0.16, kopf: -0.16, arme: [[-0.1, 0.16], [0.16, 0.12]] }, al); P(amUfer(bx + qa * tx), by - h, z.b, { sicht: "seite", dreh: qa, gang: stampf + 1, weite: 0.28, neig: 0.16, kopf: -0.16, arme: [[-0.1, 0.16], [0.16, 0.12]] }, al); }
  }
  // Was es gab: zählt mit den Schritten hinauf, am Schluss steht die Rechnung.
  // Ein weites Paar macht ein Herz wieder ganz: Seines fliegt zum Brunnen und setzt sich an die Stelle des zerbrochenen.
  const HEIM = 0.7;
  function maleHeil(z) {
    if (!z.heilt || z.ohne || state.herzBild >= K.HERZEN) return; const k = (z.t - RUCK - rennt(z)) / HEIM; if (k <= 0 || k >= 1) return; const s = view.s, [hx, hy] = HERZORT[state.herzBild], e = weich(k), f = (w) => [view.ox + lerp(z.mx, hx, w) * s, view.oy + (lerp(z.my - 0.5, hy, w) - Math.sin(w * Math.PI) * 1.1) * s];
    for (let i = 5; i >= 0; i -= 1) { const w = e - i * 0.035; if (w < 0) continue; const [x, y] = f(w); g.globalAlpha = i ? 0.3 - i * 0.045 : 1; g.fillStyle = i ? "#ff8a66" : "#e2342f"; HERZ(g, x, y, s * (i ? 0.26 - i * 0.02 : 0.34 + 0.16 * Math.sin(Math.min(1, k * 2.5) * Math.PI))); g.fill(); if (!i) { g.fillStyle = "#ffb59c"; oval(g, x - 0.12 * s, y - 0.12 * s, 0.09 * s, 0.06 * s, -0.6); g.fill(); } } g.globalAlpha = 1;
  }
  // Zwei Rechnungen liegen nie übereinander: Die spätere weicht nach oben aus.
  const PREISE = [];
  function malePreis(z) {
    if (z.art !== "paar" || z.ohne) return; const r = RUCK + rennt(z), k = clamp((z.t - RUCK) / (r - RUCK), 0, 1), fertig = z.t >= r, al = ausBlend(z, r + 1.05, 0.35); if (al <= 0) return; const s = view.s, n = Math.max(1, Math.round(z.d * k)), text = fertig ? (z.mal > 1 ? `${z.wert} × ${z.mal}` : `${z.wert}`) : String(K.PUNKTE[clamp(n, 1, 10)]), pop = fertig ? 1 + 0.45 * Math.max(0, 1 - (z.t - r) * 6) : 0.78;
    const gr = (0.62 + 0.032 * z.d) * s * pop, br = gr * text.length * 0.3, X = clamp(view.ox + z.mx * s, 1.3 * s, view.cssW - 1.3 * s); let Y = Math.max(view.oben + gr * 0.7, view.oy + (z.my - 1.55 - (fertig ? weich((z.t - r) * 1.2) * 0.3 : 0)) * s), hoch = 0; for (const [x, y, b, h] of PREISE) if (Math.abs(X - x) < br + b && Math.abs(Y - hoch - y) < (gr + h) * 0.48) hoch = Y - y + (gr + h) * 0.48; z.hoch = (z.hoch ?? hoch) + (hoch - (z.hoch ?? hoch)) * 0.35; Y = Math.max(view.oben + gr * 0.7, Y - z.hoch); if (al > 0.3) PREISE.push([X, Y, br, gr]); g.globalAlpha = al; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = Math.max(3, gr * 0.2); g.strokeStyle = "rgba(28,16,40,.82)"; g.strokeText(text, X, Y); g.fillStyle = "#fff4d6"; g.fillText(text, X, Y); g.globalAlpha = 1;
  }

  // ---- Die Linie und der Pfeil ----------------------------------------------
  // Dünn wie ein Faden im Abendlicht, und genau dort, wo der Pfeil fliegt: durch
  // den Ersten hindurch bis in den Zweiten.
  function maleLinie(S, w) {
    const L = kern.linie(S, w), s = view.s, [rx, ry] = zuRicht(w), ende = L.bis || 22, a = 1.15 * s, b = ende * s, x0 = view.ox + rx * a, y0 = view.oy + ry * a, x1 = view.ox + rx * b, y1 = view.oy + ry * b; if (b <= a) return;
    const v = g.createLinearGradient(x0, y0, x1, y1), da = L.bis ? 1 : 0.5; v.addColorStop(0, `rgba(255,246,214,${0.95 * da})`); v.addColorStop(1, `rgba(255,246,214,${L.bis ? 0.75 : 0.12})`); g.lineCap = "round"; g.strokeStyle = "rgba(24,18,44,.28)"; g.lineWidth = Math.max(3.4, s * 0.12); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = v; g.lineWidth = Math.max(1.5, s * 0.05); g.stroke();
    // Staub, der darin glitzert
    g.fillStyle = "#fff8e0"; for (let i = 0; i < 9; i += 1) { const k = (streu(i) + state.zeit * 0.12) % 1, t = a + k * (b - a), q = (streu(i * 3) - 0.5) * s * 0.16; g.globalAlpha = Math.sin(k * Math.PI) * 0.8 * da; g.fillRect(view.ox + rx * t - ry * q, view.oy + ry * t + rx * q, 1.8, 1.8); } g.globalAlpha = 1;
    // Wo er durchgeht und wo er stecken bleibt, blitzt ein Knopf auf.
    for (const q of L.was) { const t = (q.x * Math.sin(w) + q.y * Math.cos(w)) * s, X = view.ox + rx * t, Y = view.oy + ry * t; g.fillStyle = "rgba(255,246,214,.34)"; oval(g, X, Y, s * 0.17, s * 0.17); g.fill(); g.fillStyle = "#fffaf0"; oval(g, X, Y, s * 0.075, s * 0.075); g.fill(); }
  }
  function malePfeile() {
    for (const p of PFEILE) { const s = view.s, [rx, ry] = zuRicht(p.w), flug = Math.min(1, p.t / 0.07), b = p.bis || 24, spitze = lerp(1, b, flug), al = clamp(1 - (p.t - 0.06) / 0.3, 0, 1); if (al <= 0) continue; const x0 = view.ox + rx * s * lerp(0.9, b * 0.5, clamp((p.t - 0.05) / 0.3, 0, 1)), y0 = view.oy + ry * s * lerp(0.9, b * 0.5, clamp((p.t - 0.05) / 0.3, 0, 1)), x1 = view.ox + rx * s * spitze, y1 = view.oy + ry * s * spitze, v = g.createLinearGradient(x0, y0, x1, y1); v.addColorStop(0, "rgba(255,240,200,0)"); v.addColorStop(1, `rgba(255,246,220,${0.95 * al})`); g.strokeStyle = v; g.lineCap = "round"; g.lineWidth = s * 0.16 * al; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); if (flug < 1) { g.save(); g.translate(x1, y1); g.scale(s, s); g.rotate(Math.atan2(ry, rx)); pfeil(g, 0, 0, 1); g.restore(); } }
  }

  // ---- Tauben, Regen, Schnee, Glühwürmchen ----------------------------------
  const TAUBEN = [[-2.25, 1.9], [-1.75, 2.15], [2.1, 2.05], [2.6, 1.75]].map(([x, y], i) => ({ x, y, hx: x, hy: y, i, auf: 0, zu: 0 }));
  function taubenTakt(dt) { for (const q of TAUBEN) { if (q.auf > 0) q.auf = Math.max(0, q.auf - dt); else if (Math.random() < dt * 0.3) { q.hx = (q.i < 2 ? -2.1 : 2.3) + zufallig(-0.5, 0.5); q.hy = 1.9 + zufallig(-0.25, 0.25); } const k = 1 - Math.exp(-dt * 2.2); q.zu = q.hx - q.x; q.x += q.zu * k; q.y += (q.hy - q.y) * k; } }
  const scheuche = () => { for (const q of TAUBEN) if (q.auf <= 0 && Math.random() < 0.55) q.auf = zufallig(0.7, 1.1); };
  function taube(c, k, auf, fl) { c.fillStyle = "#5d6178"; c.beginPath(); c.ellipse(0, 0, 0.17, 0.1, -0.15, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.12, 0); c.lineTo(-0.3, 0.05); c.lineTo(-0.1, 0.07); c.fill(); c.fillStyle = "#454a63"; c.beginPath(); c.ellipse(0.14, -0.12, 0.065, 0.065, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0.1, -0.1); c.lineTo(0.18, -0.06); c.lineTo(0.12, 0.04); c.fill(); c.fillStyle = "#f0a04a"; c.fillRect(0.195, -0.125, 0.06, 0.025); c.fillStyle = "#8f93aa"; if (auf) { c.beginPath(); c.moveTo(-0.08, -0.02); c.quadraticCurveTo(-0.1, -0.3 * fl, -0.26, -0.34 * fl); c.quadraticCurveTo(0.04, -0.3 * fl, 0.08, 0); c.fill(); } else { c.beginPath(); c.ellipse(-0.04, -0.01, 0.12, 0.06, -0.1, 0, TAU); c.fill(); linieW(c, "#d9745a", 0.02, [0, 0.09, 0, 0.16]); } }
  function maleTauben() { for (const q of TAUBEN) { const h = q.auf > 0 ? Math.sin(clamp(q.auf, 0, 1) * Math.PI) * 1.1 : 0, pick = q.auf <= 0 && Math.sin(state.zeit * 2.3 + q.i * 2) > 0.5 ? 0.3 : 0; inBild(view.ox + q.x * view.s, view.oy + (q.y - h) * view.s, (c) => { c.scale(q.zu < -0.02 || (Math.abs(q.zu) < 0.02 && q.i % 2) ? -1 : 1, 1); c.rotate(pick); taube(c, 0, q.auf > 0, Math.sin(state.zeit * 34 + q.i)); }); } }
  let regen = 0, schnee = 0, wuermer = 0;
  function wetterTakt(S, dt) { const k = 1 - Math.exp(-dt * 1.1); regen += ((S.wetter === "regen" ? 1 : 0) - regen) * k; schnee += ((S.wetter === "schnee" ? 1 : 0) - schnee) * k; wuermer += ((S.wetter === "nacht" ? 1 : 0) - wuermer) * k; }
  function maleWetter() {
    const W = view.cssW, H = view.cssH, u = state.zeit, viel = clamp(W * H / 260000, 0.7, 3) * (ruhig() ? 0.5 : 1);
    if (regen > 0.03) { const n = Math.round(95 * viel * regen); g.strokeStyle = "rgba(206,224,240,.42)"; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < n; i += 1) { const v = 1.5 + streu(i) * 0.7, t = (u * v + streu(i * 3)) % 1, x = (streu(i * 7) * 1.15 - t * 0.08) * W, y = t * (H + 40) - 20, l = 10 + streu(i * 5) * 16; g.moveTo(x, y); g.lineTo(x - l * 0.16, y + l); } g.stroke(); g.strokeStyle = "rgba(206,224,240,.4)"; g.beginPath(); for (let i = 0; i < n * 0.35; i += 1) { const t = (u * 2.6 + streu(i * 11)) % 1, j = Math.floor(u * 2.6 + streu(i * 11)), x = streu(i * 13 + j) * W, y = view.oben + streu(i * 17 + j * 3) * (H - view.oben); g.moveTo(x + 2 + t * 5, y); g.ellipse(x, y, 2 + t * 5, (2 + t * 5) * 0.4, 0, 0, TAU); } g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1; }
    if (schnee > 0.03) { g.fillStyle = "#f4f8ff"; for (let i = 0; i < 90 * viel * schnee; i += 1) { const t = (u * (0.07 + streu(i) * 0.06) + streu(i * 3)) % 1, x = ((streu(i * 7) + Math.sin(u * 0.6 + i) * 0.02 + 1) % 1) * W, r = 1 + streu(i * 5) * 2.2; g.globalAlpha = 0.5 + streu(i * 9) * 0.4; g.beginPath(); g.arc(x, t * (H + 20) - 10, r, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    if (wuermer > 0.03) for (let i = 0; i < 16; i += 1) { const x = (streu(i * 3) + Math.sin(u * 0.23 + i * 1.9) * 0.07) * W, y = view.oben + (streu(i * 5) + Math.sin(u * 0.31 + i) * 0.05) * (H - view.oben), a = Math.max(0, Math.sin(u * 1.1 + i * 2.3)) * wuermer; if (a < 0.05) continue; g.globalAlpha = a * 0.3; g.fillStyle = "#e6f08a"; oval(g, x, y, 6, 6); g.fill(); g.globalAlpha = a; g.fillStyle = "#fbffc8"; oval(g, x, y, 1.7, 1.7); g.fill(); } g.globalAlpha = 1;
  }

  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0, wx = Math.sin(state.zeit * 71) * wackel * view.dpr, wy = Math.cos(state.zeit * 57) * wackel * view.dpr;
    const [z, kx, ky] = kamera(S), d = view.dpr;
    g.setTransform(z, 0, 0, z, kx * d, ky * d); if (grundAlt && blende < 1) { g.drawImage(grundAlt, 0, 0); g.globalAlpha = weich(blende); } g.drawImage(grund, 0, 0); g.globalAlpha = 1;
    g.setTransform(d * z, 0, 0, d * z, kx * d + wx, ky * d + wy); maleSee(g, state.zeit); maleWelt(S, f); maleTeile(); if (z > 1) g.setTransform(d, 0, 0, d, 0, 0); maleWetter();
  }
  // Am Schluss geht der Blick zuerst dorthin, wo das letzte Herz bricht, dann zu Amor: [Vergrösserung, Verschiebung]
  function kamera(S) {
    if (!S.aus || !state.endet || state.grund === "zeit" || ruhig() || !S.letzte) return [1, 0, 0]; const t = state.zeit - state.endet, L = S.letzte, [ax, ay] = zuBild(L.a.x, L.a.y), [bx, by] = L.b ? zuBild(L.b.x, L.b.y) : [ax, ay], k = weich((t - (state.dauerSchluss - 1.55)) / 0.6), auf = weich(t / 0.4), z = 1 + (L.b ? clamp(0.75 - Math.hypot(ax - bx, ay - by) / view.s * 0.05, 0.3, 0.6) : 0.55) * auf + 0.15 * k;
    const x = lerp((ax + bx) / 2, view.ox, k), y = lerp((ay + by) / 2, view.oy + 0.3 * view.s, k), W = view.cssW, H = view.cssH; return [z, clamp(W / 2 - x * z, W - W * z, 0), clamp(H * 0.52 - y * z, H - H * z, 0)];
  }
  function maleWelt(S, f) {
    const s = view.s, L = [], schatten = ZEITEN[grundZeit].schatten, am = state.demo ? state.demo.ziel : state.ziel;
    for (const q of S.leute) { const [X, Y] = zuBild(lerp(q.px, q.x, f), lerp(q.py, q.y, f)); L.push({ y: Y, m: () => maleJemand(S, q, X, Y) }); g.fillStyle = schatten; schattenVon(g, X, Y + 0.88 * s); if (q.art === "hund" && q.lage !== kern.LAGE.LAEUFT) { const [HX, HY] = zuBild(lerp(q.phx, q.hx, f), lerp(q.phy, q.hy, f)); L.push({ y: HY - 0.1 * s, m: () => maleHund(q, X, Y, HX, HY, f) }); } }
    if (S.band) for (let i = 0; i < K.BAND; i += 1) { const B = S.band, x = lerp(B.px, B.x, f), [bx, by] = kern.bandOrt({ ...B, x }, i), [X, Y] = zuBild(bx, by), r = view.quer ? 1 : B.d; g.fillStyle = schatten; schattenVon(g, X, Y + 0.88 * s, 1.1); L.push({ y: Y, m: () => maleMusiker(i, X, Y, r, state.zeit + (i % 2) * 0.02, state.blech && state.blech.i === i && state.zeit - state.blech.t < 3) }); }
    for (const z of SZENEN) L.push({ y: view.oy + (z.my ?? z.ay) * s, m: () => maleSzeneVon(z) });
    for (const [x, y] of LATERNEN) L.push({ y: zuBild(x, y)[1] - 0.02, m: () => maleLaterne(x, y) });
    L.sort((a, b) => a.y - b.y); maleBrunnen(S); for (const q of L) q.m();
    if (am.an && !S.aus) maleLinie(S, am.w); malePfeile(); const [rx, ry] = zuRicht(am.w); maleAmor(Math.atan2(ry, rx), am.spann, state.stein); maleHerzen(S); if (!S.aus) maleTauben(); else maleSchluss(S); PREISE.length = 0; for (const z of SZENEN) { malePreis(z); maleHeil(z); }
  }
  // Der Abend ist gelaufen: Amor ist wieder aus Stein, und eine Taube setzt sich ihm auf den Kopf.
  function maleSchluss() {
    maleTauben(); const t = state.zeit - state.endet - (state.dauerSchluss - 1.15); if (t < 0) return; const k = weich(t / 0.55), x = lerp(-3.4, 0.02, k), y = lerp(-3.2, -0.84, k) - Math.sin(k * Math.PI) * 0.4; inBild(view.ox + x * view.s, view.oy + y * view.s, (c) => { c.scale(1.35, 1.35); taube(c, 0, k < 1, Math.sin(state.zeit * 34)); });
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    if (!S.ereignis.length) return; const demo = Boolean(state.demo);
    for (const e of S.ereignis) {
      if (e.art === "ende") { schluss(S, e); continue; } if (state.stumm) continue;
      if (e.w !== undefined) { PFEILE.push({ w: e.w, bis: e.bis, t: 0 }); state.sehne = 1; state.nachlad = 0; state.schlag = 1; const z = demo ? state.demo.ziel : state.ziel; z.w = e.w; z.spann = 0; ton("amor.schuss"); scheuche(); zittern(8); }
      if (e.art === "paar") { szene("paar", e, { d: e.d, wert: e.wert, mal: e.mal, heilt: e.heilt, ohne: demo }); ton("amor.treffer"); window.setTimeout(() => ton("amor.treffer", { hoehe: 0.86 }, 0), 70); ton("amor.paar", { hoehe: 1, schritte: e.d, mal: e.mal }); ruck(0.2 + e.d * 0.035); zittern(14); }
      else if (e.art === "falsch") { szene("streit", e); ton("amor.treffer"); window.setTimeout(() => ton("amor.treffer", { hoehe: 0.86 }, 0), 70); }
      else if (e.art === "einzel") ton("amor.einzel"); else if (e.art === "blech") { state.blech = { i: e.band, t: state.zeit }; ton("amor.blech"); ruck(0.3); } else if (e.art === "daneben") ton("amor.daneben");
      else if (e.art === "traurig") ton("amor.seufzer", { hoehe: e.q.dame ? 1.25 : 1 }); else if (e.art === "heim") szene("heim", { a: { ...e.q } }); else if (e.art === "zerrt") ton("amor.hund", {}, 2500); else if (e.art === "wetter" && e.was === "regen") ton("amor.donner");
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden; danach kommt die Tafel.
  const endeDauer = (grund) => (grund === "zeit" ? 0.06 : grund === "falsch" ? 2.6 : 2.3);
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; state.dauerSchluss = endeDauer(e.grund);
    allesLos();
    if (state.stumm) return;
    if (e.grund !== "zeit") { window.setTimeout(() => ton("amor.ende"), 1000 * (state.dauerSchluss - 1.6)); window.setTimeout(() => ton("amor.taube"), 1000 * (state.dauerSchluss - 0.75)); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * state.dauerSchluss);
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
  /*
   * Die Linie geht immer von Amor durch den Finger. Aufsetzen, ziehen, bis sie
   * stimmt, loslassen: Der Pfeil fliegt genau dort. Wo auf der Linie der Finger
   * liegt, ist gleich – nah bei Amor verdeckt er niemanden. Am Computer zeigt die
   * Maus, und ein Klick schiesst; Pfeiltasten drehen, die Leertaste schiesst.
   */
  const finger = { id: null, x: 0, y: 0, ab: 0, erst: false, zug: 0, spur: [] }, maus = { da: false }, tasten = new Set();
  const allesLos = () => { finger.id = null; tasten.clear(); };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Die Richtung durch einen Punkt im Bild; zu nah bei Amor gilt die alte.
  function richtungVon(x, y) { const [wx, wy] = zuWelt(x, y); if (Math.hypot(wx, wy) < 0.45) return state.ziel.w; return clamp(Math.atan2(wx, wy), -K.WMAX, K.WMAX); }
  function zielen(x, y) { state.ziel.w = richtungVon(x, y); state.ziel.an = true; }
  // Jetzt: Liegt der nächste Pfeil noch nicht auf der Sehne, fliegt er, sobald er es tut.
  function schuss(w) { if (state.phase !== "spiel" || state.endet || state.autopilot) return; if (state.S.tick < state.S.wieder) { state.gleich = w; return; } state.gleich = null; handle(TU.PFEIL, kern.pAus(w)); }
  function fingerAn(id, x, y, erst = false) { Object.assign(finger, { id, x, y, ab: performance.now(), erst, zug: 0, spur: [[performance.now(), x, y]] }); zielen(x, y); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.zug += Math.hypot(x - finger.x, y - finger.y); finger.x = x; finger.y = y; finger.spur.push([performance.now(), x, y]); if (finger.spur.length > 24) finger.spur.shift(); zielen(x, y); }
  function fingerAus(id, gilt = true, mitMaus = false) {
    if (finger.id !== id) return; finger.id = null; const ms = performance.now();
    // Wer ruhig zielt, dem rollt der Finger beim Abheben ein wenig weg: Dann gilt, wo er eben noch lag.
    if (!mitMaus && gilt) { const vor = finger.spur.filter((q) => ms - q[0] > 45 && ms - q[0] < 400), q = vor[vor.length - 1]; if (q && Math.hypot(q[1] - finger.x, q[2] - finger.y) < 9) zielen(q[1], q[2]); }
    // Der allererste Tipp beginnt nur die Runde; wer dabei schon zielt, schiesst auch.
    if (gilt && !(finger.erst && finger.zug < 14 && ms - finger.ab < 260)) schuss(state.ziel.w); if (!mitMaus) state.ziel.an = false;
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const erst = state.phase === "bereit"; maus.da = event.pointerType === "mouse";
    if (erst) { if (shell.live) return; losGehts(); } if (state.phase !== "spiel" || state.endet || finger.id !== null) return; fingerAn(event.pointerId, ...ortIm(event), erst);
  });
  window.addEventListener("pointermove", (event) => {
    if (finger.id === event.pointerId) { const l = event.getCoalescedEvents?.() || []; for (const e of l.length ? l : [event]) fingerZug(event.pointerId, ...ortIm(e)); return; }
    if (event.pointerType === "mouse" && state.phase === "spiel" && !state.endet && finger.id === null) { maus.da = true; zielen(...ortIm(event)); }
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId, true, event.pointerType === "mouse"));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId, false));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  // Quer zeigt Amor nach rechts: Da drehen auch Auf und Ab.
  const DREHT = { ArrowLeft: -1, ArrowRight: 1, KeyA: -1, KeyD: 1, ArrowUp: -1, ArrowDown: 1, KeyW: -1, KeyS: 1 };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const d = DREHT[event.code], los = event.code === "Space" || event.code === "Enter"; if (!d && !los) return;
    if (state.phase === "bereit" && !shell.live && !event.repeat) { event.preventDefault(); losGehts(); state.ziel.an = true; if (d) tasten.add(event.code); return; }
    if (state.phase !== "spiel") return; event.preventDefault(); if (event.repeat) return; if (d) { tasten.add(event.code); state.ziel.an = true; state.dreh = 0; } else schuss(state.ziel.w);
  });
  document.addEventListener("keyup", (event) => tasten.delete(event.code));
  // Wohin Amor zeigt, wenn nicht gerade eine Hand führt
  function zielTakt(dt) {
    const Z = state.demo ? state.demo.ziel : state.ziel, P = state.demo ? state.demo.P : state.autopilot; let soll = null;
    if (P) { soll = P.plan ? P.w : null; Z.an = Boolean(P.plan); } else if (state.phase === "zuschauen") { const n = zugListe[zugNaechster]; if (n && n.art === TU.PFEIL && n.a - state.S.tick < 45) soll = kern.winkelAus(n.p); Z.an = soll !== null; }
    else if (tasten.size && state.phase === "spiel" && !state.endet) { let d = 0; for (const t of tasten) d += DREHT[t]; state.dreh = Math.min(1, state.dreh + dt * 2.6); Z.w = clamp(Z.w + Math.sign(d) * (0.25 + 1.5 * state.dreh) * dt, -K.WMAX, K.WMAX); }
    if (soll !== null) { const k = 1 - Math.exp(-dt * 16); Z.w += (soll - Z.w) * k; }
    Z.spann += ((Z.an ? 1 : 0) - Z.spann) * (1 - Math.exp(-dt * (Z.an ? 22 : 8))); state.sehne = Math.max(0, state.sehne - dt * 4.5); state.nachlad = Math.min(1, state.nachlad + dt * 6); state.schlag = Math.max(0, state.schlag - dt * 4);
    if (state.gleich !== null && state.S && state.S.tick >= state.S.wieder) schuss(state.gleich);
    if (state.endet && state.grund !== "zeit") state.stein = clamp((state.zeit - state.endet - (state.dauerSchluss - 1.75)) / 0.7, 0, 1);
  }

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
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [20, 5, 8], DEMO_S = 30, demoDa = (S) => S.tick * K.TAKT_MS > 40000 && S.leute.length >= 8;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "zeigt", saat }), rest: 0, bis: 0, ziel: { w: 0, an: false, spann: 0 } };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; SZENEN.length = 0; PFEILE.length = 0; TUT.clear(); if (!S) return;
    Object.assign(state, { herzBild: S.herzen, stein: 0, blech: null, gleich: null, sehne: 0, nachlad: 1, schlag: 0 }); bruch.fill(-9); wasser = S.serie; const nass = S.wetter === "regen" ? 1 : 0; regen = nass; schnee = S.wetter === "schnee" ? 1 : 0; wuermer = S.wetter === "nacht" ? 1 : 0;
    if (canvas && grund && S.wetter !== grundZeit) { grundZeit = S.wetter; vormalen(); } grundAlt = null; blende = 1; licht = ZEITEN[S.wetter].licht; lang = ZEITEN[S.wetter].lang; leuteTakt(S, 0.5);
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    const S = lauf(); if (S) { leuteTakt(S, dt); if (!S.aus) zeitTakt(S, dt); wetterTakt(S, dt); } zielTakt(dt); szenenTakt(dt); taubenTakt(dt); teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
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
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; state.ziel = { w: 0, an: false, spann: 0 }; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt amo-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Triff mit einem Pfeil zwei Herzen derselben Farbe: ziehen zielt, loslassen schiesst. Je weiter auseinander, desto mehr Punkte.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const farbeVon = (q) => STOFF[q.f].n;
  function grundSatz(S) { const q = S.letzte; if (S.grund === "falsch" && q) return `${farbeVon(q.a)} und ${farbeVon(q.b)} passten nicht`; if (S.grund === "heim" && q) return `${q.a.dame ? "Die Dame" : "Der Herr"} in ${farbeVon(q.a)} ging allein heim`; return ""; }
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
      rechnung: S.paare && punkte > S.grund1 ? [{ was: S.paare === 1 ? "Ein Paar" : `${S.paare} Paare`, punkte: S.grund1 }, { was: "Aus den Serien", punkte: punkte - S.grund1 }] : null,
      detail: [grundSatz(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Amor", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "cupidArrow", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "cupidArrow", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer in den ersten zwanzig Sekunden kommt und wohin – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < n; i += 1) { for (let k = 0; k < 30; k += 1) kern.schritt(S); S.ereignis.length = 0; l.push(S.leute.map((q) => `${q.f}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")); } return l.join(" | "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappAmor = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, maus, richtungVon, schuss, zuBild, zuWelt, zuRicht, anfang, schluss, grundSatz, STOFF, SZENEN, HERZORT,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
