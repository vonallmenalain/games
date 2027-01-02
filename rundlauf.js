/*
 * rundlauf.js – Rundlauf
 * ---------------------------------------------------------------------------
 * Pingpong-Rundlauf wie auf dem Pausenplatz: Sechs rennen um den Tisch, jeder
 * schlägt einmal und rennt ans andere Ende. Drücken holt aus, Loslassen
 * schlägt: kurz getippt flach und schnell, länger gehalten hoch. Flache Bälle
 * geben mehr Punkte und werfen andere hinaus, hohe lassen Zeit zum Rennen.
 *
 * An jedem Ende steht man an; wer schlägt, stellt sich drüben hinten an. Steht
 * dort niemand mehr, kommt der eigene Ball zu einem selbst. So wird es von
 * selbst schwerer: Je weniger übrig sind, desto öfter ist man dran, und am
 * Schluss spielt man allein gegen sich selbst. Dort gibt jeder Ball fünf Punkte
 * mehr als der vorige und fliegt schneller. Ganz hoch geschlagen – eine Kerze –
 * steigt der Ball in die Wolken und kommt an einem andern Ort herunter, bei den
 * nächsten fünf. Gierig weiterspielen oder weiterziehen: Das ist der Entscheid.
 *
 * Punkte: je Schlag 1 (ganz hoch) bis 4 (flach), mal die Hitze des Ballwechsels;
 * ein Hinauswurf 10, an jedem Ort 5 mehr; allein 5, 10, 15 … Genau getroffen
 * zählt ein Schlag doppelt. Solange man noch keinen Ball getroffen hat, kostet
 * ein verpasster nichts: Zweimal kommt gleich ein neuer.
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
    const TU = { START: 0, HOLEN: 1, SCHLAG: 2, LASSEN: 3, SCHLUSS: 7 };
    /*
     * Masse in Metern und Sekunden. Der Tisch liegt der Länge nach auf y: Seite 0
     * bei y < 0, Seite 1 bei y > 0. Gerannt wird gegen den Uhrzeiger, rechts hinauf,
     * links herunter. Jeder Läufer hat eine Seite, zu der er will, und den Rest des
     * Wegs dorthin (1 = halbe Runde, von einem Schlagplatz zum andern).
     */
    const K = {
      TAKT_MS, TISCH: 0.76, LANG: 1.37, BREIT: 0.7625, NETZ: 0.1525, G: 9.81,
      TIPP: 0.11, VOLL: 0.48,             // so lange gehalten ist flach, so lange ganz hoch
      LAUF: 1.05, REICH: 0.1, LUECKE: 0.125, // Sekunden für die halbe Runde; so nah reicht ein Hechtsprung; Abstand beim Anstehen
      GESCHENKT: 2, TOCK: 0.6, KERZE: 0.96, KERZE_S: 2.5, SPERRE: 15, ORTE: 6,
      // Aufschlag: so lange ist der aufgeworfene Ball in der Luft (selber, die andern), so weit darf man danebenliegen
      // (zu früh, zu spät), so viele Würfe hat man, und nach so vielen Sekunden wirft man von selbst auf.
      WURF: 0.9, WURF_ANDERE: 0.66, WURF_G: 6, WURF_FRUEH: 0.26, WURF_SPAET: 0.16, WUERFE: 2, WARTET: 8,
    };
    // Die Mitspieler: lauf = Sekunden für die halbe Runde, nerv = wie leicht ein scharfer Ball sie hinauswirft,
    // h = wie hoch sie spielen (von, bis)
    const TYP = {
      n: { lauf: 1.05, nerv: 1, h: [0.1, 0.34] },   // spielt, was kommt
      s: { lauf: 0.96, nerv: 0.8, h: [0, 0.05] },    // schmettert: flach und schnell
      a: { lauf: 1.02, nerv: 0.95, h: [0.2, 0.42] }, // schneidet an: Der Ball bleibt nach dem Aufsprung stehen
      t: { lauf: 1.3, nerv: 1.7, h: [0.5, 0.72] },   // träge: immer hoch
    };
    // Wer an welchem Ort dazukommt: Pausenplatz, Badi, Dorffest, Turnhalle, Lehrerzimmer bei Flutlicht, Altersheim
    const LEUTE = ["ntnsn", "nstnn", "antna", "snsas", "natsa", "aasta"];

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        ort: 0, seitOrt: 0, L: [], Q: [[], []], bank: [], ich: null, naechsteId: 1,
        ball: null, ballNr: 0, pause: 12, zuNaechst: 1, hitze: 1, schlaege: 0, meine: 0, geschenkt: 0, solo: 0, allein: false,
        holt: false, holtSeit: 0, sperre: 0, versuch: 0, puffer: null, bereit: 0, fehlwurf: 0, wind: 0, windZiel: 0,
        sP: 0, rP: 0, aP: 0, raus: 0, meist: 0,
      };
      S.ich = { id: 0, typ: "ich", fig: -1, ich: true, seite: 0, rest: K.LUECKE, pr: K.LUECKE, lauf: K.LAUF };
      S.L.push(S.ich); leuteHolen(S);
      // Drüben schlägt einer auf, dann ist man schon selbst dran: gut zwei Sekunden nach dem Start.
      const [a, b, c, d, e] = S.L.slice(1).map((p) => p.id); S.Q = [[0, a, b], [c, d, e]]; aufstellen(S); return S;
    }
    const wer = (S, id) => { for (const p of S.L) if (p.id === id) return p; return null; };
    function leuteHolen(S) { const l = LEUTE[S.ort % K.ORTE]; for (let i = 0; i < 5; i += 1) S.L.push({ id: S.naechsteId++, typ: l[i], fig: i, ich: false, seite: 0, rest: 0, pr: 0, lauf: TYP[l[i]].lauf * (1 - 0.012 * Math.min(8, S.ort)) }); }
    function aufstellen(S) { for (let s = 0; s < 2; s += 1) S.Q[s].forEach((id, k) => { const p = wer(S, id); p.seite = s; p.rest = p.pr = k * K.LUECKE; }); }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // --- Was mit der Zeit schwerer wird -----------------------------------------
    // Tempo der Gegend; n = eigene Schläge
    const tempo = (S) => 1 + 0.085 * Math.min(6, S.ort) + 0.045 * Math.max(0, S.ort - 6);
    const fenster = (S) => { const n = S.meine; return n < 50 ? lerp(0.25, 0.13, n / 50) : Math.max(0.055, 0.13 - (n - 50) * 0.0006); };
    const genau = (S) => Math.max(0.032, 0.05 - S.meine * 0.00025);
    // So schnell ist der Ball im Augenblick (Gegend × Hitze des Ballwechsels)
    const fahrt = (S) => tempo(S) * S.hitze;
    // Die ersten Schläge sind gemütlicher – für alle gleich, nicht nur für einen selbst.
    const ruhe = (S) => 1 + 0.16 * Math.max(0, 1 - S.meine / 12);
    // Sekunden in der Luft je Höhe h (0 flach, 1 ganz hoch). Alle spielen im selben Tempo: Ein Ball unter den andern
    // fliegt genauso lange wie einer zu einem selbst. Schneller wird es für alle zusammen.
    const flugZeit = (S, h) => Math.max(0.4, (0.58 + 0.62 * h) * ruhe(S) / fahrt(S));
    // Die eigenen Bälle: flach ein wenig schärfer als die der andern
    const eigenZeit = (S, h) => (S.allein ? (0.56 + 1.24 * h) / Math.min(1.75, tempo(S) * (1 + 0.05 * S.solo)) : Math.max(0.32, (0.46 + 0.74 * h) * ruhe(S) / fahrt(S)));
    // Fliegt der Ball zu einem selbst, bleibt er mit ganz hohem Schlag immer zu erwischen.
    const selbstZeit = (S, h) => (S.allein ? eigenZeit(S, h) : (0.56 + 1.24 * h) / Math.min(1.6, fahrt(S)));
    // Wie hoch man mindestens schlagen muss, um selber rechtzeitig drüben zu sein
    const noetig = (S) => { const T = K.LAUF * (1 - K.REICH * 0.6), t0 = selbstZeit(S, 0), t1 = selbstZeit(S, 1); return clamp((T - t0) / (t1 - t0), 0, 1); };
    const hoehe = (sek) => clamp((sek - K.TIPP) / (K.VOLL - K.TIPP), 0, 1);

    // --- Der Ball ---------------------------------------------------------------
    // Wo er t Sekunden nach dem Schlag ist. Nach dem Treffpunkt (t > T) fliegt er einfach weiter.
    function ballOrt(B, t, o) {
      if (B.wurf) { // aufgeworfen: aus der Hand hinauf und wieder herunter, am Treffpunkt vorbei bis zum Boden
        const k = clamp(t / B.T, 0, 1); o.x = lerp(B.x0, B.x2, k); o.y = lerp(B.y0, B.y2, k); o.z = Math.max(0.03, B.z0 + ((B.z2 - B.z0) / B.T + K.WURF_G * B.T / 2) * t - K.WURF_G / 2 * t * t); return o;
      }
      if (t < B.t1) {
        const k = t / B.t1, tn = clamp((0 - B.y0) / (B.yb - B.y0 || 1), 0.05, 0.95) * B.t1;
        // Ein schneller Ball braucht Drall, damit er über das Netz und doch auf den Tisch kommt.
        const gr = B.hart ? K.G : Math.max(K.G, 2 * (K.TISCH + K.NETZ + 0.07 - lerp(B.z0, K.TISCH, tn / B.t1)) / (tn * (B.t1 - tn)));
        o.x = lerp(B.x0, B.xb, k); o.y = lerp(B.y0, B.yb, k); o.z = lerp(B.z0, K.TISCH + 0.03, k) + gr / 2 * t * (B.t1 - t);
      } else {
        const t2 = B.T - B.t1, q = t - B.t1, v = q / t2, k = v > 1 ? 1 + (v - 1) / (1 + 1.4 * (v - 1)) : v; // am Treffpunkt vorbei bremst er, damit man sieht, wohin er springt
        o.x = lerp(B.xb, B.x2, k); o.y = lerp(B.yb, B.y2, k); o.z = lerp(K.TISCH + 0.03, B.z2, k) + K.G / 2 * q * (t2 - q);
      }
      return o;
    }
    const ORT_Z = { x: 0, y: 0, z: 0 };
    // Der Ball geht weg: von (Nummer), nach Seite zu, zu dem, der dort zuvorderst steht.
    function fliegt(S, von, zu, h, T, aus, o = {}) {
      const an = S.Q[zu][0], r = zu ? 1 : -1, zahl = S.z, B = { nr: ++S.ballNr, von, zu, an, h, t: 0, x0: aus.x, y0: aus.y, z0: aus.z, nass: false, schnitt: false, kante: false, netz: false, kerze: Boolean(o.kerze), auf: Boolean(o.auf), sauber: Boolean(o.sauber), hart: false, tock: false, uebers: false };
      const ort = S.ort % K.ORTE, runde = Math.floor(S.ort / K.ORTE), jung = S.tick - S.seitOrt < 300, w1 = zahl(), w2 = zahl(), w3 = zahl();
      let t1 = o.kerze ? T - 0.5 : T * K.TOCK, t2 = T - t1;
      // Wind (Dorffest): Gegenwind hält den Ball in der Luft, je höher, desto mehr.
      if (S.wind !== 0 && !B.kerze) t1 *= 1 - 0.2 * S.wind * r * (0.35 + h);
      B.erwartet = t1 + t2;
      if (!o.auf && !B.kerze && von !== an) {
        if ((ort === 1 || runde > 0) && !jung && w1 < 0.34) { B.nass = true; t2 *= 0.62; } else if (o.schnitt && an === 0) { B.schnitt = true; t2 = t2 * 1.4 + 0.05; }
        if (S.ort >= 2 && w2 < 0.07) { B.kante = true; t1 += an === 0 ? 0.2 : 0.1; }
      }
      B.t1 = t1; B.T = t1 + t2; B.xb = B.nass ? r * 0.3 : (w3 - 0.5) * 0.5; B.yb = r * (B.nass ? 0.78 : lerp(0.72, 1.02, zahl()) - (B.schnitt ? 0.16 : 0)); B.x2 = -r * 0.1; B.y2 = r * 1.62; B.z2 = 1.0;
      S.ball = B; S.versuch = 0; S.puffer = null; if (!S.allein) S.hitze = clamp(S.hitze + (o.auf ? 0 : h < 0.35 ? 0.055 * (1 - h / 0.35) : -0.4 * (h - 0.35)), 1, 1.5);
      const p = wer(S, an); S.plan = p && !p.ich ? planen(S, B, p) : null; return B;
    }
    // Aufschlag: Wer zuvorderst steht, wirft den Ball selber auf und schlägt ihn, wenn er herunterkommt. Man selbst
    // tippt dafür zweimal: einmal zum Aufwerfen, einmal zum Schlagen.
    function aufschlag(S) {
      const p = wer(S, S.Q[S.zuNaechst][0]); if (p.rest > 0.01) return;
      if (!p.ich) { aufwerfen(S, p); return; }
      if (!S.bereit) { S.bereit = S.tick; S.ereignis.push({ art: "bereit" }); } else if (S.tick - S.bereit >= K.WARTET * HZ) aufwerfen(S, p);
    }
    function aufwerfen(S, p) {
      const r = p.seite ? 1 : -1, T = p.ich ? K.WURF : K.WURF_ANDERE; S.bereit = 0; S.versuch = 0; S.puffer = null; S.hitze = 1; S.sperre = 0;
      S.ball = { nr: ++S.ballNr, von: -1, zu: p.seite, an: p.id, h: 0.5, t: 0, T, t1: T, erwartet: T, x0: r * 0.6, y0: r * 1.52, z0: 1.04, x2: 0, y2: r * 1.56, z2: 1, wurf: true, tock: true, netz: false, kerze: false, sauber: false };
      S.plan = p.ich ? null : planen(S, S.ball, p); S.ereignis.push({ art: "wurf", id: p.id, seite: p.seite });
    }
    // Was ein Mitspieler mit dem Ball macht, steht fest, sobald er geflogen kommt – man sieht es ihm am Ausholen an.
    function planen(S, B, p) {
      const t = TYP[p.typ], zahl = S.z, selbst = S.Q[1 - B.zu].length === 0, w = zahl(), v = zahl();
      let h = lerp(t.h[0], t.h[1], zahl()), schaerfe = (1 - B.h) * S.hitze * (B.sauber ? 1.3 : 1) * (B.von === 0 ? 1 : 0.55), fehlt = (0.05 + 0.5 * Math.max(0, schaerfe - 0.25)) * t.nerv * (S.L.length > 4 ? 1.5 : 1) / (1 + 0.05 * Math.min(8, S.ort));
      if (B.von === -1) fehlt = 0; if (B.kerze) fehlt = 0; if (B.von === p.id) fehlt = 0.24; if (S.schlaege < 4) fehlt = 0;
      const daIn = (p.rest - K.REICH) * p.lauf, spaet = daIn > B.T;
      if (selbst) h = clamp(noetig(S) + 0.1 + 0.25 * zahl(), 0, 1); else if (!S.schlaege) h = 0.2;
      return { h, fehlt: spaet ? "spaet" : w < fehlt ? (B.T < 0.5 ? (v < 0.6 ? "luft" : "netz") : v < 0.5 ? "netz" : "luft") : "", selbst };
    }
    // Ein Schlag am Ort, wo der Ball gerade ist; danach rennt der Spieler los.
    function schlaegt(S, p, h, T, o) {
      const B = S.ball, zu = 1 - p.seite, aus = ballOrt(B, B.t, { x: 0, y: 0, z: 0 }); S.schlaege += 1; o.auf = Boolean(B.wurf);
      S.Q[p.seite].shift(); S.Q[zu].push(p.id); p.seite = zu; p.rest += 1; p.pr = p.rest;
      S.ereignis.push({ art: "klack", id: p.id, h, x: aus.x, y: aus.y, z: aus.z, sauber: Boolean(o.sauber), typ: p.typ, zu, e: o.e || 0, auf: o.auf });
      if (o.netz) { const N = { nr: ++S.ballNr, von: p.id, vorher: B.von, zu, an: -1, h: 0, t: 0, x0: aus.x, y0: aus.y, z0: aus.z, xb: aus.x * 0.5, yb: 0, x2: 0, y2: 0, z2: K.TISCH, t1: 0.26, T: 0.62, erwartet: 0.62, netz: true, hart: true, tock: false, uebers: false }; S.ball = N; S.plan = null; return; }
      fliegt(S, p.id, zu, h, T, aus, o);
    }
    function rausfliegen(S, p, grund) {
      const B = S.ball, von = B.netz ? B.vorher : B.von, mein = von === 0, s = B.netz ? 1 - p.seite : p.seite, plus = mein ? 10 + 5 * Math.min(8, S.ort) : 0;
      for (const q of S.Q) { const i = q.indexOf(p.id); if (i >= 0) q.splice(i, 1); } S.L.splice(S.L.indexOf(p), 1); S.bank.push({ id: p.id, typ: p.typ, fig: p.fig, seit: S.tick });
      if (mein) { S.punkte += plus; S.rP += plus; S.raus += 1; }
      S.ereignis.push({ art: "raus", id: p.id, fig: p.fig, typ: p.typ, grund, mein, punkte: plus, seite: s, rest: p.rest, ball: B });
      S.ball = null; S.plan = null; S.pause = S.L.length === 1 ? 46 : 20;
      // Wer jemanden hinauswirft, hat Aufschlag: Er stellt sich zuvorderst hin.
      const q = wer(S, von) || S.ich, Q = S.Q[q.seite]; Q.splice(Q.indexOf(q.id), 1); Q.unshift(q.id); S.zuNaechst = q.seite;
      if (S.L.length === 1) { S.allein = true; S.solo = 0; S.ereignis.push({ art: "allein" }); }
    }
    // Eine Kerze holt die Nächsten: Der Ball steigt bis in die Wolken und kommt an einem anderen Ort herunter.
    function weiter(S, aus) {
      const zu = S.ich.seite; S.ort += 1; S.seitOrt = S.tick; const bank = S.bank; S.bank = []; S.allein = false; S.hitze = 1; S.solo = 0; S.wind = S.windZiel = 0;
      leuteHolen(S); const [a, b, c, d, e] = S.L.slice(1).map((p) => p.id); S.Q[zu] = [a, 0, b, c]; S.Q[1 - zu] = [d, e]; aufstellen(S);
      S.ereignis.push({ art: "ort", ort: S.ort, bank }); fliegt(S, 0, zu, 1, K.KERZE_S, aus, { kerze: true });
    }

    // --- Der eigene Schlag -------------------------------------------------------
    function treffen(S, h) {
      const B = S.ball, p = S.ich, dt = B.t - B.T, w = B.wurf ? (dt < 0 ? K.WURF_FRUEH : K.WURF_SPAET) : fenster(S), e = dt / w, sauber = (dt < 0 ? -dt : dt) <= genau(S), selbst = S.Q[1 - p.seite].length === 0;
      S.holt = false; S.puffer = null; S.meine += 1; S.fehlwurf = 0;
      // Zu spät und flach: Der Ball bleibt im Netz. Zu früh: Er springt hoch weg.
      if (!B.wurf && h < 0.3 && e > lerp(0.92, 0.66, Math.min(1, S.meine / 60))) { schlaegt(S, p, h, 0, { netz: true, e }); return; }
      const kerze = S.allein && h >= K.KERZE; if (!B.wurf && e < -0.55 && !kerze) h = Math.min(0.9, Math.max(h, (-e - 0.55) * 1.5));
      let plus;
      if (S.allein) { S.solo += 1; plus = 5 * S.solo; if (S.solo > S.meist) S.meist = S.solo; } else plus = Math.round((1 + 3 * (1 - h)) * S.hitze);
      if (sauber) plus *= 2; S.punkte += plus; if (S.allein) S.aP += plus; else S.sP += plus;
      const ort = ballOrt(B, B.t, ORT_Z); S.ereignis.push({ art: "punkte", n: plus, sauber, x: ort.x, y: ort.y, z: ort.z, solo: S.allein ? S.solo : 0, kerze });
      if (kerze) { const aus = { x: ort.x, y: ort.y, z: ort.z }; S.Q[p.seite].shift(); p.seite = 1 - p.seite; S.ereignis.push({ art: "klack", id: 0, h: 1, x: aus.x, y: aus.y, z: aus.z, sauber, typ: "ich", zu: p.seite, kerze: true, e }); weiter(S, aus); return; }
      schlaegt(S, p, h, (selbst ? selbstZeit(S, h) : eigenZeit(S, h)) * (sauber && !selbst ? 0.9 : 1), { sauber, e });
    }

    // Eine Handlung. Falsch heisst: Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      // Hat man selber Aufschlag, wirft der erste Tipp den Ball auf. Sein Loslassen bedeutet nichts.
      if (art === TU.HOLEN && !S.ball && S.Q[S.zuNaechst][0] === 0) { if (!S.bereit || S.holt) return false; aufwerfen(S, S.ich); return true; }
      if (art === TU.HOLEN) { if (S.holt) return false; S.holt = true; S.holtSeit = S.tick; S.ereignis.push({ art: "holen" }); return true; }
      if (art === TU.LASSEN) { if (!S.holt) return false; S.holt = false; return true; }
      if (art === TU.SCHLAG) {
        if (!S.holt) return false; S.holt = false; const h = hoehe((S.tick - S.holtSeit) * DT), B = S.ball;
        if (B && B.an === 0 && !B.kerze && S.Q[B.zu][0] === 0) {
          const dt = B.t - B.T, frueh = B.wurf ? K.WURF_FRUEH : Math.min(fenster(S) * 0.9, (B.T - B.t1) * 0.85);
          if (dt >= -frueh && S.tick >= S.sperre) { if (S.ich.rest <= K.REICH) treffen(S, h); else { S.puffer = { h }; S.ereignis.push({ art: "hecht" }); } return true; }
          // Klar zu früh: ins Leere. Wer danach kurz durchatmet, darf noch einmal.
          S.versuch += 1; S.sperre = S.tick + K.SPERRE;
        }
        S.ereignis.push({ art: "luft", id: 0, h }); return true;
      }
      return false;
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1;
      for (const p of S.L) { const s = S.Q[p.seite], ziel = (s[0] === p.id ? 0 : s[1] === p.id ? 1 : s.indexOf(p.id)) * K.LUECKE; p.pr = p.rest; if (p.rest > ziel) p.rest = Math.max(ziel, p.rest - DT / p.lauf); else if (p.rest < ziel) p.rest = Math.min(ziel, p.rest + DT / p.lauf * 0.5); }
      if (S.ort % K.ORTE === 2 || S.ort > 6) { if (S.tick % 300 === 0) S.windZiel = [-1, 0, 1, 1, -1][Math.floor(S.z() * 5)]; S.wind = Math.abs(S.windZiel - S.wind) < 0.02 ? S.windZiel : S.wind + (S.windZiel > S.wind ? 0.016 : -0.016); }
      const B = S.ball;
      if (!B) { S.pause -= 1; if (S.pause <= 0) aufschlag(S); return; }
      B.t += DT;
      if (B.netz) { if (!B.tock && B.t >= B.t1) { B.tock = true; S.ereignis.push({ art: "netz" }); } if (B.t >= B.T) { if (B.von === 0) ende(S, "netz"); else rausfliegen(S, wer(S, B.von), "netz"); } return; }
      if (B.kante && !B.uebers && B.t >= B.t1 * 0.55) { B.uebers = true; S.ereignis.push({ art: "kante" }); }
      if (!B.tock && B.t >= B.t1) { B.tock = true; S.ereignis.push({ art: "tock", x: B.xb, y: B.yb, nass: B.nass, kerze: B.kerze, T: B.T - B.t1 }); }
      if (B.an === 0) {
        if (S.puffer && S.ich.rest <= K.REICH) { treffen(S, S.puffer.h); return; }
        if (B.t <= B.T + (B.wurf ? K.WURF_SPAET : fenster(S))) return;
        // Am eigenen Aufschlag vorbei: Man hat zwei Würfe.
        if (B.wurf) { S.fehlwurf += 1; if (S.fehlwurf >= K.WUERFE) { ende(S, "aufschlag"); return; } S.ball = null; S.pause = 34; S.zuNaechst = S.ich.seite; S.ereignis.push({ art: "nochmal", ball: B }); return; }
        // Eingespielt wird ohne Folgen: Vor dem ersten eigenen Treffer gibt es zweimal einen neuen Ball.
        if (!S.meine && S.geschenkt < K.GESCHENKT) { S.geschenkt += 1; S.ball = null; S.plan = null; S.puffer = null; S.pause = 26; S.zuNaechst = 1 - S.ich.seite; S.ereignis.push({ art: "nochmal", ball: B }); return; }
        ende(S, S.puffer || S.ich.rest > K.REICH ? "spaet" : S.holt ? "lang" : S.versuch ? "luft" : "nichts");
      } else if (B.t >= B.T) {
        const p = wer(S, B.an), P = S.plan; if (!P.fehlt) { const sch = p.typ === "s", T = P.selbst ? selbstZeit(S, P.h) : Math.max(flugZeit(S, P.h) * (sch ? 0.92 : 1), reicht(S, S.Q[1 - p.seite][0])); schlaegt(S, p, P.h, T, { schnitt: p.typ === "a" && !P.selbst }); } else if (P.fehlt === "netz") schlaegt(S, p, 0, 0, { netz: true }); else rausfliegen(S, p, P.fehlt);
      }
    }
    // So lange muss ein Ball mindestens fliegen, damit der Nächste ihn noch erreicht.
    const reicht = (S, an) => { const q = wer(S, an); return q && !q.ich ? (q.rest - K.REICH) * q.lauf + 0.05 : 0; };

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => { const B = S.ball; return [S.tick, S.punkte, B ? B.nr : -1, B ? Math.round(B.t * 1e6) : S.pause, B ? Math.round(B.T * 1e6) : 0, B ? B.an : -2, S.L.length, S.ort, S.solo, Math.round(S.hitze * 1e6), Math.round(S.ich.rest * 1e6), S.ich.seite, S.holt ? S.holtSeit : -1, S.meine, S.versuch, S.geschenkt, S.bereit, S.fehlwurf]; };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und zittriger Hand als nachgebildeter Mensch.
    // verzug: Schritte, bis er einen Ball gesehen hat; streu, halt: Fehler beim Loslassen und beim Halten (s);
    // irrt: so oft spielt er die falsche Höhe; gier: so viele Bälle spielt er allein
    const GUETE = {
      neuling: { verzug: 32, streu: 0.1, halt: 0.11, irrt: 0.3, gier: 2, flach: 0.55 }, geuebt: { verzug: 20, streu: 0.064, halt: 0.07, irrt: 0.09, gier: 4, flach: 0.8 },
      koenner: { verzug: 14, streu: 0.041, halt: 0.04, irrt: 0.02, gier: 7, flach: 0.95 }, perfekt: { verzug: 5, streu: 0.02, halt: 0.015, irrt: 0, gier: 9, flach: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), nr: -1, ab: 0, holen: -1, los: -1, H: { a: 0, b: 0, c: 0 } }; }
    const streuung = (P) => P.z() + P.z() + P.z() + P.z() - 2; // etwa glockenförmig, Breite 0,58
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const B = S.ball, l = [];
      // Der eigene Aufschlag: kurz sammeln, dann aufwerfen
      if (!B && S.bereit && !S.holt) return S.tick - S.bereit >= P.verzug * 1.5 ? [{ art: TU.HOLEN, p: 0 }] : l;
      if (!B || B.an !== 0 || B.kerze) { if (S.holt) return [{ art: TU.LASSEN, p: 0 }]; return l; }
      if (P.nr !== B.nr) { P.nr = B.nr; P.ab = S.tick + Math.round(P.verzug * (0.8 + 0.4 * P.z()) * (S.Q[1 - S.ich.seite].length ? 1 : 0.5)); P.holen = -1; P.los = -1; P.fehler = streuung(P) * P.streu * 1.73; P.sah = false; P.nochmal = 0; }
      if (P.holen < 0 && S.tick >= P.ab) {
        // Was für ein Ball? Steht drüben niemand, muss er hoch.
        const selbst = S.Q[1 - S.ich.seite].length === 0; let h;
        if (selbst) { const n = noetig(S); h = S.allein && (S.solo >= P.gier || n > 0.72) ? 1.15 : n + 0.16 + 0.16 * P.z(); if (P.z() < P.irrt) h = P.z() * 0.5; } else h = P.z() < P.flach && S.hitze < 1.42 ? -0.1 : 0.2 + 0.5 * P.z();
        const sek = Math.max(0.05, K.TIPP + (K.VOLL - K.TIPP) * h + streuung(P) * P.halt * (h < 0 ? 0.25 : 1)), daIn = Math.max(0, S.ich.rest - K.REICH * 0.5) * K.LAUF, jetzt = B.t;
        const t = Math.min(Math.max(B.erwartet + P.fehler, jetzt + daIn), B.erwartet + (B.wurf ? K.WURF_SPAET : fenster(S)) - 0.035 + P.fehler); P.sek = sek; P.los = S.tick + Math.max(3, Math.round((t - jetzt) * HZ)); P.holen = Math.max(S.tick, P.los - Math.max(2, Math.round(sek * HZ)));
      }
      // Was der Aufsprung verrät (Pfütze, Anschnitt, Netzkante), sieht er erst danach.
      if (P.holen >= 0 && B.tock && !P.sah && B.T !== B.erwartet) { P.sah = true; const neu = S.tick + Math.max(1, Math.round((B.T + P.fehler * 1.25 - B.t) * HZ)), frueh = S.tick + Math.round(P.verzug * 0.45); if (P.los >= frueh) { P.los = Math.max(frueh, neu); P.holen = Math.min(P.holen, P.los - 4); } }
      if (!S.holt && P.holen >= 0 && S.tick >= P.holen && S.tick < P.los) l.push({ art: TU.HOLEN, p: 0 });
      else if (S.holt && S.tick >= P.los) { l.push({ art: TU.SCHLAG, p: 0 }); if (P.nochmal < 1) { P.nochmal += 1; P.holen = S.tick + K.SPERRE - 3; P.los = Math.max(P.holen + 5, S.tick + Math.round((B.T - B.t + P.fehler * 0.5) * HZ)); } else P.holen = P.los = 1e9; }
      return l;
    }

    return { K, DT, HZ, TU, TYP, LEUTE, GUETE, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, ballOrt, fenster, genau, tempo, fahrt, noetig, hoehe, flugZeit, eigenZeit, selbstZeit, wer };
  })();
  // KERN-ENDE

  const host = document.getElementById("rdl-stage");
  if (document.body.dataset.page !== "rundlauf" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("tableRun");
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
    ? cloudApi.register({ key: "lernapp.rundlauf", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    ruck: 0, neuling: false,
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
  // je Ort eine leise Kulisse
  const LUFT = [["rundlauf.hof", 0.28], ["rundlauf.bad", 0.3], ["rundlauf.fest", 0.3], ["rundlauf.halle", 0.16], ["rundlauf.nacht", 0.3], ["rundlauf.garten", 0.22]];
  let luft = null, luftArt = -1;
  function kulissenAn() { kulissenAus(); luftArt = -1; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; luft = null; luftArt = -1; }
  function kulissenTakt(S) {
    if (!S || state.stumm || (state.phase !== "spiel" && state.phase !== "zuschauen")) return; const i = ORTNR(S.ort);
    if (i !== luftArt) { luft?.stop?.(); luftArt = i; luft = klang()?.kulisse?.(LUFT[i][0], { laut: 0 }) || null; kulissen = luft ? [luft] : []; }
    luft?.laut?.(LUFT[i][1] * (S.ball?.kerze ? 0.3 : 1)); luft?.setze?.(S.allein ? 0.75 : 0.45);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand und Kamera
  // ---------------------------------------------------------------------------
  /*
   * Die Welt ist räumlich, in Metern (x quer, y längs zum Tisch, z hinauf). Die
   * Kamera schaut schräg von oben: hochkant der Länge nach, quer von der Seite –
   * zu sehen ist beide Male der ganze Rundlauf. Was nicht zum Tisch gehört
   * (Mauer, Bäume, Zuschauer), steht in den Massen der Kamera: r nach rechts,
   * d in die Tiefe, z hinauf.
   */
  const view = { cssW: 0, cssH: 0, dpr: 1, oben: 56, quer: false, F: 800, D: 7.2, cx: 195, cy: 380, sE: 0.68, cE: 0.73, sP: 0, cP: 1, s: 100 };
  const ZM = 0.5, P = { x: 0, y: 0, k: 1, t: 0 };
  function pk(r, d, z) { const q = z - ZM, t = Math.max(0.8, view.D + d * view.cE - q * view.sE), k = view.F / t; P.x = view.cx + r * k; P.y = view.cy - (d * view.sE + q * view.cE) * k; P.k = k; P.t = t; return P; }
  const pw = (x, y, z) => pk(x * view.cP + y * view.sP, y * view.cP - x * view.sP, z);
  const zuBild = (x, y, z = 0) => { pw(x, y, z); return [P.x, P.y, P.k]; };
  const ausKamera = (r, d) => [r * view.cP - d * view.sP, r * view.sP + d * view.cP];
  function buildPlatz() {
    const platz = shell.el("div", "rdl-platz"); feld = shell.el("div", "rdl-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "rdl-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); BILDER.clear(); const S = lauf(); if (S) bildVon(S.ort);
  }
  // Der Ausschnitt: Der ganze Rundlauf samt Köpfen und hohen Bällen ist zu sehen, egal wie das Gerät steht.
  const ECKEN = [[-1.66, 0.4, 0.2], [1.66, 0.4, 0.2], [-1.6, -1.2, 0], [1.6, -1.2, 0], [-0.3, -2.1, -0.06], [0.3, -2.1, -0.06], [0.3, 2.05, 1.55], [-0.3, 2.05, 1.5], [0, 0, 2.15], [0, -2.15, 0.2], [0, 2.15, 0.2], [1.5, 0, -0.05], [1.5, 1, 0]];
  function planen() {
    const w = view.cssW, h = view.cssH; view.quer = w > h * 1.04; const e = view.quer ? 0.56 : 0.76, p = view.quer ? 1.33 : 0;
    Object.assign(view, { D: view.quer ? 8.4 : 7.4, sE: Math.sin(e), cE: Math.cos(e), sP: Math.sin(p), cP: Math.cos(p), F: 1, cx: 0, cy: 0 });
    let a = 9, b = -9, c = 9, d = -9; for (const q of view.quer ? [...ECKEN, null] : ECKEN) { if (q) pw(...q); else pk(0, 2.3, 1.42); a = Math.min(a, P.x); b = Math.max(b, P.x); c = Math.min(c, P.y); d = Math.max(d, P.y); }
    const o = view.oben * (view.quer ? 0.72 : 1), platzW = w - 12, platzH = h - o - 14; view.F = Math.min(platzW / (b - a), platzH / (d - c));
    const frei = platzH - (d - c) * view.F; view.cx = w / 2 - (a + b) / 2 * view.F; view.cy = o + 4 + frei * (view.quer ? 0.5 : 0.66) - c * view.F; pw(0, 0, 0.76); view.s = P.k;
  }
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // --- Farben -------------------------------------------------------------------
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const hex = (c) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
  const misch = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
  const mal = (a, b) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v * q[i] / 255)); };

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Metern)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 200; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, z, vx, vy, vz, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall ?? 9; p.bremse = o.bremse ?? 1.5; p.strich = Boolean(o.strich); p.eckig = Boolean(o.eckig);
  }
  function spritzer(x, y, z, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.35 + Math.random() * 0.8), auf = o.auf ?? 0.6; teil(x, y, z, Math.cos(w) * t * (1 - auf * 0.5), Math.sin(w) * t * (1 - auf * 0.5), t * (auf + (Math.random() - 0.5) * (1 - auf) * 2), (o.leben || 0.4) * zufallig(0.6, 1.2), (o.r || 0.014) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, z, farbe = "#fff", gr = 22) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, z, farbe, gr, t: 0 }); if (ZAHLEN.length > 10) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy *= b; p.vz = p.vz * b - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.z < 0.01 && p.vz < 0) { p.z = 0.01; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; } }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 1) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 3.6);
  }
  function maleTeile() {
    g.lineCap = "round";
    for (const p of TEILE) if (p.leben > 0) {
      pw(p.x, p.y, p.z); const { x, y, k } = P, r = Math.max(0.5, p.r * k * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.strich) { pw(p.x - p.vx * 0.03, p.y - p.vy * 0.03, p.z - p.vz * 0.03); g.strokeStyle = p.f; g.lineWidth = r * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(P.x, P.y); g.stroke(); } else if (p.eckig) g.fillRect(x - r, y - r * 0.6, 2 * r, 1.2 * r); else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Zahlen steigen dort auf, wo die Punkte herkommen; nie unter der Leiste und nie am Rand.
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; const gr = clamp(view.s / 105, 0.8, 1.9);
    for (const q of ZAHLEN) {
      pw(q.x, q.y, q.z); const k = q.t < 0.1 ? 0.5 + q.t * 6.5 : q.t < 0.2 ? 1.15 - (q.t - 0.1) * 1.5 : 1, px = q.gr * gr * k, x = clamp(P.x, 34, view.cssW - 34), y = Math.max(view.oben + px * 0.7, P.y - weich(q.t * 1.4) * 34 * gr);
      g.globalAlpha = clamp((1 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(px)}px ${schriftArt()}`; g.lineWidth = Math.max(3, px * 0.2); g.strokeStyle = "rgba(18,16,30,.72)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y);
    }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Figuren: ein gerechnetes Skelett, aus jeder Richtung zu malen
  // ---------------------------------------------------------------------------
  /*
   * Eine Haltung (H) steht in den Massen der Figur: f nach vorn, r nach rechts,
   * z hinauf. Daraus entstehen Gelenke, aus den Gelenken das Bild und der
   * Schatten. Gemalt wird, was weiter weg ist, zuerst.
   */
  const gel = () => ({ f: 0, r: 0, z: 0, x: 0, y: 0, k: 1, t: 0, sx: 0, sy: 0 });
  const J = { hu: gel(), br: gel(), ko: gel(), sl: gel(), sr: gel(), hl: gel(), hr: gel(), el: gel(), er: gel(), pl: gel(), pr: gel(), kl: gel(), kr: gel(), fl: gel(), fr: gel(), zl: gel(), zr: gel(), ra: gel(), rb: gel() }, ALLE = Object.values(J);
  const neueHaltung = () => ({ x: 0, y: 0, z: 0, a: 0, hu: 0.62, lean: 0, neig: 0, twist: 0, fl: [0, -0.1, 0], fr: [0, 0.1, 0], pl: [0.1, -0.22, 0.72], pr: [0.18, 0.22, 0.8], kopf: 0, nick: 0, mund: "zu", augen: "", racket: true, ra: null, blickX: 0, blickY: 0 });
  const H = neueHaltung();
  const setz = (j, f, r, z) => { j.f = f; j.r = r; j.z = z; };
  // Ellbogen und Knie: zwei Glieder der Länge a und b zwischen zwei Gelenken, geknickt in die Richtung (vf, vr, vz)
  function knick(von, zu, mitte, a, b, vf, vr, vz) {
    let df = zu.f - von.f, dr = zu.r - von.r, dz = zu.z - von.z, l = Math.hypot(df, dr, dz) || 1e-3; const max = (a + b) * 0.995;
    if (l > max) { const m = max / l; zu.f = von.f + df * m; zu.r = von.r + dr * m; zu.z = von.z + dz * m; df *= m; dr *= m; dz *= m; l = max; }
    const c = (a * a - b * b + l * l) / (2 * l), h = Math.sqrt(Math.max(0, a * a - c * c)), nf = df / l, nr = dr / l, nz = dz / l, s = vf * nf + vr * nr + vz * nz; let pf = vf - s * nf, pr = vr - s * nr, pz = vz - s * nz; const pl = Math.hypot(pf, pr, pz) || 1; pf /= pl; pr /= pl; pz /= pl;
    setz(mitte, von.f + nf * c + pf * h, von.r + nr * c + pr * h, von.z + nz * c + pz * h);
  }
  function gelenke(m) {
    const q = m.gr, b = m.breit, sl = Math.sin(H.lean), cl = Math.cos(H.lean), st = Math.sin(H.twist), ct = Math.cos(H.twist), sn = Math.sin(H.neig);
    const hz = H.hu * q, rumpf = 0.4 * q; setz(J.hu, 0, 0, hz); setz(J.br, sl * rumpf, sn * rumpf, hz + cl * rumpf); const ho = 0.235 * q; setz(J.ko, J.br.f + Math.sin(H.lean * 0.55 + H.nick) * ho, J.br.r + sn * ho, J.br.z + Math.cos(H.lean * 0.55 + H.nick) * ho);
    const sb = 0.155 * q * (0.6 + 0.4 * b), hb = 0.085 * q * b; setz(J.sl, J.br.f + st * sb, J.br.r - ct * sb, J.br.z - 0.02 * q); setz(J.sr, J.br.f - st * sb, J.br.r + ct * sb, J.br.z - 0.02 * q); setz(J.hl, st * hb * 0.4, -hb, hz); setz(J.hr, -st * hb * 0.4, hb, hz);
    setz(J.fl, H.fl[0] * q, H.fl[1] * q, H.fl[2] * q + 0.05 * q); setz(J.fr, H.fr[0] * q, H.fr[1] * q, H.fr[2] * q + 0.05 * q); setz(J.pl, H.pl[0] * q, H.pl[1] * q, H.pl[2] * q); setz(J.pr, H.pr[0] * q, H.pr[1] * q, H.pr[2] * q);
    knick(J.hl, J.fl, J.kl, 0.31 * q, 0.3 * q, 1, -0.15, 0.2); knick(J.hr, J.fr, J.kr, 0.31 * q, 0.3 * q, 1, 0.15, 0.2); knick(J.sl, J.pl, J.el, 0.215 * q, 0.2 * q, -0.5, -0.7, -0.6); knick(J.sr, J.pr, J.er, 0.215 * q, 0.2 * q, -0.5, 0.7, -0.6);
    // Schuhspitzen: am Boden flach, in der Luft hängend
    setz(J.zl, J.fl.f + 0.11 * q, J.fl.r - 0.02 * q, J.fl.z - (0.02 + Math.min(0.08, H.fl[2] * 0.5)) * q); setz(J.zr, J.fr.f + 0.11 * q, J.fr.r + 0.02 * q, J.fr.z - (0.02 + Math.min(0.08, H.fr[2] * 0.5)) * q);
    // Der Schläger verlängert den Unterarm, ausser die Haltung sagt es anders.
    let rf = J.pr.f - J.er.f, rr = J.pr.r - J.er.r, rz = J.pr.z - J.er.z + 0.1; if (H.ra) { rf = H.ra[0]; rr = H.ra[1]; rz = H.ra[2]; } const rl = Math.hypot(rf, rr, rz) || 1; setz(J.ra, J.pr.f + rf / rl * 0.07 * q, J.pr.r + rr / rl * 0.07 * q, J.pr.z + rz / rl * 0.07 * q); setz(J.rb, J.pr.f + rf / rl * 0.185, J.pr.r + rr / rl * 0.185, J.pr.z + rz / rl * 0.185);
    const ca = Math.cos(H.a), sa = Math.sin(H.a);
    for (const j of ALLE) { const x = H.x + j.f * ca + j.r * sa, y = H.y + j.f * sa - j.r * ca; j.wx = x; j.wy = y; j.wz = j.z + H.z; pw(x, y, j.wz); j.x = P.x; j.y = P.y; j.k = P.k; j.t = P.t; }
  }
  // Der Schatten: dieselben Gelenke, der Sonne nach auf den Boden gelegt. Ein einziger runder Strich für alles,
  // damit sich nichts doppelt dunkelt.
  function schatten(m) {
    const L = ort.licht, q = m.gr; for (const j of ALLE) { const r = j.wx * view.cP + j.wy * view.sP, d = j.wy * view.cP - j.wx * view.sP; pk(r + L[0] * j.wz, d + L[1] * j.wz, 0); j.sx = P.x; j.sy = P.y; }
    const k = J.hu.k * q, zug = (...l) => { g.moveTo(l[0].sx, l[0].sy); for (let i = 1; i < l.length; i += 1) g.lineTo(l[i].sx, l[i].sy); }; g.beginPath(); g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = 0.105 * k;
    zug(J.hl, J.kl, J.fl, J.zl); zug(J.hr, J.kr, J.fr, J.zr); zug(J.pl, J.el, J.sl, J.sr, J.er, J.pr); zug(J.sl, J.hl, J.hr, J.sr, J.hl, J.sl, J.hr); zug(J.br, J.hu); zug(J.br, J.ko); const R = 0.085 * k; for (const w of [0, 0.045 * k]) { g.moveTo(J.ko.sx + R - w, J.ko.sy); g.arc(J.ko.sx, J.ko.sy, R - w, 0, TAU); }
    if (m.breit > 1.2) { g.moveTo(J.hu.sx + R, J.hu.sy); g.arc(J.hu.sx, J.hu.sy, R, 0, TAU); g.moveTo((J.hu.sx + J.br.sx) / 2 + R, (J.hu.sy + J.br.sy) / 2); g.arc((J.hu.sx + J.br.sx) / 2, (J.hu.sy + J.br.sy) / 2, R, 0, TAU); }
    if (H.racket) { zug(J.pr, J.rb); g.moveTo(J.rb.sx + 0.04 * k, J.rb.sy); g.arc(J.rb.sx, J.rb.sy, 0.04 * k, 0, TAU); } g.stroke();
  }
  // Ein Glied mit Lichtkante: erst dunkel, dann schmaler und heller, zum Licht verschoben
  function strich(a, b, c, w, dunkel, hell) { g.lineWidth = w; g.strokeStyle = dunkel; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); if (c) g.lineTo(c.x, c.y); g.stroke(); if (!hell || w < 3) return; const o = w * 0.16; g.lineWidth = w * 0.6; g.strokeStyle = hell; g.beginPath(); g.moveTo(a.x - o, a.y - o); g.lineTo(b.x - o, b.y - o); if (c) g.lineTo(c.x - o, c.y - o); g.stroke(); }
  const ZW = { x: 0, y: 0 }, zwischen = (a, b, t) => { ZW.x = a.x + (b.x - a.x) * t; ZW.y = a.y + (b.y - a.y) * t; return ZW; };
  function bein(m, hj, kj, fj, zj) {
    const q = m.gr * hj.k, f = m.f; g.lineCap = "round"; g.lineJoin = "round";
    if (m.lang) strich(hj, kj, fj, 0.115 * q, f.hoseD, f.hose); else { strich(kj, fj, null, 0.074 * q, f.hautD, f.haut); strich(hj, zwischen(hj, kj, 0.86), null, 0.13 * q * (0.8 + 0.2 * m.breit), f.hoseD, f.hose); if (m.socke) strich(zwischen(kj, fj, 0.72), fj, null, 0.078 * q, m.f.socke, null); }
    strich(fj, zj, null, (m.flossen ? 0.1 : 0.088) * q, f.schuhD, f.schuh); if (m.flossen) { g.lineWidth = 0.13 * q; g.strokeStyle = f.schuh; g.beginPath(); g.moveTo(zj.x, zj.y); g.lineTo(zj.x + (zj.x - fj.x) * 1.3, zj.y + (zj.y - fj.y) * 1.3); g.stroke(); }
  }
  function arm(m, sj, ej, pj, schlaeger) {
    const q = m.gr * sj.k, f = m.f; g.lineCap = "round"; g.lineJoin = "round";
    if (schlaeger && H.racket) {
      const k = J.rb.k, dx = J.rb.x - pj.x, dy = J.rb.y - pj.y, w = Math.atan2(dy, dx); g.lineWidth = 0.034 * k; g.strokeStyle = "#8a5a34"; g.beginPath(); g.moveTo(pj.x, pj.y); g.lineTo(J.ra.x + dx * 0.1, J.ra.y + dy * 0.1); g.stroke();
      g.save(); g.translate(J.rb.x, J.rb.y); g.rotate(w); const r = 0.1 * k; g.fillStyle = "#e9d3ad"; g.beginPath(); g.ellipse(0, 0, r, r * 0.86, 0, 0, TAU); g.fill(); g.fillStyle = f.schlD; g.beginPath(); g.ellipse(0, 0, r * 0.88, r * 0.75, 0, 0, TAU); g.fill(); g.fillStyle = f.schl; g.beginPath(); g.ellipse(-r * 0.05, -r * 0.1, r * 0.72, r * 0.55, 0, 0, TAU); g.fill(); g.restore();
    }
    strich(ej, pj, null, 0.066 * q, m.aermel ? f.hemdD : f.hautD, m.aermel ? f.hemd : f.haut); strich(sj, ej, null, 0.084 * q, m.nackt ? f.hautD : f.hemdD, m.nackt ? f.haut : f.hemd); if (!m.nackt && !m.aermel) strich(zwischen(sj, ej, 0.75), ej, null, 0.066 * q, f.hautD, f.haut);
    g.fillStyle = f.haut; g.beginPath(); g.arc(pj.x, pj.y, 0.043 * q, 0, TAU); g.fill();
  }
  function rumpfWeg(oben = 0, unten = 1, eng = 0) { const p = (a, b, t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t], [ax, ay] = p(J.sl, J.hl, oben), [bx, by] = p(J.sr, J.hr, oben), [cx, cy] = p(J.sr, J.hr, unten), [dx, dy] = p(J.sl, J.hl, unten), mx = (bx - ax) * eng, my = (by - ay) * eng; g.beginPath(); g.moveTo(ax + mx, ay + my); g.lineTo(bx - mx, by - my); g.lineTo(cx, cy); g.lineTo(dx, dy); g.closePath(); }
  function rumpf(m, vorn) {
    const q = m.gr * J.br.k, f = m.f, w = 0.13 * q * (0.55 + 0.45 * m.breit), c1 = m.nackt ? f.haut : f.hemd, c2 = m.nackt ? f.hautD : f.hemdD; g.lineJoin = "round"; g.lineCap = "round";
    // Hosenbund
    strich(J.hl, J.hr, null, 0.15 * q * (0.7 + 0.3 * m.breit), f.hoseD, null);
    if (m.rock) { const bx = (J.kl.x + J.kr.x) / 2, by = (J.kl.y + J.kr.y) / 2; g.fillStyle = f.hoseD; g.strokeStyle = f.hoseD; g.lineWidth = 0.06 * q; g.beginPath(); g.moveTo(J.hl.x, J.hl.y); g.lineTo(J.hr.x, J.hr.y); g.lineTo(bx + 0.17 * q, by + 0.02 * q); g.lineTo(bx - 0.17 * q, by + 0.02 * q); g.closePath(); g.fill(); g.stroke(); g.fillStyle = f.hose; g.beginPath(); g.moveTo(J.hl.x - 0.02 * q, J.hl.y); g.lineTo(J.hr.x - 0.03 * q, J.hr.y); g.lineTo(bx + 0.06 * q, by); g.lineTo(bx - 0.17 * q, by); g.closePath(); g.fill(); }
    rumpfWeg(0.06, 0.9); g.fillStyle = c2; g.strokeStyle = c2; g.lineWidth = w; g.fill(); g.stroke();
    const o = w * 0.15; g.save(); g.translate(-o, -o); rumpfWeg(0.06, 0.84, 0.06); g.fillStyle = c1; g.strokeStyle = c1; g.lineWidth = w * 0.66; g.fill(); g.stroke(); g.restore();
    const quer = (t, breit, farbe) => { const a = zwischen(J.sl, J.hl, t), ax = a.x, ay = a.y, b = zwischen(J.sr, J.hr, t); g.strokeStyle = farbe; g.lineWidth = breit * q; g.lineCap = "round"; g.beginPath(); g.moveTo(ax, ay); g.lineTo(b.x, b.y); g.stroke(); };
    if (m.streif) { quer(0.36, 0.055, f.streif); } if (m.ringel) { quer(0.2, 0.035, f.ringel); quer(0.48, 0.035, f.ringel); quer(0.76, 0.035, f.ringel); }
    if (m.zahl && vorn < 0.2) { const x = (J.sl.x + J.sr.x + J.hl.x + J.hr.x) / 4, y = (J.sl.y + J.sr.y) / 2 * 0.55 + (J.hl.y + J.hr.y) / 2 * 0.45; g.fillStyle = f.streif; g.font = `800 ${Math.round(0.17 * q)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(m.zahl, x, y); }
    if (m.schuerze && vorn > -0.1) { g.fillStyle = f.streif; rumpfWeg(0.3, 1, 0.22); g.fill(); g.beginPath(); g.moveTo(J.hl.x, J.hl.y); g.lineTo(J.hr.x, J.hr.y); g.lineTo(J.kr.x * 0.5 + J.hr.x * 0.5, J.kr.y); g.lineTo(J.kl.x * 0.5 + J.hl.x * 0.5, J.kl.y); g.closePath(); g.fill(); }
    if (m.krawatte && vorn > 0.1) { const x = (J.sl.x + J.sr.x) / 2, y = (J.sl.y + J.sr.y) / 2, hx = (J.hl.x + J.hr.x) / 2, hy = (J.hl.y + J.hr.y) / 2; g.strokeStyle = "#f4f1ea"; g.lineWidth = 0.1 * q; g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, hx, 0.35), lerp(y, hy, 0.35)); g.stroke(); g.strokeStyle = f.streif; g.lineWidth = 0.035 * q; g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, hx, 0.62), lerp(y, hy, 0.62)); g.stroke(); }
    if (m.schal) { g.strokeStyle = f.streif; g.lineWidth = 0.09 * q; g.beginPath(); g.moveTo(lerp(J.sl.x, J.sr.x, 0.25), lerp(J.sl.y, J.sr.y, 0.25)); g.lineTo(lerp(J.sl.x, J.sr.x, 0.75), lerp(J.sl.y, J.sr.y, 0.75)); g.stroke(); }
    if (m.ring) { // Schwimmring mit Entenkopf
      const x = J.hu.x, y = J.hu.y - 0.1 * q, rx = 0.25 * q, ry = 0.13 * q; g.lineWidth = 0.1 * q; g.strokeStyle = f.streifD; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke(); g.lineWidth = 0.066 * q; g.strokeStyle = f.streif; g.beginPath(); g.ellipse(x - 0.01 * q, y - 0.015 * q, rx, ry, 0, 0, TAU); g.stroke();
    }
  }
  function kopf(m) {
    const q = m.gr, k = J.ko.k, R = 0.142 * (0.75 + 0.25 * q) * k, x = J.ko.x, y = J.ko.y, f = m.f, a = H.a + H.kopf, fx = Math.cos(a), fy = Math.sin(a), vr = fx * view.cP + fy * view.sP, vn = -(fy * view.cP - fx * view.sP);
    // vr: schaut nach rechts (1) oder links (-1); vn: zur Kamera (1) oder weg (-1)
    g.lineCap = "round"; g.lineWidth = 0.075 * q * k; g.strokeStyle = f.hautD; g.beginPath(); g.moveTo(J.br.x, J.br.y); g.lineTo(x, y); g.stroke();
    const haarig = m.frisur !== "glatze", z = state.zeit, wipp = Math.sin(z * 11 + m.gr * 40) * 0.1;
    // Was hinten am Kopf hängt, kommt vor dem Kopf dran, wenn er zu uns schaut
    const hinten = () => {
      g.fillStyle = f.haarD; g.strokeStyle = f.haarD;
      if (m.frisur === "zopf" || m.frisur === "zoepfe") { const s = m.frisur === "zoepfe" ? [-1, 1] : [0]; for (const i of s) { const bx = x - vr * R * 0.85 + i * vn * R * 0.9, by = y - R * 0.25 + (vn < 0 ? R * 0.1 : 0); g.lineWidth = R * 0.42; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx - vr * R * 0.8 + i * R * 0.3, by + R * 0.1, bx - vr * R * (0.7 + wipp) + i * R * 0.2, by + R * (1.05 + wipp)); g.stroke(); } }
      if (m.frisur === "lang") { g.beginPath(); g.ellipse(x - vr * R * 0.3, y + R * 0.45, R * 0.95, R * 1.0, 0, 0, TAU); g.fill(); }
      if (m.frisur === "dutt") { g.beginPath(); g.arc(x - vr * R * 0.75, y - R * 0.72, R * 0.46, 0, TAU); g.fill(); }
    };
    if (vn > -0.2) hinten();
    // Ohren
    g.fillStyle = f.hautD; for (const s of [-1, 1]) { const ox = s * vn * R * 0.98, vor = s * vr; if (vor > -0.9) { g.beginPath(); g.ellipse(x + ox, y + R * 0.12, R * 0.2, R * 0.27, 0, 0, TAU); g.fill(); } }
    g.fillStyle = haarig ? f.haarD : f.hautD; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); g.fillStyle = haarig ? f.haar : f.haut; g.beginPath(); g.arc(x - R * 0.1, y - R * 0.12, R * 0.84, 0, TAU); g.fill();
    if (m.frisur === "wuschel") { g.fillStyle = f.haar; for (let i = 0; i < 9; i += 1) { const w = Math.PI + i / 8 * Math.PI, w2 = vn < 0 ? w : w; g.beginPath(); g.arc(x + Math.cos(w2) * R * 0.88, y + Math.sin(w2) * R * 0.78 + R * 0.06, R * 0.36, 0, TAU); g.fill(); } if (vn < 0.3) { g.beginPath(); g.arc(x - vr * R * 0.3, y + R * 0.35, R * 0.72, 0, TAU); g.fill(); } }
    if (m.frisur === "glatze") { g.fillStyle = f.haarD; if (vn < 0.6) { g.beginPath(); g.ellipse(x - vr * R * 0.55, y + R * 0.38, R * (0.9 - Math.abs(vr) * 0.35), R * 0.42, 0, 0, TAU); g.fill(); } else for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * R * 0.92, y + R * 0.2, R * 0.2, R * 0.34, 0, 0, TAU); g.fill(); } }
    // Das Gesicht
    if (vn > -0.5) {
      const c = clamp((vn + 0.5) / 1.5, 0, 1), rx = R * lerp(0.22, 0.86, Math.sqrt(c)), gx = x + vr * R * (1 - rx / R) * 1.02, gy = y + R * 0.2; g.fillStyle = f.hautD; g.beginPath(); g.ellipse(gx, gy, rx, R * 0.78, 0, 0, TAU); g.fill(); g.fillStyle = f.haut; g.beginPath(); g.ellipse(gx - R * 0.05, gy - R * 0.05, rx * 0.93, R * 0.7, 0, 0, TAU); g.fill();
      if (m.bart) { g.fillStyle = f.haarD; g.beginPath(); g.ellipse(gx, gy + R * 0.48, rx * 0.72, R * (m.bart === "voll" ? 0.36 : 0.13), 0, 0, TAU); g.fill(); }
      const auge = (s) => { const w = s * 0.46, sx = vr * Math.cos(w) + vn * Math.sin(w), sn = vn * Math.cos(w) - vr * Math.sin(w); return sn > 0.06 ? [x + sx * R * 0.86, y + R * 0.1 + H.nick * -R * 0.3, sn] : null; };
      for (const s of [-1, 1]) {
        const e = auge(s); if (!e) continue; const [ex, ey] = e, weit = H.augen === "weit", b = R * 0.15;
        if (H.augen === "froh") { g.strokeStyle = "#2b2130"; g.lineWidth = Math.max(1, R * 0.11); g.beginPath(); g.arc(ex, ey + b * 0.5, b, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); continue; }
        if (H.augen === "zu") { g.strokeStyle = "#2b2130"; g.lineWidth = Math.max(1, R * 0.11); g.beginPath(); g.moveTo(ex - b, ey - b * 0.5); g.lineTo(ex + b, ey + b * 0.4); g.stroke(); continue; }
        if (weit || R > 11) { g.fillStyle = "#fff"; g.beginPath(); g.ellipse(ex, ey, b * (weit ? 1.35 : 1.05), b * (weit ? 1.6 : 1.25), 0, 0, TAU); g.fill(); } g.fillStyle = "#2b2130"; g.beginPath(); g.arc(ex + H.blickX * b * 0.35, ey + H.blickY * b * 0.4, b * (weit ? 0.6 : 0.78), 0, TAU); g.fill();
        g.strokeStyle = haarig ? f.haarD : "#6b5a52"; g.lineWidth = Math.max(0.8, R * 0.1); const by = ey - b * (weit ? 2.3 : 1.75), zorn = H.augen === "zorn" ? b * 0.6 * -s * Math.sign(vn || 1) : 0; g.beginPath(); g.moveTo(ex - b, by - zorn); g.lineTo(ex + b, by + zorn); g.stroke();
        if (m.brille) { g.strokeStyle = "#39404f"; g.lineWidth = Math.max(0.8, R * 0.08); g.beginPath(); g.arc(ex, ey, b * 1.75, 0, TAU); g.stroke(); }
        if (m.taucher) { g.fillStyle = "rgba(60,190,220,.55)"; g.beginPath(); g.arc(ex, ey, b * 1.9, 0, TAU); g.fill(); g.strokeStyle = "#1d3b57"; g.lineWidth = Math.max(1, R * 0.1); g.stroke(); }
      }
      if (vn > 0) { const mx = x + vr * R * 0.8, my = y + R * 0.58, mb = R * 0.24 * (0.45 + 0.55 * vn); g.strokeStyle = "#7c2f2c"; g.fillStyle = "#7c2f2c"; g.lineWidth = Math.max(0.9, R * 0.1);
        if (H.mund === "froh") { g.beginPath(); g.arc(mx, my - R * 0.08, mb * 1.25, 0.1, Math.PI - 0.1); g.closePath(); g.fill(); } else if (H.mund === "oh") { g.beginPath(); g.ellipse(mx, my, mb * 0.7, R * 0.19, 0, 0, TAU); g.fill(); } else if (H.mund === "weh") { g.beginPath(); g.arc(mx, my + R * 0.16, mb, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } else { g.beginPath(); g.moveTo(mx - mb * 0.7, my); g.lineTo(mx + mb * 0.7, my - R * 0.03); g.stroke(); } }
    }
    // Der Haaransatz über der Stirn, mit Scheitel zur Blickrichtung
    if (haarig && m.frisur !== "wuschel" && m.hut !== "bad" && vn > -0.45) {
      const st = R * (0.3 + 0.12 * (1 - Math.abs(vn))), lx = x - R * 0.98, rx2 = x + R * 0.98, mx = x + vr * R * 0.55; g.fillStyle = f.haar; g.beginPath(); g.moveTo(lx, y + R * (0.12 - vr * 0.1)); g.arc(x, y, R * 1.01, Math.PI * 1.02, Math.PI * 1.98); g.lineTo(rx2, y + R * (0.12 + vr * 0.1)); g.quadraticCurveTo(rx2 - R * 0.1, y - st * 0.9, mx + R * 0.3, y - st); g.lineTo(mx + R * 0.05, y - st * 0.62); g.quadraticCurveTo(mx - R * 0.35, y - st * 1.5, lx + R * 0.12, y - st * 0.55); g.closePath(); g.fill();
      if (m.frisur === "lang" && vn > 0) { g.fillStyle = f.haarD; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * R * 0.94 + vr * R * 0.1, y + R * 0.45, R * 0.2, R * 0.62, s * -0.08, 0, TAU); g.fill(); } }
      g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.ellipse(x - R * 0.34, y - R * 0.68, R * 0.36, R * 0.16, -0.5, 0, TAU); g.fill();
    }
    // Was obendrauf sitzt
    const schirm = (farbe, lang) => { if (vn > -0.75) { g.fillStyle = farbe; g.beginPath(); g.ellipse(x + vr * R * lang, y - R * 0.28 + vn * R * 0.16, R * (0.55 + 0.32 * Math.abs(vn)), R * (0.17 + 0.1 * Math.max(0, vn)), vr * 0.12, 0, TAU); g.fill(); } };
    const kuppel = (farbe, licht, tief) => { g.fillStyle = farbe; g.beginPath(); g.ellipse(x, y - R * 0.22, R * 1.07, R * 0.92, 0, Math.PI, TAU); g.ellipse(x, y - R * 0.22, R * 1.07, R * tief, 0, 0, Math.PI); g.fill(); g.fillStyle = licht; g.beginPath(); g.ellipse(x - R * 0.24, y - R * 0.52, R * 0.6, R * 0.42, -0.3, 0, TAU); g.fill(); };
    if (m.hut === "kappe") { kuppel(f.hutD, f.hut, vn > 0 ? 0.16 : 0.42); schirm(f.hutD, 0.95); g.fillStyle = f.hut; g.beginPath(); g.arc(x, y - R * 1.1, R * 0.1, 0, TAU); g.fill(); }
    if (m.hut === "bad") { kuppel(f.hutD, f.hut, vn > 0 ? 0.2 : 0.62); g.strokeStyle = f.streif; g.lineWidth = R * 0.16; g.beginPath(); g.moveTo(x - vr * R * 0.5, y - R * 0.25); g.quadraticCurveTo(x, y - R * 1.5, x + vr * R * 0.8, y - R * 0.3); g.stroke(); }
    if (m.hut === "band") { g.strokeStyle = f.hut; g.lineWidth = R * 0.27; g.beginPath(); g.ellipse(x, y - R * 0.26, R * 0.99, R * 0.24, 0, vn > 0 ? 0.05 : 0.05, Math.PI - 0.05); g.stroke(); if (vn < 0.3) { g.lineWidth = R * 0.16; g.beginPath(); g.moveTo(x - vr * R * 0.9, y - R * 0.1); g.lineTo(x - vr * R * 1.4 - R * 0.1, y + R * (0.45 + wipp)); g.stroke(); } }
    if (m.hut === "helm") { kuppel(f.hutD, f.hut, 0.3); g.fillStyle = f.hutD; g.beginPath(); g.ellipse(x, y - R * 0.2, R * 1.38, R * 0.3, 0, 0, TAU); g.fill(); kuppel(f.hutD, f.hut, 0.2); g.fillStyle = f.streif; g.beginPath(); g.ellipse(x + vr * R * 0.6, y - R * 0.7, R * 0.2, R * 0.28, 0, 0, TAU); if (vn > -0.3) g.fill(); }
    if (m.hut === "filz") { g.fillStyle = f.hutD; g.beginPath(); g.ellipse(x, y - R * 0.3, R * 1.42, R * 0.44, 0, 0, TAU); g.fill(); g.fillStyle = f.hut; g.beginPath(); g.moveTo(x - R * 0.85, y - R * 0.36); g.lineTo(x - R * 0.62, y - R * 1.25); g.quadraticCurveTo(x, y - R * 1.45, x + R * 0.62, y - R * 1.25); g.lineTo(x + R * 0.85, y - R * 0.36); g.closePath(); g.fill(); g.strokeStyle = f.streif; g.lineWidth = R * 0.18; g.beginPath(); g.moveTo(x - R * 0.82, y - R * 0.48); g.quadraticCurveTo(x, y - R * 0.3, x + R * 0.82, y - R * 0.48); g.stroke(); }
    if (m.hut === "beret") { g.fillStyle = f.hutD; g.beginPath(); g.ellipse(x - R * 0.15, y - R * 0.72, R * 1.12, R * 0.52, -0.16, 0, TAU); g.fill(); g.fillStyle = f.hut; g.beginPath(); g.ellipse(x - R * 0.25, y - R * 0.82, R * 0.85, R * 0.34, -0.16, 0, TAU); g.fill(); }
    if (m.hut === "koch") { g.fillStyle = "#d9d6d0"; g.fillRect(x - R * 0.78, y - R * 1.0, R * 1.56, R * 0.7); g.fillStyle = "#faf8f3"; for (const [i, j, r] of [[-0.55, -1.25, 0.48], [0.1, -1.45, 0.58], [0.6, -1.2, 0.44]]) { g.beginPath(); g.arc(x + i * R, y + j * R, r * R, 0, TAU); g.fill(); } g.fillRect(x - R * 0.76, y - R * 1.0, R * 1.2, R * 0.5); }
    if (vn <= -0.2) hinten();
  }
  function rollator(m) { // steht vor der Figur, rollt mit
    const ca = Math.cos(H.a), sa = Math.sin(H.a), o = (f, r, z) => { pw(H.x + f * ca + r * sa, H.y + f * sa - r * ca, z + H.z); return [P.x, P.y, P.k]; }, f = 0.42;
    const linie = (a, b, w, c) => { const [ax, ay, k] = o(...a), [bx, by] = o(...b); g.strokeStyle = c; g.lineWidth = w * k; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
    g.lineCap = "round"; for (const s of [-0.22, 0.22]) { linie([f - 0.2, s, 0.86], [f + 0.16, s, 0.1], 0.03, "#8f9aa8"); linie([f, s, 0.5], [f - 0.22, s, 0.08], 0.026, "#8f9aa8"); for (const w of [0.16, -0.22]) { const [x, y, k] = o(f + w, s, 0.08); g.fillStyle = "#2f333c"; g.beginPath(); g.ellipse(x, y, 0.06 * k, 0.07 * k, 0, 0, TAU); g.fill(); } } linie([f + 0.02, -0.22, 0.46], [f + 0.02, 0.22, 0.46], 0.14, "#5b6b86");
  }
  // Die ganze Figur in der Haltung H: erst das Ferne, dann das Nahe
  const TEILCHEN = [{ t: 0, f: 0 }, { t: 0, f: 1 }, { t: 0, f: 2 }, { t: 0, f: 3 }, { t: 0, f: 4 }, { t: 0, f: 5 }, { t: 0, f: 6 }];
  function figur(m) {
    gelenke(m); const T = TEILCHEN, vorn = -(Math.sin(H.a) * view.cP - Math.cos(H.a) * view.sP); for (const t of T) { t.t = t.f === 0 ? (J.kl.t + J.hl.t) / 2 + 0.05 : t.f === 1 ? (J.kr.t + J.hr.t) / 2 + 0.05 : t.f === 2 ? (J.hu.t + J.br.t) / 2 : t.f === 3 ? (J.el.t * 2 + J.pl.t + J.sl.t) / 4 : t.f === 4 ? (J.er.t * 2 + J.pr.t + J.sr.t) / 4 : t.f === 5 ? J.ko.t - 0.06 : m.rolli ? J.hu.t - vorn * 0.4 : 99; }
    T.sort((a, b) => b.t - a.t); for (const t of T) { if (t.f === 0) bein(m, J.hl, J.kl, J.fl, J.zl); else if (t.f === 1) bein(m, J.hr, J.kr, J.fr, J.zr); else if (t.f === 2) rumpf(m, vorn); else if (t.f === 3) arm(m, J.sl, J.el, J.pl, false); else if (t.f === 4) arm(m, J.sr, J.er, J.pr, true); else if (t.f === 5) kopf(m); else if (m.rolli) rollator(m); }
  }

  // --- Wer mitspielt -------------------------------------------------------------
  // Rot trägt nur man selbst. Woran man die Arten erkennt: Wer schmettert, trägt ein
  // Stirnband; wer träge spielt, ist breit; wer anschneidet, hat Dutt, Zöpfe, Hut oder Beret.
  const ICH = { haut: "#f0bb92", haar: "#6a3d22", frisur: "kurz", hut: "kappe", hutF: "#e8322a", hemd: "#e8322a", streif: "#fff6e6", hose: "#f6f1e4", schuh: "#e8322a", socke: "#fff6e6", schl: "#e8322a" };
  const LEUT = [
    [ // Pausenplatz: die Vierte
      { haut: "#8d5a3a", haar: "#241a18", frisur: "wuschel", hemd: "#2f74c9", ringel: "#dfeaf7", hose: "#3a4256", schuh: "#f2f2ee" }, { haut: "#f3c6a2", haar: "#c98b3c", frisur: "kurz", hemd: "#58a05a", hose: "#8a6b4b", schuh: "#4f5d73", breit: 1.55, gr: 0.98 },
      { haut: "#eab58c", haar: "#8c4a2b", frisur: "zopf", hemd: "#8a5cc4", hose: "#34405c", schuh: "#f4d35e", gr: 0.96 }, { haut: "#d99a6c", haar: "#2b211f", frisur: "kurz", hut: "band", hutF: "#f5c93d", hemd: "#1f9c98", hose: "#24303f", schuh: "#f5c93d", gr: 1.05 },
      { haut: "#f6cfae", haar: "#e4c47a", frisur: "kurz", brille: true, hemd: "#efe3c2", hose: "#4d6d9a", schuh: "#3b3f4c", gr: 0.93 }],
    [ // Badi
      { haut: "#e9b088", haar: "#3a2a24", hut: "bad", hutF: "#2b6fd0", streif: "#ffffff", hemd: "#2b6fd0", hose: "#2b6fd0", nackt: true, barfuss: true }, { haut: "#b87748", haar: "#1f1816", frisur: "kurz", hut: "band", hutF: "#f5c93d", taucher: true, hemd: "#128a78", hose: "#128a78", nackt: true, barfuss: true, gr: 1.1 },
      { haut: "#f5c5a4", haar: "#d8a04a", frisur: "kurz", hemd: "#f2b632", hose: "#5c8f3a", nackt: true, barfuss: true, breit: 1.55, ring: true, streif: "#ffd64a" }, { haut: "#eab890", haar: "#7c4526", frisur: "zopf", hemd: "#7a4fc0", hose: "#7a4fc0", barfuss: true },
      { haut: "#9a6340", haar: "#1e1715", frisur: "wuschel", hemd: "#f4efe2", hose: "#e08a2c", nackt: true, flossen: true, schuh: "#3fb36a", gr: 0.95 }],
    [ // Dorffest
      { haut: "#eebd98", haar: "#5b3a2a", frisur: "dutt", hemd: "#f4efe2", hose: "#2f6b4f", rock: true, schuh: "#3c2c26", gr: 1.14 }, { haut: "#d8a177", haar: "#33241f", frisur: "kurz", hut: "helm", hutF: "#f0c02e", streif: "#39404f", hemd: "#2d3a5c", hose: "#2d3a5c", lang: true, aermel: true, schuh: "#22242c", gr: 1.2 },
      { haut: "#f0b594", haar: "#4d3326", frisur: "kurz", bart: "schnauz", hut: "koch", hemd: "#dfe7ee", hose: "#414a5c", schuerze: true, streif: "#fbf9f4", lang: true, schuh: "#2b2b33", breit: 1.7, gr: 1.17 }, { haut: "#e6ad84", haar: "#6b4a2c", frisur: "kurz", hemd: "#3f63a8", streif: "#f0c02e", hose: "#5d4a3a", lang: true, schuh: "#2f2622", gr: 1.18 },
      { haut: "#edc2a0", haar: "#a8a29a", frisur: "kurz", hut: "filz", hutF: "#4c6b3e", streif: "#d9c27a", hemd: "#6b7f58", hose: "#5a4636", lang: true, aermel: true, bart: "voll", schuh: "#2f2622", gr: 1.15 }],
    [ // Turnverein
      { haut: "#dfa47c", haar: "#2c201d", frisur: "kurz", hut: "band", hutF: "#f5c93d", hemd: "#f2f4f7", streif: "#2f66c4", hose: "#2f66c4", schuh: "#f5c93d", socke: "#ffffff", gr: 1.24, bart: "schnauz" }, { haut: "#8a5838", haar: "#1f1715", frisur: "zopf", hemd: "#f2f4f7", streif: "#2f66c4", hose: "#2f66c4", schuh: "#ffffff", gr: 1.15 },
      { haut: "#f1c39e", haar: "#d9b163", frisur: "kurz", hut: "band", hutF: "#f5c93d", hemd: "#f2f4f7", streif: "#2f66c4", hose: "#2f66c4", schuh: "#2c3242", gr: 1.26 }, { haut: "#e8b48d", haar: "#6b3c25", frisur: "zoepfe", hemd: "#f2f4f7", streif: "#2f66c4", hose: "#2f66c4", schuh: "#8a5cc4", gr: 1.12 },
      { haut: "#c98a5c", haar: "#2a1e1b", frisur: "wuschel", hut: "band", hutF: "#f5c93d", hemd: "#f2f4f7", streif: "#2f66c4", hose: "#2f66c4", schuh: "#4bb0a0", gr: 1.2 }],
    [ // Lehrerzimmer
      { haut: "#eab68f", haar: "#4b2f22", frisur: "lang", brille: true, hemd: "#5f9f97", hose: "#3a3f58", lang: true, aermel: true, schuh: "#a06a3c", gr: 1.16 }, { haut: "#dca47c", haar: "#8f8a86", frisur: "kurz", hut: "filz", hutF: "#6d7686", streif: "#39404f", hemd: "#8792a6", hose: "#8792a6", lang: true, aermel: true, bart: "schnauz", schuh: "#2d2f38", gr: 1.18 },
      { haut: "#f0c1a0", haar: "#9c948c", frisur: "glatze", brille: true, hemd: "#46506e", krawatte: true, streif: "#e0b23c", hose: "#46506e", lang: true, aermel: true, schuh: "#22242c", breit: 1.6, gr: 1.17 }, { haut: "#c98d62", haar: "#2b201d", frisur: "kurz", hut: "band", hutF: "#f5c93d", hemd: "#37a06c", streif: "#eef3ee", hose: "#37a06c", lang: true, aermel: true, schuh: "#f5f5f0", gr: 1.24 },
      { haut: "#f2c9a8", haar: "#7a4a30", frisur: "lang", hut: "beret", hutF: "#3b4c8a", hemd: "#f0eadc", schal: true, streif: "#8a5cc4", hose: "#3b4c8a", rock: true, schuh: "#3b4c8a", gr: 1.12 }],
    [ // Altersheim
      { haut: "#f1cbb0", haar: "#f1efec", frisur: "dutt", brille: true, hemd: "#9a78c8", ringel: "#e9dff4", hose: "#9a78c8", rock: true, schuh: "#8a6b5a", gr: 1.05 }, { haut: "#edbf9f", haar: "#e4e1dc", frisur: "kurz", hut: "filz", hutF: "#a58a5c", streif: "#5b4a36", hemd: "#5f86a8", hose: "#6b6257", lang: true, aermel: true, bart: "voll", schuh: "#4b3b30", gr: 1.12 },
      { haut: "#dba583", haar: "#eceae6", frisur: "kurz", hut: "band", hutF: "#f5c93d", hemd: "#2fa39a", hose: "#39424f", lang: true, aermel: true, schuh: "#f5c93d", gr: 1.1 }, { haut: "#f3c8ac", haar: "#dcd8d2", frisur: "glatze", hemd: "#7c9a5c", hose: "#5f5a52", lang: true, aermel: true, schuh: "#6b5a4a", breit: 1.5, gr: 1.1, rolli: true },
      { haut: "#eabb9a", haar: "#e9e6e2", frisur: "dutt", hemd: "#f3f5f6", streif: "#5f86a8", hose: "#5f86a8", rock: true, schal: true, schuh: "#ffffff", gr: 1.04 }],
  ];
  const SCHLAEGERFARBEN = ["#2f5fb0", "#3a7d4c", "#3b3f4c", "#7a4fa8", "#b07a2c"];
  // Farben einer Figur im Licht des Ortes: je eine beleuchtete und eine Schattenseite
  function kleiden(m, O, i) { const L = (c) => mal(c, O.ton), D = (c) => misch(mal(c, O.ton), O.dunkel, 0.32), barfuss = m.barfuss ? m.haut : m.schuh || m.haut, s = m.schl || SCHLAEGERFARBEN[i % 5], f = { haut: L(m.haut), hautD: D(m.haut), haar: L(m.haar), haarD: D(m.haar), hemd: L(m.hemd), hemdD: D(m.hemd), hose: L(m.hose), hoseD: D(m.hose), schuh: L(barfuss), schuhD: D(barfuss), hut: L(m.hutF || "#ffffff"), hutD: D(m.hutF || "#ffffff"), streif: L(m.streif || "#ffffff"), streifD: D(m.streif || "#ffffff"), ringel: L(m.ringel || "#ffffff"), socke: L(m.socke || "#ffffff"), schl: L(s), schlD: D(s) }; return { gr: 1, breit: 1, frisur: "kurz", ...m, f }; }

  // ---------------------------------------------------------------------------
  // Die Orte: was stillsteht, wird je Ort einmal gemalt und dann nur aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor)
  // ---------------------------------------------------------------------------
  const WAND = 4.2; // so weit hinter dem Tisch steht die Mauer, der Zaun, der Beckenrand
  function maler(q, O, zz) {
    const weg = (pts) => { q.beginPath(); pts.forEach(([r, d, z = 0], i) => { pk(r, d, z); if (i) q.lineTo(P.x, P.y); else q.moveTo(P.x, P.y); }); }, mitteK = (pts) => { const m = pts[pts.length >> 1]; return pk(m[0], m[1], m[2] || 0).k; };
    const M = {
      q, O, zz, z: (a, b) => a + (b - a) * zz(),
      flaeche(pts, farbe) { weg(pts); q.closePath(); q.fillStyle = farbe; q.fill(); },
      linie(pts, breit, farbe, rund = true) { const k = mitteK(pts); weg(pts); q.lineCap = rund ? "round" : "butt"; q.lineJoin = "round"; q.lineWidth = Math.max(0.6, breit * k); q.strokeStyle = farbe; q.stroke(); },
      oval(r, d, rx, ry, farbe, z = 0) { pk(r, d, z); q.fillStyle = farbe; q.beginPath(); q.ellipse(P.x, P.y, rx * P.k, ry * P.k * view.sE, 0, 0, TAU); q.fill(); },
      bogen(r, d, rad, a, b, breit, farbe) { const l = []; for (let i = 0; i <= 40; i += 1) { const w = a + (b - a) * i / 40; l.push([r + Math.cos(w) * rad, d + Math.sin(w) * rad]); } M.linie(l, breit, farbe, false); },
      // Aufrechtes: f malt in Metern, y nach oben negativ
      steht(r, d, z, f) { pk(r, d, z); q.save(); q.translate(P.x, P.y); q.scale(P.k, P.k * view.cE); f(q); q.restore(); },
      quader(r0, r1, d0, d1, z0, z1, vorn, oben, seite) { if (r0 > 0) M.flaeche([[r0, d0, z0], [r0, d1, z0], [r0, d1, z1], [r0, d0, z1]], seite || vorn); if (r1 < 0) M.flaeche([[r1, d0, z0], [r1, d1, z0], [r1, d1, z1], [r1, d0, z1]], seite || vorn); M.flaeche([[r0, d0, z0], [r1, d0, z0], [r1, d0, z1], [r0, d0, z1]], vorn); M.flaeche([[r0, d0, z1], [r1, d0, z1], [r1, d1, z1], [r0, d1, z1]], oben); },
      schatten(pts, h) { M.flaeche(pts.map(([r, d]) => [r + O.licht[0] * h, d + O.licht[1] * h]), O.schatten); },
      boden(nah, fern) { pk(0, -3, 0); const y0 = P.y; pk(0, WAND + 1, 0); const v = q.createLinearGradient(0, P.y, 0, y0); v.addColorStop(0, fern); v.addColorStop(1, nah); q.fillStyle = v; q.fillRect(0, 0, view.cssW, view.cssH); },
      koernung(n, farben, gr = 0.02, r = 7) { for (let i = 0; i < n; i += 1) { const x = M.z(-r, r), d = M.z(-3.2, WAND); q.globalAlpha = M.z(0.1, 0.45); M.oval(x, d, M.z(0.4, 1.3) * gr, M.z(0.4, 1.1) * gr, farben[Math.floor(zz() * farben.length)]); } q.globalAlpha = 1; },
      // Blätterschatten eines Baums, der ausserhalb steht
      laub(r, d, n, weit, farbe) { q.fillStyle = farbe; for (let i = 0; i < n; i += 1) { const w = zz() * TAU, l = Math.sqrt(zz()) * weit, x = r + Math.cos(w) * l * 1.3, y = d + Math.sin(w) * l; pk(x, y, 0); q.beginPath(); q.ellipse(P.x, P.y, M.z(0.07, 0.17) * P.k, M.z(0.05, 0.11) * P.k * view.sE, zz() * 3, 0, TAU); q.fill(); } },
      licht(r, d, rad, farbe, alpha) { pk(r, d, 0); q.save(); q.translate(P.x, P.y); q.scale(1, view.sE); const v = q.createRadialGradient(0, 0, 0, 0, 0, rad * P.k); v.addColorStop(0, farbe); v.addColorStop(1, farbe.length > 7 ? farbe.slice(0, 7) + "00" : `${farbe}00`); q.globalAlpha = alpha; q.fillStyle = v; q.fillRect(-rad * P.k, -rad * P.k, 2 * rad * P.k, 2 * rad * P.k); q.restore(); q.globalAlpha = 1; },
      rand(farbe, a) { const w = view.cssW, h = view.cssH, v = q.createRadialGradient(view.cx, view.cy, Math.min(w, h) * 0.42, view.cx, view.cy, Math.hypot(w, h) * 0.62); v.addColorStop(0, `${farbe}00`); v.addColorStop(1, farbe); q.globalAlpha = a; q.fillStyle = v; q.fillRect(0, 0, w, h); q.globalAlpha = 1; },
    };
    return M;
  }
  const rund = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect(x, y, w, h, r); q.fill(); };
  // Eine Topfpflanze, ein Rucksack, eine Bank …
  function bank(M, r0, r1, d, holz, fuss) { M.schatten([[r0, d, 0], [r1, d, 0], [r1, d + 0.35, 0], [r0, d + 0.35, 0]], 0.4); for (const r of [r0 + 0.15, r1 - 0.2]) M.quader(r, r + 0.07, d + 0.04, d + 0.3, 0, 0.4, fuss, fuss); M.quader(r0, r1, d, d + 0.34, 0.4, 0.45, misch(holz, "#20182c", 0.3), holz); M.linie([[r0, d + 0.17, 0.455], [r1, d + 0.17, 0.455]], 0.012, misch(holz, "#20182c", 0.35)); }
  function thek(M, r, d, farbe, z = 0) { M.oval(r + 0.08, d - 0.05, 0.2, 0.12, M.O.schatten, z); M.steht(r, d, z, (q) => { q.fillStyle = misch(farbe, "#1c1830", 0.35); rund(q, -0.16, -0.42, 0.32, 0.42, 0.1); q.fillStyle = farbe; rund(q, -0.15, -0.43, 0.26, 0.36, 0.09); q.fillStyle = misch(farbe, "#ffffff", 0.3); rund(q, -0.1, -0.2, 0.18, 0.12, 0.03); q.strokeStyle = misch(farbe, "#1c1830", 0.5); q.lineWidth = 0.02; q.beginPath(); q.arc(-0.02, -0.43, 0.05, Math.PI, 0); q.stroke(); }); }
  function korb(M, r, d, baelle = true) { M.oval(r + 0.14, d - 0.1, 0.26, 0.2, M.O.schatten); M.steht(r, d, 0, (q) => { q.fillStyle = mal("#8a6238", M.O.ton); rund(q, -0.2, -0.36, 0.4, 0.38, 0.05); q.strokeStyle = mal("#c79a5e", M.O.ton); q.lineWidth = 0.022; for (let y = -0.32; y < 0; y += 0.075) { q.beginPath(); q.moveTo(-0.19, y); q.lineTo(0.19, y); q.stroke(); } if (baelle) { q.fillStyle = mal("#fffdf2", M.O.ton); for (const [x, y] of [[-0.13, -0.37], [-0.04, -0.4], [0.06, -0.38], [0.14, -0.36], [0, -0.45]]) { q.beginPath(); q.arc(x, y, 0.045, 0, TAU); q.fill(); } } }); }
  const KORB_R = () => (view.quer ? 2.77 : 2.37), BANK_D = () => (view.quer ? 2.3 : 3.05);

  function schulhof(M, nacht) {
    const { q, z } = M, c = (h) => mal(h, M.O.ton); M.boden(c("#7f8894"), c("#a3abb2")); M.koernung(900, [c("#6b7380"), c("#b4bbc0"), c("#5f6773")], 0.022);
    // aufgemalte Linien, Kreide, Himmel und Hölle
    M.bogen(0, 0.1, 3.1, 0, TAU, 0.07, c("#d8dcd6")); M.linie([[-9, 2.5], [9, 2.5]], 0.07, c("#d8dcd6"), false); M.linie([[-9, -2.55], [9, -2.55]], 0.06, c("#e3c65a"), false);
    const kr = (pts, f, b = 0.03) => { q.globalAlpha = 0.75; M.linie(pts, b, c(f)); q.globalAlpha = 1; };
    const kasten = (r, d) => kr([[r, d], [r + 0.42, d], [r + 0.42, d + 0.42], [r, d + 0.42], [r, d]], "#f3efe4"); for (const [i, j] of [[0, 0], [0, 1], [-0.5, 2], [0.5, 2], [0, 3], [-0.5, 4], [0.5, 4], [0, 5]]) kasten(-3.35 + i * 0.42, -1.9 + j * 0.42);
    { const l = []; for (let i = 0; i <= 20; i += 1) l.push([3.1 + Math.cos(i / 20 * TAU) * 0.3, -1.6 + Math.sin(i / 20 * TAU) * 0.3]); kr(l, "#f2c94c"); for (let i = 0; i < 9; i += 1) { const w = i / 9 * TAU; kr([[3.1 + Math.cos(w) * 0.4, -1.6 + Math.sin(w) * 0.4], [3.1 + Math.cos(w) * 0.58, -1.6 + Math.sin(w) * 0.58]], "#f2c94c"); } kr([[-0.75, -2.45], [-0.62, -2.32], [-0.5, -2.45], [-0.38, -2.32], [-0.25, -2.45]], "#8fc7e8"); kr([[2.2, 1.0], [2.5, 1.35], [2.8, 1.0], [2.2, 1.0], [2.2, 0.55], [2.8, 0.55], [2.8, 1.0]], "#e9a7c0"); }
    for (const [r, d, rx] of [[1.9, -2.2, 0.5], [-1.9, 1.5, 0.4], [4.2, 0.4, 0.6]]) { q.globalAlpha = 0.16; M.oval(r, d, rx, rx * 0.6, c("#3c4454")); q.globalAlpha = 1; }
    // das Schulhaus
    M.flaeche([[-9, WAND, 0], [9, WAND, 0], [9, WAND, 5], [-9, WAND, 5]], c("#ead9b8")); M.flaeche([[-9, WAND, 0], [9, WAND, 0], [9, WAND, 0.42], [-9, WAND, 0.42]], c("#a99c88")); M.flaeche([[-9, WAND - 0.5, 0], [9, WAND - 0.5, 0], [9, WAND, 0], [-9, WAND, 0]], M.O.schatten);
    for (let i = -4; i <= 4; i += 1) {
      const r = i * 1.75 + 0.1; if (i === 1) { M.steht(r, WAND, 0, (p) => { p.fillStyle = c("#c9b894"); rund(p, -0.72, -2.35, 1.44, 2.35, 0.03); p.fillStyle = c("#2f6f9f"); rund(p, -0.6, -2.2, 0.58, 2.2, 0.02); rund(p, 0.02, -2.2, 0.58, 2.2, 0.02); p.fillStyle = nacht ? "#ffdf8e" : c("#bfe0ea"); rund(p, -0.5, -2.05, 0.38, 0.9, 0.02); rund(p, 0.12, -2.05, 0.38, 0.9, 0.02); p.fillStyle = c("#f2c94c"); rund(p, -0.08, -1.0, 0.04, 0.16, 0.01); rund(p, 0.05, -1.0, 0.04, 0.16, 0.01); }); continue; }
      const an = nacht && (i === -1 || i === 3); M.steht(r, WAND, 0.95, (p) => { p.fillStyle = c("#fbf4e4"); rund(p, -0.62, -1.4, 1.24, 1.44, 0.02); p.fillStyle = an ? "#ffd883" : c(nacht ? "#4a5a80" : "#8fbccb"); rund(p, -0.54, -1.32, 1.08, 1.28, 0.01); if (!nacht) { p.fillStyle = "rgba(255,255,255,.28)"; p.beginPath(); p.moveTo(-0.54, -0.5); p.lineTo(0.1, -1.32); p.lineTo(0.4, -1.32); p.lineTo(-0.54, -0.12); p.fill(); } p.fillStyle = c("#fbf4e4"); p.fillRect(-0.025, -1.32, 0.05, 1.28); p.fillRect(-0.54, -0.72, 1.08, 0.045);
        // Scherenschnitte am Fenster
        const fa = ["#f2c94c", "#58a05a", "#8a5cc4", "#4f9fd6", "#f0a63a"]; for (let n = 0; n < 4; n += 1) { const x = -0.4 + n * 0.27, y = -0.3 - ((n * 7 + i * 3 + 30) % 5) * 0.06, s = 0.085; p.fillStyle = an ? "#7a5a30" : c(fa[(n + i + 20) % 5]); p.beginPath(); for (let w = 0; w < 10; w += 1) { const a = w / 10 * TAU - 1.57, l = w % 2 ? s * 0.45 : s; p.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } p.fill(); }
        p.fillStyle = c("#cbbd9f"); p.fillRect(-0.68, 0.02, 1.36, 0.07); });
      if (an) M.licht(r, WAND - 1, 1.3, "#ffce73", 0.35);
    }
    M.steht(-0.85, WAND, 2.75, (p) => { p.fillStyle = c("#39404f"); p.beginPath(); p.arc(0, 0, 0.34, 0, TAU); p.fill(); p.fillStyle = c("#fbf8ee"); p.beginPath(); p.arc(0, 0, 0.29, 0, TAU); p.fill(); p.strokeStyle = "#2b2f3a"; p.lineWidth = 0.035; p.beginPath(); p.moveTo(0, 0); p.lineTo(-0.1, -0.13); p.moveTo(0, 0); p.lineTo(0.02, -0.23); p.stroke(); });
    bank(M, -4.6, -2.9, WAND - 0.45, c("#b98046"), c("#6d7480")); bank(M, 2.75, 4.6, WAND - 0.45, c("#b98046"), c("#6d7480"));
    if (!nacht) { thek(M, -3.9, WAND - 0.5, c("#8a5cc4")); thek(M, -2.55, WAND - 0.42, c("#58a05a")); thek(M, 3.2, WAND - 0.36, c("#f0a63a"), 0.45); thek(M, 3.75, WAND - 0.36, c("#2f74c9"), 0.45); thek(M, -0.15, WAND - 0.3, c("#f2c94c")); }
    // Papierkorb
    M.oval(2.55, WAND - 0.55, 0.22, 0.14, M.O.schatten); M.steht(2.45, WAND - 0.42, 0, (p) => { p.fillStyle = c("#47705a"); rund(p, -0.16, -0.55, 0.32, 0.55, 0.04); p.fillStyle = c("#355446"); rund(p, -0.18, -0.6, 0.36, 0.08, 0.03); });
    if (!nacht) { M.laub(-3.2, 0.9, 170, 2.0, "rgba(40,48,84,.2)"); M.laub(-2.0, 3.0, 110, 1.4, "rgba(40,48,84,.18)"); M.licht(1.2, -0.6, 4.2, "#fff0c4", 0.3); for (let i = 0; i < 16; i += 1) { pk(z(-5, 5), z(-2.6, 3.4), 0); q.save(); q.translate(P.x, P.y); q.rotate(zz2(M)); q.fillStyle = ["#d99a3a", "#c9742e", "#e2bb4c"][i % 3]; q.beginPath(); q.ellipse(0, 0, 0.055 * P.k, 0.028 * P.k, 0, 0, TAU); q.fill(); q.restore(); } } else { M.licht(0, 0.1, 4.4, "#dfe9ff", 0.5); M.licht(0, 0.1, 2.4, "#fff6d8", 0.34); }
  }
  const zz2 = (M) => M.zz() * 6.28;

  function badi(M) {
    const { q, z } = M, c = (h) => mal(h, M.O.ton); M.boden(c("#e2d3b2"), c("#ece0c6")); const t = 0.62;
    for (let i = -14; i < 15; i += 1) for (let j = -5; j < 6; j += 1) { const r = i * t, d = j * t; if (M.zz() < 0.45) { q.globalAlpha = M.z(0.05, 0.2); M.flaeche([[r, d], [r + t, d], [r + t, d + t], [r, d + t]], M.zz() < 0.5 ? c("#c8b690") : c("#fff6e2")); q.globalAlpha = 1; } }
    for (let i = -14; i < 15; i += 1) M.linie([[i * t, -3.4], [i * t, 3.4]], 0.014, c("#c4b38f")); for (let j = -5; j < 6; j += 1) M.linie([[-9, j * t], [9, j * t]], 0.014, c("#c4b38f"));
    // das Becken
    const b0 = 3.45; M.flaeche([[-9, b0, 0], [9, b0, 0], [9, 12, 0], [-9, 12, 0]], c("#2fb3cf")); pk(0, b0, 0); const y0 = P.y, v = q.createLinearGradient(0, 0, 0, y0); v.addColorStop(0, c("#1e8fc0")); v.addColorStop(1, c("#4fd0dc")); q.fillStyle = v; q.fillRect(0, 0, view.cssW, y0);
    for (const r of [-5.2, -2.6, 0, 2.6, 5.2]) { M.linie([[r, b0 + 0.1], [r, 12]], 0.16, "rgba(20,70,120,.28)", false); for (let d = b0 + 0.35; d < 9; d += 0.34) { const rr = r + 1.3; M.oval(rr, d, 0.07, 0.1, (Math.round(d / 0.34) % 2) ? c("#ffd64a") : c("#fbfbf6")); } }
    M.flaeche([[-9, b0 - 0.32, 0.0], [9, b0 - 0.32, 0.0], [9, b0, 0.0], [-9, b0, 0.0]], c("#f6f1e4")); M.linie([[-9, b0 - 0.04], [9, b0 - 0.04]], 0.08, c("#2b7fb8"), false); M.linie([[-9, b0 - 0.33], [9, b0 - 0.33]], 0.02, c("#b9a984"), false);
    // Leiter ins Becken
    for (const r of [-3.1, 3.6]) for (const s of [0, 0.42]) { M.linie([[r + s, b0 - 0.3, 0], [r + s, b0 - 0.25, 0.7], [r + s, b0 + 0.12, 0.72], [r + s, b0 + 0.2, 0]], 0.045, c("#c9d6de")); M.linie([[r + s - 0.01, b0 - 0.3, 0], [r + s - 0.01, b0 - 0.25, 0.7]], 0.016, "#ffffff"); }
    // Badetücher, Liege, Sonnenschirm
    const tuch = (r, d, b, l, f1, f2, sch) => { const pts = (a, e) => [[r + sch * a, d + l * a], [r + b + sch * a, d + l * a], [r + b + sch * e, d + l * e], [r + sch * e, d + l * e]]; M.flaeche([[r + 0.04, d - 0.04], [r + b + 0.06, d - 0.04], [r + b + 0.06 + sch, d + l - 0.03], [r + sch, d + l]], M.O.schatten); M.flaeche(pts(0, 1), c(f1)); for (let i = 0; i < 5; i += 2) M.flaeche(pts(i / 5 + 0.06, i / 5 + 0.14), c(f2)); };
    tuch(-4.3, -1.4, 0.8, 1.6, "#3fb3a2", "#f7f2e2", 0.25); tuch(3.0, -2.2, 0.8, 1.6, "#f2b632", "#fff7e2", -0.2); tuch(-2.95, -2.6, 0.75, 0.9, "#7a5cc4", "#efe7ff", 0.1); tuch(4.3, 0.4, 0.8, 1.6, "#4f8fd6", "#eaf3ff", 0.15);
    { const r = -3.3, d = 1.7; M.oval(r + 0.55, d - 0.35, 1.35, 1.1, M.O.schatten); M.linie([[r, d, 0], [r, d, 2.1]], 0.06, c("#e9e4d6")); pk(r, d, 2.15); const n = 10, R = 1.25, k = P.k, x = P.x, y = P.y; for (let i = 0; i < n; i += 1) { q.fillStyle = i % 2 ? c("#fff7e0") : c("#f5b93a"); q.beginPath(); q.moveTo(x, y - 0.3 * k); for (let s = 0; s <= 4; s += 1) { const w = (i + s / 4) / n * TAU; q.lineTo(x + Math.cos(w) * R * k, y + Math.sin(w) * R * k * view.sE); } q.fill(); } q.fillStyle = "rgba(90,50,10,.13)"; q.beginPath(); q.moveTo(x, y - 0.3 * k); for (let s = 0; s <= 20; s += 1) { const w = -0.6 + s / 20 * 2.4; q.lineTo(x + Math.cos(w) * R * k, y + Math.sin(w) * R * k * view.sE); } q.fill(); q.fillStyle = c("#f5b93a"); q.beginPath(); q.arc(x, y - 0.33 * k, 0.05 * k, 0, TAU); q.fill(); }
    // nasse Fussspuren vom Becken zum Tisch
    for (let i = 0; i < 34; i += 1) { const w = i / 34, r = 2.1 - 0.5 * Math.sin(w * 5) + (i % 2 ? 0.1 : -0.1), d = 3.0 - w * 5.3; q.globalAlpha = 0.3 * (1 - w * 0.6); M.oval(r, d, 0.055, 0.1, c("#8d7a58")); M.oval(r, d + 0.13, 0.045, 0.045, c("#8d7a58")); q.globalAlpha = 1; } for (const [r, d, s] of [[1.9, 2.6, 0.4], [-1.9, 2.75, 0.34], [-1.3, -2.5, 0.25]]) { q.globalAlpha = 0.28; M.oval(r, d, s, s * 0.55, c("#7fa3a6")); q.globalAlpha = 0.5; M.oval(r - s * 0.2, d + s * 0.15, s * 0.4, s * 0.12, "#ffffff"); q.globalAlpha = 1; }
    for (const r of [-0.9, -0.72]) { M.oval(r, -2.62 + (r + 0.9) * 0.2, 0.05, 0.13, c("#3fa08a")); }
    M.licht(0.5, -0.5, 4.5, "#fffbe0", 0.35);
  }

  function dorffest(M) {
    const { q } = M, c = (h) => mal(h, M.O.ton); M.boden(c("#8f7a86"), c("#77688a"));
    // Kopfsteinpflaster
    for (let j = 0; j < 30; j += 1) { const d = -3.2 + j * 0.25; for (let i = -30; i < 31; i += 1) { const r = i * 0.27 + (j % 2) * 0.135; if (Math.abs(r) > 6.5) continue; q.globalAlpha = 0.35 + 0.4 * M.zz(); M.oval(r, d, 0.118, 0.1, c(["#a08c94", "#8a7684", "#b09a9c", "#7d6c7e"][Math.floor(M.zz() * 4)])); } } q.globalAlpha = 1;
    // Häuser mit erleuchteten Fenstern
    const haus = (r, b, h, farbe, holz) => { M.flaeche([[r, WAND + 0.7, 0], [r + b, WAND + 0.7, 0], [r + b, WAND + 0.7, h], [r, WAND + 0.7, h]], c(farbe)); M.steht(r, WAND + 0.7, 0, (p) => { p.fillStyle = c(holz); for (const x of [0, b * 0.5 - 0.05, b - 0.1]) p.fillRect(x, -h, 0.1, h); p.fillRect(0, -1.45, b, 0.09); for (let i = 0; i < 2; i += 1) { const x = b * (0.14 + i * 0.5), an = M.zz() < 0.75; p.fillStyle = c("#4b3a34"); p.fillRect(x - 0.05, -2.45, b * 0.24 + 0.1, 0.85); p.fillStyle = an ? "#ffc964" : c("#5b6188"); p.fillRect(x, -2.4, b * 0.24, 0.75); p.fillStyle = c("#4b3a34"); p.fillRect(x + b * 0.12 - 0.02, -2.4, 0.04, 0.75); p.fillStyle = c("#5c8f3a"); p.fillRect(x - 0.06, -1.62, b * 0.24 + 0.12, 0.1); p.fillStyle = c("#f29ac0"); for (let n = 0; n < 5; n += 1) { p.beginPath(); p.arc(x + n * b * 0.06, -1.66, 0.05, 0, TAU); p.fill(); } } }); };
    haus(-7.4, 2.9, 4, "#d9c3a2", "#6d4a38"); haus(-4.5, 2.6, 4, "#c9a68e", "#5d4034"); haus(-1.9, 2.5, 4, "#e0cfae", "#704e3a"); haus(0.6, 2.8, 4, "#b9a7b6", "#584052"); haus(3.4, 2.6, 4, "#dcc09a", "#6d4a38"); haus(6.0, 2.6, 4, "#c6ae9a", "#5d4034");
    // Marktstände
    const stand = (r, b, f1, f2, ware) => { const d = WAND - 0.35; M.flaeche([[r, d, 0], [r + b, d, 0], [r + b, d, 0.85], [r, d, 0.85]], c("#8a5c3c")); M.steht(r, d, 0, (p) => { p.fillStyle = c("#6f472f"); for (let x = 0.2; x < b; x += 0.22) p.fillRect(x, -0.82, 0.015, 0.8); }); M.flaeche([[r, d, 0.85], [r + b, d, 0.85], [r + b, d + 0.5, 0.85], [r, d + 0.5, 0.85]], c("#d9a86a")); M.flaeche([[r, d + 0.5, 0.85], [r + b, d + 0.5, 0.85], [r + b, d + 0.5, 2.0], [r, d + 0.5, 2.0]], "#ffc267"); ware(r, d, b); for (const x of [r + 0.04, r + b - 0.04]) M.linie([[x, d, 0], [x, d, 1.95]], 0.06, c("#5d4034")); const n = Math.round(b / 0.24); for (let i = 0; i < n; i += 1) { const a = r - 0.12 + (b + 0.24) * i / n, e = r - 0.12 + (b + 0.24) * (i + 1) / n; M.flaeche([[a, d + 0.55, 2.3], [e, d + 0.55, 2.3], [e, d - 0.25, 1.85], [a, d - 0.25, 1.85]], i % 2 ? c(f1) : c(f2)); pk((a + e) / 2, d - 0.25, 1.85); q.fillStyle = i % 2 ? c(f1) : c(f2); q.beginPath(); q.arc(P.x, P.y, (e - a) / 2 * P.k, 0, Math.PI); q.fill(); } M.licht(r + b / 2, d - 0.7, 1.9, "#ffb95a", 0.5); };
    stand(-3.5, 1.9, "#f2c14a", "#fbf3df", (r, d, b) => { for (let i = 0; i < 9; i += 1) { pk(r + 0.2 + i * (b - 0.4) / 8, d + 0.15 + (i % 2) * 0.15, 0.9); q.fillStyle = ["#e5b06a", "#c98a45"][i % 2]; q.beginPath(); q.ellipse(P.x, P.y, 0.1 * P.k, 0.07 * P.k, 0, 0, TAU); q.fill(); } }); stand(2.5, 2.1, "#3f7fb8", "#fbf3df", (r, d, b) => { for (let i = 0; i < 7; i += 1) { M.steht(r + 0.25 + i * (b - 0.5) / 6, d + 0.25, 0.86, (p) => { p.fillStyle = ["#e9a53a", "#5f9a5a", "#d9c25a"][i % 3]; rund(p, -0.05, -0.26, 0.1, 0.26, 0.03); p.fillRect(-0.02, -0.36, 0.04, 0.12); }); } });
    bank(M, -1.5, 0.2, WAND - 0.2, c("#c08a4e"), c("#6d5a50")); bank(M, 0.5, 2.1, WAND - 0.2, c("#c08a4e"), c("#6d5a50"));
    for (const [r, d, w] of [[-3.6, -0.4, 1.6], [3.7, -0.9, 1.7], [0, 0.2, 3.3]]) M.licht(r, d, w, "#ffc97a", 0.34);
    for (let i = 0; i < 46; i += 1) { q.globalAlpha = 0.8; M.oval(M.z(-5, 5), M.z(-2.7, 3.2), 0.035, 0.03, c(["#f2c14a", "#6fb0e0", "#f29ac0", "#8fd08a", "#fbf3df"][i % 5])); } q.globalAlpha = 1;
  }

  function turnhalle(M) {
    const { q } = M, c = (h) => mal(h, M.O.ton); M.boden(c("#d9a765"), c("#e6bd80"));
    for (let j = 0; j < 46; j += 1) { const d = -3.3 + j * 0.17; q.globalAlpha = M.z(0.03, 0.16); M.flaeche([[-9, d], [9, d], [9, d + 0.17], [-9, d + 0.17]], M.zz() < 0.5 ? c("#b77f42") : c("#f7dcaa")); q.globalAlpha = 0.5; M.linie([[-9, d], [9, d]], 0.008, c("#a8763e"), false); for (let n = 0; n < 5; n += 1) { const r = M.z(-7, 7); M.linie([[r, d], [r, d + 0.17]], 0.008, c("#a8763e"), false); } } q.globalAlpha = 1;
    M.linie([[-9, 2.45], [9, 2.45]], 0.06, c("#2f66c4"), false); M.linie([[-9, -2.45], [9, -2.45]], 0.06, c("#2f66c4"), false); M.bogen(0, 0, 2.95, 0, TAU, 0.055, c("#f4efe2")); M.linie([[-2.75, -3.4], [-2.75, WAND]], 0.05, c("#3a8f5a"), false); M.linie([[2.75, -3.4], [2.75, WAND]], 0.05, c("#3a8f5a"), false); M.bogen(5.4, 0, 2.2, 1.57, 4.71, 0.06, c("#333a48"));
    // die Wand mit Sprossen
    M.flaeche([[-9, WAND, 0], [9, WAND, 0], [9, WAND, 5], [-9, WAND, 5]], c("#c9d6d2")); M.flaeche([[-9, WAND, 0], [9, WAND, 0], [9, WAND, 1.1], [-9, WAND, 1.1]], c("#8fb0a8")); M.flaeche([[-9, WAND - 0.4, 0], [9, WAND - 0.4, 0], [9, WAND, 0], [-9, WAND, 0]], M.O.schatten);
    for (let i = -3; i < 4; i += 1) { const r = i * 1.15 - 0.5; if (i === 2 || i === 3) continue; M.steht(r, WAND - 0.05, 0, (p) => { p.fillStyle = "rgba(40,50,60,.25)"; p.fillRect(0.08, -2.7, 1.0, 2.7); p.fillStyle = c("#b9793c"); p.fillRect(0, -2.8, 0.07, 2.8); p.fillRect(0.98, -2.8, 0.07, 2.8); for (let y = 0.2; y < 2.8; y += 0.2) { p.fillStyle = c("#8d5a2c"); p.fillRect(0.05, -y + 0.02, 0.95, 0.045); p.fillStyle = c("#e0a763"); p.fillRect(0.05, -y, 0.95, 0.035); } }); }
    for (const r of [-5.6, 2.3, 4.5]) M.steht(r, WAND, 1.75, (p) => { p.fillStyle = c("#f2f6f4"); rund(p, -0.05, -1.3, 1.7, 1.35, 0.02); p.fillStyle = "#fdf7dc"; p.fillRect(0.02, -1.23, 0.74, 1.2); p.fillRect(0.84, -1.23, 0.74, 1.2); });
    // Kasten, Matten, Bälle, Langbank
    const ka = (r, d) => { M.schatten([[r, d], [r + 1.1, d], [r + 1.1, d + 0.5], [r, d + 0.5]], 0.7); for (let i = 0; i < 4; i += 1) { const e = i * 0.03; M.quader(r + e, r + 1.1 - e, d + e, d + 0.5, i * 0.2, i * 0.2 + 0.185, c("#d39a55"), c("#e9bd80"), c("#a8763e")); M.steht(r + 0.55, d + e, i * 0.2 + 0.07, (p) => { p.fillStyle = c("#7d5129"); rund(p, -0.13, -0.06, 0.26, 0.055, 0.025); }); } M.quader(r + 0.06, r + 1.04, d + 0.08, d + 0.5, 0.8, 0.95, c("#a9774c"), c("#c79366"), c("#8a5f3a")); }; ka(2.75, WAND - 0.95);
    for (let i = 0; i < 4; i += 1) M.quader(-4.4, -2.7, WAND - 1.05, WAND - 0.25, i * 0.1, i * 0.1 + 0.09, c(i % 2 ? "#2f5fa8" : "#3a72c4"), c(i % 2 ? "#3a72c4" : "#4a86d8"), c("#274f8c"));
    for (const [r, d, f] of [[4.5, WAND - 0.7, "#e08a3a"], [4.95, WAND - 0.5, "#f4efe2"], [-5.1, WAND - 0.6, "#e08a3a"]]) { M.oval(r + 0.08, d - 0.05, 0.15, 0.1, M.O.schatten); M.steht(r, d, 0, (p) => { p.fillStyle = misch(c(f), "#2a2030", 0.3); p.beginPath(); p.arc(0, -0.15, 0.15, 0, TAU); p.fill(); p.fillStyle = c(f); p.beginPath(); p.arc(-0.02, -0.17, 0.12, 0, TAU); p.fill(); p.strokeStyle = "rgba(40,30,40,.6)"; p.lineWidth = 0.012; p.beginPath(); p.arc(0, -0.15, 0.15, 0, TAU); p.moveTo(-0.15, -0.15); p.lineTo(0.15, -0.15); p.moveTo(0, -0.3); p.lineTo(0, 0); p.stroke(); }); }
    bank(M, -2.0, 1.6, WAND - 0.55, c("#e0a763"), c("#b9793c"));
    // Licht aus den hohen Fenstern
    q.globalCompositeOperation = "soft-light"; for (const r of [-4.6, -2.2, 0.2, 2.6]) { q.globalAlpha = 0.75; M.flaeche([[r, 1.9], [r + 1.1, 1.9], [r + 2.5, -1.5], [r + 1.4, -1.5]], "#fff6cf"); } q.globalCompositeOperation = "source-over"; q.globalAlpha = 1; M.licht(0, 0, 4.4, "#fff3cf", 0.25);
  }

  function altersheim(M) {
    const { q } = M, c = (h) => mal(h, M.O.ton); M.boden(c("#d9c3a0"), c("#e6d3b6")); M.koernung(1500, [c("#b89f78"), c("#f4e8d0"), c("#a68c66"), c("#cdb892")], 0.026);
    // Rasen und Beete zu beiden Seiten
    const rasen = (s) => { const l = [[s * 2.15, -3.6]]; for (let i = 0; i <= 14; i += 1) l.push([s * (2.35 + 0.22 * Math.sin(i * 0.9 + s)), -3.2 + i * 0.5]); l.push([s * 9, 3.9], [s * 9, -3.6]); M.flaeche(l, c("#7fae5c")); for (let i = 0; i < 260; i += 1) { const r = s * M.z(2.7, 8), d = M.z(-3.2, 3.7); M.linie([[r, d, 0], [r + 0.03, d, 0.07]], 0.016, c(M.zz() < 0.5 ? "#98c56e" : "#5f9048")); } for (let i = 0; i < 24; i += 1) { M.oval(s * M.z(2.7, 7), M.z(-3, 3.5), 0.035, 0.03, c(M.zz() < 0.6 ? "#ffffff" : "#ffe27a")); } }; rasen(-1); rasen(1);
    // das Haus mit Geranien
    M.flaeche([[-9, WAND + 0.2, 0], [9, WAND + 0.2, 0], [9, WAND + 0.2, 5], [-9, WAND + 0.2, 5]], c("#f4d9c4")); M.flaeche([[-9, WAND + 0.2, 0], [9, WAND + 0.2, 0], [9, WAND + 0.2, 0.3], [-9, WAND + 0.2, 0.3]], c("#c9ab94"));
    for (let i = -4; i < 5; i += 1) { const r = i * 1.6 + 0.2; M.steht(r, WAND + 0.2, 1.0, (p) => { p.fillStyle = c("#5f9f8f"); rund(p, -0.72, -1.25, 0.26, 1.3, 0.02); rund(p, 0.46, -1.25, 0.26, 1.3, 0.02); p.fillStyle = c("#fffaf0"); rund(p, -0.46, -1.25, 0.92, 1.3, 0.02); p.fillStyle = c("#bcd8dc"); p.fillRect(-0.39, -1.18, 0.78, 1.16); p.fillStyle = "rgba(255,255,255,.75)"; p.beginPath(); p.moveTo(-0.39, -1.18); p.quadraticCurveTo(-0.05, -0.9, -0.39, -0.2); p.fill(); p.beginPath(); p.moveTo(0.39, -1.18); p.quadraticCurveTo(0.05, -0.9, 0.39, -0.2); p.fill(); p.fillStyle = c("#8a5f3e"); p.fillRect(-0.5, 0.0, 1.0, 0.14); p.fillStyle = c("#5c8f3a"); p.fillRect(-0.5, -0.08, 1.0, 0.1); for (let n = 0; n < 11; n += 1) { p.fillStyle = c(["#f07fa8", "#f5a9c4", "#ffffff"][n % 3]); p.beginPath(); p.arc(-0.46 + n * 0.092, -0.1 - (n % 2) * 0.05, 0.055, 0, TAU); p.fill(); } }); }
    // Hecke mit Rosen
    for (const [a, b] of [[-9, -2.2], [2.3, 9]]) { M.schatten([[a, WAND - 0.5], [b, WAND - 0.5], [b, WAND], [a, WAND]], 0.6); for (let r = a; r < b; r += 0.24) for (let j = 0; j < 3; j += 1) { pk(r + M.z(-0.05, 0.05), WAND - 0.35 + j * 0.05, 0.16 + j * 0.24); q.fillStyle = c(["#4b7f45", "#5b9350", "#6fa85c"][j]); q.beginPath(); q.arc(P.x, P.y, 0.19 * P.k, 0, TAU); q.fill(); } for (let r = a + 0.1; r < b; r += 0.2) { pk(r + M.z(-0.08, 0.08), WAND - 0.42, M.z(0.15, 0.75)); q.fillStyle = c(["#f6b0c6", "#fff1ee", "#f38bb0"][Math.floor(M.zz() * 3)]); q.beginPath(); q.arc(P.x, P.y, 0.05 * P.k, 0, TAU); q.fill(); } }
    bank(M, -1.9, 0.0, WAND - 0.35, c("#f1efe8"), c("#b9b4a8")); bank(M, 0.3, 1.9, WAND - 0.35, c("#f1efe8"), c("#b9b4a8"));
    // Strickzeug auf der Bank, Gartenzwerg, Giesskanne
    for (const [r, f] of [[-1.5, "#8a7fd0"], [-1.3, "#f2c14a"]]) { pk(r, WAND - 0.2, 0.52); q.fillStyle = c(f); q.beginPath(); q.arc(P.x, P.y, 0.08 * P.k, 0, TAU); q.fill(); q.strokeStyle = misch(c(f), "#ffffff", 0.4); q.lineWidth = 0.012 * P.k; for (let i = -1; i < 2; i += 1) { q.beginPath(); q.arc(P.x + i * 0.03 * P.k, P.y, 0.06 * P.k, 0.6, 2.4); q.stroke(); } }
    M.oval(-2.85, 1.5, 0.18, 0.1, M.O.schatten); M.steht(-2.95, 1.6, 0, (p) => { p.fillStyle = c("#3f66b0"); rund(p, -0.11, -0.3, 0.22, 0.28, 0.07); p.fillStyle = c("#5b4636"); rund(p, -0.13, -0.06, 0.11, 0.07, 0.03); rund(p, 0.02, -0.06, 0.11, 0.07, 0.03); p.fillStyle = c("#f0bb92"); p.beginPath(); p.arc(0, -0.36, 0.09, 0, TAU); p.fill(); p.fillStyle = "#ffffff"; p.beginPath(); p.moveTo(-0.09, -0.34); p.lineTo(0, -0.15); p.lineTo(0.09, -0.34); p.fill(); p.fillStyle = c("#58a05a"); p.beginPath(); p.moveTo(-0.11, -0.4); p.lineTo(0.02, -0.7); p.lineTo(0.11, -0.4); p.fill(); });
    M.oval(3.25, -0.95, 0.24, 0.14, M.O.schatten); M.steht(3.15, -0.9, 0, (p) => { p.fillStyle = c("#5f9f8f"); rund(p, -0.14, -0.3, 0.28, 0.3, 0.05); p.strokeStyle = c("#4a8274"); p.lineWidth = 0.04; p.beginPath(); p.moveTo(0.13, -0.12); p.lineTo(0.34, -0.34); p.moveTo(-0.14, -0.05); p.quadraticCurveTo(-0.32, -0.2, -0.12, -0.32); p.stroke(); });
    M.laub(3.6, 2.2, 120, 1.7, "rgba(120,60,90,.16)"); M.licht(-1, 0.6, 4.6, "#ffe3c0", 0.45);
  }

  // ton: Licht, mit dem alles malgenommen wird; dunkel: Farbe der Schattenseiten; licht: wohin Schatten fallen (je Meter Höhe)
  const ORTE = [
    { name: "Pausenplatz", ton: "#fffaf0", dunkel: "#2a2750", licht: [0.62, -0.34], schatten: "rgba(38,40,82,.3)", himmel: ["#5fa8de", "#bfe0f2", "#fbeed2"], grund: (M) => schulhof(M, false), tisch: { platte: "#2f8277", hell: "#46a092", linie: "#f4f1e4", kante: "#b9b8b2", kante2: "#96968f", fuss: "beton", f1: "#c3c2bb", f2: "#9d9c95", netz: "blech", nf: "#8d98a5" } },
    { name: "Badi", ton: "#ffffff", dunkel: "#7a4a5a", licht: [0.28, -0.2], schatten: "rgba(96,70,60,.3)", himmel: ["#2f8fdc", "#8fd0f0", "#e9f8fb"], grund: badi, tisch: { platte: "#2a5fb0", hell: "#3f7cd0", linie: "#ffffff", kante: "#e6e9ee", kante2: "#b9c2cf", fuss: "stahl", f1: "#eef1f4", f2: "#aab4c2", netz: "stoff", nf: "#24406e", nass: true } },
    { name: "Dorffest", ton: "#e3c8d6", dunkel: "#2a1c48", licht: [0.5, -0.42], schatten: "rgba(38,20,56,.38)", himmel: ["#2c2a66", "#8a4f86", "#f2a05c"], grund: dorffest, tisch: { platte: "#3d6b4c", hell: "#55895f", linie: "#f7ead0", kante: "#b9854a", kante2: "#8d6236", fuss: "holz", f1: "#b9854a", f2: "#8d6236", netz: "stoff", nf: "#4a3a30" } },
    { name: "Turnhalle", ton: "#fff6e6", dunkel: "#3c2c50", licht: [0.5, -0.5], schatten: "rgba(70,40,40,.28)", himmel: ["#6f9fc0", "#c9dde0", "#fdf3d6"], grund: turnhalle, tisch: { platte: "#22406f", hell: "#33588f", linie: "#ffffff", kante: "#3b4658", kante2: "#2a3342", fuss: "stahl", f1: "#4f5c70", f2: "#353f50", netz: "stoff", nf: "#20242e" } },
    { name: "Flutlicht", ton: "#a9b6e6", dunkel: "#0d1038", licht: [0.5, -0.3], schatten: "rgba(8,10,44,.5)", himmel: ["#070a24", "#1a2456", "#3a3f78"], grund: (M) => schulhof(M, true), tisch: { platte: "#2c7a72", hell: "#3d978b", linie: "#eef3ff", kante: "#a4a9bd", kante2: "#7f849c", fuss: "beton", f1: "#a4a9bd", f2: "#7a7f98", netz: "blech", nf: "#7f8aa5" } },
    { name: "Altersheim", ton: "#fff0e2", dunkel: "#5a3060", licht: [0.85, -0.22], schatten: "rgba(110,60,90,.26)", himmel: ["#7fa6dc", "#f4c6cf", "#ffe7bd"], grund: altersheim, tisch: { platte: "#37706f", hell: "#4d908d", linie: "#fff6e6", kante: "#f4efe6", kante2: "#d3c9b8", fuss: "holz", f1: "#f4efe6", f2: "#cfc4b2", netz: "wolle", nf: "#a86fb8" } },
  ];
  for (const O of ORTE) O.leute = null;
  let ort = ORTE[0]; const ORTNR = (n) => n % ORTE.length;

  // Der Tisch, aus der Kamera des Spiels
  function maleTisch(q, T) {
    const X = K.BREIT, Y = K.LANG, Z = K.TISCH, dick = T.fuss === "beton" ? 0.09 : 0.05, poly = (pts, farbe) => { q.beginPath(); pts.forEach((p, i) => { pw(...p); if (i) q.lineTo(P.x, P.y); else q.moveTo(P.x, P.y); }); q.closePath(); q.fillStyle = farbe; q.fill(); };
    const nah = (nx, ny) => ny * view.cP - nx * view.sP < -0.05; // Fläche schaut zur Kamera
    const quader = (x0, x1, y0, y1, z0, z1, a, b, oben) => { const s = []; if (nah(0, -1)) s.push([[x0, y0], [x1, y0], a]); if (nah(0, 1)) s.push([[x0, y1], [x1, y1], a]); if (nah(1, 0)) s.push([[x1, y0], [x1, y1], b]); if (nah(-1, 0)) s.push([[x0, y0], [x0, y1], b]); for (const [p, r, f] of s) poly([[...p, z0], [...r, z0], [...r, z1], [...p, z1]], f); if (oben) poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], oben); };
    const stange = (a, b, w, farbe, hell) => { pw(...a); const ax = P.x, ay = P.y, k = P.k; pw(...b); q.lineCap = "round"; q.strokeStyle = farbe; q.lineWidth = w * k; q.beginPath(); q.moveTo(ax, ay); q.lineTo(P.x, P.y); q.stroke(); if (hell) { q.strokeStyle = hell; q.lineWidth = w * k * 0.4; q.beginPath(); q.moveTo(ax - w * k * 0.2, ay); q.lineTo(P.x - w * k * 0.2, P.y); q.stroke(); } };
    if (T.fuss === "beton") { for (const y of view.quer ? [0.72, -0.9] : [0.72, -0.9]) { quader(-0.5, 0.5, y, y + 0.16, 0, Z - dick, T.f2, misch(T.f2, "#1c1838", 0.25), null); } } else if (T.fuss === "stahl") { for (const y of [1.05, -1.05]) for (const x of view.quer ? [-0.6, 0.6] : [-0.6, 0.6]) stange([x, y, 0.02], [x, y, Z - 0.05], 0.05, T.f2, T.f1); stange([-0.6, -1.05, 0.25], [0.6, -1.05, 0.25], 0.035, T.f2, null); stange([0.6, -1.05, 0.25], [0.6, 1.05, 0.25], 0.035, T.f2, null); } else { for (const y of [1.0, -1.0]) for (const s of [-1, 1]) { stange([s * 0.62, y - 0.18, 0.02], [s * 0.45, y, Z - 0.05], 0.06, T.f2, T.f1); stange([s * 0.62, y + 0.18, 0.02], [s * 0.45, y, Z - 0.05], 0.06, T.f2, null); } }
    quader(-X, X, -Y, Y, Z - dick, Z, T.kante, T.kante2, null);
    // die Platte, zum Licht hin heller
    pw(-X, Y, Z); const x0 = P.x, y0 = P.y; pw(X, -Y, Z); const v = q.createLinearGradient(x0, y0, P.x, P.y); v.addColorStop(0, T.hell); v.addColorStop(0.55, T.platte); v.addColorStop(1, misch(T.platte, "#141030", 0.16)); poly([[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]], v);
    const b = 0.024, li = T.linie; for (const s of [-1, 1]) { poly([[s * X, -Y, Z], [s * (X - b), -Y, Z], [s * (X - b), Y, Z], [s * X, Y, Z]], li); poly([[-X, s * Y, Z], [-X, s * (Y - b), Z], [X, s * (Y - b), Z], [X, s * Y, Z]], li); } poly([[-0.006, -Y, Z], [0.006, -Y, Z], [0.006, Y, Z], [-0.006, Y, Z]], li);
    // Pfützen in der Badi: Dort rutscht der Ball weg
    if (T.nass) for (const s of [-1, 1]) { pw(s * 0.3, s * 0.78, Z); const k = P.k, x = P.x, y = P.y; q.fillStyle = "rgba(20,40,90,.35)"; q.beginPath(); q.ellipse(x + 0.01 * k, y + 0.01 * k, 0.24 * k, 0.17 * k * view.sE, 0.2, 0, TAU); q.ellipse(x + 0.17 * k, y - 0.06 * k, 0.11 * k, 0.08 * k * view.sE, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(150,215,245,.75)"; q.beginPath(); q.ellipse(x, y, 0.23 * k, 0.16 * k * view.sE, 0.2, 0, TAU); q.ellipse(x + 0.17 * k, y - 0.07 * k, 0.1 * k, 0.07 * k * view.sE, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(255,255,255,.85)"; q.beginPath(); q.ellipse(x - 0.07 * k, y - 0.04 * k, 0.09 * k, 0.025 * k, 0.2, 0, TAU); q.fill(); }
    // das Netz
    pw(0, 0, Z); q.fillStyle = "rgba(10,14,40,.22)"; poly([[-0.9, 0, Z], [0.9, 0, Z], [0.9, -0.07, Z], [-0.9, -0.07, Z]].map((p) => [clamp(p[0], -X, X), p[1], p[2]]), "rgba(10,14,40,.22)");
    const N = K.NETZ, W = 0.86; if (T.netz === "blech") { poly([[-W, 0, Z], [W, 0, Z], [W, 0, Z + N], [-W, 0, Z + N]], `${T.nf}88`); for (let x = -W; x <= W; x += 0.075) stange([x, 0, Z + 0.01], [x, 0, Z + N - 0.02], 0.01, misch(T.nf, "#ffffff", 0.25)); } else if (T.netz === "wolle") { poly([[-W, 0, Z], [W, 0, Z], [W, 0, Z + N], [-W, 0, Z + N]], `${T.nf}bb`); for (let z = 0; z < 4; z += 1) for (let x = -W; x < W; x += 0.06) { pw(x + (z % 2) * 0.03, 0, Z + 0.02 + z * 0.036); q.strokeStyle = z % 2 ? "#f2c14a" : misch(T.nf, "#ffffff", 0.35); q.lineWidth = Math.max(0.7, 0.014 * P.k); q.beginPath(); q.arc(P.x, P.y, 0.018 * P.k, 0.2, 2.9); q.stroke(); } } else { poly([[-W, 0, Z], [W, 0, Z], [W, 0, Z + N], [-W, 0, Z + N]], `${T.nf}66`); for (let x = -W; x <= W; x += 0.05) stange([x, 0, Z], [x, 0, Z + N], 0.006, `${T.nf}cc`); for (let z = 0.03; z < N; z += 0.035) stange([-W, 0, Z + z], [W, 0, Z + z], 0.006, `${T.nf}cc`); }
    stange([-W, 0, Z + N], [W, 0, Z + N], 0.026, "#f7f5ee"); for (const s of [-1, 1]) stange([s * W, 0, Z - 0.03], [s * W, 0, Z + N + 0.02], 0.034, misch(T.nf, "#101020", 0.3), T.nf);
  }
  // Je Ort zwei fertige Bilder: alles hinter dem Tisch, und der Tisch selbst
  const BILDER = new Map();
  function bildVon(nr) {
    const i = ORTNR(nr), spaet = nr >= ORTE.length, schl = `${i}${spaet}`; let B = BILDER.get(schl); if (B) return B; const O = ORTE[i], d = view.dpr;
    const grund = leinwand(canvas.width, canvas.height), q = grund.getContext("2d", { alpha: false }); q.setTransform(d, 0, 0, d, 0, 0); const M = maler(q, O, kern.wuerfel(77 + i * 131)); O.grund(M); korb(M, KORB_R(), BANK_D() + 0.05);
    // der Schatten des Tisches am Boden
    const ecken = [[-K.BREIT, -K.LANG], [K.BREIT, -K.LANG], [K.BREIT, K.LANG], [-K.BREIT, K.LANG]].map(([x, y]) => [x * view.cP + y * view.sP, y * view.cP - x * view.sP]); M.schatten(ecken, K.TISCH); M.flaeche(ecken.map(([r, e]) => [r * 0.8 + O.licht[0] * 0.1, e * 0.8]), O.schatten);
    M.rand(O.dunkel, i === 4 ? 0.85 : 0.5); if (spaet) { q.globalCompositeOperation = "multiply"; q.fillStyle = "#d8b8e0"; q.fillRect(0, 0, view.cssW, view.cssH); q.globalCompositeOperation = "source-over"; }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [0, 0.95]) { pw(x * 0.95, y * 1.42, z); x0 = Math.min(x0, P.x); x1 = Math.max(x1, P.x); y0 = Math.min(y0, P.y); y1 = Math.max(y1, P.y); }
    x0 = Math.floor((x0 - 4) * d); y0 = Math.floor((y0 - 4) * d); const tisch = leinwand((x1 + 4) * d - x0, (y1 + 4) * d - y0), t = tisch.getContext("2d"); t.setTransform(d, 0, 0, d, -x0, -y0); maleTisch(t, O.tisch);
    B = { grund, tisch, tx: x0, ty: y0 }; BILDER.set(schl, B); if (BILDER.size > 3) BILDER.delete(BILDER.keys().next().value); return B;
  }
  const leuteVon = (nr) => { const O = ORTE[ORTNR(nr)]; return (O.leute ||= { ich: kleiden(ICH, O, 0), l: LEUT[ORTNR(nr)].map((m, i) => kleiden(m, O, i)) }); };

  // ---------------------------------------------------------------------------
  // Der Weg um den Tisch
  // ---------------------------------------------------------------------------
  // Von Schlagplatz zu Schlagplatz, nach der Länge geteilt; die andere Hälfte ist dieselbe, halb gedreht.
  // Auf dem hohen, schmalen Bild rennt man näher am Tisch, damit niemand am Rand verschwindet.
  // Quer steht man weiter draussen an, sonst verdecken die Wartenden, wer gerade schlägt.
  const wegBauen = (e, w) => {
    const p = [[-0.28, -1.78], [0.3, -1.99], [0.95 * e, -1.87], [1.34 * e, -1.3], [1.42 * e, -0.4], [1.4 * e, 0.5], [1.28 * e + w * 0.3, 1.3 + w * 0.3], [0.86 + w * 0.1, 1.72 + w * 0.42], [0.28, 1.78]], roh = [], n = 64, aus = [];
    for (let i = 0; i < p.length - 1; i += 1) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let s = 0; s < 24; s += 1) { const t = s / 24, cr = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); roh.push([cr(0), cr(1)]); } } roh.push(p[p.length - 1]);
    const l = [0]; for (let i = 1; i < roh.length; i += 1) l.push(l[i - 1] + Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1])); const ganz = l[l.length - 1]; let j = 0;
    for (let i = 0; i <= n; i += 1) { const z = ganz * i / n; while (j < l.length - 2 && l[j + 1] < z) j += 1; const t = (z - l[j]) / (l[j + 1] - l[j] || 1); aus.push([lerp(roh[j][0], roh[j + 1][0], t), lerp(roh[j][1], roh[j + 1][1], t), Math.atan2(roh[j + 1][1] - roh[j][1], roh[j + 1][0] - roh[j][0])]); }
    aus.ganz = ganz; return aus;
  };
  const WEGE = [wegBauen(0.86, 0), wegBauen(1, 1)], weg = () => WEGE[view.quer ? 1 : 0];
  const W = { x: 0, y: 0, a: 0 };
  function wegOrt(seite, rest) {
    let w = 1 - rest, s = seite; if (w < 0) { w += 1; s = 1 - s; } const i = clamp(w, 0, 1) * 64, n = Math.min(63, Math.floor(i)), t = i - n, q = weg(), a = q[n], b = q[n + 1], v = s ? 1 : -1;
    W.x = lerp(a[0], b[0], t) * v; W.y = lerp(a[1], b[1], t) * v; W.a = a[2] + kern.dreh(b[2], a[2]) * t + (s ? 0 : Math.PI); return W;
  }

  // ---------------------------------------------------------------------------
  // Was nur fürs Bild gemerkt wird
  // ---------------------------------------------------------------------------
  const bild = { akten: new Map(), ab: [], tot: null, marken: [], alt: null, stern: null, klack: -9, jubel: -9, lach: -9, boe: 0, ruf: null, gerufen: false, dran: 0, stufe: 0, dranSeit: -9, gezeigt: false, hoch: 0 };
  const neueAkte = (a = 0) => ({ a, hieb: null, hopp: -9, wurf: -9 });
  const akte = (id) => { let v = bild.akten.get(id); if (!v) { v = neueAkte(null); bild.akten.set(id, v); } return v; };
  // Wohin jemand schaut: beim Rennen den Weg entlang, am Platz zum Tisch, beim Anstehen zum Ball
  function zielBlick(S, p) {
    const rest = p.rest, rennt = p.pr - p.rest > 1e-7, platz = S.Q[p.seite][0] === p.id; wegOrt(p.seite, rest);
    if (platz && rest < 0.13) return p.seite ? -Math.PI / 2 : Math.PI / 2; if (rennt) return W.a; return Math.atan2(-W.y * 0.5, -W.x);
  }
  function bildTakt(S, dt) {
    dranTakt(S, dt); for (const p of S.L) { const v = akte(p.id), z = zielBlick(S, p); if (v.a === null) v.a = z; else v.a += kern.dreh(z, v.a) * Math.min(1, dt * 15); }
    for (let i = bild.ab.length - 1; i >= 0; i -= 1) if (state.zeit - bild.ab[i].t0 > 3.4) bild.ab.splice(i, 1);
    for (let i = bild.marken.length - 1; i >= 0; i -= 1) if (state.zeit - bild.marken[i].t > 0.5) bild.marken.splice(i, 1);
    const T = bild.tot; if (T && !T.ruht) {
      T.t += dt; if (T.kopf > 0) { T.kopf -= dt; T.x += T.vx * dt; T.y += T.vy * dt; T.z += T.vz * dt; if (T.kopf <= 0) { T.vx = 0.35; T.vy = S.ich.seite ? -0.55 : 0.55; T.vz = 2.9; ton("rundlauf.stirn", {}, 0); } return; } const vorZ = T.z; T.vz -= 9.81 * dt; T.x += T.vx * dt; T.y += T.vy * dt; T.z += T.vz * dt; const tisch = Math.abs(T.x) < K.BREIT + 0.02 && Math.abs(T.y) < K.LANG + 0.02 && vorZ > K.TISCH, b = tisch ? K.TISCH + 0.03 : 0.035;
      if (T.z < b) { T.z = b; const v = -T.vz; if (v > 0.7) { T.vz = v * (tisch ? 0.8 : 0.7); T.vx *= 0.8; T.vy *= 0.8; ton(tisch ? "rundlauf.tock" : "rundlauf.boden", { laut: Math.min(1, v / 4), hoehe: zufallig(0.94, 1.06) }, 60); } else { T.vz = 0; T.vx *= 1 - dt * 1.4; T.vy *= 1 - dt * 1.4; } }
      if (T.t > 6) T.ruht = true;
    }
  }
  // Der Ball ist aus dem Spiel: Er fliegt weiter, hüpft davon und rollt aus.
  const O1 = { x: 0, y: 0, z: 0 }, O2 = { x: 0, y: 0, z: 0 };
  function ballTot(B, o = {}) { kern.ballOrt(B, B.t, O1); kern.ballOrt(B, Math.max(0, B.t - 0.01), O2); bild.tot = { x: O1.x, y: O1.y, z: O1.z, vx: (O1.x - O2.x) * 100, vy: (O1.y - O2.y) * 100, vz: (O1.z - O2.z) * 100, t: 0, warte: 0, ruht: false, ...o }; const T = bild.tot; if (Math.abs(T.y) > 1.3) { const s = Math.sign(T.y); T.vy = s * Math.min(Math.abs(T.vy), view.quer ? 1.4 : s > 0 ? 0.8 : 0.45); T.vx = clamp(T.vx, -0.3, 0.3) - s * 0.32; } }

  // ---------------------------------------------------------------------------
  // Die Haltungen
  // ---------------------------------------------------------------------------
  const arm3 = (a, f, r, z, t) => { a[0] += (f - a[0]) * t; a[1] += (r - a[1]) * t; a[2] += (z - a[2]) * t; };
  const grundstellung = () => { H.z = 0; H.hu = 0.615; H.lean = 0; H.neig = 0; H.twist = 0; H.kopf = 0; H.nick = 0; H.mund = "zu"; H.augen = ""; H.racket = true; H.ra = null; H.blickX = 0; H.blickY = 0; };
  const fuss = (b, f, r, z) => { b[0] = f; b[1] = r; b[2] = z; };
  function lauf3(ph, kraft, lean) { // rennen: ph zählt die Schritte, kraft die Länge
    const s = Math.sin(ph), c = Math.cos(ph); fuss(H.fl, 0.34 * s * kraft - 0.04, -0.07, Math.max(0, c) * 0.24 * kraft); fuss(H.fr, -0.34 * s * kraft - 0.04, 0.07, Math.max(0, -c) * 0.24 * kraft);
    H.hu = 0.585 + 0.04 * Math.abs(c) * kraft; H.z = 0.05 * Math.abs(c) * kraft; H.lean = lean; H.twist = -0.28 * s; fuss(H.pl, 0.1 - 0.26 * s, -0.2, 0.84 + 0.08 * -s); fuss(H.pr, 0.14 + 0.24 * s, 0.23, 0.84 + 0.08 * s); H.nick = -lean * 0.5;
  }
  function steh3(t, i) { const w = Math.sin(t * 2.1 + i * 1.7); fuss(H.fl, 0.02, -0.1, 0); fuss(H.fr, -0.02, 0.1, 0); H.hu = 0.612 + 0.006 * w; H.neig = 0.03 * Math.sin(t * 1.1 + i); H.lean = 0.05; fuss(H.pl, 0.1, -0.21, 0.7); fuss(H.pr, 0.2, 0.2, 0.8 + 0.01 * w); }
  function bereit3(t) { const w = Math.sin(t * 9) * 0.012; fuss(H.fl, 0.08, -0.17, 0); fuss(H.fr, -0.08, 0.17, 0); H.hu = 0.555 + w; H.lean = 0.24; H.nick = -0.16; fuss(H.pl, 0.28, -0.17, 0.84 + w); fuss(H.pr, 0.27, 0.24, 0.88 + w); }
  // Ausholen: je höher der Ball werden soll, desto tiefer und weiter hinten der Schläger und desto mehr geht man in die Knie
  function holen3(w, h) { arm3(H.pr, -0.16 - 0.16 * h, 0.36 + 0.02 * h, 0.9 - 0.52 * h, w); H.twist += (0.5 + 0.3 * h) * w; H.hu -= (0.03 + 0.13 * h) * w; H.lean += (0.06 + 0.12 * h) * w; H.ra = [lerp(0.2, -0.5, w), 0.35, lerp(0.7, 0.45 - 1.5 * h, w)]; arm3(H.pl, 0.3, -0.16, 0.86 + 0.14 * h, w * 0.8); }
  // Nach dem Treffer: aus dem Treffpunkt heraus durchschwingen, flach vorwärts, hoch hinauf
  function hieb3(v, m, alter) {
    const h = v.hieb.h, q = m.gr, t = clamp(alter / 0.15, 0, 1), s = 1 - (1 - t) * (1 - t), zur = clamp((alter - 0.2) / 0.16, 0, 1), c = v.hieb.c || [0.2, 0.36, 1 / q]; if (zur >= 1) { v.hieb = null; return; }
    const f = lerp(c[0], 0.3 + 0.06 * (1 - h), s), r = lerp(c[1], -0.1, s), z = lerp(c[2] - 0.05, 0.98 + 0.52 * h, s); arm3(H.pr, f, r, z, 1 - zur); H.twist += lerp(0.1, -0.6, s) * (1 - zur); H.ra = zur < 0.6 ? [lerp(0.5, 0.3, s), lerp(0.5, -0.5, s), lerp(0.15, 0.55 + 0.5 * h, s)] : null; H.hu += 0.04 * h * (1 - zur); arm3(H.pl, -0.05, -0.28, 0.8, (1 - zur) * 0.7);
  }
  const zuFigur = (x, y, z, q) => { const dx = x - H.x, dy = y - H.y, c = Math.cos(H.a), s = Math.sin(H.a); return [(dx * c + dy * s) / q, (dx * s - dy * c) / q, z / q]; };
  // Ein Spieler im laufenden Spiel
  function haltungSpiel(S, p, m, f) {
    grundstellung(); const v = akte(p.id), z = state.zeit, rest = lerp(p.pr, p.rest, f), rennt = p.pr - p.rest > 1e-7, rueckt = p.rest - p.pr > 1e-7, B = S.ball; wegOrt(p.seite, rest); H.x = W.x; H.y = W.y; H.a = v.a ?? W.a;
    const dran = Boolean(B && !B.netz && !B.kerze && B.an === p.id), tb = B ? B.t + f / HZ : 0, i = p.id;
    if (rennt && !(dran && rest < 0.05)) { const eile = p.typ === "t" ? 0.8 : 1; lauf3(-rest * weg().ganz / (1.42 * (0.6 + 0.4 * m.gr)) * TAU + i, eile, p.typ === "t" ? 0.08 : p.typ === "s" ? 0.3 : 0.22); if (dran && p.ich) { H.augen = "weit"; H.mund = "oh"; } } else if (rueckt) lauf3(-rest * weg().ganz / 0.5 * TAU + i, 0.4, 0.02); else if (S.Q[p.seite][0] === p.id) bereit3(z + i); else { steh3(z, i); if (!p.ich && (i + S.ort) % 3 !== 1) H.mund = "froh"; }
    // Blick zum Ball
    if (B && !rennt) { kern.ballOrt(B, Math.min(tb, B.T), O1); H.kopf = clamp(kern.dreh(Math.atan2(O1.y - H.y, O1.x - H.x), H.a), -1, 1) * 0.8; H.nick += clamp((O1.z - 1.1) * 0.35, -0.2, 0.5) * -1; }
    if (p.ich && S.holt) { const hs = (S.tick + f - S.holtSeit) / HZ; holen3(weich(hs / 0.07), kern.hoehe(hs)); if (hs > K.VOLL) { H.neig += Math.sin(z * 60) * 0.012; } H.mund = "zu"; H.augen = H.augen || "zorn"; } else if (dran && !p.ich && S.plan) {
      const R = S.plan, zu = B.T - tb, dauer = 0.17 + 0.3 * R.h, k = (dauer - zu) / dauer, frueh = R.fehlt === "luft" ? 0.1 : 0; if (k > 0) holen3(Math.min(1, k * 2.4), R.h * Math.min(1, k * 1.3)); if (p.typ === "s" && k > 0) { arm3(H.pr, -0.12, 0.3, 1.22, Math.min(1, k * 2)); H.ra = [-0.5, 0.1, 0.9]; }
      if (zu < 0.05 + frueh) { const u = clamp(1 - (zu - frueh) / 0.05, 0, 1), c = zuFigur(B.x2, B.y2, B.z2, m.gr); arm3(H.pr, c[0] - 0.12 + (frueh ? 0.2 * u : 0), c[1] - 0.02, c[2] - 0.06, u); }
    }
    // Aufschlag: erst liegt der Ball in der flachen linken Hand, dann fliegt er ihr nach oben davon.
    const wurf = z - v.wurf; if (amAufschlag(S) === i) { if (!rennt) H.nick += 0.22; arm3(H.pl, 0.26, -0.32, 1, rennt ? 0.7 : 1); } else if (B?.wurf && B.an === i && wurf < 0.5) { const hoch = weich(wurf / 0.13), ab = weich((wurf - 0.24) / 0.24); arm3(H.pl, lerp(0.26, 0.2, hoch), -0.3, lerp(1, 1.36, hoch), 1 - ab); }
    if (v.hieb) hieb3(v, m, z - v.hieb.t);
    const hopp = z - v.hopp; if (hopp >= 0 && hopp < 0.5) { H.z += Math.max(0, Math.sin(hopp / 0.25 * Math.PI)) * 0.1; H.mund = "froh"; H.augen = "froh"; }
  }
  // Wer draussen ist, schaut zu, klatscht im Takt und freut sich über das Unglück der andern.
  function haltungRand(i, m, t, o = {}) {
    grundstellung(); steh3(t, i); H.racket = false; const takt = Math.sin(t * 7.2 + i * 0.25), froh = state.zeit - bild.jubel, lach = state.zeit - bild.lach; fuss(H.pl, 0.25, -0.05 - 0.07 * Math.max(0, takt), 0.94); fuss(H.pr, 0.25, 0.05 + 0.07 * Math.max(0, takt), 0.94); H.mund = "froh";
    if (o.neu) { fuss(H.pl, 0.06, -0.2, 0.66); fuss(H.pr, 0.06, 0.2, 0.66); H.nick = 0.3; H.mund = "weh"; }
    if (froh >= 0 && froh < 1.3) { const s = Math.abs(Math.sin(froh * 8 + i)); H.z = s * 0.14 * (1 - froh / 1.3); fuss(H.pl, 0.02, -0.26, 1.45); fuss(H.pr, 0.02, 0.26, 1.45); H.augen = "froh"; } if (lach >= 0 && lach < 3) { H.lean = 0.3 + 0.08 * Math.sin(lach * 16 + i); fuss(H.pl, 0.16, -0.06, 0.72); fuss(H.pr, 0.42, 0.14, 0.98); H.augen = "froh"; H.mund = "froh"; H.hu = 0.59; }
  }
  const randPlatz = (i) => { const r = view.quer ? -2.15 + i * 0.86 : -1.72 + i * 0.77; return ausKamera(r, BANK_D() + (i % 2) * 0.14); };
  const zurMitte = (x, y) => Math.atan2(-y, -x);

  // Hochkant verdeckt der Tisch am fernen Ende alles, was am Boden liegt. Dort hechtet man darum dem Ball nach
  // hinten nach, neben der Tischecke vorbei, und wer taumelt, taumelt rückwärts ins Freie.
  const fern = (seite) => !view.quer && seite === 1;
  function hechten(seite, x, y, a, weit, flug) { // weit, flug: 0 bis 1
    if (seite === 0) { const c = Math.cos(a), s = Math.sin(a); H.x = x + c * 0.6 * weit; H.y = y + s * 0.6 * weit; H.a = a; return; }
    const Q = view.quer, dx = (Q ? 0.98 : 1.02) - x, dy = (Q ? 2.02 : 2.42) - y, d = Math.hypot(dx, dy) || 1, m = Math.min(1, (Q ? 1.15 : 1.5) / d), z = Q ? 2 : lerp(2.75, 1.75, clamp((d - 1.1) / 0.7, 0, 1)); H.x = x + dx * m * weit; H.y = y + dy * m * weit; H.a = a + kern.dreh(z, a) * flug;
  }
  const taumeln = (seite, weit) => { if (fern(seite)) { H.x -= 0.34 * weit; H.y += 0.75 * weit; } };
  // Das Ende: Man sieht, woran es lag. t = Sekunden seither
  function haltungEnde(S, m, t) {
    const p = S.ich; haltungSpielRuhig(S, p, m); const v = akte(0);
    if (S.grund === "spaet") { // Hechtsprung: einen Schritt zu spät
      const flug = weich(t / 0.34), weit = 1 - Math.pow(1 - clamp(t / 0.8, 0, 1), 2); if (p.seite) { wegOrt(1, p.rest); hechten(1, W.x, W.y, W.a, weit, flug); } else { wegOrt(p.seite, Math.max(0, p.rest - weit * 0.19)); H.x = W.x; H.y = W.y; H.a = W.a; } const hoch = Math.sin(clamp(t / 0.34, 0, 1) * Math.PI) * 0.22; H.hu = lerp(0.58, 0.14, flug); H.lean = lerp(0.3, 1.5, flug); H.z = hoch; fuss(H.fl, lerp(-0.1, -0.56, flug), -0.1, lerp(0.05, 0.1, flug)); fuss(H.fr, lerp(-0.1, -0.5, flug), 0.12, lerp(0.1, 0.04, flug)); fuss(H.pl, lerp(0.3, 0.78, flug), -0.16, lerp(0.9, 0.08, flug)); fuss(H.pr, lerp(0.3, 0.84, flug), 0.14, lerp(0.9, 0.12, flug)); H.ra = [1, 0.1, 0.05]; H.nick = -0.9 * flug; H.augen = t < 0.9 ? "weit" : "zu"; H.mund = t < 0.9 ? "oh" : "weh"; if (t > 1) H.nick = lerp(-0.9, 0.1, weich((t - 1) / 0.3)); return;
    }
    if (S.grund === "lang") { // ausgeholt und ausgeholt – plopp, an die Stirn
      const k = clamp((t - 0.09) / 0.5, 0, 1); bereit3(0); taumeln(p.seite, weich((t - 0.12) / 0.5)); if (t < 0.5) holen3(1 - weich((t - 0.12) / 0.3), v.hoch ?? 1); H.nick = t < 0.09 ? -0.1 : -0.7 * Math.sin(k * Math.PI); H.lean -= 0.4 * Math.sin(k * Math.PI); H.augen = t < 0.09 ? "zorn" : t < 0.7 ? "weit" : "zu"; H.mund = t > 0.09 ? "oh" : "zu"; if (t > 0.75) { const w = weich((t - 0.75) / 0.25); arm3(H.pl, 0.16, -0.05, 1.27, w); H.nick = 0.15 * w; H.mund = "weh"; } return;
    }
    if (S.grund === "luft") { // ins Leere: einmal um die eigene Achse, dann sitzt man da
      const dreht = clamp(t / 0.75, 0, 1), s = 1 - (1 - dreht) * (1 - dreht), sitz = weich((t - 0.7) / 0.3); H.a += fern(p.seite) ? s * TAU * 2 - 0.35 * s : s * TAU * 1.5 + 0.4; taumeln(p.seite, s); bereit3(0); fuss(H.pr, 0.2, 0.42, 0.95); fuss(H.pl, 0.1, -0.44, 0.9); H.ra = [0.2, 1, 0.1]; H.twist = -0.3; H.hu = lerp(0.56, 0.1, sitz); H.lean = lerp(0.1, -0.15, sitz); fuss(H.fl, lerp(0.06, 0.5, sitz), -0.16, 0); fuss(H.fr, lerp(-0.06, 0.46, sitz), 0.18, 0); if (sitz > 0) { arm3(H.pl, -0.18, -0.24, 0.06, sitz); arm3(H.pr, 0.1, 0.34, 0.08, sitz); H.neig = 0.07 * Math.sin(t * 7) * sitz; } H.augen = t < 0.7 ? "weit" : "zu"; H.mund = "oh"; return;
    }
    if (S.grund === "netz") { steh3(0, 0); const w = weich((t - 0.1) / 0.25); arm3(H.pl, 0.06, -0.13, 1.28, w); arm3(H.pr, 0.06, 0.15, 1.28, w); H.ra = [0, 0.5, 0.8]; H.nick = 0.18 * w; H.lean = 0.12; H.mund = "oh"; H.augen = t < 0.8 ? "weit" : "zu"; return; }
    // verschlafen: dem Ball nachschauen, Schultern zucken
    steh3(0, 0); taumeln(p.seite, weich((t - 0.1) / 0.5) * 0.9); H.kopf = 1.1 * weich(t / 0.2); H.augen = "weit"; if (t > 0.7) { const w = weich((t - 0.7) / 0.2) * (1 - weich((t - 1.35) / 0.2)); H.kopf *= 1 - weich((t - 0.7) / 0.3); arm3(H.pl, 0.14, -0.4, 0.95, w); arm3(H.pr, 0.14, 0.4, 0.95, w); H.nick = -0.12 * w; H.mund = "weh"; H.augen = "weit"; }
  }
  function haltungSpielRuhig(S, p, m) { grundstellung(); wegOrt(p.seite, p.rest); H.x = W.x; H.y = W.y; H.a = akte(0).a ?? W.a; bereit3(0); void m; }
  // Am Platz steht gleich der Nächste, oft man selbst mit dem Aufschlag: Wer dort hängen bleibt, macht Platz –
  // hochkant zur Seite, quer vorn einen Schritt zurück. [x, y] in Metern
  const AUS_0 = [0, 0], AUS_L = [-0.78, 0], AUS_R = [0.78, 0], AUS_Z = [0, -0.85];
  const platzMachen = (q) => (q.grund === "netz" || (q.grund === "luft" && !fern(q.seite)) ? (q.seite ? AUS_L : view.quer ? AUS_Z : AUS_R) : AUS_0);
  // Wer hinausfliegt: erst das Missgeschick, dann trollt er sich an den Rand
  function haltungAb(q, m) {
    const t = state.zeit - q.t0; grundstellung(); H.x = q.x; H.y = q.y; H.a = q.a;
    const weg = platzMachen(q); if (!q.weg) { const k = weich(t / 0.35); H.x += weg[0] * k; H.y += weg[1] * k; }
    const geht = t - 0.85; if (geht > 0 && !q.weg) { q.weg = true; if (q.seite && q.grund === "spaet") { hechten(1, q.x, q.y, q.a, 1, 1); q.x = H.x; q.y = H.y; } else if (q.grund === "luft" && fern(q.seite)) { q.x -= 0.34; q.y += 0.75; } else { q.x += weg[0]; q.y += weg[1]; } H.x = q.x; H.y = q.y; }
    if (geht > 0) { const [zx, zy] = randPlatz(q.platz); let x0 = q.x, y0 = q.y, k = geht / 1.9; if (!view.quer && q.seite === 0) { // unten hinaus, oben wieder herein – auf der Seite, auf der er schon steht
      const v = weg === AUS_R ? 1 : -1; if (k < 0.45) { const u = k / 0.45; H.x = x0 + v * 2.1 * u; H.y = y0 - 0.9 * u; H.a = Math.atan2(-0.9, v * 2.1); lauf3(t * 15, 0.7, 0.16); H.nick = 0.35; H.mund = "weh"; return true; } x0 = v * 3.2; y0 = BANK_D() - 0.2; k = (k - 0.45) / 0.55; }
      k = Math.min(1, k); H.x = lerp(x0, zx, k); H.y = lerp(y0, zy, k); H.a = Math.atan2(zy - y0, zx - x0); lauf3(t * 15, 0.7, 0.16); H.nick = 0.35; H.mund = "weh"; return true; }
    if (q.grund === "spaet") { const f = weich(t / 0.3); H.hu = lerp(0.58, 0.16, f); H.lean = lerp(0.3, 1.45, f); H.z = Math.sin(clamp(t / 0.3, 0, 1) * Math.PI) * 0.15; hechten(q.seite, q.x, q.y, q.a, 1 - Math.pow(1 - clamp(t / 0.7, 0, 1), 2), f); fuss(H.fl, -0.5 * f, -0.1, 0.08); fuss(H.fr, -0.46 * f, 0.12, 0.03); fuss(H.pl, 0.72, -0.16, 0.1); fuss(H.pr, 0.78, 0.14, 0.14); H.nick = -0.8 * f; H.augen = "weit"; H.mund = "oh"; } else if (q.grund === "luft") { const u = clamp(t / 0.6, 0, 1); bereit3(0); H.a += (1 - (1 - u) * (1 - u)) * TAU; taumeln(q.seite, 1 - (1 - u) * (1 - u)); fuss(H.pr, 0.2, 0.42, 1); fuss(H.pl, 0.05, -0.42, 0.9); H.ra = [0.2, 1, 0.1]; H.neig = 0.12 * Math.sin(t * 9); H.augen = "weit"; H.mund = "oh"; } else { steh3(0, 0); const w = weich(t / 0.2); arm3(H.pl, 0.06, -0.13, 1.28, w); arm3(H.pr, 0.06, 0.15, 1.28, w); H.nick = 0.2; H.mund = "weh"; H.augen = "zu"; }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  let VY = 0; // so weit ist die Szene hinuntergeschoben (nur während der Kerze)
  const grundZug = () => g.setTransform(view.dpr, 0, 0, view.dpr, Math.sin(state.zeit * 71) * wackel * view.dpr, (Math.cos(state.zeit * 57) * wackel + VY) * view.dpr); let wackel = 0;
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1); wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0;
    maleWelt(S, f); VY = 0; grundZug(); maleTeile(); maleZahlen();
  }
  function maleWelt(S, f) {
    const B = S.ball, tb = B ? B.t + (S.aus ? 0 : f / HZ) : 0; if (B?.kerze && tb < B.t1) { maleKerze(S, f, B, tb); return; }
    VY = 0; szene(S, f, S.ort, S.L, bild.alt && B?.kerze ? true : false);
  }
  // Der Ball, wie man ihn sieht: Nach dem Treffer klebt er einen Augenblick am Schläger (das gibt dem Schlag Gewicht).
  const BALL = { da: false, x: 0, y: 0, z: 0, t: 0 };
  function ballLage(S, f) {
    const B = S.ball; BALL.da = false; if (bild.tot) { Object.assign(BALL, { da: true, x: bild.tot.x, y: bild.tot.y, z: bild.tot.z, t: 0 }); return B; } if (!B) return null; let t = B.t + (S.aus ? 0 : f / HZ); if (S.aus) t = Math.min(t, B.t);
    const seit = state.zeit - bild.klack, halt = B.von === 0 ? 0.05 : 0.022; if (!ruhig() && seit >= 0 && seit < halt * 3.4) t = Math.max(0, t - halt * (1 - weich(seit / (halt * 3.4)))); BALL.t = t; BALL.da = true; ballPunkt(B, t, BALL); return B;
  }
  const ballPunkt = (B, t, o) => kern.ballOrt(B, Math.max(0, t), o);
  const PT = { x: 0, y: 0, z: 0 };
  function maleBall(S, B) {
    if (!BALL.da) return; pw(BALL.x, BALL.y, BALL.z); const x = P.x, y = P.y, k = P.k, r = Math.max(3.1, 0.041 * k);
    if (B && !bild.tot) { // die Spur
      const meiner = B.an === 0 && !B.wurf && !S.allein && !state.demo, n = 9, lang = 0.011 * (B.sauber ? 1.35 : 1); g.lineCap = "round"; let ax = x, ay = y; for (let i = 1; i <= n; i += 1) { const t = BALL.t - i * lang; if (t < 0) break; ballPunkt(B, t, PT); pw(PT.x, PT.y, PT.z); g.globalAlpha = (B.sauber || meiner ? 0.7 : 0.4) * (1 - i / (n + 1)); g.strokeStyle = meiner ? "#ff8a76" : B.sauber ? "#fff0b0" : "#ffffff"; g.lineWidth = r * 1.7 * (1 - i / (n + 2)); g.beginPath(); g.moveTo(ax, ay); g.lineTo(P.x, P.y); g.stroke(); ax = P.x; ay = P.y; } g.globalAlpha = 1;
    }
    const platt = B && !bild.tot && BALL.t < 0.02 && B.von >= 0 ? 0.3 : 0; g.fillStyle = "rgba(24,20,40,.55)"; g.beginPath(); g.ellipse(x, y, r * (1 + platt) + 1.1, r * (1 - platt) + 1.1, 0, 0, TAU); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.ellipse(x, y, r * (1 + platt), r * (1 - platt), 0, 0, TAU); g.fill(); g.fillStyle = "rgba(150,140,170,.5)"; g.beginPath(); g.arc(x + r * 0.22, y + r * 0.28, r * 0.62, 0, TAU); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x - r * 0.15, y - r * 0.15, r * 0.68, 0, TAU); g.fill();
  }
  // Der Ballschatten liegt senkrecht unter dem Ball: Daran liest man Ort und Höhe.
  function ballSchatten(aufTisch) {
    if (!BALL.da) return; const tisch = Math.abs(BALL.x) < K.BREIT && Math.abs(BALL.y) < K.LANG && BALL.z > K.TISCH; if (tisch !== aufTisch) return; const b = tisch ? K.TISCH : 0, h = BALL.z - b; pw(BALL.x, BALL.y, b); const r = Math.max(2.6, 0.042 * P.k) * (1 + h * 0.55); g.fillStyle = `rgba(14,14,36,${clamp(0.5 - h * 0.2, 0.16, 0.5)})`; g.beginPath(); g.ellipse(P.x, P.y, r, r * view.sE, 0, 0, TAU); g.fill();
  }
  const SZ = [], SZN = []; for (let i = 0; i < 24; i += 1) SZ.push({ t: 0, art: 0, q: null, i: 0 });
  // Steht jemand aus Sicht der Kamera hinter dem Tisch?
  const hinten = (x, y) => (view.quer ? x < 0.75 && y > -1.32 : y > 1.3);
  function haltungVon(S, e, f, leute) { // stellt H und gibt die Figur
    if (e.art === 0) { const p = e.q, m = p.ich ? leute.ich : leute.l[p.fig]; if (S.aus && p.ich) haltungEnde(S, m, state.zeit - state.endet); else haltungSpiel(S, p, m, S.aus ? 1 : f); return m; }
    if (e.art === 1) { const m = leute.l[e.q.fig]; haltungAb(e.q, m); return m; }
    const m = leute.l[e.q.fig]; haltungRand(e.i, m, state.zeit, { neu: false }); [H.x, H.y] = randPlatz(e.i); H.a = zurMitte(H.x, H.y); return m;
  }
  function szene(S, f, nr, L) {
    const O = ORTE[ORTNR(nr)], bb = bildVon(nr), leute = leuteVon(nr), d = view.dpr, off = Math.round(VY * d), wx = Math.round(Math.sin(state.zeit * 71) * wackel * d), wy = Math.round(Math.cos(state.zeit * 57) * wackel * d); ort = O;
    g.setTransform(1, 0, 0, 1, 0, 0); if (wx || wy) g.drawImage(bb.grund, 0, off); g.drawImage(bb.grund, wx, off + wy); grundZug(); hinterLeben(S, nr);
    const B = ballLage(S, f); let n = 0; const dazu = (art, q, x, y, i = 0) => { const e = SZ[n]; n += 1; e.art = art; e.q = q; e.i = i; pw(x, y, 0.6); e.t = P.t; e.h = hinten(x, y); SZN.push(e); }; SZN.length = 0;
    for (const p of L) { wegOrt(p.seite, lerp(p.pr, p.rest, f)); dazu(0, p, W.x, W.y); } const unterwegs = new Set(); for (const q of bild.ab) { unterwegs.add(q.id); haltungAb(q, leute.l[q.fig]); dazu(1, q, H.x, H.y); } S.bank.forEach((q, i) => { if (!unterwegs.has(q.id) && i < 5) { const [x, y] = randPlatz(i); dazu(2, q, x, y, i); } }); SZN.sort((a, b) => b.t - a.t);
    // Schatten aller Figuren in einer Farbe
    g.strokeStyle = O.schatten; for (const e of SZN) { const m = haltungVon(S, e, f, leute); gelenke(m); schatten(m); } ballSchatten(false);
    const ballUnten = BALL.da && BALL.z < K.TISCH && hinten(BALL.x, BALL.y); const hand = amAufschlag(S), mann = (e) => { figur(haltungVon(S, e, f, leute)); if (e.art === 0 && e.q.id === hand) handBall(); }; for (const e of SZN) if (e.h) mann(e); if (ballUnten) maleBall(S, B);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bb.tisch, bb.tx + wx, bb.ty + off + wy); grundZug(); if (L === S.L) maleHaelfte(S); marken(); ballSchatten(true);
    for (const e of SZN) if (!e.h) mann(e); if (L === S.L) maleSchild(S, f); if (!ballUnten) maleBall(S, B); vorneLeben(S, nr); funkeln(); maleRuf();
  }
  // Wer den nächsten Aufschlag hat, solange er den Ball noch in der Hand hält (sonst -1)
  let ballOben = false; // während der Kerze: Der Ball ist in den Wolken, niemand hat ihn in der Hand
  const amAufschlag = (S) => (S.ball || S.aus || ballOben ? -1 : S.Q[S.zuNaechst][0] ?? -1);
  function kugel(x, y, r) { g.fillStyle = "rgba(24,20,40,.55)"; g.beginPath(); g.arc(x, y, r + 1.1, 0, TAU); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  const handBall = () => { const k = J.pl.k, r = Math.max(3.1, 0.041 * k); kugel(J.pl.x, J.pl.y - r * 1.1, r); };
  // --- Bin ich dran? --------------------------------------------------------------
  // 0: die andern; 1: gleich, der nächste Ball ist meiner; 2: jetzt. Allein am Tisch ist jeder Ball der eigene, da
  // braucht es die Anzeige nur beim Aufschlag.
  function dranStufe(S) {
    const B = S.ball; if (S.aus || B?.netz || B?.kerze) return 0; if (S.allein && B && !B.wurf) return 0;
    if (!B) return S.bereit ? 2 : S.Q[S.zuNaechst][0] === 0 || S.Q[1 - S.zuNaechst][0] === 0 ? 1 : 0;
    return B.an === 0 ? 2 : S.Q[1 - B.zu][0] === 0 ? 1 : 0;
  }
  function dranTakt(S, dt) { const n = dranStufe(S); if (n === 2 && bild.stufe !== 2) bild.dranSeit = state.zeit; bild.stufe = n; bild.hoch += ((S.bereit || (S.ball?.wurf && S.ball.an === 0) ? 1 : 0) - bild.hoch) * Math.min(1, dt * 14); bild.dran += (n - bild.dran) * Math.min(1, dt * (n > bild.dran ? 16 : 9)); }
  // Die eigene Tischhälfte wird hell, sobald der Ball zu einem selbst fliegt.
  function maleHaelfte(S) {
    const k = clamp(bild.dran - 1, 0, 1); if (k < 0.03 || S.allein || state.demo) return; const v = S.ich.seite ? 1 : -1, z = K.TISCH + 0.002; g.beginPath(); [[-K.BREIT, 0.02], [K.BREIT, 0.02], [K.BREIT, K.LANG], [-K.BREIT, K.LANG]].forEach(([x, y], i) => { pw(x, y * v, z); if (i) g.lineTo(P.x, P.y); else g.moveTo(P.x, P.y); }); g.closePath();
    g.fillStyle = `rgba(255,236,170,${0.26 * k})`; g.fill(); g.strokeStyle = `rgba(255,244,205,${0.85 * k})`; g.lineWidth = Math.max(1.5, 0.028 * view.s); g.lineJoin = "round"; g.stroke();
  }
  // Unter der Leiste hängen während der Runde noch die beiden Rekorde; was man lesen soll, steht darunter.
  let frei = 0, freiSeit = -9;
  function obenFrei() { if (Math.abs(state.zeit - freiSeit) > 1) { freiSeit = state.zeit; const l = host.querySelector(".gs-leiste"), b = l && !l.hidden ? l.getBoundingClientRect() : null; frei = Math.max(view.oben, b?.height ? b.bottom - feld.getBoundingClientRect().top + 2 : 0); } return frei; }
  // Das Schild über dem eigenen Kopf: klein und blass, solange man wartet; gross und rot, wenn man dran ist.
  const schildText = (S) => { const B = S.ball, warte = S.bereit ? (S.tick - S.bereit) / HZ : 0; if ((S.bereit || B?.wurf) && (!bild.gezeigt || warte > 3)) return S.bereit ? "Tippen: aufwerfen" : "Tippen: schlagen"; return "DU"; };
  function maleSchild(S, f) {
    // Beim Aufschlag hängt es höher: Darunter braucht der aufgeworfene Ball Platz.
    if (state.demo || S.aus || (S.allein && bild.stufe !== 2)) return; const p = S.ich; wegOrt(p.seite, lerp(p.pr, p.rest, f)); pw(W.x, W.y, 1.52 + 0.36 * bild.hoch); const X = P.x, Y = P.y, gr = clamp(view.s / 105, 0.85, 1.8), a = clamp(bild.dran, 0, 1), b = clamp(bild.dran - 1, 0, 1), seit = state.zeit - bild.dranSeit;
    const text = bild.stufe === 2 ? schildText(S) : "DU", pop = bild.stufe === 2 && !ruhig() ? 1 + 0.35 * Math.max(0, 1 - seit / 0.18) + 0.05 * Math.sin(seit * 11) : 1, px = lerp(lerp(10, 12.5, a), 19, b) * gr * pop, hoch = px * 1.5, hub = bild.stufe === 2 && !ruhig() ? Math.abs(Math.sin(seit * 5.5)) * 4 * gr : 0;
    g.font = `800 ${px.toFixed(1)}px ${schriftArt()}`; const br = Math.max(hoch * 1.35, g.measureText(text).width + px * 1.1), sp = px * 0.5, x = clamp(X, br / 2 + 6, view.cssW - br / 2 - 6);
    // Am fernen Ende ist über dem Kopf kein Platz für den aufgeworfenen Ball und das Schild: Dann liegt es vorn auf dem Tisch.
    const unten = fern(p.seite) && bild.hoch > 0.5; let spitze = Math.max(Y - hub, obenFrei() + hoch + sp + 2), v = -1; if (unten) { pw(W.x, K.LANG, K.TISCH); spitze = P.y + 3 + hub; v = 1; } const fussY = spitze + v * sp, oben = unten ? fussY : fussY - hoch;
    g.globalAlpha = lerp(0.62, 1, a); g.beginPath(); g.roundRect(x - br / 2, oben, br, hoch, hoch * 0.36); g.moveTo(X - v * sp * 0.9, fussY + v * 0.5); g.lineTo(X, spitze); g.lineTo(X + v * sp * 0.9, fussY + v * 0.5); g.closePath();
    g.lineJoin = "round"; g.lineWidth = Math.max(2, px * 0.2); g.strokeStyle = "rgba(20,16,32,.55)"; g.stroke(); g.fillStyle = b > 0.02 ? misch("#fffdf4", "#e8322a", b) : "#fffdf4"; g.fill(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = b > 0.5 ? "#ffffff" : "#2b2540"; g.fillText(text, x, oben + hoch * 0.54); g.globalAlpha = 1;
  }
  // Wo der Ball aufsprang: ein heller Hof, der rasch vergeht
  function marken() { for (const q of bild.marken) { const t = (state.zeit - q.t) / 0.5; if (t < 0 || t > 1) continue; pw(q.x, q.y, q.z); g.globalAlpha = (1 - t) * 0.6; g.strokeStyle = q.nass ? "#d9f4ff" : "#ffffff"; g.lineWidth = Math.max(1, 0.016 * P.k * (1 - t)); g.beginPath(); g.ellipse(P.x, P.y, (0.03 + 0.12 * weich(t)) * P.k, (0.03 + 0.12 * weich(t)) * P.k * view.sE, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1; }
  // Der Treffer: ein kurzer Stern am Schläger, nur bei den eigenen Schlägen
  function funkeln() { const q = bild.stern; if (!q) return; const t = (state.zeit - q.t) / 0.16; if (t < 0 || t > 1) return; pw(q.x, q.y, q.z); const k = P.k, n = q.sauber ? 9 : 6, a = (q.sauber ? 0.13 : 0.08) * k, l = (q.sauber ? 0.2 : 0.1) * k; g.strokeStyle = q.sauber ? "#ffe89a" : "#ffffff"; g.globalAlpha = 1 - t; g.lineCap = "round"; g.lineWidth = Math.max(1.4, 0.026 * k * (1 - t)); g.beginPath(); for (let i = 0; i < n; i += 1) { const w = i / n * TAU + q.w, r0 = a * (0.5 + t), r1 = r0 + l * (1 - t) * (i % 2 ? 0.6 : 1); g.moveTo(P.x + Math.cos(w) * r0, P.y + Math.sin(w) * r0); g.lineTo(P.x + Math.cos(w) * r1, P.y + Math.sin(w) * r1); } g.stroke(); g.globalAlpha = 1; }
  // Ein Zuruf vom Rand, einmal je Runde und nur am Anfang
  function maleRuf() { const q = bild.ruf; if (!q) return; const t = state.zeit - q.t; if (t < 0 || t > 1.5) return; const [x, y] = randPlatz(q.i); pw(x, y, 1.12); const gr = clamp(view.s / 105, 0.85, 1.7), px = 17 * gr, Y = Math.max(P.y, obenFrei() + px); g.font = `800 ${Math.round(px)}px ${schriftArt()}`; const b = g.measureText(q.text).width + px, v = P.x < view.cssW / 2 ? 1 : -1, X = P.x + v * (b / 2 + 0.34 * P.k), k = t < 0.12 ? t / 0.12 : t > 1.3 ? (1.5 - t) / 0.2 : 1; g.save(); g.translate(X, Y); g.scale(k, k); g.fillStyle = "#fffdf4"; g.beginPath(); g.roundRect(-b / 2, -px * 0.8, b, px * 1.6, px * 0.7); g.moveTo(-v * (b / 2 - px * 0.3), -px * 0.6); g.lineTo(-v * (b / 2 + px * 0.6), -px * 0.75); g.lineTo(-v * (b / 2 - px * 0.05), px * 0.2); g.fill(); g.fillStyle = "#2b2540"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(q.text, 0, px * 0.04); g.restore(); }

  // --- Was sich am Ort bewegt ----------------------------------------------------
  const dunkel = (S) => { if (ORTNR(S.ort) !== 4) return 0; const t = (S.tick - S.seitOrt) % 460; if (t < 380) return 0; const k = (t - 380) / 80; return k < 0.3 ? (Math.floor(k * 30) % 2 ? 0.5 : 0) : k < 0.85 ? 0.62 : 0.62 * (1 - (k - 0.85) / 0.15); };
  function hinterLeben(S, nr) {
    const i = ORTNR(nr), z = state.zeit;
    if (i === 1) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineCap = "round"; for (let n = 0; n < 26; n += 1) { const r = ((n * 1.37 + Math.sin(z * 0.5 + n) * 0.12) % 9) - 4.5, d = 3.75 + (n * 0.83 % 4.2); pk(r, d, 0); if (P.y < 0) continue; g.globalAlpha = 0.25 + 0.5 * Math.max(0, Math.sin(z * 1.9 + n * 2.1)); g.lineWidth = 0.022 * P.k; g.beginPath(); g.moveTo(P.x - 0.13 * P.k, P.y); g.quadraticCurveTo(P.x, P.y - 0.045 * P.k, P.x + 0.13 * P.k, P.y); g.stroke(); } g.globalAlpha = 1;
      pk(-1.3 + Math.sin(z * 0.23) * 1.2, 4.35, 0); const k = P.k, R = 0.17 * k; g.save(); g.translate(P.x, P.y - R * 0.7 + Math.sin(z * 1.7) * 2); g.rotate(Math.sin(z * 0.5) * 0.7); for (let n = 0; n < 6; n += 1) { g.fillStyle = ["#ffffff", "#f5b93a", "#ffffff", "#3fb3a2", "#ffffff", "#4f8fd6"][n]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, n / 6 * TAU, (n + 1) / 6 * TAU); g.fill(); } g.restore(); }
    if (i === 3) { // das Kletterseil schwingt noch
      const w = Math.sin(z * 1.5) * 0.16; pk(1.35, WAND - 0.5, 3.6); const x0 = P.x, y0 = P.y; pk(1.35 + w * 2.4, WAND - 0.5, 0.55); g.lineCap = "round"; g.strokeStyle = "#8d6a3c"; g.lineWidth = 0.055 * P.k; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(lerp(x0, P.x, 0.5) - w * 8, lerp(y0, P.y, 0.5), P.x, P.y); g.stroke(); g.strokeStyle = "#cda566"; g.lineWidth = 0.03 * P.k; g.stroke(); g.fillStyle = "#8d6a3c"; g.beginPath(); g.arc(P.x, P.y, 0.065 * P.k, 0, TAU); g.fill(); }
    if (i === 0 || i === 5) for (let n = 0; n < 2; n += 1) { // Tauben picken, Spatzen hüpfen
      const r = (n ? 1 : -1) * (view.quer ? 3.2 : 2.05) + Math.sin(z * 0.21 + n * 2) * 0.35, d = 2.35 + n * 0.25, pick = Math.sin(z * 5.5 + n * 2) > 0.2 && Math.sin(z * 0.9 + n * 3) > 0, sch = z - bild.jubel < 1 ? Math.sin((z - bild.jubel) * Math.PI) : 0; pk(r + sch * (n ? 0.5 : -0.5), d, sch * 0.7); const k = P.k * (i ? 0.75 : 1), s = Math.cos(z * 0.21 + n * 2) > 0 ? 1 : -1; g.save(); g.translate(P.x, P.y); g.scale(s, 1); g.fillStyle = "rgba(30,30,60,.25)"; g.beginPath(); g.ellipse(0.03 * k, 0.01 * k + sch * 0.5 * k, 0.1 * k, 0.03 * k, 0, 0, TAU); g.fill(); g.fillStyle = i ? "#8a6a4c" : "#77839a"; g.beginPath(); g.ellipse(0, -0.085 * k, 0.105 * k, 0.062 * k, -0.2, 0, TAU); g.fill(); g.fillStyle = i ? "#6d5038" : "#5a6580"; g.beginPath(); g.ellipse(-0.05 * k, -0.095 * k, 0.085 * k, 0.04 * k, sch ? -1 : -0.1, 0, TAU); g.fill(); const hx = pick ? 0.13 : 0.1, hy = pick ? -0.04 : -0.17; g.fillStyle = i ? "#9a7856" : "#4f7a80"; g.beginPath(); g.arc(hx * k, hy * k, 0.038 * k, 0, TAU); g.fill(); g.strokeStyle = "#e0a04a"; g.lineWidth = Math.max(1, 0.014 * k); g.beginPath(); g.moveTo((hx + 0.035) * k, hy * k); g.lineTo((hx + 0.065) * k, (hy + 0.01) * k); g.moveTo(0, -0.03 * k); g.lineTo(0, 0); g.stroke(); g.restore(); }
  }
  const LAMPIONS = ["#ffb84a", "#7fc6f0", "#ffe27a", "#8fdc9a", "#f7a8d0", "#ffd08a"];
  function vorneLeben(S, nr) {
    const i = ORTNR(nr), z = state.zeit, wind = nr === S.ort ? S.wind : 0; bild.boe += (wind - bild.boe) * 0.06;
    if (i === 2) { // Lampions über dem Platz: Sie zeigen, woher der Wind weht
      for (const [d, h0, von, bis, n] of view.quer ? [[2.1, 2.55, -5.6, 5.6, 13]] : [[2.55, 2.5, -3.3, 3.3, 8]]) { const sx = view.cP * 0 + view.sP; let vx = 0, vy = 0; g.strokeStyle = "rgba(40,24,44,.85)"; g.lineWidth = 1.5; g.beginPath(); for (let j = 0; j <= 30; j += 1) { const t = j / 30; pk(lerp(von, bis, t), d, h0 - 0.5 * Math.sin(t * Math.PI * 3) ** 2 * 0.6); if (j) g.lineTo(P.x, P.y); else g.moveTo(P.x, P.y); } g.stroke(); for (let j = 0; j < n; j += 1) { const t = (j + 0.5) / n; pk(lerp(von, bis, t), d, h0 - 0.5 * Math.sin(t * Math.PI * 3) ** 2 * 0.6); const k = P.k, w = (view.quer ? bild.boe * 0.75 : 0) + Math.sin(z * 1.6 + j) * 0.07 + Math.sin(z * 9 + j) * 0.03 * Math.abs(bild.boe), str = view.quer ? 1 : 1 - bild.boe * 0.22; void sx; void vx; void vy; g.save(); g.translate(P.x, P.y); g.rotate(-w); g.globalAlpha = 0.28; g.fillStyle = LAMPIONS[j % 6]; g.beginPath(); g.arc(0, 0.2 * k, 0.27 * k, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.ellipse(0, 0.19 * k * str, 0.125 * k, 0.145 * k * str, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,240,.6)"; g.beginPath(); g.ellipse(-0.02 * k, 0.19 * k * str, 0.065 * k, 0.1 * k * str, 0, 0, TAU); g.fill(); g.fillStyle = "#4a2c3a"; g.fillRect(-0.05 * k, 0.035 * k, 0.1 * k, 0.03 * k); g.fillRect(-0.05 * k, 0.315 * k * str, 0.1 * k, 0.025 * k); g.restore(); } }
      if (Math.abs(bild.boe) > 0.25 && !state.stumm && Math.random() < 0.35) { const v = Math.sign(bild.boe); teil(zufallig(-1.9, 1.9), -v * 2.6, zufallig(0.3, 1.8), zufallig(-0.3, 0.3), v * zufallig(3, 5), 0.2, 1.1, 0.03, LAMPIONS[Math.floor(Math.random() * 6)], { fall: 0.6, bremse: 0, eckig: true }); } }
    if (i === 4) { const D = dunkel(S); if (D > 0 && nr === S.ort) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(4,6,30,${D})`; g.fillRect(0, 0, canvas.width, canvas.height); grundZug(); maleBall(S, S.ball); } g.fillStyle = "#f4f0d2"; for (let n = 0; n < 9; n += 1) { const r = Math.sin(z * (1.3 + n * 0.17) + n * 2) * 1.3 + Math.sin(z * 4 + n) * 0.1, h = 2.2 + Math.cos(z * (1.7 + n * 0.11) + n) * 0.5; pk(r, 2.2, h); g.globalAlpha = 0.55 * (1 - D); g.beginPath(); g.arc(P.x, P.y, 1.5, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    if (i === 5) for (let n = 0; n < 2; n += 1) { const r = (n ? 2.1 : -2.0) + Math.sin(z * 0.6 + n * 3) * 0.6, d = 0.6 + Math.cos(z * 0.43 + n) * 1.4, h = 0.9 + Math.sin(z * 2.1 + n) * 0.25; pk(r, d, h); const fl = Math.abs(Math.sin(z * 13 + n)), k = P.k; g.fillStyle = n ? "#f7d25a" : "#ffffff"; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(P.x + s * 0.035 * k * fl, P.y, 0.04 * k * fl + 0.5, 0.045 * k, s * 0.5, 0, TAU); g.fill(); } }
  }

  // ---------------------------------------------------------------------------
  // Die Kerze: Die Kamera folgt dem Ball in die Wolken und kommt an einem andern Ort herunter.
  // ---------------------------------------------------------------------------
  const WOLKEN = [[0.1, 0.3, 1.1], [0.82, 0.1, 1.5], [0.45, -0.25, 1.9], [0.95, -0.62, 1.2], [0.02, -0.72, 1.6], [0.6, -1.05, 1.3], [0.2, -1.4, 2.1], [0.85, -1.7, 1.5], [0.4, -2.0, 1.2]];
  let wolkeBild = null;
  function wolke() { if (wolkeBild) return wolkeBild; const c = leinwand(360, 180), q = c.getContext("2d"); for (const [f, dy] of [["#c9d4ea", 10], ["#ffffff", 0]]) { q.fillStyle = f; for (const [x, y, r] of [[90, 120, 42], [140, 90, 56], [205, 82, 62], [262, 112, 46], [175, 122, 48], [235, 128, 36], [118, 132, 34]]) { q.beginPath(); q.arc(x, y + dy, r, 0, TAU); q.fill(); } } q.globalCompositeOperation = "destination-out"; const v = q.createLinearGradient(0, 120, 0, 176); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,1)"); q.fillStyle = v; q.fillRect(0, 110, 360, 70); wolkeBild = c; return c; }
  function gast(nr, x, y, s, t) { // wem der Ball dort oben begegnet
    g.save(); g.translate(x, y); g.scale(s, s); const i = (nr - 1) % 5, z = state.zeit;
    if (i === 0) { // eine Krähe, die sich erschrickt
      const fl = Math.sin(z * (t > 0 ? 34 : 9)); g.fillStyle = "#2c3044"; g.beginPath(); g.ellipse(0, 0, 26, 14, 0.1, 0, TAU); g.fill(); g.beginPath(); g.arc(-26, -8, 11, 0, TAU); g.fill(); g.fillStyle = "#3d435e"; for (const u of [0, 8]) { g.beginPath(); g.moveTo(-6 + u, -4); g.quadraticCurveTo(8 + u, -44 * fl, 34 + u, -38 * fl - 4); g.quadraticCurveTo(22 + u, -8, 14 + u, 4); g.fill(); } g.fillStyle = "#2c3044"; g.beginPath(); g.moveTo(22, -2); g.lineTo(46, -8); g.lineTo(44, 8); g.fill(); g.fillStyle = "#e0a04a"; g.beginPath(); g.moveTo(-36, -12); g.lineTo(-52, t > 0 ? -14 : -7); g.lineTo(-36, -4); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(-29, -11, t > 0 ? 5 : 3.5, 0, TAU); g.fill(); g.fillStyle = "#14141f"; g.beginPath(); g.arc(-30, -11, 1.9, 0, TAU); g.fill();
    } else if (i === 1) { // ein Heissluftballon
      for (let n = 0; n < 7; n += 1) { g.fillStyle = n % 2 ? "#ffe2a0" : "#3f8fc4"; g.beginPath(); g.ellipse(0, -30, 62 * Math.cos(n / 7 * Math.PI / 2), 70, 0, Math.PI * 0.5, Math.PI * 1.5, n % 2 === 9); g.ellipse(0, -30, 62 * Math.cos(n / 7 * Math.PI / 2), 70, 0, Math.PI * 1.5, Math.PI * 2.5); g.fill(); } g.strokeStyle = "#5b4636"; g.lineWidth = 2; g.beginPath(); g.moveTo(-26, 32); g.lineTo(-13, 62); g.moveTo(26, 32); g.lineTo(13, 62); g.stroke(); g.fillStyle = "#9a6a3c"; g.beginPath(); g.roundRect(-16, 60, 32, 22, 4); g.fill(); g.fillStyle = "#eab58c"; g.beginPath(); g.arc(-4, 54, 7, 0, TAU); g.fill(); g.fillStyle = "#4b2f22"; g.beginPath(); g.arc(-4, 51, 7, Math.PI, 0); g.fill();
    } else if (i === 2) { // ein Segelflieger
      g.rotate(-0.12); g.fillStyle = "#f4f6fa"; g.beginPath(); g.ellipse(0, 0, 58, 9, 0, 0, TAU); g.fill(); g.fillStyle = "#cfd8e6"; g.beginPath(); g.moveTo(-8, 2); g.lineTo(34, 40); g.lineTo(46, 40); g.lineTo(18, 0); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(-8, -2); g.lineTo(10, -34); g.lineTo(18, -34); g.lineTo(16, 0); g.fill(); g.fillStyle = "#3f8fc4"; g.beginPath(); g.moveTo(44, -2); g.lineTo(60, -24); g.lineTo(66, -24); g.lineTo(60, 0); g.fill(); g.fillStyle = "#7fb6d8"; g.beginPath(); g.ellipse(-28, -4, 15, 7, 0, Math.PI, 0); g.fill();
    } else if (i === 3) { // eine Kuh am Sternenhimmel, warum auch nicht
      g.rotate(Math.sin(z) * 0.3); g.fillStyle = "#f7f3ea"; g.beginPath(); g.ellipse(0, 0, 34, 20, 0, 0, TAU); g.fill(); g.fillStyle = "#3a3340"; for (const [a, b, r] of [[-8, -6, 10], [14, 4, 9], [-22, 6, 6]]) { g.beginPath(); g.ellipse(a, b, r, r * 0.7, 0.4, 0, TAU); g.fill(); } g.strokeStyle = "#f7f3ea"; g.lineWidth = 7; g.lineCap = "round"; for (const a of [-20, -10, 12, 22]) { g.beginPath(); g.moveTo(a, 14); g.lineTo(a + Math.sin(z * 3 + a) * 5, 32); g.stroke(); } g.fillStyle = "#f7f3ea"; g.beginPath(); g.ellipse(-38, -12, 13, 11, 0, 0, TAU); g.fill(); g.fillStyle = "#f0b6b0"; g.beginPath(); g.ellipse(-46, -7, 8, 6, 0, 0, TAU); g.fill(); g.fillStyle = "#2b2130"; g.beginPath(); g.arc(-39, -16, 2.4, 0, TAU); g.fill(); g.fillStyle = "#e0b23c"; g.beginPath(); g.arc(-30, 4, 6, 0, TAU); g.fill();
    } else { // Ballone vom Altersheimfest
      for (const [a, b, f] of [[-16, -10, "#f2c14a"], [8, -26, "#7a9fe0"], [22, -2, "#8fdc9a"]]) { g.strokeStyle = "rgba(60,50,80,.6)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a, b + 16); g.quadraticCurveTo(a * 0.5, 30, 4, 62); g.stroke(); g.fillStyle = f; g.beginPath(); g.ellipse(a, b, 14, 18, 0, 0, TAU); g.fill(); g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.ellipse(a - 5, b - 7, 3, 5, 0.4, 0, TAU); g.fill(); }
    } g.restore();
  }
  function maleKerze(S, f, B, tb) {
    const u = clamp(tb / B.t1, 0, 1), Hh = view.cssH, Bb = view.cssW, ab = weich((u - 0.02) / 0.36), ein = 1 - weich((u - 0.6) / 0.34), hoch = Math.sin(clamp(u, 0, 1) * Math.PI), A = ORTE[ORTNR(S.ort - 1)].himmel, N = ORTE[ORTNR(S.ort)].himmel, mi = weich((u - 0.3) / 0.4), alt = bild.alt;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); const v = g.createLinearGradient(0, 0, 0, Hh); v.addColorStop(0, misch(A[0], N[0], mi)); v.addColorStop(0.6, misch(A[1], N[1], mi)); v.addColorStop(1, misch(A[2], N[2], mi)); g.fillStyle = v; g.fillRect(0, 0, Bb, Hh);
    const w = wolke(), gr = Math.max(Bb, Hh * 0.7) / 390, tief = misch(A[1], N[1], mi); void tief; for (const [x, y, s] of WOLKEN) { const Y = (y + hoch * 1.75 * (0.6 + s * 0.3)) * Hh, br = 210 * s * gr * 0.8; if (Y < -br || Y > Hh + br) continue; g.globalAlpha = 0.5 + s * 0.2 > 0.95 ? 0.95 : 0.5 + s * 0.2; g.drawImage(w, x * Bb - br / 2, Y - br / 4, br, br / 2); } g.globalAlpha = 1;
    const mx = Bb * 0.5, my = Hh * 0.42, tr = clamp((u - 0.47) / 0.1, 0, 1); gast(S.ort, mx + (52 + tr * 30 + Math.max(0, u - 0.5) * 380) * gr * 1.1, my + (hoch - 1) * -Hh * 2.4 - tr * 18, 0.95 * gr, tr);
    // Der alte Ort sinkt weg, der neue steigt herauf; dazwischen Baumkronen
    const kronen = (y, farbe) => { g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); for (const [f2, dy] of [[misch(farbe, "#ffffff", 0.18), -16], [farbe, 0]]) { g.fillStyle = f2; g.beginPath(); for (let i = -1; i < 14; i += 1) { const x = i / 12 * Bb + (dy ? 14 : 0), r = (34 + (i * 37 % 17)) * gr * 0.95; g.moveTo(x + r, y + dy * gr + 8); g.arc(x, y + dy * gr + 8, r, 0, TAU); } g.fill(); } };
    const KR = ["#4f8a52", "#3f8f6a", "#4a3a62", "#5f8f6a", "#1f2c50", "#6f9f5c"];
    if (u < 0.5) { VY = ab * Hh * 1.25; if (VY < Hh + 60) { kronen(VY, KR[ORTNR(S.ort - 1)]); ort = ORTE[ORTNR(S.ort - 1)]; altSzene(S, alt, tb); } } else { VY = ein * Hh * 1.25; if (VY < Hh + 60) { if (VY > 0) kronen(VY, KR[ORTNR(S.ort)]); BALL.da = false; const b = bild.tot; bild.tot = null; neueSzene(S, f); bild.tot = b; } }
    VY = 0; grundZug(); kern.ballOrt(B, tb, O1); pw(O1.x, O1.y, O1.z); const px = P.x, py = P.y + (u < 0.5 ? 0 : ein * Hh * 1.25), s = u < 0.5 ? 1 - weich(u / 0.2) : weich((u - 0.72) / 0.28), x = lerp(mx, px, s), y = lerp(my, py, s), r = lerp(10 * gr, Math.max(3.1, 0.041 * P.k), s);
    const rauf = Math.cos(u * Math.PI); for (let i = 1; i < 8; i += 1) { g.globalAlpha = 0.3 * (1 - i / 8) * Math.abs(rauf); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y + rauf * i * r * 1.1, r * (1 - i / 9), 0, TAU); g.fill(); } g.globalAlpha = 1; g.fillStyle = "rgba(24,20,40,.45)"; g.beginPath(); g.arc(x, y, r + 1.2, 0, TAU); g.fill(); g.fillStyle = "#fffdf0"; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.fillStyle = "rgba(150,140,170,.45)"; g.beginPath(); g.arc(x + r * 0.2, y + r * 0.26, r * 0.66, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - r * 0.15, y - r * 0.15, r * 0.7, 0, TAU); g.fill();
  }
  // Der alte Ort ohne das Spiel: man selbst, der dem Ball nachschaut, und alle am Rand
  function altSzene(S, alt, tb) {
    const nr = S.ort - 1, O = ORTE[ORTNR(nr)], bb = bildVon(nr), leute = leuteVon(nr), d = view.dpr, off = Math.round(VY * d); ort = O; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bb.grund, 0, off); grundZug(); g.setTransform(view.dpr, 0, 0, view.dpr, 0, off); hinterLeben(S, nr); if (!alt) return;
    const L = []; alt.bank.forEach((q, i) => { if (i < 5) L.push([leute.l[q.fig], () => { haltungRand(i, leute.l[q.fig], state.zeit); [H.x, H.y] = randPlatz(i); H.a = zurMitte(H.x, H.y); H.nick = -0.5 * weich(tb * 3); H.mund = "oh"; H.augen = "weit"; }]); });
    const ich = [leute.ich, () => { grundstellung(); wegOrt(alt.seite, 0); H.x = W.x; H.y = W.y; H.a = alt.seite ? -Math.PI / 2 : Math.PI / 2; bereit3(0); const v = akte(0); if (v.hieb && state.zeit - v.hieb.t < 0.34) hieb3(v, leute.ich, state.zeit - v.hieb.t); H.nick = -0.6 * weich(tb * 4); H.augen = "weit"; H.mund = "oh"; }];
    const alle = alt.seite ? [...L, ich] : [...L, ich]; g.strokeStyle = O.schatten; for (const [m, h] of alle) { h(); gelenke(m); schatten(m); } for (const [m, h] of L) { h(); figur(m); } const vorn = !(view.quer ? false : alt.seite === 1); if (!vorn) { ich[1](); figur(ich[0]); } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bb.tisch, bb.tx, bb.ty + off); g.setTransform(view.dpr, 0, 0, view.dpr, 0, off); if (vorn) { ich[1](); figur(ich[0]); } vorneLeben(S, nr); funkeln();
  }
  function neueSzene(S, f) { const B = S.ball; S.ball = null; ballOben = true; szene(S, f, S.ort, S.L); ballOben = false; S.ball = B; }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Steht drüben niemand, kommt der Ball zu einem selbst: Die andern rufen es einem ganz am Anfang einmal zu.
  function zuruf(S) { if (!state.neuling || bild.gerufen || !(S.ball ? S.ball.an === 0 : S.bereit) || !S.bank.length || S.Q[1 - S.ich.seite].length) return; bild.gerufen = true; bild.ruf = { t: state.zeit, text: "Jetzt hoch!", i: Math.min(4, S.bank.length - 1) }; }
  function klackBild(S, e) {
    const mein = e.id === 0, v = akte(e.id); bild.klack = state.zeit; bild.tot = null; bild.stern = mein ? { t: state.zeit, x: e.x, y: e.y, z: e.z, sauber: e.sauber, w: Math.random() } : bild.stern;
    // Wo der Schläger den Ball traf, in den Massen der Figur
    const m = mein ? 1 : 1.1; wegOrt(1 - e.zu, 0); H.x = W.x; H.y = W.y; H.a = 1 - e.zu ? -Math.PI / 2 : Math.PI / 2; const c = zuFigur(e.x, e.y, e.z, m); v.hieb = { t: state.zeit, h: e.h, c: [clamp(c[0] - 0.1, 0, 0.45), clamp(c[1], 0.05, 0.5), clamp(c[2], 0.7, 1.35)] };
    const tief = 1.08 - 0.3 * e.h; ton("rundlauf.klack", { hoehe: tief * (e.typ === "s" ? 1.12 : e.typ === "t" ? 0.86 : 1) * zufallig(0.97, 1.03), laut: mein ? 1 : 0.55 }, 20);
    if (mein && e.auf) bild.gezeigt = true;
    if (mein) { ton("rundlauf.satt", { hoehe: tief, laut: e.sauber ? 1 : 0.45 }, 20); ruck(e.sauber ? 0.34 : 0.16); zittern(e.sauber ? 16 : 8); spritzer(e.x, e.y, e.z, e.sauber ? 9 : 3, 2.4, e.sauber ? "#ffe89a" : "#ffffff", { leben: 0.22, r: 0.012, strich: true, fall: 2 }); }
    if (!mein) zuruf(S);
  }
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "klack") klackBild(S, e);
      else if (e.art === "tock") { bild.marken.push({ x: e.x, y: e.y, z: K.TISCH, t: state.zeit, nass: e.nass }); ton("rundlauf.tock", { hoehe: (S.ball?.zu ? 1.06 : 0.96) * zufallig(0.98, 1.02), laut: S.ball?.an === 0 ? 1 : 0.6 }, 20); if (e.nass) { spritzer(e.x, e.y, K.TISCH, 12, 1.9, "#d9f4ff", { leben: 0.35, r: 0.016, auf: 0.8 }); ton("rundlauf.nass"); } if (e.kerze) { spritzer(e.x, e.y, K.TISCH, 6, 1.2, "#ffffff", { leben: 0.3 }); } }
      else if (e.art === "punkte") zahl(`+${e.n}`, e.x, e.y, e.z + 0.34, e.sauber ? "#ffe27a" : "#ffffff", e.solo ? 22 + Math.min(14, e.solo * 1.4) : e.sauber ? 24 : 19);
      else if (e.art === "luft") { akte(0).hieb = { t: state.zeit, h: e.h * 0.6, c: null }; ton("rundlauf.schwung", { hoehe: 1.1 - 0.3 * e.h }); }
      else if (e.art === "holen") ton("rundlauf.holen", { laut: 0.6 });
      else if (e.art === "raus") {
        bild.akten.delete(e.id); wegOrt(e.seite, 0); if (e.grund === "netz") wegOrt(1 - e.seite, e.rest); else if (e.grund === "spaet") wegOrt(e.seite, e.rest); bild.ab.push({ id: e.id, fig: e.fig, typ: e.typ, grund: e.grund, x: W.x, y: W.y, a: e.grund === "spaet" ? W.a : e.seite ? -Math.PI / 2 : Math.PI / 2, seite: e.seite, platz: Math.min(4, S.bank.length - 1), t0: state.zeit });
        ballTot(e.ball, e.grund === "netz" ? { vx: 0.1, vy: -Math.sign(e.ball.y0 * -1) * 0.45, vz: 0.3 } : {}); bild.jubel = state.zeit + 0.1; pw(W.x, W.y, 1.4);
        if (e.mein) { zahl(`+${e.punkte}`, W.x + platzMachen(e)[0] * 1.3, W.y + platzMachen(e)[1], 1.35, "#ffe27a", 30); ton("rundlauf.raus"); zittern([10, 30, 10]); } else ton("rundlauf.raus", { laut: 0.5, hoehe: 0.9 });
      }
      else if (e.art === "allein") { bild.jubel = state.zeit + 0.25; ton("rundlauf.allein"); if (!state.stumm) { const n = S.ort + 1; window.setTimeout(() => { if (canvas && lauf()?.ort === n - 1) { bildVon(n); leuteVon(n); wolke(); } }, 260); } }
      else if (e.art === "wurf") { akte(e.id).wurf = state.zeit; bild.tot = null; bild.klack = -9; ton("rundlauf.wurf", { laut: e.id ? 0.6 : 1 }); }
      else if (e.art === "bereit") zuruf(S);
      else if (e.art === "nochmal") ballTot(e.ball);
      else if (e.art === "netz") { ton("rundlauf.netz"); }
      else if (e.art === "kante") { ton("rundlauf.kante"); spritzer(0, 0, K.TISCH + K.NETZ, 4, 1, "#ffffff", { leben: 0.2 }); }
      else if (e.art === "ort") { bild.alt = { seite: 1 - S.ich.seite, bank: e.bank }; bild.ab.length = 0; bild.tot = null; ton("rundlauf.kerze"); }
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
    allesLos(); const B = S.ball, v = akte(0); v.hoch = S.holt ? kern.hoehe((S.tick - S.holtSeit) / HZ) : 0.6; v.hieb = null;
    if (B && e.grund !== "zeit") { if (e.grund === "netz") ballTot(B, { vx: 0.1, vy: -Math.sign(B.y0 * -1) * 0.45, vz: 0.3 }); else if (e.grund === "lang") { wegOrt(S.ich.seite, 0); const kx = W.x + Math.cos(v.a) * 0.16, ky = W.y + Math.sin(v.a) * 0.16; ballTot(B); const T = bild.tot; Object.assign(T, { vx: (kx - T.x) / 0.09, vy: (ky - T.y) / 0.09, vz: (1.2 - T.z) / 0.09, kopf: 0.09 }); } else ballTot(B); } bild.ruf = null;
    if (state.stumm) return;
    bild.lach = state.zeit + 0.75; ruck(0.4); if (e.grund !== "zeit") { ton(e.grund === "spaet" ? "rundlauf.hecht" : e.grund === "luft" ? "rundlauf.schwung" : e.grund === "netz" ? "rundlauf.netz" : "rundlauf.ende", {}, 0); window.setTimeout(() => { if (state.endet) ton("rundlauf.ende"); }, 420); }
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
  // Finger, Maus und Tasten: Drücken holt aus, Loslassen schlägt. Wo, ist gleich.
  // ---------------------------------------------------------------------------
  const finger = { id: null };
  const allesLos = () => { if (finger.id === null) return; finger.id = null; handle(TU.LASSEN); };
  function fingerAn(id) { if (finger.id !== null) return; finger.id = id; handle(TU.HOLEN); }
  function fingerAus(id, weg = false) { if (finger.id !== id) return; finger.id = null; handle(weg ? TU.LASSEN : TU.SCHLAG); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId);
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId, true));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const taste = (event) => event.code === "Space" || event.code === "Enter" || event.code === "ArrowUp" || event.code === "ArrowDown";
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld() || !taste(event)) return;
    if (event.repeat) { if (state.phase === "spiel") event.preventDefault(); return; }
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
    if (state.phase === "spiel") { event.preventDefault(); fingerAn(event.code); }
  });
  document.addEventListener("keyup", (event) => { if (finger.id === event.code) { event.preventDefault(); fingerAus(event.code); } });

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
  const DEMO_SAATEN = [88, 91, 65], DEMO_ORT = [1, 3, 2], DEMO_S = 28, demoDa = (S) => S.ort >= DEMO_ORT[demoNr] && S.tick - S.seitOrt > 150 && S.ball && !S.ball.kerze;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; bild.akten.clear(); bild.marken.length = bild.ab.length = 0;
    Object.assign(bild, { tot: null, alt: null, stern: null, ruf: null, gerufen: false, klack: -9, jubel: -9, lach: -9, dran: 0, stufe: 0, dranSeit: -9, gezeigt: false, hoch: 0, boe: S?.wind || 0 }); if (S && canvas && view.cssW) { bildVon(S.ort); bildTakt(S, 0); }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    teileTakt(dt); const L = lauf(); if (L) bildTakt(L, dt); if (!state.demo) kulissenTakt(state.S);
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
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, ruck: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt rdl-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tippe, wenn der Ball kommt. Kurz: flach, wirft andere hinaus. Länger halten: hoch, gibt dir Zeit zum Rennen.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", spaet: "Der Ball war schneller als du", netz: "Der Ball blieb im Netz hängen", luft: "Ins Leere geschlagen", lang: "Zu lange ausgeholt", nichts: "Den eigenen Ball verschlafen", aufschlag: "Zweimal am Aufschlag vorbei" };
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
      rechnung: punkte ? [S.sP ? { was: "Schläge", punkte: S.sP } : null, S.rP ? { was: "Hinauswürfe", mal: S.raus, punkte: S.rP } : null, S.aP ? { was: "Allein am Tisch", punkte: S.aP } : null].filter(Boolean) : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Rundlauf", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "tableRun", fassung: "z2", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "tableRun", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { // Wie die Bälle fliegen, wenn man selbst immer gleich schlägt
    const S = kern.neuerLauf(state.S.W), l = []; let nr = -1;
    for (let i = 0; i < 9000 && !S.aus && l.length < n; i += 1) { const B = S.ball; if (B && B.nr !== nr) { nr = B.nr; l.push(`${B.von}>${B.an}:${B.T.toFixed(3)}/${B.wurf ? "auf" : B.xb.toFixed(3)}`); } if (!B && S.bereit) kern.tu(S, TU.HOLEN); else if (B && B.an === 0 && !B.kerze) { if (!S.holt && B.t >= B.T - 0.3) kern.tu(S, TU.HOLEN); else if (S.holt && B.t >= B.T) kern.tu(S, TU.SCHLAG); } kern.schritt(S); S.ereignis.length = 0; }
    return l.join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappRundlauf = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerAus, finger, zuBild, anfang, schluss, bild, wegOrt, handle,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
