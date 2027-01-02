/*
 * schneeballschlacht.js – Schneeballschlacht
 * ---------------------------------------------------------------------------
 * Tippt man auf jemanden, fliegt der eigene Ball sofort dorthin. Hält man die
 * eigene Mauer, duckt man sich und formt neue Bälle, höchstens sechs. Im
 * Stehen zählt jeder Treffer einmal mehr als der vorige (×1, ×2, ×3 …), Ducken
 * beginnt von vorn: noch einen werfen oder jetzt hinunter?
 *
 * Was sie werfen, fliegt gut eine Sekunde. Wer dann steht, verliert zuerst
 * die Mütze und beim zweiten Mal die Schlacht. Die Mütze trägt bald einer der
 * andern; wer ihn trifft, hat sie wieder. Auch ein Ball in der Luft lässt sich
 * abschiessen. Und nur solange man unten ist, schleichen sie näher: Wer die
 * Mauer erreicht, seift einen ein. Steht man auf, erstarren sie.
 *
 * Fünf Plätze: Pausenplatz, Dorfplatz (Werferinnen, Balkon, Schlitten voller
 * Schneebälle), Waldrand (der Grosse mit dem Riesenball, Schneemänner, die
 * keine sind), Gasse bei Nacht (Pfannendeckel), Talstation (Skifahrer). Danach
 * dieselben Plätze zu einer andern Stunde. Gemalt ist alles von Hand.
 *
 * Dazwischen gibt es keinen Unterbruch: Nach genug Treffern zieht hinten eine
 * Schneeböe durch und bringt den nächsten Platz, während man weiterspielt. Wer
 * da ist, bleibt da. Schwerer wird es mit jedem Treffer und jeder Sekunde.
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
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const lerp = (a, b, t) => a + (b - a) * t;
    const weich = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst.
    const TU = { START: 0, DUCKEN: 1, AUF: 2, WURF: 3, SCHLUSS: 7 };

    /*
     * Das Feld, wie man es sieht: x von −5 (links) bis 5, y nach unten. z ist
     * die Tiefe: 0 an der eigenen Mauer, 1 ganz hinten. Weit weg heisst klein
     * (gross) und weiter oben (fuss: wo dort die Füsse stehen).
     */
    const TIEF = 1.3, HORIZONT = -3.84, gross = (z) => 1 / (1 + TIEF * z), fuss = (z) => HORIZONT + 10.44 * gross(z);
    const K = {
      TAKT_MS, KAMM: 6.6, KOPF_X: 0, KOPF_Y: 4.9, RAND: 5,
      BAELLE: 6, FORM: 23,        // so viele Bälle trägt die Mauer; Schritte, bis einer geformt ist
      KUCK: 20,                   // wer beim Ducken wirft, schaut so lange über die Mauer
      SCHUTZ: 84, SEIFE: 66,      // Schonzeit nach einem Treffer; so lange holt der an der Mauer aus
      BOE: 240, AUF: 20,          // so lange zieht die Schneeböe durch, die den nächsten Platz bringt; so lange wächst eine Deckung aus dem Schnee
    };
    // Wer mitmacht. h und w im Mass ganz vorn, flug und bogen: wie ihre Bälle kommen.
    const KIND = 0, WERFERIN = 1, GROSSER = 2, DECKEL = 3, RENNER = 4, SCHNEEMANN = 5, SCHLITTEN = 6, SKI = 7;
    const WESEN = [
      { h: 3.2, w: 1.5, leben: 1, mehr: 0, flug: 1, bogen: 2.6 }, { h: 3.9, w: 1.5, leben: 1, mehr: 0, flug: 0.72, bogen: 0.7 },
      { h: 4.5, w: 2.3, leben: 2, mehr: 2, flug: 1.45, bogen: 3.2 }, { h: 3.7, w: 1.7, leben: 1, mehr: 1, flug: 0.95, bogen: 1.9 },
      { h: 3.3, w: 1.6, leben: 1, mehr: 0 }, { h: 3.5, w: 1.9, leben: 1, mehr: 1 }, { h: 2.9, w: 3.1, leben: 1, mehr: 0 }, { h: 3.9, w: 1.9, leben: 1, mehr: 2 },
    ];
    // Was einer gerade tut
    const UNTEN = 0, STEIGT = 1, SCHAUT = 2, HOLT = 3, NACH = 4, SINKT = 5, LAUF = 6, DA = 7, QUER = 8;

    /*
     * Die Plätze. Jede Deckung: was es ist, x, z, Breite, Höhe (im Mass ganz
     * vorn). hoch: Fenster und Balkone – x, y der Füsse.
     */
    const PLAETZE = [
      { name: "pausenplatz", d: [["turm", 0.2, 0.97, 3.4, 1.7], ["container", -3.3, 0.94, 2.9, 1.8], ["mauer", 3.4, 0.95, 3, 1.5], ["mauer", -1.9, 0.62, 2.7, 1.5], ["pingpong", 2, 0.58, 3.2, 1.55], ["bank", -3.9, 0.33, 2.4, 1.4], ["kuebel", 3.9, 0.3, 1.9, 1.65]], hoch: [[-2, -1.05], [2, -1.05]] },
      { name: "dorfplatz", d: [["stand", -3, 0.97, 3.3, 1.75], ["auto", 2.7, 0.93, 3.9, 1.6], ["brunnen", 0.1, 0.66, 3.3, 1.5], ["mauer", -2.9, 0.58, 2.6, 1.5], ["tanne", 3.7, 0.54, 2, 1.7], ["mauer", -3.9, 0.28, 2.3, 1.45], ["kuebel", 3.9, 0.27, 1.9, 1.65]], hoch: [[-1, -1.1], [1.1, -1.1]] },
      { name: "waldrand", d: [["tanne", -3.6, 0.97, 2.2, 1.7], ["beige", -0.6, 0.98, 3.4, 1.7], ["tanne", 2.1, 0.9, 2.2, 1.7], ["fels", -2, 0.6, 2.6, 1.55], ["beige", 1.6, 0.55, 3, 1.65], ["strunk", -3.9, 0.3, 2.1, 1.5], ["fels", 3.9, 0.3, 2.3, 1.5]], hoch: [[3.5, -1.2]] },
      { name: "gasse", d: [["stand", -2.9, 0.96, 3.3, 1.75], ["fass", 0, 0.99, 2.5, 1.7], ["karren", 3, 0.95, 3, 1.6], ["mauer", 1.9, 0.6, 2.7, 1.5], ["fass", -1.9, 0.6, 2.5, 1.7], ["laterne", -3.9, 0.3, 2, 1.45], ["kuebel", 3.9, 0.3, 1.9, 1.65]], hoch: [[-1.5, -1.1], [1.5, -1.1]] },
      { name: "talstation", d: [["ski", -3.2, 0.96, 2.9, 1.7], ["kasse", 0.1, 0.99, 3, 1.75], ["bully", 3.1, 0.94, 3.8, 1.7], ["stroh", -2, 0.6, 2.9, 1.6], ["mauer", 2, 0.58, 2.7, 1.5], ["stroh", 3.9, 0.3, 2.3, 1.6], ["ski", -3.9, 0.32, 2, 1.6]], hoch: [[-2.2, -1.1], [2.2, -1.1]] },
    ];
    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) {
      const plaetze = []; for (let i = 0; i < 24; i += 1) {
        const P = PLAETZE[i % PLAETZE.length], sp = i > 0 && zahl() < 0.5 ? -1 : 1;
        plaetze.push({
          art: i % PLAETZE.length, sp,
          d: P.d.map(([was, x, z, w, h]) => ({ was, x: clamp(x * sp + (zahl() - 0.5) * 0.5, -4, 4), z: z + (zahl() - 0.5) * 0.03, w, h, y: null })),
          hoch: P.hoch.map(([x, y]) => ({ was: "hoch", x: x * sp, z: 1.15, w: 1.6, h: 1.55, y, wald: P.name === "waldrand" })),
        });
      }
      return { saat: Math.floor(zahl() * 4294967296) >>> 0, plaetze };
    }

    // ---- Wie schwer es ist: druck steigt mit jedem Treffer und mit der Zeit
    // und geht nie zurück, auch nicht, wenn ein neuer Platz kommt.
    const sollTreffer = (i) => Math.min(10 + 3 * i, 26);
    // Nach gut zwei Minuten wird es jede Sekunde enger, damit keine Runde endlos geht.
    const spaet = (S) => { const x = Math.max(0, S.tick - 7800) / 600; return x * 1.6 + x * x * 0.3; };
    const druck = (S) => { const x = S.platz + Math.min(1, S.geholt / sollTreffer(S.platz)); return x * (0.6 + 0.36 * x) + spaet(S) + S.tick / 3300; };
    const stufe = (d) => ({
      werfer: d < 0.16 ? 1 : d < 0.45 ? 2 : Math.min(7, 3 + Math.floor(d * 0.62)),
      pause: Math.max(8, 30 + 180 / (1 + d * 0.45) - Math.max(0, d - 30) * 0.4),       // Ruhe zwischen zwei Angriffen
      salve: Math.min(7, 1 + d * 0.72),       // so viele werfen höchstens miteinander
      holt: 22 + 30 / (1 + d * 0.35),         // Ausholen
      flug: Math.max(13, 30 + 56 / (1 + d * 0.3) - Math.max(0, d - 30) * 0.5),          // so lange fliegt ein Ball
      schau: 20 + 50 / (1 + d * 0.5), nach: 22 + 30 / (1 + d * 0.4), weg: 20 + 50 / (1 + d * 0.5),
      renner: d < 0.45 ? 0 : d < 2.4 ? 1 : d < 6 ? 2 : 3,
      weg3: Math.max(0.3, 2.2 + 3.7 / (1 + d * 0.26) - Math.max(0, d - 30) * 0.06),         // so viele Sekunden geduckt braucht einer bis an die Mauer
      rennerPause: 110 + 290 / (1 + d * 0.5),
    });

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        platz: 0, platzAb: 0, geholt: 0,
        decken: [], neu: [], boeR: 1,                   // was auf dem Feld steht; was noch kommt; woher die Böe zieht
        halt: false, kuck: 0, unten: false, stand: 1,   // hält die Mauer; schaut kurz hervor; geduckt; wievieltes Aufstehen
        baelle: K.BAELLE, form: 0, serie: 0, alt: 0, beste: 0,
        muetze: true, schutz: 0, diebAb: 0,
        leute: [], wuerfe: [], kommt: [], nr: 1, schub: 0,
        naechster: 40, wurfAb: 270, salve: 0, rennerAb: 0, schlittenAb: 0, querAb: 0,
        teile: { treffer: 0, luft: 0, platz: 0 }, zahl: { treffer: 0, luft: 0, platz: 0 },
      };
      aufPlatz(S, 0); return S;
    }

    /*
     * Der nächste Platz kommt, während man spielt. Eine Schneeböe zieht hinten
     * quer durchs Bild; wo sie durch ist, steht die neue Kulisse. Dort versinkt
     * eine Deckung nach der andern im Schnee, sobald niemand mehr dahinter ist,
     * und die neuen wachsen heraus. Wer da ist, bleibt da; wer fliegt, fliegt.
     */
    const platzVon = (S) => S.W.plaetze[S.platz % S.W.plaetze.length];
    // Ohne Übergang hinstellen (Anfang, Prüfungen)
    function aufPlatz(S, i) { S.platz = i; S.platzAb = S.tick - 9999; S.neu = []; S.decken = platzVon(S).d.map((d) => ({ d, platz: i, h: K.AUF, geht: false, ruht: 0 })); }
    // In diesem Schritt ist die Böe bei x.
    const boeBei = (S, x) => S.platzAb + K.BOE * (0.5 + S.boeR * x * 0.0625);
    const imUmzug = (S) => S.neu.length > 0 || S.decken.some((e) => e.platz !== S.platz || e.h < K.AUF);
    const deckt = (a, b) => Math.abs(a.z - b.z) < 0.22 && Math.abs(a.x - b.x) < (a.w * gross(a.z) + b.w * gross(b.z)) * 0.42;
    function umzug(S) {
      for (let i = S.decken.length - 1; i >= 0; i -= 1) {
        const e = S.decken[i]; if (e.platz === S.platz) { if (e.h < K.AUF) e.h += 1; continue; }
        if (!e.geht && S.tick >= boeBei(S, e.d.x) + 14) e.geht = true;
        if (!e.geht || S.tick < e.ruht || S.leute.some((q) => q.deck === e.d && q.zust < LAUF && q.zust !== UNTEN)) continue;
        if (e.h === K.AUF) S.ereignis.push({ art: "deckAb", x: e.d.x, z: e.d.z, w: e.d.w }); e.h -= 1; if (e.h <= 0) S.decken.splice(i, 1);
      }
      for (let i = 0; i < S.neu.length; i += 1) { const d = S.neu[i]; if (S.tick < boeBei(S, d.x) + 20 || S.decken.some((e) => e.platz !== S.platz && deckt(e.d, d))) continue; S.neu.splice(i, 1); i -= 1; S.decken.push({ d, platz: S.platz, h: 1, geht: false, ruht: 0 }); S.ereignis.push({ art: "deckAuf", x: d.x, z: d.z, w: d.w }); }
    }
    // Genug getroffen: Es geht weiter auf den nächsten Platz, ohne dass etwas stehen bleibt.
    function weiter(S) {
      const p = 10 * Math.min(10, S.platz + 1); S.punkte += p; S.teile.platz += p; S.zahl.platz += 1; S.platz += 1; S.platzAb = S.tick; S.boeR = S.platz % 2 ? 1 : -1; S.geholt = 0; S.schub = 0; S.neu = [...platzVon(S).d];
      const hatte = S.baelle; S.baelle = K.BAELLE; S.form = 0;
      if (S.platz === 1) S.schlittenAb = S.tick + 240; if (S.platz === 4) S.querAb = S.tick + 320; S.ereignis.push({ art: "platz", punkte: p, platz: S.platz, hatte });
    }
    // Steht das, wohinter er sich duckt, nicht mehr lange?
    const verliert = (S, q) => (q.y !== null ? !platzVon(S).hoch.includes(q.deck) : S.decken.some((e) => e.d === q.deck && e.geht));
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, wer) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund, wer: wer || null }); }

    // ---- Wo einer zu treffen ist: Mitte und halbe Masse, samt Zugabe für dicke Finger
    // (an der Mauer stehen sie dahinter: nur noch der Oberkörper schaut hervor)
    const fussVon = (q, z = q.z) => (q.y !== null ? q.y : fuss(z) + (q.zust >= LAUF && z < 0.16 ? 1.15 * (1 - z / 0.16) : 0));
    function koerper(q) {
      const g = gross(q.z), w = WESEN[q.art], boden = fussVon(q), oben = boden - w.h * g, tief = q.deck && q.zust !== LAUF && q.zust !== DA ? boden - q.deck.h * g : boden;
      const hoch = (oben + (1 - q.hoch) * w.h * g * 0.5 + tief) / 2;
      return { x: q.x, y: hoch, a: w.w * g * 0.5 + 0.5, b: Math.max(0.2, (tief - oben) / 2) + 0.5 };
    }
    const zuSehen = (q) => q.hoch >= 0.5;
    const geschuetzt = (q) => q.art === DECKEL && q.zust !== HOLT && q.zust !== NACH;
    const wertVon = (q) => (q.y !== null ? 4 : q.z < 0.45 ? 1 : q.z < 0.8 ? 2 : 3) + WESEN[q.art].mehr;
    // Ein Ball in der Luft, n Schritte nach jetzt: Er fliegt gerade durch die Tiefe, darum wächst er am Schluss so schnell.
    function ballOrt(b, n = 0) {
      const u = clamp((b.t + n) / b.T, 0, 1), d0 = 1 + TIEF * b.z, d = lerp(d0, 1, u);
      return { x: lerp(b.x * d0, K.KOPF_X, u) / d, y: HORIZONT + (lerp((b.y - HORIZONT) * d0, K.KOPF_Y - HORIZONT, u) - b.bogen * 4 * u * (1 - u)) / d, g: 1 / d, u, boden: HORIZONT + 10.44 / d };
    }

    // ---- Die eigene Hand
    const packe = (x, y) => clamp(Math.round((x + 8) * 256), 0, 4095) * 4096 + clamp(Math.round((y + 6) * 256), 0, 4095);
    const packeAus = (p) => { const a = Math.floor(p / 4096); return [a / 256 - 8, (p - a * 4096) / 256 - 6]; };
    function runter(S) { if (S.unten) return; S.unten = true; S.kuck = 0; S.stand += 1; S.alt = S.serie; S.ereignis.push({ art: "runter", serie: S.serie }); S.serie = 0; }
    function rauf(S) { if (!S.unten) return; S.unten = false; S.ereignis.push({ art: "rauf" }); }
    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.DUCKEN) { if (S.halt) return false; S.halt = true; runter(S); return true; }
      if (art === TU.AUF) { if (!S.halt) return false; S.halt = false; S.kuck = 0; rauf(S); return true; }
      if (art === TU.WURF) {
        if (S.baelle <= 0) { S.ereignis.push({ art: "leer" }); return false; }
        const [x, y] = packeAus(p); S.baelle -= 1; rauf(S); if (S.halt) S.kuck = K.KUCK;
        // Ein Ball in der Luft geht vor, wenn der Finger näher bei ihm ist als bei einem der Leute.
        let ball = null, nah = 1; for (const b of S.kommt) { const o = ballOrt(b, 3), r = 0.62 + 0.45 * o.g * (b.leben > 1 ? 1.8 : 1), q = ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y)) / (r * r); if (q < nah) { nah = q; ball = b; } }
        let wer = null, weit = 9; for (const q of S.leute) { const o = koerper(q), a = (x - o.x) / o.a, b = (y - o.y) / o.b, m = a * a + b * b; if (m < weit) { weit = m; wer = q; } }
        const z = wer && weit < 4 ? wer.z : clamp((10.44 / (Math.max(y, -0.5) - HORIZONT) - 1) / TIEF, 0, 1.2), T = ball ? 6 : Math.round(10 + 17 * z);
        S.wuerfe.push({ nr: S.nr, x, y, z, t: 0, T, ball: ball ? ball.nr : 0, stand: S.stand }); S.nr += 1; S.ereignis.push({ art: "wurf", x, y, z, T }); return true;
      }
      return false;
    }
    // Ein Treffer zählt so oft, wie man im Stehen schon getroffen hat.
    function zaehle(S, w, wert, was) {
      let mal; if (w.stand === S.stand && !S.unten) { S.serie += 1; mal = S.serie; } else { S.alt += 1; mal = S.alt; }
      S.beste = Math.max(S.beste, mal); const p = wert * mal; S.punkte += p; S.teile[was] += p; S.zahl[was] += 1; return [mal, p];
    }
    // Der eigene Ball kommt an.
    function landet(S, w) {
      if (w.ball) {
        const i = S.kommt.findIndex((b) => b.nr === w.ball); if (i < 0) { S.ereignis.push({ art: "daneben", x: w.x, y: w.y, z: w.z }); return; }
        const b = S.kommt[i], o = ballOrt(b); b.leben -= 1; if (b.leben > 0) { S.ereignis.push({ art: "angeknackt", x: o.x, y: o.y, g: o.g }); return; }
        S.kommt.splice(i, 1); const [mal, p] = zaehle(S, w, b.riesig ? 3 : 1, "luft"); S.ereignis.push({ art: "luft", x: o.x, y: o.y, g: o.g, mal, punkte: p, riesig: b.riesig }); return;
      }
      let wer = null, nah = 1; for (const q of S.leute) { if (!zuSehen(q)) continue; const o = koerper(q), a = Math.abs(w.x - o.x) / o.a, b = Math.abs(w.y - o.y) / o.b; if (a > 1 || b > 1) continue; const m = (a * a + b * b) / 2; if (m < nah) { nah = m; wer = q; } }
      if (!wer) { S.ereignis.push({ art: "daneben", x: w.x, y: w.y, z: w.z }); return; }
      const o = koerper(wer); if (geschuetzt(wer)) { wer.zuckt = 14; S.ereignis.push({ art: "deckel", nr: wer.nr, x: wer.x, y: o.y, z: wer.z }); return; }
      wer.leben -= 1;
      if (wer.leben > 0) { wer.zuckt = 24; if (wer.zust === HOLT || wer.zust === SCHAUT) { wer.zust = SCHAUT; wer.t = 54; } S.ereignis.push({ art: "wankt", nr: wer.nr, x: wer.x, y: o.y, z: wer.z }); return; }
      const [mal, p] = zaehle(S, w, wertVon(wer), "treffer"); S.leute.splice(S.leute.indexOf(wer), 1); S.geholt += 1;
      for (const e of S.decken) if (e.d === wer.deck) e.ruht = S.tick + 105;     // so lange schauen noch seine Stiefel heraus
      S.ereignis.push({ art: "treffer", wer: { ...wer }, x: wer.x, y: o.y, mal, punkte: p });
      if (wer.deine) { S.muetze = true; S.ereignis.push({ art: "zurueck", x: wer.x, y: o.y, z: wer.z }); }
      if (wer.art === SCHLITTEN) { S.baelle = K.BAELLE; S.form = 0; S.ereignis.push({ art: "nachschub", x: wer.x, y: o.y, z: wer.z }); }
    }
    // Ein fremder Ball ist da.
    function kommtAn(S, b) {
      if (S.unten) { S.ereignis.push({ art: "mauer", nr: b.nr, riesig: b.riesig, x: b.x }); if (b.riesig && S.baelle > 0) { S.ereignis.push({ art: "weggefegt", n: S.baelle }); S.baelle = 0; S.form = 0; } return; }
      if (S.schutz > 0) { S.ereignis.push({ art: "vorbei", nr: b.nr }); return; }
      if (S.muetze) { S.muetze = false; S.schutz = K.SCHUTZ; S.serie = 0; S.alt = 0; S.stand += 1; S.diebAb = S.tick + 400; S.ereignis.push({ art: "muetze", wer: b.wer, x: b.x }); return; }
      ende(S, b.oben ? "oben" : ["kind", "werferin", "riese", "deckel"][b.wer], { nr: b.von, x: b.x, y: b.y, z: b.z, art: b.wer });
    }

    // ---- Wer auftaucht
    function freie(S, hoch) { const l = hoch ? platzVon(S).hoch.filter((d) => S.tick >= boeBei(S, d.x) + 50) : S.decken.filter((e) => !e.geht && e.h >= K.AUF).map((e) => e.d); return l.filter((d) => !S.leute.some((q) => q.deck === d)); }
    function waehle(S, l) { return l.length ? l[Math.min(l.length - 1, Math.floor(S.z() * l.length))] : null; }
    function neuer(S, art, o) { const q = { nr: S.nr, art, x: 0, z: 1, px: 0, pz: 1, y: null, deck: null, hoch: 0, phoch: 0, zust: UNTEN, t: 0, tt: 1, da: 0, runden: 2, leben: WESEN[art].leben, zuckt: 0, deine: false, vx: 0, zx: 0, z0: 1, gut: Math.floor(S.z() * 65536), ...o }; q.px = q.x; q.pz = q.z; S.nr += 1; S.leute.push(q); return q; }
    // Was auf diesem Platz zum ersten Mal kommt, kommt dort sicher als Zweites.
    function welcher(S) {
      const i = S.platz, n = S.schub, w = S.z();
      if (i === 1 && n === 2) return WERFERIN; if (i === 2 && n === 2) return GROSSER; if (i === 3 && n === 2) return DECKEL;
      if (i >= 2 && w < 0.13 && !S.leute.some((q) => q.art === GROSSER)) return GROSSER; if (i >= 3 && w < 0.34) return DECKEL;
      if (i >= 1 && w < 0.62) return WERFERIN; return KIND;
    }
    function aufmarsch(S, st) {
      const werfer = S.leute.reduce((n, q) => n + (q.art <= DECKEL ? 1 : 0), 0);
      if (werfer === 0 && S.schub > 1) S.naechster = Math.min(S.naechster, S.tick + 10);
      if (werfer < st.werfer && S.tick >= S.naechster) {
        S.schub += 1; let art = welcher(S); const hoch = S.platz >= 1 && art < GROSSER && (S.platz === 1 && S.schub === 4 || S.z() < 0.2) && freie(S, true).length > 0, d = waehle(S, freie(S, hoch)); if (hoch) art = KIND;
        if (d) { const q = neuer(S, art, { x: d.x, z: d.z, y: d.y, deck: d, t: 6, runden: art === GROSSER ? 3 : 2 }); if (!S.muetze && art < GROSSER && S.tick >= S.diebAb && !S.leute.some((p) => p.deine)) { q.deine = true; q.runden = 3; } }
        S.naechster = S.tick + Math.round(st.weg * (0.4 + 0.6 * S.z()));
      }
      const renner = S.leute.reduce((n, q) => n + (q.art === RENNER || q.art === SCHNEEMANN ? 1 : 0), 0);
      if (renner < st.renner && S.tick >= S.rennerAb) {
        const d = waehle(S, freie(S, false).filter((e) => e.z > 0.5)); S.rennerAb = S.tick + Math.round(st.rennerPause * (0.6 + 0.8 * S.z()));
        if (d) { const seite = d.x < 0 ? -1 : 1, falsch = S.platz >= 2 && (S.z() < 0.4 || (S.platz === 2 && !S.schneemann)); if (falsch) S.schneemann = true; neuer(S, falsch ? SCHNEEMANN : RENNER, { x: d.x, z: d.z, deck: d, t: 4, zx: seite * (1.7 + 1.9 * S.z()), z0: d.z }); }
      }
      // Ein Schlitten voller Schneebälle: am liebsten, wenn einer im Stehen fast leer geschossen hat.
      if (S.platz >= 1 && S.tick >= S.schlittenAb && (S.serie >= 3 && S.baelle <= 3 || S.tick >= S.schlittenAb + 900)) { const r = S.z() < 0.5 ? -1 : 1; S.schlittenAb = S.tick + 840; neuer(S, SCHLITTEN, { x: -r * 6.2, z: 0.44, hoch: 1, zust: QUER, vx: r * 3.3 }); S.ereignis.push({ art: "schlitten", r }); }
      if (S.platz >= 4 && S.tick >= S.querAb) { const r = S.z() < 0.5 ? -1 : 1; S.querAb = S.tick + Math.round(260 + 260 * S.z()); neuer(S, SKI, { x: -r * 6.2, z: 0.78, hoch: 1, zust: QUER, vx: r * 3.9 }); S.ereignis.push({ art: "ski", r }); }
    }
    // Der eine wirft nach dem andern, später miteinander. So gibt es immer wieder einen Augenblick Ruhe.
    // Die erste Viertelminute ist Zeit zum Kennenlernen.
    function darfWerfen(S, st) {
      if (S.tick < S.wurfAb) return false; if (S.salve <= 0) S.salve = 1 + Math.floor(S.z() * st.salve);
      S.salve -= 1; S.wurfAb = S.tick + (S.salve > 0 ? 6 + Math.floor(S.z() * 16) : Math.round(st.pause * (0.55 + 0.9 * S.z())) + (S.tick < 900 ? 120 : 0)); return true;
    }
    function werfen(S, q, st) {
      const w = WESEN[q.art], g = gross(q.z), T = Math.round(st.flug * w.flug * (0.86 + 0.2 * q.z)), y = (q.y === null ? fuss(q.z) : q.y) - w.h * g * 0.86;
      S.kommt.push({ nr: S.nr, von: q.nr, wer: q.art, x: q.x, y, z: q.z, t: 0, T, bogen: w.bogen, leben: q.art === GROSSER ? 2 : 1, riesig: q.art === GROSSER, oben: q.y !== null }); S.ereignis.push({ art: "kommt", nr: S.nr, von: q.nr, wer: q.art, x: q.x, y, T }); S.nr += 1;
    }
    function bewege(S, q, st) {
      q.px = q.x; q.pz = q.z; q.phoch = q.hoch; if (q.zuckt > 0) q.zuckt -= 1; if (zuSehen(q)) q.da += 1; else q.da = 0;
      const renner = q.art === RENNER || q.art === SCHNEEMANN;
      if (q.deck && q.zust < LAUF && verliert(S, q)) {
        // Wer am Fenster steht, macht es zu, bevor die Böe kommt; wer geduckt wartet, sucht sich etwas anderes.
        if (q.y !== null) { if (q.zust === UNTEN || S.tick >= boeBei(S, q.x)) return false; if (q.zust !== HOLT) q.zust = SINKT; } else if (q.zust === UNTEN) { const d = waehle(S, freie(S, false)); if (!d) return false; q.deck = d; q.x = q.px = d.x; q.z = q.pz = d.z; if (renner) q.z0 = d.z; }
      }
      if (q.zust === UNTEN) { q.t -= 1; if (q.t <= 0) q.zust = STEIGT; } else if (q.zust === STEIGT) { q.hoch = Math.min(1, q.hoch + 0.11); if (q.hoch >= 1) { q.zust = renner ? LAUF : SCHAUT; q.t = Math.round(st.schau * (0.6 + 0.8 * S.z())); } } else if (q.zust === SCHAUT) {
        q.t -= 1; if (q.t <= 0 && darfWerfen(S, st)) { q.zust = HOLT; q.t = q.tt = q.art === GROSSER ? 96 : Math.round(st.holt); S.ereignis.push({ art: "holt", nr: q.nr, wer: q.art }); } else if (q.t < -150) q.zust = SINKT;
      } else if (q.zust === HOLT) { q.t -= 1; if (q.t <= 0) { werfen(S, q, st); q.zust = NACH; q.t = Math.round(st.nach); } } else if (q.zust === NACH) { q.t -= 1; if (q.t <= 0) q.zust = SINKT; } else if (q.zust === SINKT) {
        q.hoch = Math.max(0, q.hoch - 0.11); if (q.hoch <= 0) { q.runden -= 1; if (q.runden <= 0) return false; const fort = verliert(S, q), d = S.z() < 0.5 || fort ? waehle(S, freie(S, q.y !== null)) : null; if (fort && !d) return false; if (d) { q.deck = d; q.x = q.px = d.x; q.z = q.pz = d.z; } q.zust = UNTEN; q.t = Math.round(st.weg * (0.5 + 0.8 * S.z())); }
      } else if (q.zust === LAUF) {
        // Sie rennen nur, solange man unten ist. Steht man auf, erstarren sie.
        if (S.unten) { q.z = Math.max(0, q.z - 1 / (HZ * st.weg3 * (q.art === SCHNEEMANN ? 1.25 : 1))); q.x = lerp(q.zx, q.deck.x, q.z / q.z0); if (q.z <= 0) { q.zust = DA; q.t = K.SEIFE; S.ereignis.push({ art: "da", nr: q.nr, x: q.x }); } }
      } else if (q.zust === DA) { if (S.unten) { q.t -= 1; if (q.t <= 0) ende(S, q.art === SCHNEEMANN ? "schneemann" : "seife", { nr: q.nr, x: q.x, art: q.art, z: 0 }); } } else if (q.zust === QUER) { q.x += q.vx * DT; if (Math.abs(q.x) > 6.4) return false; }
      return true;
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; if (S.schutz > 0) S.schutz -= 1;
      if (S.kuck > 0) { S.kuck -= 1; if (S.kuck === 0 && S.halt) runter(S); }
      if (S.unten && S.baelle < K.BAELLE) { S.form += 1; if (S.form >= K.FORM) { S.form = 0; S.baelle += 1; S.ereignis.push({ art: "form", n: S.baelle }); } }
      if (imUmzug(S)) umzug(S);
      const st = stufe(druck(S)); aufmarsch(S, st);
      for (let i = 0; i < S.leute.length; i += 1) if (!bewege(S, S.leute[i], st)) { S.leute.splice(i, 1); i -= 1; }
      if (S.aus) return;
      for (let i = 0; i < S.wuerfe.length; i += 1) { const w = S.wuerfe[i]; w.t += 1; if (w.t >= w.T) { S.wuerfe.splice(i, 1); i -= 1; landet(S, w); } }
      for (let i = 0; i < S.kommt.length; i += 1) { const b = S.kommt[i]; b.t += 1; if (b.t >= b.T) { S.kommt.splice(i, 1); i -= 1; kommtAn(S, b); if (S.aus) return; } }
      if (S.geholt >= sollTreffer(S.platz) && !imUmzug(S)) weiter(S);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let l = 0, b = 0; for (const q of S.leute) l = (l * 31 + q.nr * 7 + q.zust + Math.round(q.x * 1e4) + Math.round(q.z * 1e5) + Math.round(q.hoch * 100)) % 1000000007; for (const k of S.kommt) b = (b * 31 + k.nr * 13 + k.t) % 1000000007; for (const w of S.wuerfe) b = (b * 31 + w.nr * 17 + w.t) % 1000000007; for (const e of S.decken) l = (l * 31 + e.platz * 7 + e.h) % 1000000007;
      return [S.tick, S.punkte, S.platz, S.geholt, S.baelle, S.form, S.serie, S.unten ? 1 : 0, S.muetze ? 1 : 0, S.leute.length, l, b];
    }

    /*
     * Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
     * zittriger Hand als nachgebildeter Mensch. verzug: Schritte, bis er etwas
     * bemerkt; takt: zwischen zwei Würfen; zielt: wie weit er danebentippt;
     * schaetzt: wie sehr er sich beim Einschlag verschätzt; rand: wie knapp er
     * sich duckt; traeumt: wie oft er einen Ball zu spät sieht; luft: wie oft
     * er Bälle abschiesst statt sich zu ducken; voll: so viele Bälle will er.
     */
    const GUETE = {
      neuling: { verzug: 33, takt: 46, zielt: 0.45, schaetzt: 14, rand: 27, traeumt: 0.28, luft: 0, voll: 4, vorhalt: 0.3 },
      geuebt: { verzug: 20, takt: 31, zielt: 0.3, schaetzt: 8, rand: 20, traeumt: 0.12, luft: 0.2, voll: 5, vorhalt: 0.7 },
      koenner: { verzug: 14, takt: 21, zielt: 0.19, schaetzt: 4.5, rand: 14, traeumt: 0.055, luft: 0.5, voll: 6, vorhalt: 0.95 },
      perfekt: { verzug: 7, takt: 13, zielt: 0.07, schaetzt: 1.5, rand: 9, traeumt: 0.018, luft: 0.85, voll: 6, vorhalt: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 20, duck: 0, kennt: {}, leer: 0, H: { a: 0, b: 0, c: 0 } }; }
    const glocke = (z) => (z() + z() + z() + z() - 2) * 1.73;
    function pilot(S, P) {
      if (P.warte > 0) P.warte -= 1; if (P.duck > 0) P.duck -= 1;
      // Was kommt geflogen, und wann glaubt er, ist es da?
      let gleich = 999, schiess = null; for (const b of S.kommt) {
        let e = P.kennt[b.nr]; if (!e) e = P.kennt[b.nr] = { irrt: glocke(P.z) * P.schaetzt, spaet: P.z() < P.traeumt ? 40 : 0, luft: P.z() < P.luft };
        if (b.t < P.verzug * 0.7 + e.spaet) continue; const rest = b.T - b.t + e.irrt; if (rest < gleich) gleich = rest; if (e.luft && rest > 11 && rest < 44 && (!schiess || b.T - b.t < schiess.T - schiess.t)) schiess = b;
      }
      const nah = S.leute.filter((q) => q.zust === DA || (q.zust === LAUF && q.z < 0.3)).length;
      if (S.halt) {
        if (P.duck > 0) return []; const genug = S.baelle >= P.voll || (nah && S.baelle >= Math.min(P.voll, nah + 1)) || S.baelle >= K.BAELLE;
        if (genug && gleich > P.rand + 16 && !(nah === 0 && gleich < P.rand + 40 && P.z() < 0.9)) { P.duck = Math.round(6 + P.verzug * 0.3); P.warte = Math.max(P.warte, Math.round(P.verzug * 0.6)); return [{ art: TU.AUF, p: 0 }]; }
        // Steht einer an der Mauer, schaut er nur für einen Wurf hervor.
        const an = S.leute.find((q) => (q.zust === DA && q.t < K.SEIFE - P.verzug) || (q.zust === LAUF && q.z < 0.2 && P.takt < 30)); if (an && S.baelle > 0 && P.warte === 0 && S.kuck === 0 && gleich > K.KUCK + P.rand * 0.7) { const o = koerper(an); P.warte = Math.max(24, P.takt); return [{ art: TU.WURF, p: packe(o.x + glocke(P.z) * P.zielt, o.y + glocke(P.z) * P.zielt) }]; }
        if (S.leute.some((q) => q.zust === DA && q.t < 34) && S.baelle > 0 && gleich > 15) { P.duck = 8; P.warte = 3; return [{ art: TU.AUF, p: 0 }]; }
        return [];
      }
      // Abschiessen statt ducken
      if (schiess && S.baelle > 0 && P.warte === 0) { const o = ballOrt(schiess, 3); P.warte = P.takt; return [{ art: TU.WURF, p: packe(o.x + glocke(P.z) * P.zielt, o.y + glocke(P.z) * P.zielt) }]; }
      if (gleich < P.rand && P.duck === 0) { P.duck = Math.round(8 + P.verzug * 0.5); return [{ art: TU.DUCKEN, p: 0 }]; }
      if (S.baelle <= 0) { P.leer += 1; if (P.leer > P.verzug * 0.7 && P.duck === 0) { P.leer = 0; P.duck = 20; return [{ art: TU.DUCKEN, p: 0 }]; } return []; }
      if (P.warte > 0) return [];
      let ziel = null, best = -1; for (const q of S.leute) {
        if (!zuSehen(q) || q.da < P.verzug || geschuetzt(q) || q.zust === SINKT || S.wuerfe.some((w) => Math.abs(w.x - q.x) < 0.8 && Math.abs(w.y - koerper(q).y) < 1.2) && q.leben < 2) continue;
        const lust = 1 + wertVon(q) * 0.3 + (q.deine ? 4 : 0) + (q.zust === DA ? 6 : q.zust === LAUF ? 1.5 - q.z : 0) + (q.zust === HOLT ? 1 : 0) + (q.art === SCHLITTEN && S.baelle < 4 ? 3 : 0) + P.z() * 1.5; if (lust > best) { best = lust; ziel = q; }
      }
      if (!ziel) return []; const o = koerper(ziel), T = 10 + 17 * ziel.z; P.warte = Math.round(P.takt * (0.8 + 0.5 * P.z()));
      return [{ art: TU.WURF, p: packe(o.x + ziel.vx * DT * T * P.vorhalt + glocke(P.z) * P.zielt, o.y + glocke(P.z) * P.zielt) }];
    }

    return { K, DT, HZ, TU, GUETE, WESEN, ART: { KIND, WERFERIN, GROSSER, DECKEL, RENNER, SCHNEEMANN, SCHLITTEN, SKI }, ZUST: { UNTEN, STEIGT, SCHAUT, HOLT, NACH, SINKT, LAUF, DA, QUER }, PLAETZE, TIEF, HORIZONT, gross, fuss, fussVon, koerper, zuSehen, geschuetzt, wertVon, ballOrt, packe, packeAus, sollTreffer, druck, stufe, aufPlatz, boeBei, imUmzug, clamp, lerp, weich, wuerfel, neueWelt, neuerLauf, neuer, tu, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("sbs-stage");
  if (document.body.dataset.page !== "schneeballschlacht" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("snowFight");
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
    ? cloudApi.register({ key: "lernapp.schneeballschlacht", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Der Wind, leise; im Schneetreiben etwas mehr. Geduckt hört man sie heranschleichen.
  let wind = null, schrittT = 0;
  function kulissenAn() { kulissenAus(); wind = klang()?.kulisse?.("schneeballschlacht.wind") || null; kulissen = [wind].filter(Boolean); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; wind = null; }
  function kulissenTakt(S) {
    if (!S) return; const sturm = farbenVon(S.platz).flocken > 50, u = boeStand(S, 0), boe = S.platz ? 4 * u * (1 - u) : 0; wind?.laut?.((sturm ? 0.5 : 0.24) + 0.5 * boe); wind?.setze?.((sturm ? 0.6 : 0.25) + 0.35 * boe);
    if (!S.unten || S.aus) return; let nah = 9, x = 0; for (const q of S.leute) if (q.zust === kern.ZUST.LAUF && q.z < nah) { nah = q.z; x = q.x; }
    if (nah < 9 && state.zeit > schrittT) { schrittT = state.zeit + 0.17; ton("schneeballschlacht.schritt", { laut: 0.35 + 0.65 * (1 - Math.min(1, nah)), hoehe: 0.9 + 0.2 * Math.random() }, 90); }
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Farben je Platz: einmal am Tag, beim zweiten Durchgang zu einer andern Stunde
  // ---------------------------------------------------------------------------
  // himmel oben/mitte/unten · berg hell/dunkel · fern: Hügel · wald dunkel/hell ·
  // boden fern/nah · schatten auf dem Schnee · wand der eigenen Mauer hell/mitte/dunkel
  const FARBEN = [
    [ // Pausenplatz: kalter, klarer Morgen · Abendrot
      { himmel: ["#7fb4e6", "#bfdcf2", "#ffe3c4"], gestirn: { x: -3.4, y: -4.6, r: 0.75, f: "#fff6dc", hof: "255,226,170" }, berg: ["#f7f4f7", "#a9b9dc"], fern: "#c6d5ec", wald: ["#4d6f86", "#7c9db2"], boden: ["#f6f1f0", "#c4d6ef"], schatten: "70,98,160", wand: ["#f8fbff", "#d3e1f4", "#9fb6dc"], flocken: 14, schein: 0.1 },
      { himmel: ["#4b4a8c", "#c2719a", "#ffb27a"], gestirn: { x: 3.2, y: -1.8, r: 0.9, f: "#ffdf9c", hof: "255,150,90" }, berg: ["#ffc9b4", "#8a78b4"], fern: "#a893c0", wald: ["#40476f", "#6d6c97"], boden: ["#f0c6c4", "#a9a7d8"], schatten: "62,52,120", wand: ["#f3e4f2", "#beb6df", "#8480bb"], flocken: 10, schein: 0.55 },
    ],
    [ // Dorfplatz: dichtes Schneetreiben · klare Nacht
      { himmel: ["#8fa3bd", "#b4c3d6", "#d5dde8"], berg: ["#cfd9e6", "#a5b5cb"], fern: "#b3c2d6", wald: ["#647c94", "#8ea3b8"], boden: ["#e3e9f1", "#bccbe0"], schatten: "70,90,135", wand: ["#f4f8fd", "#ccd9ea", "#98adcc"], flocken: 90, schein: 0.6 },
      { himmel: ["#0f1a44", "#23367a", "#4b66ad"], gestirn: { x: 3, y: -4.9, r: 0.62, f: "#fdf6dc", hof: "200,215,255", mond: true }, sterne: true, berg: ["#a9bce8", "#4f66a5"], fern: "#5872b3", wald: ["#22315f", "#3b4f86"], boden: ["#9db3e2", "#7189c4"], schatten: "20,30,90", wand: ["#cfdcf8", "#94a9dc", "#6076b4"], flocken: 16, schein: 1 },
    ],
    [ // Waldrand: Dämmerung · Vollmond
      { himmel: ["#3d4a8f", "#a06bb0", "#ffa98a"], gestirn: { x: -2.7, y: -1.2, r: 0.85, f: "#ffe0a8", hof: "255,150,110" }, berg: ["#e9b3c4", "#7d6cb0"], fern: "#8a7cba", wald: ["#2b3563", "#50588f"], boden: ["#dcb8d2", "#9fa4dc"], schatten: "50,42,118", wand: ["#eee2f6", "#b9b4e2", "#807fc0"], flocken: 12, schein: 0.7 },
      { himmel: ["#0c1b3a", "#1f4468", "#4f8a9c"], gestirn: { x: 2.4, y: -4.6, r: 0.95, f: "#f7fbea", hof: "170,230,235", mond: true }, sterne: true, berg: ["#9cc4d2", "#3f6f8c"], fern: "#3f6c86", wald: ["#143046", "#2c5468"], boden: ["#8fbcca", "#6693b4"], schatten: "10,40,80", wand: ["#d0e8f0", "#90b6cc", "#5683a4"], flocken: 14, schein: 0.9 },
    ],
    [ // Gasse: Nacht mit Laternen · Nacht im Schneetreiben
      { himmel: ["#131743", "#2a2c6e", "#5a4b93"], gestirn: { x: -3.5, y: -5.2, r: 0.5, f: "#fff3d0", hof: "190,190,255", mond: true }, sterne: true, berg: ["#8a90cf", "#474b92"], fern: "#4a4e97", wald: ["#1f2456", "#3a3f7c"], boden: ["#a8a8dc", "#7480c2"], schatten: "22,20,82", wand: ["#d5d8f8", "#9aa2dc", "#666fb6"], flocken: 22, schein: 1 },
      { himmel: ["#1d2540", "#34405f", "#5b6685"], berg: ["#6b7797", "#475373"], fern: "#4d5a7b", wald: ["#232d49", "#3c4967"], boden: ["#a3aecb", "#7887ad"], schatten: "18,24,62", wand: ["#d4dcec", "#9aa8c8", "#6877a0"], flocken: 100, schein: 1 },
    ],
    [ // Talstation: Mittag, blauer Himmel · Alpenglühen
      { himmel: ["#2f7fd0", "#6fb3ea", "#cfe9fa"], gestirn: { x: -3.3, y: -5, r: 0.7, f: "#ffffff", hof: "255,250,225" }, berg: ["#ffffff", "#9dbbe4"], fern: "#dce9f8", wald: ["#2f5f72", "#5d8f9c"], boden: ["#ffffff", "#c8dcf4"], schatten: "60,105,175", wand: ["#ffffff", "#d3e4f7", "#9abbe3"], flocken: 6, schein: 0 },
      { himmel: ["#34417f", "#7f74b8", "#f2b3b0"], berg: ["#ff9f8c", "#7a62a4"], fern: "#a790bd", wald: ["#34395f", "#5b5c88"], boden: ["#ecc6cf", "#a3a8da"], schatten: "52,48,118", wand: ["#f1e5f4", "#bcb8e0", "#8482bd"], flocken: 10, schein: 0.8 },
    ],
  ];
  const farbenVon = (platz) => FARBEN[platz % 5][Math.floor(platz / 5) % 2];

  // ---------------------------------------------------------------------------
  // Werkzeuge fürs Malen. Gemalt wird in Einheiten des Feldes.
  // ---------------------------------------------------------------------------
  const UMRISS = "#2b2c50";
  const rund = (q, x, y, w, h, r) => { q.beginPath(); q.roundRect(x, y, w, h, r); };
  const scheibe = (q, x, y, a, b = a, w = 0) => { q.beginPath(); q.ellipse(x, y, a, b, w, 0, TAU); };
  function voll(q, farbe, strich = 0.06, rand = UMRISS) { q.fillStyle = farbe; q.fill(); if (strich) { q.lineWidth = strich; q.strokeStyle = rand; q.stroke(); } }
  const vieleck = (q, p) => { q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); };
  function verlauf(q, y0, y1, farben) { const v = q.createLinearGradient(0, y0, 0, y1); farben.forEach((f, i) => v.addColorStop(i / (farben.length - 1), f)); return v; }
  function schein(q, x, y, r, rgb, a) { const v = q.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, `rgba(${rgb},${a})`); v.addColorStop(0.4, `rgba(${rgb},${a * 0.38})`); v.addColorStop(1, `rgba(${rgb},0)`); q.fillStyle = v; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // Eine Schneehaube von x0 bis x1, unten gewellt (mit ein paar Zapfen)
  function haube(q, x0, x1, y, dick, z, hell = "#fbfdff", dunkel = "#b9cbe8", rand = 0) {
    const n = Math.max(3, Math.round((x1 - x0) / (dick * 1.6))), d = (x1 - x0) / n; q.beginPath(); q.moveTo(x0, y); q.quadraticCurveTo(x0 - dick * 0.25, y - dick, x0 + dick * 0.5, y - dick);
    for (let i = 1; i < n; i += 1) q.quadraticCurveTo(x0 + d * (i - 0.5), y - dick * (1.02 + 0.3 * z()), x0 + d * i, y - dick * (0.9 + 0.14 * z()));
    q.quadraticCurveTo(x1 + dick * 0.3, y - dick, x1, y); for (let i = n; i > 0; i -= 1) q.quadraticCurveTo(x0 + d * (i - 0.5), y + dick * (0.3 + 0.55 * z()), x0 + d * (i - 1), y); q.closePath();
    q.fillStyle = dunkel; q.fill(); if (rand) { q.lineWidth = rand; q.strokeStyle = UMRISS; q.stroke(); } q.save(); q.clip(); q.translate(-dick * 0.06, -dick * 0.34); q.fillStyle = hell; q.beginPath(); q.moveTo(x0 - 1, y - dick * 2); q.lineTo(x1 + 1, y - dick * 2); for (let i = n; i >= 0; i -= 1) q.quadraticCurveTo(x0 + d * (i + 0.5), y + dick * 0.5, x0 + d * i, y + dick * 0.08); q.closePath(); q.fill(); q.restore();
  }
  // Berge: jede Spitze hat eine helle Seite links und eine dunkle rechts.
  function berge(q, z, y, hoehe, weit, F, B) {
    const l = []; for (let x = -B - weit; x < B + weit; x += weit * (0.7 + 0.5 * z())) l.push([x, hoehe * (0.55 + 0.45 * z())]); l.sort((a, b) => b[1] - a[1]);
    for (const [x, h] of l) {
      const w = h * (0.95 + 0.3 * z()), sp = y - h, zack = []; let yy = sp, xx = x; for (let i = 0; i < 6; i += 1) { yy += h / 6; xx += (i % 2 ? -1 : 1) * h * 0.07 * (0.5 + z()) + h * 0.03; zack.push(xx, yy); }
      vieleck(q, [x, sp, x - w * 0.18, sp + h * 0.26, x - w * 0.3, sp + h * 0.3, x - w * 0.62, sp + h * 0.7, x - w, y, x + w, y, x + w * 0.58, sp + h * 0.58, x + w * 0.42, sp + h * 0.5, x + w * 0.2, sp + h * 0.18]); q.fillStyle = F.berg[0]; q.fill();
      q.beginPath(); q.moveTo(x, sp); for (let i = 0; i < zack.length; i += 2) q.lineTo(zack[i], zack[i + 1]); q.lineTo(x + w, y); q.lineTo(x + w * 0.58, sp + h * 0.58); q.lineTo(x + w * 0.42, sp + h * 0.5); q.lineTo(x + w * 0.2, sp + h * 0.18); q.closePath(); q.fillStyle = F.berg[1]; q.fill();
      q.globalAlpha = 0.5; vieleck(q, [x - w * 0.34, sp + h * 0.42, x - w * 0.24, sp + h * 0.62, x - w * 0.4, sp + h * 0.84, x - w * 0.5, sp + h * 0.66]); q.fill(); q.globalAlpha = 1;
    }
  }
  function tanne(q, x, y, h, F, schnee = 0.8) {
    const w = h * 0.34, [d, e] = F.wald; q.fillStyle = "#4a3b4c"; q.fillRect(x - h * 0.03, y - h * 0.12, h * 0.06, h * 0.13);
    for (let i = 0; i < 4; i += 1) {
      const a = y - h * (0.08 + 0.2 * i), b = a - h * (0.4 - 0.04 * i), k = w * (1 - 0.2 * i);
      const ast = (v) => { q.beginPath(); q.moveTo(x, b); q.quadraticCurveTo(x + k * 0.3 * v, a - h * 0.1, x + k * v, a); q.quadraticCurveTo(x + k * 0.5 * v, a + h * 0.035, x, a + h * 0.02); q.closePath(); };
      ast(1); q.fillStyle = d; q.fill(); ast(-1); q.fillStyle = e; q.fill();
      if (schnee) { q.fillStyle = `rgba(240,246,255,${schnee})`; q.beginPath(); q.moveTo(x + k * 0.05, b); q.quadraticCurveTo(x - k * 0.25, a - h * 0.12, x - k * 0.98, a); q.quadraticCurveTo(x - k * 0.45, a - h * 0.07, x - k * 0.1, a - h * 0.1); q.closePath(); q.fill(); q.globalAlpha = 0.45; q.beginPath(); q.moveTo(x, b); q.quadraticCurveTo(x + k * 0.3, a - h * 0.1, x + k * 0.95, a); q.quadraticCurveTo(x + k * 0.5, a - h * 0.07, x + k * 0.1, a - h * 0.14); q.closePath(); q.fill(); q.globalAlpha = 1; }
    }
  }
  // Ein Fenster, mit Kreuz, Sims voll Schnee und (licht) Lampenschein
  function fenster(q, x, y, w, h, licht, z, laden = "") {
    if (laden) { q.fillStyle = laden; for (const v of [-1, 1]) { q.fillRect(x + v * w * 0.76 - w * 0.22, y, w * 0.44, h); } q.fillStyle = "rgba(20,20,50,.18)"; for (const v of [-1, 1]) for (let i = 1; i < 5; i += 1) q.fillRect(x + v * w * 0.76 - w * 0.17, y + h * i / 5, w * 0.34, h * 0.05); }
    q.fillStyle = "#f4efe6"; q.fillRect(x - w / 2 - 0.035, y - 0.035, w + 0.07, h + 0.07); q.fillStyle = licht > 0.3 ? (z() < 0.8 ? verlauf(q, y, y + h, ["#ffe9a8", "#ffb957"]) : "#3b4674") : verlauf(q, y, y + h, ["#8fb0d6", "#51709f"]); q.fillRect(x - w / 2, y, w, h);
    if (licht <= 0.3) { q.fillStyle = "rgba(255,255,255,.4)"; vieleck(q, [x - w / 2, y + h * 0.7, x + w * 0.1, y, x + w * 0.3, y, x - w / 2, y + h * 0.95]); q.fill(); }
    q.fillStyle = "#f4efe6"; q.fillRect(x - 0.02, y, 0.04, h); q.fillRect(x - w / 2, y + h * 0.42, w, 0.035); q.fillStyle = "#fafdff"; rund(q, x - w / 2 - 0.09, y + h + 0.01, w + 0.18, 0.09, 0.045); q.fill();
  }
  // Ein Haus von vorn, mit Giebel und schwerem Schneedach. y: unterster Rand
  function haus(q, x, y, w, h, o, F, z) {
    const dach = o.dach ?? w * 0.34, v = w * 0.58, oben = y - h; q.fillStyle = `rgba(${F.schatten},.28)`; vieleck(q, [x + w / 2, y, x + w / 2 + 0.5, y + 0.16, x - w / 2 + 0.3, y + 0.16, x - w / 2, y]); q.fill();
    vieleck(q, [x - w / 2, y, x - w / 2, oben, x, oben - dach, x + w / 2, oben, x + w / 2, y]); q.fillStyle = o.wand; q.fill(); q.save(); q.clip();
    if (o.holz) { q.fillStyle = o.holz; q.fillRect(x - w / 2, oben - dach, w, dach + h * (o.holzBis ?? 0.55)); q.strokeStyle = "rgba(30,16,30,.2)"; q.lineWidth = 0.025; for (let i = oben - dach; i < oben + h * (o.holzBis ?? 0.55); i += 0.16) { q.beginPath(); q.moveTo(x - w / 2, i); q.lineTo(x + w / 2, i); q.stroke(); } }
    q.fillStyle = "rgba(24,20,60,.16)"; q.fillRect(x + w * 0.12, oben - dach, w, h + dach); q.restore();
    if (o.fenster !== 0) { const n = o.n ?? Math.max(1, Math.round(w / 1.05)), fh = o.fh ?? 0.5, reihen = o.reihen ?? Math.max(1, Math.floor(h / 1.05)); for (let r = 0; r < reihen; r += 1) for (let i = 0; i < n; i += 1) fenster(q, x + w * ((i + 0.5) / n - 0.5) * 0.92, oben + 0.22 + r * (h / reihen), Math.min(0.4, w / n * 0.42), fh, F.schein, z, o.laden); if (o.giebel !== 0) fenster(q, x, oben - dach * 0.42, 0.3, 0.34, F.schein, z); }
    if (o.tuer) { q.fillStyle = "#5a3a33"; rund(q, x + o.tuer - 0.22, y - 0.78, 0.44, 0.78, [0.2, 0.2, 0, 0]); q.fill(); q.fillStyle = "#e9c56b"; scheibe(q, x + o.tuer + 0.12, y - 0.38, 0.03); q.fill(); }
    // Dach: dunkle Kante, darauf der Schnee
    q.lineJoin = "round"; q.lineCap = "round"; q.strokeStyle = o.kante || "#54394a"; q.lineWidth = 0.16; q.beginPath(); q.moveTo(x - v - 0.05, oben + dach * 0.17); q.lineTo(x, oben - dach); q.lineTo(x + v + 0.05, oben + dach * 0.17); q.stroke();
    q.strokeStyle = F.wand[1]; q.lineWidth = 0.34; q.beginPath(); q.moveTo(x, oben - dach - 0.19); q.lineTo(x + v, oben + dach * 0.17 - 0.2); q.stroke(); q.strokeStyle = F.wand[0]; q.beginPath(); q.moveTo(x - v, oben + dach * 0.17 - 0.2); q.lineTo(x, oben - dach - 0.19); q.stroke();
    if (o.kamin) { q.fillStyle = "#8a5a52"; q.fillRect(x + w * 0.2, oben - dach * 0.95, 0.24, 0.5); q.fillStyle = F.wand[0]; rund(q, x + w * 0.2 - 0.04, oben - dach * 0.95 - 0.1, 0.32, 0.14, 0.07); q.fill(); }
  }
  function kirche(q, x, y, F, z) {
    haus(q, x + 1.15, y, 1.9, 1.3, { wand: "#efe6da", fenster: 0, dach: 0.8 }, F, z); q.fillStyle = "#f3ebe0"; q.fillRect(x - 0.45, y - 3.1, 0.9, 3.1); q.fillStyle = "rgba(24,20,60,.16)"; q.fillRect(x + 0.1, y - 3.1, 0.35, 3.1);
    vieleck(q, [x - 0.6, y - 3.05, x, y - 5.2, x + 0.6, y - 3.05]); q.fillStyle = "#8c4f55"; q.fill(); vieleck(q, [x - 0.6, y - 3.05, x, y - 5.2, x - 0.06, y - 3.6, x - 0.3, y - 3.25]); q.fillStyle = F.wand[0]; q.fill();
    q.strokeStyle = "#e3bd62"; q.lineWidth = 0.05; q.beginPath(); q.moveTo(x, y - 5.2); q.lineTo(x, y - 5.6); q.moveTo(x - 0.12, y - 5.45); q.lineTo(x + 0.12, y - 5.45); q.stroke();
    scheibe(q, x, y - 2.55, 0.3); voll(q, "#fffaf0", 0.05, "#8d6a3b"); q.strokeStyle = UMRISS; q.lineWidth = 0.045; q.beginPath(); q.moveTo(x, y - 2.55); q.lineTo(x, y - 2.77); q.moveTo(x, y - 2.55); q.lineTo(x + 0.13, y - 2.48); q.stroke(); fenster(q, x, y - 2, 0.26, 0.5, F.schein, z);
  }
  // Ein Fenster, hinter dem jemand auftauchen kann: dunkle Stube, davor der Sims oder das Geländer (vorn)
  function stube(q, x, y, F) { const a = 0.52; q.fillStyle = "#f4efe6"; rund(q, x - a - 0.07, y - 1.62, 2 * a + 0.14, 1.1, 0.05); q.fill(); q.fillStyle = F.schein > 0.3 ? verlauf(q, y - 1.56, y - 0.5, ["#b8743f", "#6a3b3c"]) : verlauf(q, y - 1.56, y - 0.5, ["#31406b", "#465a8a"]); q.fillRect(x - a, y - 1.56, 2 * a, 1.06); q.fillStyle = "#c9566b"; for (const v of [-1, 1]) { q.beginPath(); q.moveTo(x + v * a, y - 1.56); q.lineTo(x + v * a * 0.5, y - 1.56); q.quadraticCurveTo(x + v * a * 0.62, y - 1.1, x + v * a, y - 0.8); q.closePath(); q.fill(); } }
  function simsVorn(q, x, y) { q.fillStyle = "#7c5242"; rund(q, x - 0.72, y - 0.62, 1.44, 0.34, 0.05); q.fill(); q.strokeStyle = "rgba(30,16,30,.35)"; q.lineWidth = 0.03; for (let i = -2; i <= 2; i += 1) { q.beginPath(); q.moveTo(x + i * 0.24, y - 0.6); q.lineTo(x + i * 0.24, y - 0.3); q.stroke(); } q.fillStyle = "#fbfdff"; rund(q, x - 0.78, y - 0.7, 1.56, 0.14, 0.07); q.fill(); }

  // ---------------------------------------------------------------------------
  // Der Hintergrund eines Platzes
  // ---------------------------------------------------------------------------
  function maleHimmel(q, F, z, T, B) {
    q.fillStyle = verlauf(q, -T, 0.4, F.himmel); q.fillRect(-B, -T, 2 * B, T + 0.5);
    if (F.sterne) for (let i = 0; i < 70; i += 1) { q.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * z()})`; scheibe(q, (z() * 2 - 1) * B, -1.5 - z() * (T - 1.5), 0.02 + 0.03 * z()); q.fill(); }
    const G = F.gestirn; if (G) { const x = G.x * view.st, y = Math.max(G.y, -T + 2.4); schein(q, x, y, G.r * (G.mond ? 4 : 6), G.hof, G.mond ? 0.5 : 0.8); q.fillStyle = G.f; scheibe(q, x, y, G.r); q.fill(); if (G.mond) { q.fillStyle = "rgba(160,170,210,.35)"; for (const [a, b, r] of [[-0.3, -0.2, 0.2], [0.25, 0.1, 0.14], [-0.05, 0.4, 0.16]]) { scheibe(q, x + a * G.r, y + b * G.r, r * G.r); q.fill(); } } }
    if (!F.sterne) for (let i = 0; i < 5; i += 1) { const x = (z() * 2 - 1) * B, y = -3.4 - z() * Math.max(1, T - 5), w = 1 + z() * 1.6; q.fillStyle = `rgba(255,255,255,${F.flocken > 50 ? 0.16 : F.schein > 0.5 ? 0.16 : 0.5})`; q.save(); q.beginPath(); q.rect(x - 2 * w, y - 2, 4 * w, 2.1); q.clip(); q.beginPath(); for (const [a, b, r] of [[-0.62, 0.02, 0.17], [-0.28, -0.1, 0.26], [0.12, -0.2, 0.34], [0.48, -0.06, 0.24], [0.76, 0.03, 0.14]]) { q.moveTo(x + a * w + r * w * 0.8, y + b); q.arc(x + a * w, y + b, r * w * 0.8, 0, TAU); } q.rect(x - 0.72 * w, y - 0.06, 1.5 * w, 0.16); q.fill(); q.restore(); }
  }
  function maleBoden(q, F, z, B, U) {
    q.fillStyle = verlauf(q, 0.1, 6.6, F.boden); q.fillRect(-B, 0.05, 2 * B, U);
    for (let i = 0; i < 26; i += 1) { const t = kern.gross(1 - z()), y = kern.HORIZONT + 10.44 * t; q.fillStyle = z() < 0.5 ? `rgba(255,255,255,${0.16 + 0.16 * z()})` : `rgba(${F.schatten},${0.05 + 0.06 * z()})`; scheibe(q, (z() * 2 - 1) * B, y, t * (1.6 + 3.4 * z()), t * (0.1 + 0.18 * z())); q.fill(); }
  }
  // Fussspuren von da nach dort, wie man sie sieht: vorn gross, hinten klein
  function spuren(q, F, x0, z0, x1, z1, krumm) { const n = 26; for (let i = 0; i < n; i += 1) { const t = i / n, zz = lerp(z0, z1, t), k = kern.gross(zz), x = (lerp(x0, x1, t) + Math.sin(t * 5) * krumm) * view.st + (i % 2 ? 0.16 : -0.16) * k; q.fillStyle = `rgba(${F.schatten},.24)`; scheibe(q, x, kern.fuss(zz), 0.13 * k, 0.07 * k); q.fill(); q.fillStyle = "rgba(255,255,255,.45)"; scheibe(q, x - 0.02 * k, kern.fuss(zz) + 0.07 * k, 0.11 * k, 0.025 * k); q.fill(); } }
  function lampion(q, x0, y0, x1, y1, F, farben) { q.strokeStyle = "rgba(30,24,60,.7)"; q.lineWidth = 0.025; q.beginPath(); q.moveTo(x0, y0); q.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + 0.7, x1, y1); q.stroke(); const n = Math.round((x1 - x0) / 0.55); for (let i = 1; i < n; i += 1) { const t = i / n, x = lerp(x0, x1, t), y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * (Math.max(y0, y1) + 0.7) + t * t * y1 + 0.07; if (F.schein > 0.3) schein(q, x, y, 0.34, "255,214,130", 0.55); q.fillStyle = farben[i % farben.length]; scheibe(q, x, y, 0.06, 0.08); q.fill(); } }
  const KULISSE = [
    // Pausenplatz: das Schulhaus mit Uhr, daneben Turnhalle und Bäume
    (q, F, z, B, st, P) => {
      berge(q, z, 0.1, 4.4, 4.2, F, B); q.fillStyle = F.fern; q.beginPath(); q.moveTo(-B, 0.2); for (let x = -B; x <= B + 1; x += 1.5) q.quadraticCurveTo(x - 0.75, -1.5 - z() * 0.6, x, -1 - z() * 0.5); q.lineTo(B, 0.2); q.closePath(); q.fill();
      for (let i = 0; i < 2 * B; i += 1) if (Math.abs(-B + i) > 4.4 * st) tanne(q, -B + i + z() * 0.5, 0.15, 1.5 + z() * 1.2, F);
      const w = 4.05 * st; q.fillStyle = `rgba(${F.schatten},.25)`; vieleck(q, [-w, 0.1, w, 0.1, w + 0.7, 0.42, -w + 0.4, 0.42]); q.fill(); q.fillStyle = "#f0cf95"; q.fillRect(-w, -3.1, 2 * w, 3.25); q.fillStyle = "#dfb679"; q.fillRect(-w, -0.55, 2 * w, 0.7); q.fillStyle = "rgba(40,24,70,.1)"; q.fillRect(w * 0.3, -3.1, w * 0.7, 3.25); q.fillStyle = "#fff3d8"; q.fillRect(-w, -1.52, 2 * w, 0.06);
      // Giebel mit Uhr
      vieleck(q, [-1.5, -3.1, 0, -4.5, 1.5, -3.1]); q.fillStyle = "#f0cf95"; q.fill(); q.strokeStyle = F.wand[0]; q.lineWidth = 0.3; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); q.moveTo(-w - 0.1, -3.2); q.lineTo(-1.6, -3.2); q.lineTo(0, -4.64); q.lineTo(1.6, -3.2); q.lineTo(w + 0.1, -3.2); q.stroke(); q.strokeStyle = F.wand[1]; q.lineWidth = 0.1; q.beginPath(); q.moveTo(-w, -3.07); q.lineTo(-1.5, -3.07); q.moveTo(1.5, -3.07); q.lineTo(w, -3.07); q.stroke();
      scheibe(q, 0, -3.5, 0.36); voll(q, "#fffaf0", 0.06, "#8d6a3b"); q.strokeStyle = UMRISS; q.lineWidth = 0.05; q.beginPath(); q.moveTo(0, -3.5); q.lineTo(-0.14, -3.66); q.moveTo(0, -3.5); q.lineTo(0.22, -3.52); q.stroke();
      for (let r = 0; r < 2; r += 1) for (let x = 0; x < w - 0.5; x += 0.92) for (const v of x ? [-1, 1] : [1]) { const X = v * x; if (r === 0 && P.hoch.some((h) => Math.abs(h.x * st - X) < 0.95)) continue; if (r === 1 && Math.abs(X) < 0.9) continue; fenster(q, X, r ? -1.2 : -2.7, 0.46, 0.8 - r * 0.12, F.schein, z); }
      // Türe mit Vordach, darüber ein Blatt Papier voller Kinderzeichnungen in den Fenstern
      q.fillStyle = "#4d7c8a"; rund(q, -0.55, -1.15, 1.1, 1.3, [0.1, 0.1, 0, 0]); q.fill(); q.fillStyle = "#a9d3dc"; for (const v of [-1, 1]) q.fillRect(v * 0.27 - 0.19, -1, 0.38, 0.62); haube(q, -0.85, 0.85, -1.18, 0.2, z, F.wand[0], F.wand[1]);
      // Fahne
      q.strokeStyle = "#8b93ab"; q.lineWidth = 0.07; q.beginPath(); q.moveTo(-w - 0.5, 0.2); q.lineTo(-w - 0.5, -4.2); q.stroke(); q.fillStyle = "#d9434b"; rund(q, -w - 0.47, -4.15, 0.8, 0.8, 0.03); q.fill(); q.fillStyle = "#fff"; q.fillRect(-w - 0.14, -4.02, 0.15, 0.54); q.fillRect(-w - 0.335, -3.825, 0.54, 0.15);
    },
    // Dorfplatz: Häuser, Kirche, Lichter
    (q, F, z, B, st) => {
      berge(q, z, 0.1, 4.8, 4, F, B); const L = ["#c9566b", "#4f8a6d", "#4b6ea8", "#a8683c"]; let i = 0;
      for (let x = 2.35 * st + 1.2; x < B + 2; x += 2.3) for (const v of [-1, 1]) { const w = 2 + z() * 0.5, h = 1.9 + z() * 0.9; haus(q, v * x, 0.15, w, h, { wand: ["#ead9c2", "#dfe1dc", "#e9c6a8", "#d6dfe8"][i % 4], holz: z() < 0.7 ? ["#9a6644", "#7d5240", "#b0774c"][i % 3] : "", laden: L[i % 4], kamin: z() < 0.6, tuer: z() < 0.5 ? 0.5 : 0 }, F, z); i += 1; }
      kirche(q, -2.35 * st - 0.2, 0.12, F, z);
      // Der Gasthof in der Mitte mit dem langen Balkon
      haus(q, 0, 0.18, 2.5 * st + 1.3, 3, { wand: "#ecdcc4", holz: "#8f5b40", holzBis: 0.42, fenster: 0, dach: 1.5 }, F, z); fenster(q, 0, -3.5, 0.4, 0.45, F.schein, z, "#4f8a6d"); const w = 1.25 * st + 0.45; for (const x of [-w * 0.78, w * 0.78, 0]) if (x) fenster(q, x, -0.95, 0.42, 0.62, F.schein, z, "#4f8a6d"); q.fillStyle = "#5a3a33"; rund(q, -0.3, -0.95, 0.6, 1.1, [0.28, 0.28, 0, 0]); q.fill();
      q.fillStyle = "#6a4334"; q.fillRect(-w - 0.2, -1.45, 2 * w + 0.4, 0.12); q.strokeStyle = "#c79a4b"; q.lineWidth = 0.05; q.beginPath(); q.moveTo(w * 0.45, -1.1); q.lineTo(w * 0.45 + 0.5, -1.1); q.stroke(); scheibe(q, w * 0.45 + 0.4, -0.86, 0.2); voll(q, "#e8c163", 0.04, "#8d6a3b");
      lampion(q, -2.4 * st, -2.7, 0, -3.1, F, ["#ffe08a", "#ff9a76", "#9fe0c8"]); lampion(q, 0, -3.1, 2.4 * st, -2.7, F, ["#ffe08a", "#ff9a76", "#9fe0c8"]);
    },
    // Waldrand: Tannen in drei Reihen, eine Hütte mit Licht, der Hochsitz
    (q, F, z, B, st, P) => {
      berge(q, z, 0.1, 3.9, 4.6, F, B); const nebel = `rgba(${F.schein > 0.8 ? "150,210,220" : "255,190,180"},.22)`;
      for (const [y, h, n, a] of [[-0.35, 2.6, 2.3, 0.45], [-0.1, 3.3, 1.7, 0.75]]) { q.globalAlpha = a; for (let x = -B; x < B; x += 1 / n * (0.6 + 0.8 * z())) tanne(q, x, y, h * (0.6 + 0.5 * z()), F, 0.35); q.globalAlpha = 1; q.fillStyle = nebel; q.fillRect(-B, y - 1.1, 2 * B, 1.5); }
      const s = P.hoch[0].x < 0 ? 1 : -1; haus(q, s * 1.9 * st, 0.12, 2, 1.1, { wand: "#8a5a41", holz: "#8a5a41", holzBis: 1, n: 2, reihen: 1, giebel: 0, kamin: true, dach: 0.8 }, F, z); schein(q, s * 1.9 * st, -0.5, 1.5, "255,190,100", 0.3);
      for (let x = -B; x < B; x += 0.75 + z()) { const weg = Math.abs(x - s * 1.9 * st) < 1.4 || Math.abs(x - P.hoch[0].x * st) < 1; if (!weg) tanne(q, x, 0.12 + z() * 0.1, 2.5 + z() * 2.4, F, 0.75); }
      // Hochsitz: vier Beine, Leiter, Dach. Die Brüstung davor kommt als Sims.
      const x = P.hoch[0].x * st, y = P.hoch[0].y; q.strokeStyle = "#5b3f3f"; q.lineWidth = 0.1; q.beginPath(); q.moveTo(x - 0.55, y - 1.7); q.lineTo(x - 0.75, 0.25); q.moveTo(x + 0.55, y - 1.7); q.lineTo(x + 0.75, 0.25); q.stroke(); q.lineWidth = 0.05; for (let i = 0; i < 5; i += 1) { q.beginPath(); q.moveTo(x - 0.16, y + 0.1 + i * 0.25); q.lineTo(x + 0.16, y + 0.1 + i * 0.25); q.stroke(); }
      q.fillStyle = "#3a2a3c"; q.fillRect(x - 0.58, y - 1.6, 1.16, 1.1); haube(q, x - 0.85, x + 0.85, y - 1.6, 0.26, z, F.wand[0], F.wand[1]);
    },
    // Gasse: schmale hohe Häuser, Fenster voller Licht, Lichterketten
    (q, F, z, B, st) => {
      berge(q, z, 0, 3.4, 4, F, B); let i = 0; const W = ["#8d6a86", "#6c6f9c", "#a6767b", "#7a7f9f", "#9c7f74"]; for (let x = -Math.ceil(B / 1.75) * 1.75; x < B + 1; x += 1.75) { const mitte = Math.abs(Math.abs(x) - 1.5 * st) < 1.3; haus(q, x, 0.16, 1.8, mitte ? 3.2 : 2.6 + z() * 1.2, { wand: W[i % 5], n: 2, reihen: 3, fh: 0.48, laden: ["#3f4a7a", "#6b3f5d", "#3d6670"][i % 3], dach: 0.9, kante: "#33264a", kamin: z() < 0.5, tuer: z() < 0.6 ? -0.4 : 0 }, F, z); i += 1; }
      for (let x = -Math.ceil(B / 3.4) * 3.4; x < B; x += 3.4) lampion(q, x, -2.5, x + 3.4, -2.5, F, ["#ffe08a", "#ffd07a", "#fff1c0"]);
    },
    // Talstation: Piste mit Bügellift, Restaurant mit Terrasse
    (q, F, z, B, st) => {
      berge(q, z, 0.1, 6, 4.4, F, B); q.fillStyle = F.fern; q.beginPath(); q.moveTo(-B, 0.2); q.lineTo(-B, -1.4); q.quadraticCurveTo(-B * 0.3, -3.6, B * 0.25, -3.9); q.quadraticCurveTo(B * 0.7, -3, B, -1.6); q.lineTo(B, 0.2); q.closePath(); q.fill();
      q.strokeStyle = `rgba(${F.schatten},.16)`; q.lineWidth = 0.05; for (let i = 0; i < 9; i += 1) { q.beginPath(); q.moveTo(1 + i * 0.25, -3.75 + i * 0.05); q.bezierCurveTo(3 + i * 0.2, -2.8, -1 + i * 0.5, -2, 1 + i * 0.9, 0.1); q.stroke(); }
      for (let i = 0; i < 2 * B; i += 1) { const x = -B + i + z() * 0.6; if (Math.abs(x) > 3.3 * st || z() < 0.16) tanne(q, x, 0.1 - z() * 0.2, 1.3 + z() * 1.5, F, 0.85); }
      const w = 2.2 * st + 1; haus(q, 0, 0.16, 2 * w, 2.75, { wand: "#d9b48a", holz: "#a06a45", holzBis: 0.5, fenster: 0, dach: 1.1, kamin: true }, F, z); for (let x = -w + 0.6; x < w - 0.3; x += 0.9) fenster(q, x, -1, 0.5, 0.7, F.schein, z); fenster(q, 0, -2.5, 0.7, 0.7, F.schein, z); q.fillStyle = "#7c5242"; q.fillRect(-w - 0.2, -1.42, 2 * w + 0.4, 0.12);
      for (const v of [-1, 1]) { const x = v * (w + 0.9); q.strokeStyle = "#5d6b8a"; q.lineWidth = 0.13; q.beginPath(); q.moveTo(x, 0.15); q.lineTo(x, -3.3); q.moveTo(x - 0.5, -3.3); q.lineTo(x + 0.5, -3.3); q.stroke(); }
    },
  ];

  // ---------------------------------------------------------------------------
  // Die Deckungen: wohinter sie sich ducken. vorn: was vor ihnen steht (hoch
  // genug für h); hinten: Pfosten und Dächer dahinter. Ursprung unten in der Mitte.
  // ---------------------------------------------------------------------------
  const brett = (q, x, y, w, h, f, strich = 0.07) => { rund(q, x, y, w, h, 0.07); voll(q, f, strich); };
  const schneefuss = (q, w, F, z) => { q.fillStyle = F.wand[1]; for (let i = 0; i < 5; i += 1) { scheibe(q, (i / 4 - 0.5) * w * 0.96, 0, w * 0.16, 0.16 + 0.1 * z()); q.fill(); } q.fillStyle = F.wand[0]; for (let i = 0; i < 5; i += 1) { scheibe(q, (i / 4 - 0.5) * w * 0.96 - 0.05, -0.07, w * 0.13, 0.11 + 0.06 * z()); q.fill(); } };
  function rad(q, x, y, r) { scheibe(q, x, y, r); voll(q, "#3a3750", 0.06); scheibe(q, x, y, r * 0.55); q.fillStyle = "#c8cede"; q.fill(); scheibe(q, x, y, r * 0.16); q.fillStyle = "#6a7090"; q.fill(); }
  const DECKUNG = {
    mauer: { vorn(q, w, h, F, z) { // Schneemauer aus gepressten Klötzen
      const r = 3, bh = h / r; for (let i = r - 1; i >= 0; i -= 1) { const n = 3 + (i % 2), b = w * (1 - 0.05 * i) / n; for (let k = 0; k < n; k += 1) { const x = (k - n / 2) * b, y = -bh * (i + 1); rund(q, x + 0.02, y + (z() - 0.5) * 0.06, b - 0.04, bh + 0.05, 0.16); voll(q, [F.wand[0], F.wand[1]][z() < 0.45 ? 1 : 0], 0.06, F.wand[2]); q.fillStyle = `rgba(${F.schatten},.16)`; rund(q, x + b * 0.12, y + bh * 0.62, b * 0.78, bh * 0.3, 0.1); q.fill(); } }
      haube(q, -w / 2 + 0.05, w / 2 - 0.05, -h + 0.1, 0.2, z, "#ffffff", F.wand[1]); schneefuss(q, w, F, z); } },
    turm: { hinten(q, w, h, F, z) { q.strokeStyle = UMRISS; for (const x of [-w * 0.44, w * 0.44]) brett(q, x - 0.11, -4.9, 0.22, 4.9, "#b9743f"); vieleck(q, [-w * 0.6, -4.7, 0, -6, w * 0.6, -4.7]); voll(q, "#3f8f8a", 0.07); haube(q, -w * 0.62, w * 0.04, -4.78, 0.34, z, F.wand[0], F.wand[1]); q.save(); q.lineCap = "round"; q.lineJoin = "round"; q.strokeStyle = F.wand[0]; q.lineWidth = 0.42; q.beginPath(); q.moveTo(-w * 0.58, -4.82); q.lineTo(0, -6.08); q.lineTo(w * 0.58, -4.82); q.stroke(); q.restore(); },
      vorn(q, w, h, F, z) { const f = ["#e8973f", "#f2c14e", "#e8973f", "#4fa3a0", "#f2c14e", "#e8973f"], b = w * 0.94 / 6; for (let i = 0; i < 6; i += 1) brett(q, -w * 0.47 + i * b, -h + 0.04, b - 0.03, h, f[i]); scheibe(q, 0, -h * 0.5, 0.32); voll(q, "#3a3750", 0.08, "#8a5230"); brett(q, -w * 0.5, -h * 0.94, w, 0.17, "#b9743f"); haube(q, -w * 0.5, w * 0.5, -h + 0.07, 0.2, z, "#fff", F.wand[1]); schneefuss(q, w, F, z); } },
    container: { vorn(q, w, h, F, z) { vieleck(q, [-w * 0.48, -h * 0.9, w * 0.48, -h * 0.9, w * 0.43, -0.05, -w * 0.43, -0.05]); voll(q, "#3f8a63", 0.07); q.fillStyle = "rgba(20,30,70,.2)"; vieleck(q, [w * 0.1, -h * 0.9, w * 0.48, -h * 0.9, w * 0.43, -0.05, w * 0.12, -0.05]); q.fill(); for (const x of [-0.28, 0, 0.28]) { q.fillStyle = "rgba(255,255,255,.16)"; rund(q, x * w - 0.08, -h * 0.76, 0.16, h * 0.56, 0.06); q.fill(); } brett(q, -w * 0.52, -h * 0.98, w * 1.04, 0.24, "#327353"); haube(q, -w * 0.5, w * 0.5, -h + 0.12, 0.3, z, "#fff", F.wand[1]); schneefuss(q, w, F, z); } },
    pingpong: { vorn(q, w, h, F, z) { q.fillStyle = `rgba(${F.schatten},.62)`; q.fillRect(-w * 0.42, -h * 0.8, w * 0.84, h * 0.8); for (const x of [-0.32, 0.32]) { vieleck(q, [x * w - 0.3, -h * 0.8, x * w + 0.3, -h * 0.8, x * w + 0.2, 0, x * w - 0.2, 0]); voll(q, "#9aa3b8", 0.07); } brett(q, -w * 0.5, -h * 0.92, w, 0.26, "#aab3c6"); haube(q, -w * 0.49, w * 0.49, -h * 0.88, 0.24, z, "#fff", F.wand[1]); q.strokeStyle = UMRISS; q.lineWidth = 0.05; rund(q, -0.07, -h - 0.16, 0.14, 0.5, 0.04); voll(q, "#5d6785", 0.05); schneefuss(q, w, F, z); q.fillStyle = F.wand[0]; scheibe(q, 0, 0, w * 0.3, 0.42); q.fill(); } },
    bank: { vorn(q, w, h, F, z) { for (const x of [-0.4, 0.4]) brett(q, x * w - 0.08, -h, 0.16, h, "#4b5578"); for (const y of [0.94, 0.66, 0.38]) brett(q, -w * 0.5, -h * y, w, 0.26, "#c07a42"); haube(q, -w * 0.5, w * 0.5, -h * 0.94, 0.2, z, "#fff", F.wand[1]); q.fillStyle = F.wand[1]; scheibe(q, 0, 0.02, w * 0.56, 0.46); q.fill(); q.fillStyle = F.wand[0]; scheibe(q, -0.08, -0.06, w * 0.5, 0.36); q.fill(); } },
    kuebel: { vorn(q, w, h, F, z) { q.beginPath(); q.moveTo(-w * 0.4, -h * 0.86); q.lineTo(-w * 0.33, -0.1); q.quadraticCurveTo(0, 0.12, w * 0.33, -0.1); q.lineTo(w * 0.4, -h * 0.86); q.closePath(); voll(q, "#6f7c98", 0.07); q.strokeStyle = "rgba(30,34,70,.35)"; q.lineWidth = 0.06; for (let i = -2; i <= 2; i += 1) { q.beginPath(); q.moveTo(i * w * 0.15, -h * 0.8); q.lineTo(i * w * 0.125, -0.1); q.stroke(); } brett(q, -w * 0.46, -h * 0.94, w * 0.92, 0.22, "#5b6784"); q.beginPath(); q.moveTo(-w * 0.44, -h * 0.9); q.quadraticCurveTo(-w * 0.46, -h * 1.2, 0, -h * 1.17); q.quadraticCurveTo(w * 0.46, -h * 1.2, w * 0.44, -h * 0.9); q.closePath(); voll(q, "#fff", 0.05, F.wand[2]); schneefuss(q, w, F, z); } },
    stand: { hinten(q, w, h, F, z) { for (const x of [-w * 0.46, w * 0.46]) brett(q, x - 0.09, -4.9, 0.18, 4.9, "#8a5a41"); const n = 8, b = w * 1.16 / n; for (let i = 0; i < n; i += 1) { q.beginPath(); q.moveTo(-w * 0.5 + i * w / n, -5.5); q.lineTo(-w * 0.5 + (i + 1) * w / n, -5.5); q.lineTo(-w * 0.58 + (i + 1) * b, -4.75); q.arc(-w * 0.58 + (i + 0.5) * b, -4.75, b / 2, 0, Math.PI); q.closePath(); voll(q, i % 2 ? "#fff6ea" : "#d8605f", 0.05); } haube(q, -w * 0.53, w * 0.53, -5.4, 0.36, z, F.wand[0], F.wand[1]); if (F.schein > 0.3) { schein(q, 0, -3.6, 2.6, "255,205,120", 0.5); scheibe(q, 0, -4.3, 0.17); q.fillStyle = "#fff1bd"; q.fill(); } },
      vorn(q, w, h, F, z) { for (let i = 0; i < 5; i += 1) brett(q, -w * 0.5 + i * w / 5, -h * 0.86, w / 5, h * 0.86, i % 2 ? "#a86c45" : "#b97c50"); brett(q, -w * 0.54, -h * 0.98, w * 1.08, 0.2, "#8a5636"); for (const [x, r, f] of [[-0.36, 0.3, "#f1c34f"], [-0.14, 0.26, "#f6d675"], [0.2, 0.2, "#d98a45"], [0.34, 0.2, "#d98a45"]]) { scheibe(q, x * w, -h - r * 0.35, r, r * 0.62); voll(q, f, 0.05); } schneefuss(q, w, F, z); } },
    auto: { vorn(q, w, h, F, z) { q.beginPath(); q.moveTo(-w * 0.5, -0.42); q.lineTo(-w * 0.49, -h * 0.5); q.quadraticCurveTo(-w * 0.4, -h * 0.6, -w * 0.28, -h * 0.62); q.lineTo(-w * 0.19, -h * 0.95); q.lineTo(w * 0.22, -h * 0.95); q.lineTo(w * 0.34, -h * 0.6); q.quadraticCurveTo(w * 0.49, -h * 0.55, w * 0.5, -0.42); q.closePath(); voll(q, "#4fa0b8", 0.08); q.fillStyle = "rgba(20,30,70,.16)"; q.fillRect(-w * 0.49, -0.7, w * 0.98, 0.28); q.fillStyle = F.schein > 0.5 ? "#33406e" : "#31507d"; vieleck(q, [-w * 0.22, -h * 0.6, -w * 0.15, -h * 0.88, w * 0.0, -h * 0.88, w * 0.0, -h * 0.6]); q.fill(); vieleck(q, [w * 0.03, -h * 0.6, w * 0.03, -h * 0.88, w * 0.18, -h * 0.88, w * 0.27, -h * 0.6]); q.fill(); q.fillStyle = "rgba(255,255,255,.35)"; vieleck(q, [-w * 0.19, -h * 0.62, -w * 0.13, -h * 0.86, -w * 0.09, -h * 0.86, -w * 0.15, -h * 0.62]); q.fill(); rad(q, -w * 0.3, -0.32, 0.36); rad(q, w * 0.31, -0.32, 0.36); scheibe(q, -w * 0.47, -h * 0.42, 0.11, 0.14); voll(q, "#fff3c2", 0.05); haube(q, -w * 0.2, w * 0.23, -h * 0.94, 0.28, z, "#fff", F.wand[1]); haube(q, -w * 0.48, -w * 0.26, -h * 0.53, 0.16, z, "#fff", F.wand[1]); haube(q, w * 0.33, w * 0.49, -h * 0.53, 0.14, z, "#fff", F.wand[1]); q.fillStyle = F.wand[0]; for (const x of [-0.44, -0.1, 0.12, 0.45]) { scheibe(q, x * w, 0.02, 0.5, 0.15); q.fill(); } } },
    brunnen: { vorn(q, w, h, F, z) { brett(q, -w * 0.42 - 0.17, -h * 2.05, 0.34, h * 2.05, "#a9afc4", 0.08); scheibe(q, -w * 0.42, -h * 2.12, 0.27); voll(q, "#8f97b2", 0.07); haube(q, -w * 0.42 - 0.27, -w * 0.42 + 0.27, -h * 2.26, 0.17, z, "#fff", F.wand[1]); q.strokeStyle = UMRISS; q.lineWidth = 0.17; q.beginPath(); q.moveTo(-w * 0.37, -h * 1.45); q.lineTo(-w * 0.2, -h * 1.42); q.stroke(); q.strokeStyle = "#c9a25a"; q.lineWidth = 0.1; q.stroke(); q.strokeStyle = "#dff2ff"; q.lineWidth = 0.08; q.beginPath(); q.moveTo(-w * 0.2, -h * 1.38); q.lineTo(-w * 0.195, -h * 0.95); q.stroke();
      q.beginPath(); q.moveTo(-w * 0.5, -h * 0.9); q.lineTo(w * 0.5, -h * 0.9); q.lineTo(w * 0.44, -0.04); q.lineTo(-w * 0.44, -0.04); q.closePath(); voll(q, "#b9bfd1", 0.08); q.fillStyle = "rgba(30,34,90,.16)"; vieleck(q, [w * 0.14, -h * 0.9, w * 0.5, -h * 0.9, w * 0.44, -0.04, w * 0.16, -0.04]); q.fill(); for (const x of [-0.3, 0, 0.3]) { rund(q, x * w - w * 0.1, -h * 0.66, w * 0.2, h * 0.44, 0.06); q.strokeStyle = "rgba(40,44,90,.28)"; q.lineWidth = 0.05; q.stroke(); } brett(q, -w * 0.53, -h * 1, w * 1.06, 0.24, "#a4abc1"); haube(q, -w * 0.52, w * 0.52, -h * 0.96, 0.18, z, "#fff", F.wand[1]); q.fillStyle = "rgba(225,242,255,.95)"; for (let i = 0; i < 8; i += 1) { const x = (i / 7 - 0.5) * w * 0.96, l = 0.14 + 0.3 * z(); vieleck(q, [x - 0.05, -h * 0.87, x + 0.05, -h * 0.87, x, -h * 0.87 + l]); q.fill(); } schneefuss(q, w, F, z); } },
    tanne: { vorn(q, w, h, F, z) { for (const [x, k] of [[-w * 0.3, 1.16], [w * 0.3, 1.08], [0, 1.42]]) { q.save(); q.translate(x, 0); tanne(q, 0, 0.02, h * k, F, 0.9); q.restore(); } schneefuss(q, w * 1.1, F, z); } },
    beige: { hinten(q, w, h, F, z) { for (const x of [-w * 0.47, w * 0.47]) brett(q, x - 0.08, -h * 1.5, 0.16, h * 1.5, "#6b4638"); }, vorn(q, w, h, F, z) { brett(q, -w * 0.5, -h * 0.94, w, h * 0.94, "#4b3340"); const r = 0.21; for (let j = 0; j < 4; j += 1) for (let x = -w * 0.5 + r + (j % 2) * r; x < w * 0.5 - r * 0.6; x += r * 2) { scheibe(q, x, -r - 0.02 - j * r * 1.84, r * (0.88 + 0.12 * z())); voll(q, ["#d99f63", "#c98a52", "#e5b27a"][Math.floor(z() * 3)], 0.05, "#5a3a33"); scheibe(q, x, -r - 0.02 - j * r * 1.84, r * 0.45); q.strokeStyle = "rgba(110,62,40,.55)"; q.lineWidth = 0.03; q.stroke(); } haube(q, -w * 0.53, w * 0.53, -h * 0.94, 0.3, z, "#fff", F.wand[1]); schneefuss(q, w, F, z); } },
    fels: { vorn(q, w, h, F, z) { vieleck(q, [-w * 0.5, 0, -w * 0.46, -h * 0.5, -w * 0.26, -h * 0.9, w * 0.08, -h, w * 0.36, -h * 0.84, w * 0.5, -h * 0.36, w * 0.48, 0]); voll(q, "#8d8fb0", 0.08); q.fillStyle = "rgba(34,30,84,.28)"; vieleck(q, [w * 0.08, -h, w * 0.36, -h * 0.84, w * 0.5, -h * 0.36, w * 0.48, 0, w * 0.1, 0, w * 0.2, -h * 0.5]); q.fill(); q.fillStyle = "rgba(255,255,255,.18)"; vieleck(q, [-w * 0.4, -h * 0.5, -w * 0.2, -h * 0.8, -w * 0.12, -h * 0.4, -w * 0.3, -h * 0.2]); q.fill(); q.beginPath(); q.moveTo(-w * 0.47, -h * 0.58); q.quadraticCurveTo(-w * 0.3, -h * 1.12, w * 0.08, -h * 1.1); q.quadraticCurveTo(w * 0.4, -h * 1.05, w * 0.47, -h * 0.5); q.quadraticCurveTo(w * 0.34, -h * 0.62, w * 0.24, -h * 0.72); q.quadraticCurveTo(w * 0.1, -h * 0.64, -w * 0.04, -h * 0.8); q.quadraticCurveTo(-w * 0.2, -h * 0.58, -w * 0.3, -h * 0.68); q.closePath(); voll(q, "#fff", 0.05, F.wand[2]); schneefuss(q, w, F, z); } },
    strunk: { vorn(q, w, h, F, z) { q.beginPath(); q.moveTo(-w * 0.38, -h * 0.88); q.quadraticCurveTo(-w * 0.36, -h * 0.3, -w * 0.52, 0); q.lineTo(w * 0.52, 0); q.quadraticCurveTo(w * 0.36, -h * 0.3, w * 0.38, -h * 0.88); q.closePath(); voll(q, "#7d5449", 0.08); q.strokeStyle = "rgba(40,20,40,.35)"; q.lineWidth = 0.05; for (const x of [-0.24, -0.08, 0.1, 0.25]) { q.beginPath(); q.moveTo(x * w, -h * 0.8); q.quadraticCurveTo(x * w * 1.05, -h * 0.4, x * w * 1.3, -0.1); q.stroke(); } scheibe(q, 0, -h * 0.88, w * 0.38, 0.2); voll(q, "#e0ae78", 0.07); haube(q, -w * 0.38, w * 0.38, -h * 0.9, 0.24, z, "#fff", F.wand[1]); schneefuss(q, w * 1.06, F, z); } },
    fass: { vorn(q, w, h, F, z) { for (const [x, k] of [[-w * 0.26, 0.96], [w * 0.26, 1]]) { const b = w * 0.25, t = h * k; q.beginPath(); q.moveTo(x - b * 0.86, -t); q.quadraticCurveTo(x - b * 1.16, -t / 2, x - b * 0.86, 0); q.lineTo(x + b * 0.86, 0); q.quadraticCurveTo(x + b * 1.16, -t / 2, x + b * 0.86, -t); q.closePath(); voll(q, "#a86c45", 0.07); q.strokeStyle = "rgba(50,26,40,.4)"; q.lineWidth = 0.04; for (const k2 of [-0.45, 0, 0.45]) { q.beginPath(); q.moveTo(x + k2 * b, -t); q.quadraticCurveTo(x + k2 * b * 1.3, -t / 2, x + k2 * b, 0); q.stroke(); } q.strokeStyle = "#5b6080"; q.lineWidth = 0.13; for (const y of [0.22, 0.78]) { q.beginPath(); q.moveTo(x - b * 1.02, -t * y); q.quadraticCurveTo(x, -t * y + 0.1, x + b * 1.02, -t * y); q.stroke(); } haube(q, x - b * 0.84, x + b * 0.84, -t + 0.05, 0.2, z, "#fff", F.wand[1]); } schneefuss(q, w, F, z); } },
    karren: { vorn(q, w, h, F, z) { for (let i = 0; i < 4; i += 1) brett(q, -w * 0.46, -h * 0.94 + i * 0.27, w * 0.92, 0.26, i % 2 ? "#a86c45" : "#b97c50"); for (const x of [-0.24, 0.27]) { q.strokeStyle = UMRISS; scheibe(q, x * w, -0.42, 0.44); q.lineWidth = 0.17; q.stroke(); q.strokeStyle = "#8a5636"; q.lineWidth = 0.1; q.stroke(); for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 4 + 0.3; q.beginPath(); q.moveTo(x * w - Math.cos(a) * 0.42, -0.42 - Math.sin(a) * 0.42); q.lineTo(x * w + Math.cos(a) * 0.42, -0.42 + Math.sin(a) * 0.42); q.lineWidth = 0.06; q.stroke(); } } for (const [x, r, f] of [[-0.3, 0.3, "#e8973f"], [-0.06, 0.36, "#e0853a"], [0.2, 0.3, "#edab55"]]) { scheibe(q, x * w, -h * 0.98, r, r * 0.72); voll(q, f, 0.06); } haube(q, -w * 0.38, w * 0.3, -h * 1.1, 0.16, z, "#fff", F.wand[1]); schneefuss(q, w, F, z); } },
    laterne: { hinten(q, w, h, F) { const x = -w * 0.3; brett(q, x - 0.07, -5.2, 0.14, 5.2, "#3b3f66"); if (F.schein > 0.2) schein(q, x, -5.5, 3.4, "255,210,120", 0.6); vieleck(q, [x - 0.22, -5.15, x + 0.22, -5.15, x + 0.33, -5.85, x - 0.33, -5.85]); voll(q, F.schein > 0.2 ? "#ffe9a4" : "#dfe8f4", 0.07); vieleck(q, [x - 0.42, -5.85, x, -6.25, x + 0.42, -5.85]); voll(q, "#3b3f66", 0.06); q.fillStyle = "#fff"; scheibe(q, x, -6.15, 0.27, 0.13); q.fill(); },
      vorn(q, w, h, F, z) { q.beginPath(); q.moveTo(-w * 0.56, 0.06); q.quadraticCurveTo(-w * 0.44, -h * 0.9, -w * 0.1, -h); q.quadraticCurveTo(w * 0.4, -h * 1.02, w * 0.56, 0.06); q.closePath(); voll(q, F.wand[1], 0.06, F.wand[2]); q.fillStyle = F.wand[0]; q.beginPath(); q.moveTo(-w * 0.5, 0); q.quadraticCurveTo(-w * 0.4, -h * 0.82, -w * 0.1, -h * 0.95); q.quadraticCurveTo(w * 0.24, -h * 0.94, w * 0.34, -h * 0.5); q.quadraticCurveTo(w * 0.1, -h * 0.56, w * 0.02, -h * 0.2); q.quadraticCurveTo(-w * 0.2, -h * 0.34, -w * 0.5, 0); q.fill(); brett(q, w * 0.26, -h * 1.34, 0.12, h * 1.1, "#b9743f"); rund(q, w * 0.26 - 0.26, -h * 0.5, 0.64, 0.62, 0.07); voll(q, "#4b74b8", 0.06); } },
    ski: { vorn(q, w, h, F, z) { const f = ["#e8973f", "#4fa3a0", "#f2c14e", "#7c6bc4", "#4b8fd0", "#e07aa0"]; let i = 0; for (let x = -w * 0.44; x <= w * 0.45; x += 0.25) { const t = h * (1.05 + 0.16 * z()); q.beginPath(); q.moveTo(x - 0.1, 0); q.lineTo(x - 0.1, -t); q.quadraticCurveTo(x, -t - 0.3, x + 0.1, -t); q.lineTo(x + 0.1, 0); q.closePath(); voll(q, f[Math.floor(i / 2) % 6], 0.05); q.fillStyle = "rgba(255,255,255,.55)"; q.fillRect(x - 0.1, -t * 0.7, 0.2, 0.14); i += 1; } brett(q, -w * 0.52, -h * 0.62, w * 1.04, 0.2, "#8a5636"); schneefuss(q, w * 1.05, F, z); q.fillStyle = F.wand[0]; scheibe(q, 0, 0, w * 0.52, 0.34); q.fill(); } },
    kasse: { hinten(q, w, h, F, z) { for (const x of [-w * 0.46, w * 0.46]) brett(q, x - 0.1, -4.7, 0.2, 4.7, "#8a5a41"); q.fillStyle = F.schein > 0.3 ? "#c98a52" : "#5f7397"; q.fillRect(-w * 0.44, -4.6, w * 0.88, 3); brett(q, -w * 0.3, -5.3, w * 0.6, 0.6, "#f2c14e"); q.fillStyle = UMRISS; for (let i = 0; i < 5; i += 1) q.fillRect(-w * 0.22 + i * w * 0.095, -5.12, w * 0.06, 0.24); haube(q, -w * 0.58, w * 0.58, -4.6, 0.34, z, F.wand[0], F.wand[1]); },
      vorn(q, w, h, F, z) { for (let i = 0; i < 5; i += 1) brett(q, -w * 0.5 + i * w / 5, -h * 0.9, w / 5, h * 0.9, i % 2 ? "#c48a56" : "#b97c50"); brett(q, -w * 0.55, -h, w * 1.1, 0.2, "#8a5636"); scheibe(q, 0, -h * 0.46, 0.34); voll(q, "#4b8fd0", 0.06); q.strokeStyle = "#fff"; q.lineWidth = 0.07; for (let i = 0; i < 3; i += 1) { const a = i * Math.PI / 3; q.beginPath(); q.moveTo(-Math.cos(a) * 0.22, -h * 0.46 - Math.sin(a) * 0.22); q.lineTo(Math.cos(a) * 0.22, -h * 0.46 + Math.sin(a) * 0.22); q.stroke(); } schneefuss(q, w, F, z); } },
    bully: { vorn(q, w, h, F, z) { rund(q, -w * 0.46, -0.62, w * 0.9, 0.6, 0.3); voll(q, "#3a3750", 0.08); for (let i = 0; i < 5; i += 1) { scheibe(q, -w * 0.36 + i * w * 0.17, -0.32, 0.2); voll(q, "#8d93ae", 0.05); } q.beginPath(); q.moveTo(-w * 0.44, -0.6); q.lineTo(-w * 0.44, -h * 0.66); q.lineTo(-w * 0.12, -h * 0.7); q.lineTo(-w * 0.04, -h); q.lineTo(w * 0.3, -h); q.lineTo(w * 0.42, -0.6); q.closePath(); voll(q, "#f0a23a", 0.08); q.fillStyle = "#31507d"; vieleck(q, [w * 0.0, -h * 0.66, w * 0.03, -h * 0.92, w * 0.26, -h * 0.92, w * 0.33, -h * 0.62]); q.fill(); vieleck(q, [-w * 0.5, -0.02, -w * 0.6, -0.5, -w * 0.56, -h * 0.66, -w * 0.48, -h * 0.66, -w * 0.46, -0.02]); voll(q, "#8d93ae", 0.07); haube(q, -w * 0.05, w * 0.31, -h * 0.98, 0.2, z, "#fff", F.wand[1]); haube(q, -w * 0.43, -w * 0.13, -h * 0.66, 0.16, z, "#fff", F.wand[1]); q.fillStyle = F.wand[0]; for (const x of [-0.5, -0.15, 0.2, 0.45]) { scheibe(q, x * w, 0.05, 0.5, 0.15); q.fill(); } } },
    stroh: { vorn(q, w, h, F, z) { for (const [x, y, b] of [[-0.5, 0, 0.5], [0, 0, 0.5], [-0.28, 1, 0.56]]) { brett(q, x * w, -h * 0.5 * (y + 1), b * w, h * 0.5, "#eec566"); q.strokeStyle = "rgba(140,88,40,.5)"; q.lineWidth = 0.035; for (let i = 0; i < 9; i += 1) { const a = x * w + 0.1 + z() * (b * w - 0.3), c = -h * 0.5 * (y + 1) + 0.1 + z() * (h * 0.5 - 0.2); q.beginPath(); q.moveTo(a, c); q.lineTo(a + 0.18, c + (z() - 0.5) * 0.1); q.stroke(); } q.strokeStyle = "#d9605f"; q.lineWidth = 0.06; for (const k of [0.25, 0.75]) { q.beginPath(); q.moveTo((x + b * k) * w, -h * 0.5 * (y + 1)); q.lineTo((x + b * k) * w, -h * 0.5 * y); q.stroke(); } } rund(q, -w * 0.5, -h * 0.98, w * 0.24, h * 0.5, 0.1); voll(q, "#eec566", 0.07); rund(q, w * 0.26, -h * 0.98, w * 0.24, h * 0.5, 0.1); voll(q, "#eec566", 0.07); haube(q, -w * 0.5, w * 0.5, -h * 0.95, 0.24, z, "#fff", F.wand[1]); schneefuss(q, w, F, z); } },
  };

  // ---------------------------------------------------------------------------
  // Die Leute. Masse im Mass ganz vorn, Füsse im Ursprung, Blick zu uns.
  // ---------------------------------------------------------------------------
  const HAUT = ["#f7cfae", "#f1bd95", "#d99c6e", "#a86f4a", "#fbd9bf"], HAAR = ["#5b3a2e", "#d9a441", "#2e2a3c", "#a8532f", "#e9d08a"];
  const JACKEN = [["#f08a3c", "#c9622a"], ["#2f9e97", "#1f7278"], ["#8a63c9", "#62449c"], ["#f2c033", "#cf9322"], ["#4c86d8", "#3160ab"], ["#5faa4e", "#3f7f3b"], ["#e878a6", "#bf5484"], ["#3d6e8f", "#294e6c"]];
  const HOSEN = ["#3b4674", "#54416f", "#2f5866", "#4a4a5e"];
  const MASS = { klein: { kopf: -2.36, r: 0.68, schulter: -1.6, breit: 0.46, huefte: -0.72, b: 0.6, bein: 0.23, arm: 0.3 }, gross: { kopf: -3.12, r: 0.62, schulter: -2.36, breit: 0.55, huefte: -1.15, b: 0.62, bein: 0.25, arm: 0.3 }, riese: { kopf: -3.6, r: 0.7, schulter: -2.86, breit: 0.95, huefte: -1.2, b: 1.1, bein: 0.36, arm: 0.44 } };
  const AUS = new Map();
  // Wie einer aussieht, folgt aus seiner Art und seiner Zahl.
  function aussehen(q) {
    const nr = q.gut + q.art * 65536 + (q.y !== null ? 1e6 : 0); let A = AUS.get(nr); if (A) return A; const n = (k, a) => Math.floor(q.gut / k) % a;
    A = { m: "klein", jacke: JACKEN[n(1, 8)], hose: HOSEN[n(8, 4)], haut: HAUT[n(32, 5)], haar: HAAR[n(160, 5)], muetze: ["bommel", "ohren", "zipfel", "band"][n(800, 4)], mfarbe: JACKEN[(n(1, 8) + 2 + n(3200, 3)) % 8], schal: JACKEN[(n(1, 8) + 4) % 8][0], brille: n(9600, 5) === 0, zopf: n(48000, 2) === 0, spott: n(100, 3) };
    if (q.art === 1) { A.m = "gross"; A.muetze = "band"; A.zopf = true; A.streif = true; }
    if (q.art === 2) { A.m = "riese"; A.muetze = "ohren"; A.bart = true; A.mfarbe = ["#a8775a", "#7c5242"]; A.jacke = ["#3f7f8f", "#2a5a6b"]; A.karo = true; }
    if (q.art === 3) { A.m = "gross"; A.muetze = "pfanne"; A.jacke = JACKEN[[0, 2, 5][n(1, 3)]]; }
    if (q.art === 4) { A.muetze = "zipfel"; A.streif = true; }
    if (q.art === 7) { A.m = "gross"; A.muetze = "helm"; A.streif = true; }
    if (q.y !== null) { A.m = "gross"; A.muetze = "dutt"; A.haar = "#b9b6c9"; A.brille = true; A.jacke = [["#9a6bb8", "#70488e"], ["#4f8f86", "#336963"]][n(1, 2)]; A.schal = "#f4efe6"; A.oma = true; }
    if (AUS.size > 400) AUS.clear(); AUS.set(nr, A); return A;
  }
  // Ein Arm oder Bein: gebogene Röhre mit Umriss
  function glied(q, x0, y0, x1, y1, knick, dick, farbe) { const mx = (x0 + x1) / 2 - (y1 - y0) * knick, my = (y0 + y1) / 2 + (x1 - x0) * knick; q.lineCap = "round"; q.beginPath(); q.moveTo(x0, y0); q.quadraticCurveTo(mx, my, x1, y1); q.strokeStyle = UMRISS; q.lineWidth = dick + 0.12; q.stroke(); q.strokeStyle = farbe; q.lineWidth = dick; q.stroke(); }
  function ball(q, x, y, r, rand = 0.06) { scheibe(q, x, y, r); q.fillStyle = "#b4c8ea"; q.fill(); q.lineWidth = rand; q.strokeStyle = "#4b6299"; q.stroke(); scheibe(q, x - r * 0.1, y - r * 0.12, r * 0.84); q.fillStyle = "#ffffff"; q.fill(); scheibe(q, x + r * 0.28, y + r * 0.3, r * 0.3, r * 0.2, 0.6); q.fillStyle = "rgba(150,175,220,.4)"; q.fill(); }
  function muetzeMalen(q, art, r, f, haar, wind = 0) {
    const [a, b] = f;
    if (art === "bommel" || art === "deine") {
      q.beginPath(); q.moveTo(-r * 1.02, -r * 0.25); q.bezierCurveTo(-r * 1.08, -r * 1.5, r * 1.08, -r * 1.5, r * 1.02, -r * 0.25); q.closePath(); voll(q, a); q.strokeStyle = b; q.lineWidth = 0.05; for (const x of [-0.45, 0, 0.45]) { q.beginPath(); q.moveTo(x * r * 1.5, -r * 0.4); q.quadraticCurveTo(x * r * 1.3, -r, x * r * 0.5, -r * 1.18); q.stroke(); }
      rund(q, -r * 1.1, -r * 0.55, r * 2.2, r * 0.42, r * 0.2); voll(q, art === "deine" ? "#fff" : b); scheibe(q, wind * 0.1, -r * 1.32, r * 0.34); voll(q, "#fff", 0.06); q.fillStyle = "rgba(150,172,216,.6)"; scheibe(q, wind * 0.1 + r * 0.1, -r * 1.22, r * 0.17, r * 0.12); q.fill();
    } else if (art === "ohren") {
      for (const v of [-1, 1]) { q.beginPath(); q.moveTo(v * r * 0.78, -r * 0.3); q.quadraticCurveTo(v * r * 1.35, r * 0.1, v * r * 1.02, r * 0.68); q.quadraticCurveTo(v * r * 0.72, r * 0.55, v * r * 0.72, -r * 0.1); q.closePath(); voll(q, b); } q.beginPath(); q.moveTo(-r * 1, -r * 0.3); q.bezierCurveTo(-r * 1.1, -r * 1.42, r * 1.1, -r * 1.42, r * 1, -r * 0.3); q.closePath(); voll(q, a); rund(q, -r * 1.08, -r * 0.72, r * 2.16, r * 0.55, r * 0.26); voll(q, "#f3e3cf");
    } else if (art === "zipfel") {
      q.beginPath(); q.moveTo(-r * 1.02, -r * 0.28); q.bezierCurveTo(-r * 1.02, -r * 1.5, r * 0.2, -r * 1.75, r * (1.1 + wind * 0.2), -r * 1.3); q.quadraticCurveTo(r * 1.5, -r * 1.15, r * (1.62 + wind * 0.3), -r * 0.7); q.quadraticCurveTo(r * 1.1, -r * 0.95, r * 1.02, -r * 0.28); q.closePath(); voll(q, a); q.strokeStyle = b; q.lineWidth = 0.14; q.beginPath(); q.moveTo(-r * 0.8, -r * 0.8); q.quadraticCurveTo(0, -r * 1.1, r * 0.95, -r * 0.72); q.moveTo(-r * 0.4, -r * 1.2); q.quadraticCurveTo(r * 0.2, -r * 1.42, r * 1, -r * 1.05); q.stroke(); rund(q, -r * 1.1, -r * 0.52, r * 2.2, r * 0.38, r * 0.18); voll(q, b); scheibe(q, r * (1.66 + wind * 0.3), -r * 0.58, r * 0.2); voll(q, "#fff", 0.05);
    } else if (art === "nurband") { q.beginPath(); q.ellipse(0, -r * 0.5, r * 1.02, r * 0.5, 0, 0, TAU); q.lineWidth = 0.4; q.strokeStyle = UMRISS; q.stroke(); q.lineWidth = 0.28; q.strokeStyle = a; q.stroke();
    } else if (art === "band") {
      q.beginPath(); q.moveTo(-r * 1.04, -r * 0.1); q.bezierCurveTo(-r * 1.15, -r * 1.35, r * 1.15, -r * 1.35, r * 1.04, -r * 0.1); q.quadraticCurveTo(r * 0.3, -r * 0.62, -r * 1.04, -r * 0.1); q.closePath(); voll(q, haar); q.beginPath(); q.moveTo(-r * 1.05, -r * 0.2); q.quadraticCurveTo(0, -r * 0.82, r * 1.05, -r * 0.2); q.lineTo(r * 1, -r * 0.55); q.quadraticCurveTo(0, -r * 1.16, -r * 1, -r * 0.55); q.closePath(); voll(q, a);
    } else if (art === "pfanne") {
      q.strokeStyle = UMRISS; q.lineCap = "round"; q.lineWidth = 0.24; q.beginPath(); q.moveTo(r * 0.9, -r * 0.75); q.lineTo(r * 1.9, -r * 0.95); q.stroke(); q.strokeStyle = "#3f4260"; q.lineWidth = 0.14; q.stroke(); q.beginPath(); q.moveTo(-r * 1.08, -r * 0.28); q.lineTo(-r * 0.98, -r * 1.2); q.quadraticCurveTo(0, -r * 1.36, r * 0.98, -r * 1.2); q.lineTo(r * 1.08, -r * 0.28); q.quadraticCurveTo(0, -r * 0.1, -r * 1.08, -r * 0.28); q.closePath(); voll(q, "#c9576b"); q.fillStyle = "rgba(255,255,255,.35)"; rund(q, -r * 0.8, -r * 1.1, r * 0.2, r * 0.7, 0.05); q.fill(); rund(q, -r * 1.14, -r * 0.42, r * 2.28, r * 0.22, r * 0.1); voll(q, "#a8425a", 0.05);
    } else if (art === "helm") {
      q.beginPath(); q.moveTo(-r * 1.1, r * 0.1); q.bezierCurveTo(-r * 1.3, -r * 1.55, r * 1.3, -r * 1.55, r * 1.1, r * 0.1); q.lineTo(r * 0.92, r * 0.1); q.quadraticCurveTo(0, -r * 0.7, -r * 0.92, r * 0.1); q.closePath(); voll(q, a); rund(q, -r * 0.86, -r * 0.36, r * 1.72, r * 0.62, r * 0.26); voll(q, "#2f3357"); q.fillStyle = "#ffb45c"; rund(q, -r * 0.74, -r * 0.26, r * 1.48, r * 0.4, r * 0.18); q.fill(); q.fillStyle = "rgba(255,255,255,.55)"; rund(q, -r * 0.6, -r * 0.2, r * 0.4, r * 0.12, 0.05); q.fill();
    } else if (art === "dutt") {
      scheibe(q, 0, -r * 1.28, r * 0.42, r * 0.36); voll(q, haar); q.beginPath(); q.moveTo(-r * 1.04, r * 0.05); q.bezierCurveTo(-r * 1.25, -r * 1.4, r * 1.25, -r * 1.4, r * 1.04, r * 0.05); q.quadraticCurveTo(r * 0.72, -r * 0.62, 0, -r * 0.6); q.quadraticCurveTo(-r * 0.72, -r * 0.62, -r * 1.04, r * 0.05); q.closePath(); voll(q, haar);
    }
  }
  // Das Gesicht: blick [x, y] −1 bis 1, augen offen | zu | ziel | weit, mund …
  function gesicht(q, r, A, P) {
    const bx = P.blick[0] * r * 0.1, by = P.blick[1] * r * 0.1, zu = P.augen === "zu", x = r * 0.36, y = r * 0.02;
    q.fillStyle = "rgba(238,96,92,.38)"; for (const v of [-1, 1]) { scheibe(q, v * r * 0.6 + bx, r * 0.36, r * 0.2, r * 0.14); q.fill(); }
    for (const v of [-1, 1]) {
      const X = v * x + bx * 0.6; if (zu || (P.augen === "ziel" && v < 0)) { q.strokeStyle = UMRISS; q.lineWidth = r * 0.11; q.lineCap = "round"; q.beginPath(); q.moveTo(X - r * 0.17, y - r * 0.02); q.quadraticCurveTo(X, y + r * 0.13 * (zu ? -1 : 1), X + r * 0.17, y - r * 0.02); q.stroke(); continue; }
      const h = P.augen === "weit" ? 0.33 : 0.27; scheibe(q, X, y, r * 0.2, r * h); q.fillStyle = "#fff"; q.fill(); q.lineWidth = r * 0.05; q.strokeStyle = UMRISS; q.stroke(); scheibe(q, X + P.blick[0] * r * 0.08, y + P.blick[1] * r * 0.11, r * (P.augen === "weit" ? 0.09 : 0.13)); q.fillStyle = "#22223f"; q.fill(); q.fillStyle = "#fff"; scheibe(q, X + P.blick[0] * r * 0.08 - r * 0.04, y + P.blick[1] * r * 0.11 - r * 0.05, r * 0.035); q.fill();
    }
    q.strokeStyle = A.oma ? "#b9b4c4" : A.haar; q.lineWidth = r * 0.1; q.lineCap = "round"; const br = P.braue || 0; for (const v of [-1, 1]) { q.beginPath(); q.moveTo(v * r * 0.18 + bx, -r * 0.34 + br * r * 0.12); q.lineTo(v * r * 0.56 + bx, -r * 0.4 - br * r * 0.1); q.stroke(); }
    if (A.brille) { q.strokeStyle = UMRISS; q.lineWidth = r * 0.07; for (const v of [-1, 1]) { scheibe(q, v * x + bx * 0.6, y, r * 0.28); q.stroke(); } q.beginPath(); q.moveTo(-r * 0.08 + bx, y); q.lineTo(r * 0.08 + bx, y); q.stroke(); }
    scheibe(q, bx * 1.3, r * 0.26 + by, r * 0.13, r * 0.1); q.fillStyle = "rgba(222,92,80,.75)"; q.fill();
    if (A.bart) { q.beginPath(); q.moveTo(-r * 0.92, r * 0.1); q.quadraticCurveTo(-r * 0.9, r * 1.25, 0, r * 1.35); q.quadraticCurveTo(r * 0.9, r * 1.25, r * 0.92, r * 0.1); q.quadraticCurveTo(r * 0.5, r * 0.42, 0, r * 0.38); q.quadraticCurveTo(-r * 0.5, r * 0.42, -r * 0.92, r * 0.1); q.closePath(); voll(q, A.haar, 0.05); }
    const my = r * (A.bart ? 0.64 : 0.56) + by * 0.5, mx = bx; q.strokeStyle = UMRISS; q.lineWidth = r * 0.07;
    if (P.mund === "lach" || P.mund === "zunge") { q.beginPath(); q.moveTo(mx - r * 0.36, my - r * 0.1); q.quadraticCurveTo(mx, my + r * 0.02, mx + r * 0.36, my - r * 0.1); q.quadraticCurveTo(mx + r * 0.3, my + r * 0.36, mx, my + r * 0.36); q.quadraticCurveTo(mx - r * 0.3, my + r * 0.36, mx - r * 0.36, my - r * 0.1); q.closePath(); q.fillStyle = "#7a2740"; q.fill(); q.stroke(); q.fillStyle = "#f2708a"; if (P.mund === "zunge") { rund(q, mx - r * 0.15, my + r * 0.08, r * 0.3, r * 0.46, r * 0.14); q.fill(); q.stroke(); } else { scheibe(q, mx, my + r * 0.26, r * 0.18, r * 0.1); q.fill(); q.fillStyle = "#fff"; rund(q, mx - r * 0.24, my - r * 0.05, r * 0.48, r * 0.1, r * 0.04); q.fill(); } } else if (P.mund === "o") { scheibe(q, mx, my + r * 0.06, r * 0.15, r * 0.2); q.fillStyle = "#7a2740"; q.fill(); q.stroke(); } else if (P.mund === "pfeif") { scheibe(q, mx + r * 0.16, my + r * 0.02, r * 0.09); q.fillStyle = "#7a2740"; q.fill(); q.stroke(); } else if (P.mund === "zaehne") { rund(q, mx - r * 0.34, my - r * 0.1, r * 0.68, r * 0.28, r * 0.1); q.fillStyle = "#fff"; q.fill(); q.stroke(); q.beginPath(); q.moveTo(mx - r * 0.34, my + r * 0.04); q.lineTo(mx + r * 0.34, my + r * 0.04); q.moveTo(mx, my - r * 0.1); q.lineTo(mx, my + r * 0.18); q.stroke(); } else if (P.mund === "zungenspitze") { q.beginPath(); q.moveTo(mx - r * 0.26, my); q.quadraticCurveTo(mx, my + r * 0.16, mx + r * 0.28, my - r * 0.04); q.stroke(); scheibe(q, mx + r * 0.2, my + r * 0.07, r * 0.1, r * 0.12); q.fillStyle = "#f2708a"; q.fill(); q.stroke(); } else { q.beginPath(); q.moveTo(mx - r * 0.28, my - r * 0.02); q.quadraticCurveTo(mx, my + r * 0.24, mx + r * 0.3, my - r * 0.06); q.stroke(); }
  }
  // Wie sie dasteht: haende [x, y] links und rechts (von uns aus), fuesse, neig, kopf (Neigung), Gesicht, was in der Hand ist
  const HALTUNG = () => ({ l: [-0.8, -1], r: [0.8, -1], fl: [-0.3, 0], fr: [0.3, 0], neig: 0, hub: 0, kopf: 0, blick: [0, 0.3], augen: "offen", mund: "grins", braue: 0, ball: 0, ballL: 0, riesig: 0, knick: 0.18, deckel: false, schneeKopf: 0, wind: 0 });
  function mensch(q, A, P, deine = false) {
    const M = MASS[A.m], hx = 0, hy = M.huefte + P.hub; q.save(); q.lineJoin = "round";
    for (const [v, f] of [[-1, P.fl], [1, P.fr]]) { glied(q, v * M.b * 0.42, hy - 0.05, f[0] * (M.b / 0.6), f[1] - 0.14, 0.04 * v, M.bein * 1.5, A.hose); const X = f[0] * (M.b / 0.6); rund(q, X - 0.19 * (M.bein / 0.23) + v * 0.05, f[1] - 0.26, 0.4 * (M.bein / 0.23), 0.28, 0.12); voll(q, "#3b3048"); }
    q.translate(hx, hy); q.rotate(P.neig); q.translate(-hx, -hy);
    const sy = M.schulter + P.hub, ky = M.kopf + P.hub, [a, b] = A.jacke;
    if (P.riesig) { ball(q, 0, sy - 2.35 * P.riesig + 0.4, 1.3 * P.riesig, 0.08); }
    // hinterer Zopf
    if (A.zopf && A.muetze !== "dutt") { q.beginPath(); q.moveTo(M.r * 0.6, ky); q.quadraticCurveTo(M.r * 1.9 + P.wind * 0.3, ky + 0.1, M.r * 1.45 + P.wind * 0.4, ky + 0.85); q.quadraticCurveTo(M.r * 1.2, ky + 0.5, M.r * 0.5, ky + 0.3); q.closePath(); voll(q, A.haar); }
    // Jacke: bauschig, unten Bund
    const B = M.b, J = () => { q.beginPath(); q.moveTo(-M.breit * 0.72, sy - 0.12); q.quadraticCurveTo(-B * 1.28, sy + 0.25, -B * 1.12, hy + 0.06); q.quadraticCurveTo(0, hy + 0.26, B * 1.12, hy + 0.06); q.quadraticCurveTo(B * 1.28, sy + 0.25, M.breit * 0.72, sy - 0.12); q.closePath(); };
    J(); voll(q, a, 0); q.save(); q.clip(); q.fillStyle = b; q.beginPath(); q.moveTo(B * 0.5, sy - 0.4); q.quadraticCurveTo(B * 0.9, (sy + hy) / 2, B * 0.45, hy + 0.4); q.lineTo(B * 2, hy + 0.4); q.lineTo(B * 2, sy - 0.4); q.closePath(); q.fill();
    if (A.karo) { q.strokeStyle = "rgba(20,24,60,.35)"; q.lineWidth = 0.15; for (let i = -3; i < 4; i += 1) { q.beginPath(); q.moveTo(i * 0.42, sy - 0.3); q.lineTo(i * 0.42, hy + 0.3); q.moveTo(-2, sy + 0.5 + i * 0.42); q.lineTo(2, sy + 0.5 + i * 0.42); q.stroke(); } } else if (A.streif) { q.fillStyle = "rgba(255,255,255,.85)"; q.fillRect(-2, (sy + hy) / 2 - 0.02, 4, 0.2); } else { q.strokeStyle = b; q.lineWidth = 0.05; for (const k of [0.33, 0.66]) { q.beginPath(); q.moveTo(-B * 1.3, lerp(sy, hy, k)); q.quadraticCurveTo(0, lerp(sy, hy, k) + 0.14, B * 1.3, lerp(sy, hy, k)); q.stroke(); } } q.restore();
    J(); q.lineWidth = 0.07; q.strokeStyle = UMRISS; q.stroke(); q.strokeStyle = b; q.lineWidth = 0.06; q.beginPath(); q.moveTo(0, sy); q.lineTo(0, hy + 0.1); q.stroke(); if (A.oma) { q.fillStyle = "#f8f4ec"; rund(q, -B * 0.62, sy + 0.45, B * 1.24, hy - sy - 0.4, 0.12); q.fill(); }
    // Kopf
    q.save(); q.translate(0, ky); q.rotate(P.kopf);
    for (const v of [-1, 1]) { scheibe(q, v * M.r * 0.98, M.r * 0.12, M.r * 0.18, M.r * 0.22); voll(q, A.haut, 0.06); } scheibe(q, 0, 0, M.r, M.r * 1.02); voll(q, A.haut, 0.07); q.fillStyle = "rgba(190,90,90,.14)"; q.beginPath(); q.arc(0, 0, M.r * 0.96, -0.9, 1.3); q.quadraticCurveTo(M.r * 0.66, 0, M.r * 0.58, -M.r * 0.74); q.closePath(); q.fill();
    if (!P.schneeKopf) gesicht(q, M.r, A, P); else { q.fillStyle = "#fff"; for (const [x, y, r] of [[0, 0.1, 0.78], [-0.45, -0.25, 0.42], [0.5, -0.1, 0.4], [-0.3, 0.5, 0.4], [0.36, 0.5, 0.36]]) { scheibe(q, x * M.r, y * M.r, r * M.r); q.fill(); } q.fillStyle = "#22223f"; for (const v of [-1, 1]) { scheibe(q, v * M.r * 0.28, -M.r * 0.04, M.r * 0.09); q.fill(); } }
    if (!P.ohneMuetze) muetzeMalen(q, deine ? "deine" : A.muetze, M.r, deine ? ["#d8343f", "#a8202f"] : A.mfarbe, A.haar, P.wind); else if (A.muetze !== "band" && A.muetze !== "dutt") { q.beginPath(); q.moveTo(-M.r, -M.r * 0.1); q.bezierCurveTo(-M.r * 1.2, -M.r * 1.3, M.r * 1.2, -M.r * 1.3, M.r, -M.r * 0.1); q.quadraticCurveTo(0, -M.r * 0.75, -M.r, -M.r * 0.1); voll(q, A.haar); for (let i = -2; i <= 2; i += 1) { q.beginPath(); q.moveTo(i * 0.14 - 0.06, -M.r * 0.9); q.lineTo(i * 0.22, -M.r * 1.35); q.lineTo(i * 0.14 + 0.09, -M.r * 0.9); q.fill(); } }
    q.restore();
    // Schal
    rund(q, -M.r * 0.72, ky + M.r * 0.82, M.r * 1.44, 0.3, 0.14); voll(q, A.schal); if (!A.oma) { rund(q, M.r * 0.2, ky + M.r * 1.05, 0.25, 0.62, 0.07); voll(q, A.schal); }
    // Arme
    const arm = (v, h, kn) => { glied(q, v * M.breit * 0.95, sy + 0.14, h[0], h[1], kn, M.arm, v > 0 ? b : a); scheibe(q, h[0], h[1], M.arm * 0.62); voll(q, A.schal, 0.06); };
    if (P.ballL) ball(q, P.l[0], P.l[1] - 0.16, P.ballL); arm(-1, P.l, P.knick); if (P.ball) ball(q, P.r[0] + 0.04, P.r[1] - 0.2, P.ball); arm(1, P.r, -P.knick);
    if (P.deckel) { const [x, y] = P.deckel, w = P.zuckt ? Math.sin(P.zuckt * 2) * 0.12 : 0; q.save(); q.translate(x, y); q.rotate(w); scheibe(q, 0, 0, 0.84, 0.88); voll(q, "#aab2c8", 0.08); scheibe(q, -0.05, -0.05, 0.64, 0.68); q.fillStyle = "#c9d0e2"; q.fill(); q.strokeStyle = "rgba(255,255,255,.8)"; q.lineWidth = 0.09; q.beginPath(); q.arc(-0.05, -0.05, 0.52, 3.4, 4.5); q.stroke(); scheibe(q, 0, 0, 0.17); voll(q, "#3f4260", 0.06); q.restore(); }
    q.restore();
  }
  // Der Schneemann, der keiner ist. geht: Füsse schauen heraus, und er hüpft.
  function schneemann(q, t, geht) {
    const h = geht ? Math.abs(Math.sin(t * 9)) * 0.22 : 0, w = geht ? Math.sin(t * 9) * 0.08 : 0; if (geht) for (const v of [-1, 1]) { rund(q, v * 0.36 - 0.2, -0.26 - (Math.sin(t * 9) * v > 0 ? 0.16 : 0), 0.4, 0.28, 0.12); voll(q, "#3b3048"); } q.save(); q.translate(0, -h - (geht ? 0.14 : 0)); q.rotate(w);
    for (const [x, v] of [[-0.62, -1], [0.62, 1]]) { q.strokeStyle = "#5b3f3f"; q.lineWidth = 0.09; q.lineCap = "round"; const y = -1.75, d = geht ? Math.sin(t * 9 + v) * 0.2 : 0; q.beginPath(); q.moveTo(x, y); q.lineTo(x + v * 0.72, y - 0.5 - d); q.moveTo(x + v * 0.48, y - 0.34 - d * 0.7); q.lineTo(x + v * 0.5, y - 0.68 - d); q.stroke(); }
    for (const [y, r] of [[-0.66, 0.84], [-1.7, 0.64], [-2.55, 0.52]]) { scheibe(q, 0, y, r, r * 0.92); voll(q, "#cfdcf2", 0.06, "#6d82b4"); scheibe(q, -r * 0.1, y - r * 0.1, r * 0.85, r * 0.78); q.fillStyle = "#fff"; q.fill(); }
    q.fillStyle = "#33304e"; for (const y of [-1.95, -1.68, -1.42]) { scheibe(q, 0, y, 0.065); q.fill(); } for (const v of [-1, 1]) { scheibe(q, v * 0.17, -2.64, 0.07); q.fill(); } if (geht) { q.fillStyle = "#fff"; for (const v of [-1, 1]) { scheibe(q, v * 0.17 - 0.02, -2.66, 0.025); q.fill(); } }
    q.beginPath(); q.moveTo(-0.06, -2.54); q.lineTo(0.42, -2.42); q.lineTo(-0.02, -2.38); q.closePath(); voll(q, "#f08a3c", 0.04); q.strokeStyle = "#33304e"; q.lineWidth = 0.05; q.beginPath(); q.arc(0, -2.42, 0.24, 0.5, 2.5); q.stroke(); rund(q, -0.5, -2.2, 1, 0.24, 0.1); voll(q, "#4fa3a0", 0.05); rund(q, 0.14, -2.08, 0.24, 0.6, 0.06); voll(q, "#4fa3a0", 0.05); rund(q, -0.6, -3, 1.2, 0.14, 0.06); voll(q, "#3a3750", 0.05); rund(q, -0.38, -3.6, 0.76, 0.66, 0.06); voll(q, "#3a3750", 0.05); q.fillStyle = "#c9576b"; q.fillRect(-0.36, -3.12, 0.72, 0.13); q.restore();
  }
  // Der Schlitten voller Schneebälle, dahinter schiebt ein Kind.
  function schlitten(q, A, t, r) {
    q.save(); q.scale(r, 1); const P = HALTUNG(); P.l = [0.5, -1.25]; P.r = [0.62, -1.15]; const s = Math.sin(t * 13); P.fl = [-0.3 + 0.35 * s, -Math.max(0, s) * 0.3]; P.fr = [0.1 - 0.35 * s, -Math.max(0, -s) * 0.3]; P.neig = 0.32; P.mund = "zungenspitze"; P.blick = [0.8, 0]; P.wind = -1; q.save(); q.translate(-1.15, 0); mensch(q, A, P); q.restore();
    q.strokeStyle = UMRISS; q.lineWidth = 0.17; q.lineCap = "round"; q.beginPath(); q.moveTo(-0.5, -0.08); q.lineTo(1.35, -0.08); q.quadraticCurveTo(1.75, -0.1, 1.7, -0.55); q.stroke(); q.strokeStyle = "#8d93ae"; q.lineWidth = 0.08; q.stroke(); for (const x of [-0.2, 0.9]) { q.fillStyle = "#a86c45"; q.fillRect(x, -0.5, 0.12, 0.42); } rund(q, -0.55, -0.62, 2.1, 0.18, 0.06); voll(q, "#c98a52", 0.06);
    for (const [x, y] of [[-0.3, -0.84], [0.16, -0.84], [0.62, -0.84], [1.08, -0.84], [-0.07, -1.2], [0.39, -1.2], [0.85, -1.2], [0.16, -1.56], [0.62, -1.56], [0.39, -1.92]]) ball(q, x, y, 0.25, 0.05); q.restore();
  }
  function skifahrer(q, A, t, r) { q.save(); q.scale(r, 1); q.rotate(0.05 * Math.sin(t * 5)); for (const y of [0, -0.1]) { q.strokeStyle = UMRISS; q.lineWidth = 0.16; q.lineCap = "round"; q.beginPath(); q.moveTo(-1.3, y); q.lineTo(1.25, y); q.quadraticCurveTo(1.5, y, 1.55, y - 0.25); q.stroke(); q.strokeStyle = y ? "#4fa3a0" : "#f2c14e"; q.lineWidth = 0.08; q.stroke(); } const P = HALTUNG(); P.hub = 0.5; P.fl = [-0.2, 0]; P.fr = [0.35, 0]; P.neig = 0.42; P.l = [0.35, -1.2]; P.r = [0.9, -1.3]; P.mund = "lach"; P.blick = [0.6, 0]; P.augen = "offen"; P.wind = -1.5; q.strokeStyle = "#5d6785"; q.lineWidth = 0.06; q.beginPath(); q.moveTo(0.9, -1.1); q.lineTo(-0.9, -0.75); q.stroke(); mensch(q, A, P); q.restore(); }

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit des Feldes; st: um so viel liegen die Leute
  // quer weiter auseinander (breite Schirme); ox, oy: wo der Nullpunkt liegt;
  // B, T, U: halbe Breite, wie viel über und unter dem Nullpunkt zu sehen ist;
  // wz: so hoch ist die eigene Mauer. oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, st: 1, ox: 0, oy: 0, B: 5, T: 6, U: 10, wz: 3, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "sbs-platz"); feld = shell.el("div", "sbs-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "sbs-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(44, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  // Der Ausschnitt: überall dasselbe Feld, von den Balkonen bis zur eigenen Mauer.
  function planen() {
    const h = view.cssH - view.oben; view.s = Math.min(view.cssW / 10.1, h / 11.7); view.st = Math.min(view.cssW / 10.1 / view.s, 1.7); view.wz = clamp(h / view.s - 9.2, 2.5, 3.7);
    view.ox = view.cssW / 2; view.oy = view.cssH - (K.KAMM + view.wz) * view.s; view.B = view.cssW / 2 / view.s; view.T = view.oy / view.s; view.U = K.KAMM + view.wz;
  }
  const zuBild = (x, y) => [view.ox + x * view.st * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s / view.st, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Was gerade zu sehen ist (bild), was die Böe eben wegwischt (altBild) und was als Nächstes kommt (naechstes):
  // Das wird Stück für Stück gemalt, während man spielt, sonst stockte es beim Wechsel.
  let bild = { W: null, platz: -1, grund: null, mauer: null, F: FARBEN[0][0] }, altBild = null, naechstes = null, frei = null, licht = FARBEN[0][0];
  const deckBilder = new WeakMap(); let masse = 0;
  function stellen(q, x, y, k) { const a = view.dpr * view.s; q.setTransform(a * k, 0, 0, a * k, view.dpr * view.ox + x * a, view.dpr * view.oy + y * a); }
  function vormalen() {
    const S = lauf(); if (!S || !canvas.width) return; masse += 1; altBild = naechstes = frei = null; bild = { W: S.W, platz: S.platz }; for (const _ of maleSchritte(bild)); licht = bild.F;
  }
  // Malt einen Platz in Schritten: nach jedem yield darf ein Bild gezeigt werden.
  function* maleSchritte(b) {
    const P = b.W.plaetze[b.platz % b.W.plaetze.length], F = farbenVon(b.platz), z = kern.wuerfel(b.platz * 77 + 3), { B, T, U, st } = view; b.F = F; b.fest = new Set();
    b.grund = frei && frei.width === canvas.width && frei.height === canvas.height ? frei : leinwand(canvas.width, canvas.height); if (b.grund === frei) frei = null;
    const q = b.grund.getContext("2d"); stellen(q, 0, 0, 1); q.lineJoin = "round"; q.lineCap = "round"; maleHimmel(q, F, z, T, B); yield; maleBoden(q, F, z, B, U); yield; KULISSE[P.art](q, F, z, B, st, P); yield;
    for (const h of P.hoch) { if (P.art !== 2) stube(q, h.x * st, h.y, F); }
    for (let i = 0; i < 6; i += 1) { const v = i % 2 ? -1 : 1; spuren(q, F, v * (1.6 + 2 * z()), 0.02, v * (0.4 + 4 * z()), 0.85, 0.2 + 0.3 * z()); }
    // Am Rand breiter Schirme geht es weiter: Tannen, Schneehaufen, in der Gasse Laternen, Fässer und Stände
    const RAND = [["tanne", 3.4], ["tanne", 3.2], ["tanne", 3.6], ["laterne", 2, "fass", 2.5, "stand", 3.3, "karren", 3], ["tanne", 3, "ski", 2.9, "stroh", 2.9]][P.art]; let nr = 0;
    for (let y = 0.92; y > 0.08; y -= 0.16) { yield; for (const v of [-1, 1]) for (let x = 5.4 * st + 0.6 * z(); x < B + 1; x += (P.art === 3 ? 2.6 : 1.5) + 1.7 * z()) {
      const k = kern.gross(y), yy = kern.fuss(y), w = z(); q.fillStyle = `rgba(${F.schatten},.2)`; scheibe(q, v * x + 0.5 * k, yy + 0.05, 1.5 * k, 0.3 * k); q.fill(); nr += 1;
      if (w < 0.3) { q.fillStyle = F.wand[1]; q.beginPath(); q.ellipse(v * x, yy, 1.4 * k, 1.1 * k, 0, Math.PI, TAU); q.quadraticCurveTo(v * x, yy + 0.34 * k, v * x - 1.4 * k, yy); q.fill(); q.fillStyle = F.wand[0]; q.beginPath(); q.ellipse(v * x - 0.15 * k, yy - 0.1 * k, 1.1 * k, 0.88 * k, 0, Math.PI, TAU); q.quadraticCurveTo(v * x + 0.4 * k, yy - 0.4 * k, v * x - 0.2 * k, yy - 0.2 * k); q.quadraticCurveTo(v * x - 0.8 * k, yy, v * x - 1.25 * k, yy - 0.1 * k); q.fill(); continue; }
      const i = (nr % (RAND.length / 2)) * 2, D = DECKUNG[RAND[i]]; if (RAND[i] === "tanne") { tanne(q, v * x, yy, (4.4 + 2 * z()) * k, F, 0.9); continue; } if (RAND[i] === "laterne" && F.schein > 0.5) schein(q, v * x, yy - 0.4 * k, 4 * k, "255,196,110", 0.35); stellen(q, v * x, yy, k); D.hinten?.(q, RAND[i + 1], 1.6, F, z); D.vorn(q, RAND[i + 1], 1.6, F, z); stellen(q, 0, 0, 1);
    } }
    // Abendschatten und Laternenschein machen die Ränder ruhiger.
    const r = q.createRadialGradient(0, 3, 3, 0, 3, Math.max(B, 9) * 1.25); r.addColorStop(0, `rgba(${F.schatten},0)`); r.addColorStop(1, `rgba(${F.schatten},${F.schein > 0.5 ? 0.34 : 0.16})`); q.fillStyle = r; q.fillRect(-B, -T, 2 * B, T + U);
    for (const d of P.d) { yield; deckBild(d, b.platz); } yield; b.mauer = maleMauerVor(F, z); yield; if (b.platz) b.nebel = maleNebel(F, b.platz % 2 ? 1 : -1, z);
  }
  // Eine Deckung, zwei Bilder: vorn, was die Leute verdeckt; hinten ihr Schatten, Pfosten und Dächer dahinter und der Laternenschein.
  function deckBild(d, platz) {
    const da = deckBilder.get(d); if (da && da.masse === masse && da.platz === platz) return da;
    const F = farbenVon(platz), m = view.dpr * view.s, k = kern.gross(d.z), a = m * k, D = DECKUNG[d.was], X = view.dpr * view.ox + d.x * view.st * m, Y = view.dpr * view.oy + kern.fuss(d.z) * m, zz = kern.wuerfel(Math.floor(Math.abs(d.x) * 1000) + d.was.length), glanz = F.schein > 0.5 && (d.was === "laterne" || d.was === "stand");
    const w2 = Math.max(d.w * 1.3 + 0.6, glanz ? 5.1 : 0) * 2, hoch2 = D.hinten || glanz ? 9.2 : 0.6, tief2 = glanz ? 4.3 : 0.9, h = leinwand(w2 * a, (hoch2 + tief2) * a), q = h.getContext("2d"); q.setTransform(a, 0, 0, a, h.width / 2, hoch2 * a); q.lineJoin = "round"; q.lineCap = "round";
    q.fillStyle = `rgba(${F.schatten},.26)`; scheibe(q, d.w * 0.2, 0.06 / k, d.w * 0.62, 0.34); q.fill(); if (glanz) schein(q, 0, -0.5, 4.6, "255,196,110", 0.4); D.hinten?.(q, d.w, d.h, F, zz);
    const wb = d.w * 1.5 + 0.6, ho = d.h * 2.5, hu = 0.6, v = leinwand(wb * a, (ho + hu) * a), e = v.getContext("2d"); e.setTransform(a, 0, 0, a, wb * a / 2, ho * a); e.lineJoin = "round"; D.vorn(e, d.w, d.h, F, zz);
    const neu = { masse, platz, v, h, x: Math.round(X - wb * a / 2), y: Math.round(Y - ho * a), hx: Math.round(X - h.width / 2), hy: Math.round(Y - hoch2 * a) }; deckBilder.set(d, neu); return neu;
  }
  // Die Schneeböe: eine Wolke aus aufgewirbeltem Schnee, so hoch wie das Bild. Hinter ihr wechselt die Kulisse.
  // krumm: wie weit sie in der Höhe y vom geraden Strich abweicht (oben zieht sie voraus)
  const NEBEL = 4, krumm = (y) => 0.7 * Math.sin(y * 0.62 + 0.8) + 0.3 * Math.sin(y * 1.55) - 0.09 * y;
  function maleNebel(F, r, z) {
    const m = view.dpr * view.s, c = leinwand(2 * NEBEL * m, canvas.height), q = c.getContext("2d"), { T, U } = view, n = parseInt(F.wand[0].slice(1), 16), rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`; q.setTransform(m, 0, 0, m, c.width / 2, view.dpr * view.oy); q.scale(r, 1);
    const reihe = (schritt, weit, a, b, farbe, dx, dy) => { for (let y = -T - 1; y < U + 1; y += schritt) for (const v of [-1, 1, 0]) { const g = lerp(a, b, z()); q.fillStyle = farbe; scheibe(q, krumm(y) + v * weit * (0.5 + 0.6 * z()) + dx, y + dy + 0.5 * z(), g, g * 0.86); q.fill(); } };
    for (let y = -T - 1; y < U + 1; y += 0.55) schein(q, krumm(y) + (z() - 0.5) * 1.6 - 0.3, y, 1.9 + 0.6 * z(), rgb, 0.34);
    reihe(0.62, 0.8, 0.5, 0.95, F.wand[1], 0, 0.12); reihe(0.62, 0.66, 0.42, 0.8, F.wand[0], 0.08, -0.06); reihe(1.5, 0.5, 0.2, 0.42, "rgba(255,255,255,.75)", 0.12, -0.2); return c;
  }
  // Die eigene Mauer von hinten, über die ganze Breite, und der festgetretene Schnee davor
  function maleMauerVor(F, z) {
    const a = view.dpr * view.s, hoch = 0.7, w = 2 * view.B + 0.6, h = view.wz + hoch + 0.5, c = leinwand(w * a, h * a), q = c.getContext("2d"); q.setTransform(a, 0, 0, a, w * a / 2, hoch * a); q.lineJoin = "round"; q.lineCap = "round";
    const kamm = []; for (let x = -view.B - 1; x <= view.B + 1.4; x += 0.95) kamm.push([x, (z() - 0.5) * 0.16]);
    const form = (dy) => { q.beginPath(); q.moveTo(kamm[0][0], h); q.lineTo(kamm[0][0], kamm[0][1] + dy); for (let i = 1; i < kamm.length; i += 1) q.quadraticCurveTo((kamm[i - 1][0] + kamm[i][0]) / 2, Math.min(kamm[i - 1][1], kamm[i][1]) - 0.16 + dy, kamm[i][0], kamm[i][1] + dy); q.lineTo(view.B + 2, h); q.closePath(); };
    form(0); q.fillStyle = verlauf(q, 0, view.wz, [F.wand[1], F.wand[1], F.wand[2]]); q.fill(); q.lineWidth = 0.07; q.strokeStyle = F.wand[2]; q.stroke();
    // Reihen gepresster Klötze, nach unten dunkler
    q.save(); form(0.12); q.clip(); const r = 0.82; for (let j = 0; j * r < view.wz; j += 1) for (let x = -view.B - 1 - (j % 2) * 0.8; x < view.B + 1; x += 1.6) { const b = 1.56 + (z() - 0.5) * 0.14; q.fillStyle = `rgba(255,255,255,${0.3 * z() + (j ? 0 : 0.16)})`; rund(q, x, 0.3 + j * r, b, r - 0.05, 0.2); q.fill(); q.strokeStyle = `rgba(${F.schatten},.2)`; q.lineWidth = 0.05; q.stroke(); q.fillStyle = `rgba(${F.schatten},.09)`; rund(q, x + 0.1, 0.3 + j * r + r * 0.6, b - 0.2, r * 0.3, 0.1); q.fill(); } q.restore();
    q.save(); form(0); q.clip(); q.fillStyle = F.wand[0]; q.beginPath(); q.moveTo(-view.B - 2, -1); q.lineTo(view.B + 2, -1); for (let x = view.B + 1.4; x > -view.B - 2; x -= 0.95) q.quadraticCurveTo(x + 0.47, 0.42 + 0.14 * z(), x, 0.24); q.closePath(); q.fill(); q.restore();
    // unten liegt Schnee, zertreten
    q.fillStyle = F.wand[2]; scheibe(q, 0, view.wz + 0.3, view.B * 1.3, 0.72); q.fill(); q.fillStyle = F.wand[1]; for (let i = 0; i < 2 * view.B; i += 1) { scheibe(q, (z() * 2 - 1) * view.B, view.wz + 0.16 - 0.3 * z(), 0.3 + 0.5 * z(), 0.1 + 0.08 * z()); q.fill(); }
    return { c, x: view.dpr * view.ox - w * a / 2, y: view.dpr * view.oy + (K.KAMM - hoch) * a };
  }

  // ---------------------------------------------------------------------------
  // Teilchen, Zahlen und was nach einem Treffer noch fliegt (nur fürs Bild).
  // x ist hier schon die Lage im Bild (× view.st), in Einheiten des Feldes.
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, fall = 9) { if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = fall; }
  // Schnee zerstiebt: Klumpen, die fallen, und Staub, der stehen bleibt. k: wie gross es dort aussieht
  function zerstieben(x, y, k, n = 14, hoch = 1) { const m = ruhig() ? n * 0.5 : n; for (let i = 0; i < m; i += 1) { const w = -Math.PI * Math.random() * 1.1 + 0.15, t = k * (2 + 6 * Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t * hoch, zufallig(0.3, 0.7), k * zufallig(0.07, 0.2), i % 3 ? "#ffffff" : "#c3d5f2", 15 * k); } for (let i = 0; i < m * 0.4; i += 1) teil(x + zufallig(-0.3, 0.3) * k, y + zufallig(-0.3, 0.3) * k, zufallig(-1, 1) * k, zufallig(-1, 0.2) * k, zufallig(0.25, 0.5), k * zufallig(0.25, 0.5), "rgba(255,255,255,.55)", 0); }
  const ZAHLEN = [], GEFALLEN = [], HUETE = [], NACHSCHUB = [];
  function zahl(text, x, y, farbe = "#fff", gr = 0.7) { if (!state.stumm && !state.demo) { for (let n = 0; n < 4 && ZAHLEN.some((e) => e.t < 0.5 && Math.abs(e.x - x) < 1.6 && Math.abs(e.y - y) < 0.7); n += 1) y -= 0.75; ZAHLEN.push({ text, x, y, farbe, gr, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  // Der Spieler im Bild: d geduckt (0 bis 1), wurf/wx der letzte Wurf, wackelt, hut: ab hier trägt er die Mütze wieder
  const ich = { d: 0, wurf: 9, wx: 0, hut: 0, getroffen: 9, ab: null, serie: 0, serieT: 9, wisch: 9, schrieb: 0, knall: 9, delle: [], geduckt: false, leer: 9, klopf: [0, 0, 0, 0, 0, 0], weht: 0 };
  const FLOCKEN = []; for (let i = 0; i < 110; i += 1) FLOCKEN.push([Math.random(), Math.random(), 0.4 + 0.6 * Math.random(), Math.random() * TAU]);
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; p.vx *= 1 - 1.4 * dt; p.vy += p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 1) ZAHLEN.splice(i, 1); }
    for (const [l, lang] of [[GEFALLEN, 1.7], [NACHSCHUB, 0.6]]) for (let i = l.length - 1; i >= 0; i -= 1) { l[i].t += dt; if (l[i].t > lang) l.splice(i, 1); }
    for (let i = HUETE.length - 1; i >= 0; i -= 1) { const h = HUETE[i]; h.t += dt; if (h.t > 1.9) { HUETE.splice(i, 1); continue; } if (h.y < h.boden || h.vy < 0) { h.vy += 13 * h.k * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.w += h.vw * dt; if (h.y >= h.boden) { h.y = h.boden; h.vy = 1; h.w = 0.2; } } }
    state.ruck = Math.max(0, state.ruck - dt * 3.4);
    const S = lauf(), unten = Boolean(S?.unten); if (S) ich.weht += dt * (bild.F.flocken > 50 ? 1.4 : 0.25) + (altBild ? dt * S.boeR * 1.6 : 0); ich.d = clamp(ich.d + (unten ? 1 : -1) * dt * 13, 0, 1);
    for (const k of ["wurf", "getroffen", "serieT", "wisch", "knall", "leer"]) ich[k] += dt; for (let i = 0; i < 6; i += 1) ich.klopf[i] = Math.max(0, ich.klopf[i] - dt * 5); if (ich.ab) ich.ab.t += dt; if (ich.hut > 0) ich.hut = Math.max(0, ich.hut - dt); if (ich.delle.length > 9) ich.delle.shift();
  }
  function maleTeile() { for (const p of TEILE) if (p.leben > 0) { const k = p.leben / p.max; g.globalAlpha = Math.min(1, k * 2); g.fillStyle = p.f; scheibe(g, p.x, p.y, p.r * (p.fall ? Math.min(1, k * 1.6) : 1.6 - k * 0.6)); g.fill(); } g.globalAlpha = 1; }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  const inPunkten = () => g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  function maleZahlen() {
    if (!ZAHLEN.length) return; inPunkten(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const X = clamp(view.ox + q.x * view.s, 26, view.cssW - 26), Y = view.oy + (q.y - weich(q.t * 1.5) * 0.8) * view.s, k = q.t < 0.1 ? 0.5 + q.t * 6.5 : q.t < 0.2 ? 1.15 - (q.t - 0.1) * 1.5 : 1, px = Math.max(15, q.gr * view.s) * k; g.globalAlpha = clamp((1 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(px)}px ${schriftArt()}`; g.lineWidth = Math.max(3, px * 0.2); g.strokeStyle = "rgba(34,38,86,.86)"; g.strokeText(q.text, X, Y); g.fillStyle = q.farbe; g.fillText(q.text, X, Y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Haltungen: was einer gerade tut, sieht man ihm an.
  // ---------------------------------------------------------------------------
  function haltung(S, q, A, zeit) {
    const P = HALTUNG(), M = MASS[A.m], Z = kern.ZUST, t = zeit + (q.gut % 97) * 0.13, ky = M.kopf, sy = M.schulter, bx = clamp(-q.x * 0.22, -1, 1); P.blick = [bx, 0.5]; P.wind = Math.sin(t * 2.1) * 0.4; P.zuckt = q.zuckt;
    if (S.aus && state.ende?.nr === q.nr && (S.grund === "seife" || S.grund === "schneemann")) { P.l = [-0.6, sy + 0.6]; P.r = [0.6, sy + 0.6]; P.mund = "lach"; P.augen = Math.sin(t * 9) > 0.3 ? "zu" : "offen"; P.blick = [0, 1]; P.kopf = Math.sin(t * 13) * 0.08; P.braue = 1; return P; }
    if (S.aus) { // gewonnen: alle reissen die Arme hoch
      const h = Math.abs(Math.sin(t * 7)); P.hub = -0.3 * h; P.l = [-0.85, ky - 0.75 - 0.2 * h]; P.r = [0.85, ky - 0.75 - 0.2 * h]; P.mund = "lach"; P.augen = h > 0.4 ? "zu" : "offen"; P.fl = [-0.4, -0.3 * h]; P.fr = [0.4, -0.3 * h]; P.braue = -1; P.neig = Math.sin(t * 7) * 0.06; if (A.muetze === "pfanne") P.deckel = [-0.95, ky - 0.9 - 0.2 * h]; return P;
    }
    if (q.zust === Z.LAUF || q.zust === Z.DA) {
      const da = q.zust === Z.DA; P.ball = P.ballL = 0.27; if (S.unten) {
        const s = Math.sin(t * 15); P.hub = -Math.abs(s) * 0.14; P.fl = [-0.28, -Math.max(0, s) * 0.5]; P.fr = [0.28, -Math.max(0, -s) * 0.5]; P.l = [-0.78, sy - 0.5 - 0.15 * s]; P.r = [0.78, sy - 0.5 + 0.15 * s]; P.neig = s * 0.07; P.mund = "lach"; P.braue = 1; P.wind = s;
        if (da) { const k = 1 - q.t / K.SEIFE; P.ball = P.ballL = 0.3 + 0.16 * k; P.l = [-0.6, lerp(sy - 0.4, ky - 1, k)]; P.r = [0.6, lerp(sy - 0.4, ky - 1, k)]; P.neig = -Math.sign(q.x) * 0.12 * k; P.blick = [bx, 1]; P.mund = k > 0.4 ? "zaehne" : "lach"; }
      } else { // erwischt! Nur nicht rühren …
        P.fl = da ? [-0.3, 0] : [-0.34, -0.55]; P.fr = [0.16, 0]; P.neig = Math.sin(t * 2.6) * 0.045 + 0.05; P.l = [-1, sy - 0.3]; P.r = [0.95, sy - 0.55]; P.blick = [q.nr % 2 ? 0.95 : -0.95, -0.7]; P.augen = "weit"; P.mund = "pfeif"; P.braue = -1.2; }
      return P;
    }
    if (q.art === kern.ART.GROSSER) {
      P.mund = "grins"; if (q.zust === Z.HOLT) { const k = 1 - q.t / q.tt, w = Math.sin(t * 24) * 0.03 * k; P.riesig = 0.35 + 0.65 * weich(k * 1.7); P.l = [-0.95, sy - 1.5 * P.riesig + 0.1]; P.r = [0.95, sy - 1.5 * P.riesig + 0.1]; P.neig = w; P.mund = "zaehne"; P.braue = 1.2; P.blick = [bx, 1]; P.hub = k > 0.9 ? 0.15 : 0; } else if (q.zust === Z.NACH) { P.l = [-0.7, sy + 0.7]; P.r = [0.7, sy + 0.7]; P.neig = 0.05; P.mund = "lach"; } else { P.l = [-1.25, sy + 0.9]; P.r = [1.25, sy + 0.9 + Math.sin(t * 4) * 0.1]; P.hub = -Math.abs(Math.sin(t * 3)) * 0.05; } if (q.zuckt) { P.neig += Math.sin(q.zuckt * 0.9) * 0.16; P.augen = "zu"; P.mund = "o"; } return P;
    }
    if (q.zust === Z.HOLT) {
      const k = 1 - q.t / q.tt, los = k > 0.86 ? (k - 0.86) / 0.14 : 0, a = weich(k * 1.5); P.augen = "ziel"; P.blick = [bx, 0.9]; P.mund = "zungenspitze"; P.braue = 1; P.ball = 0.3; P.l = [-0.95, sy - 0.25]; P.r = [lerp(0.85, 1.35, a) - los * 0.9, lerp(sy - 0.1, ky - 0.25, a) - los * 0.5]; P.neig = 0.24 * a - los * 0.42; P.hub = 0.1 * a - los * 0.2; if (A.m === "gross" && !A.oma) P.fl = [-0.4, -0.8 * a + los * 0.8];
      if (q.art === kern.ART.DECKEL) { P.deckel = [-1.15, sy + 0.3]; P.l = [-1.05, sy + 0.25]; } return P;
    }
    if (q.zust === Z.NACH) { const k = clamp(1 - q.t / 30, 0, 1); P.r = [-0.15, sy + 0.55]; P.l = [-0.9, sy + 0.5]; P.neig = -0.2 * (1 - k); P.mund = "o"; P.augen = "weit"; P.blick = [bx, 1]; P.braue = -1; if (q.art === kern.ART.DECKEL) { P.deckel = [-1.15, sy + 0.5]; P.l = [-1.05, sy + 0.45]; } return P; }
    // Steht und spottet: Zunge heraus, winken mit dem Ball oder hüpfen
    const b = Math.sin(t * 6); P.hub = -Math.abs(b) * 0.1; if (q.art === kern.ART.DECKEL) { P.deckel = [0, sy + 0.12 + b * 0.04]; P.l = [-0.2, sy + 0.2]; P.r = [0.95, sy + 0.5]; P.ball = 0.27; P.blick = [bx, 0.7]; P.mund = "grins"; return P; }
    if (A.oma) { P.r = [0.95, sy - 0.5 - 0.3 * b]; P.ball = 0.3; P.mund = "lach"; P.l = [-0.7, sy + 0.55]; return P; }
    if (A.spott === 0) { P.l = [-0.86, ky - 0.1]; P.r = [0.86, ky - 0.1]; P.kopf = b * 0.14; P.mund = "zunge"; P.augen = b > 0.2 ? "zu" : "offen"; } else if (A.spott === 1) { P.r = [0.98, ky - 0.3 - 0.24 * b]; P.ball = 0.3; P.l = [-0.75, sy + 0.55]; P.mund = "lach"; P.kopf = -b * 0.07; } else { P.l = [-0.95, sy - 0.5 - 0.3 * b]; P.r = [0.95, sy - 0.5 + 0.3 * b]; P.mund = "lach"; P.ball = 0.28; }
    return P;
  }
  function maleWer(S, q, f, zeit) {
    const seift = S.aus && state.ende?.nr === q.nr && (S.grund === "seife" || S.grund === "schneemann"), x = lerp(lerp(q.px, q.x, f) * view.st, 0, seift ? weich((state.zeit - state.endet) / 0.22) : 0), z = lerp(q.pz, q.z, f), k = kern.gross(z), h = kern.WESEN[q.art].h, hoch = lerp(q.phoch, q.hoch, f), y = kern.fussVon(q, z), A = aussehen(q), Z = kern.ZUST; if (hoch <= 0.01) return;
    g.save(); const offen = q.zust === Z.LAUF || q.zust === Z.DA || q.zust === Z.QUER; if (offen) { g.fillStyle = `rgba(${licht.schatten},.3)`; scheibe(g, x + 0.25 * k, y, 0.95 * k, 0.24 * k); g.fill(); } else { g.beginPath(); g.rect(x - 4 * k, y - 9 * k, 8 * k, q.y !== null ? 9 * k - 0.55 : 9 * k); g.clip(); if (q.y !== null) { g.beginPath(); g.rect(x - 0.52, y - 2, 1.04, 2); if (!q.deck?.wald) g.clip(); } }
    const sprung = hoch < 1 ? (1 - hoch) * h * 0.72 : 0; g.translate(x, y + sprung * k); g.scale(k, k);
    if (q.art === kern.ART.SCHNEEMANN) schneemann(g, zeit, (q.zust === Z.LAUF || q.zust === Z.DA) && (S.unten || S.aus)); else if (q.art === kern.ART.SCHLITTEN) schlitten(g, A, zeit, Math.sign(q.vx)); else if (q.art === kern.ART.SKI) skifahrer(g, A, zeit, Math.sign(q.vx)); else mensch(g, A, haltung(S, q, A, zeit), q.deine);
    g.restore();
  }
  // Getroffen: Schnee im Gesicht, dann kippt er hintenüber, und es schauen nur noch die Stiefel heraus.
  function maleGefallen(e) {
    const { q, A, t } = e, k = kern.gross(q.z), x = e.x, deck = q.deck && q.zust !== kern.ZUST.LAUF && q.zust !== kern.ZUST.DA, y = kern.fussVon(q), ab = 0.26; g.save(); if (q.y !== null) { g.beginPath(); g.rect(x - 0.52, y - 2, 1.04, 1.5); g.clip(); } else if (deck) { g.beginPath(); g.rect(x - 4 * k, y - 9 * k, 8 * k, 9 * k); g.clip(); } g.translate(x, y); g.scale(k, k);
    if (t < ab) { const u = t / ab, P = HALTUNG(), M = MASS[A.m]; P.schneeKopf = 1; P.ohneMuetze = true; P.l = [-1, M.schulter - 0.7 * u]; P.r = [1, M.schulter - 0.7 * u]; P.neig = e.r * (0.1 + 0.9 * u * u); P.fl = [-0.35, -0.5 * u]; P.fr = [0.35, -0.3 * u]; P.hub = -0.3 * Math.sin(u * Math.PI); g.translate(0, u * u * 1.1); mensch(g, A, P); } else {
      const u = (t - ab) / 1.3, M = MASS[A.m], auf = clamp(u * 7, 0, 1), ab2 = clamp((u - 0.66) * 3, 0, 1), sock = deck ? -q.deck.h * 0.72 : 0.1, lang = (M.bein > 0.3 ? 1.5 : 1.25) * auf * (1 - ab2), zapp = Math.sin(t * 24) * 0.24 * (1 - clamp(u * 1.5, 0, 1));
      g.save(); g.beginPath(); g.rect(-3, -6, 6, deck ? 7 : 6.05); g.clip(); for (const v of [-1, 1]) { const X = v * 0.34 + zapp * v, Y = sock - lang - (v > 0 ? 0.12 : 0); glied(g, v * 0.24, sock + 0.5, X, Y + 0.16, 0.08 * v, M.bein * 1.5, A.hose); g.save(); g.translate(X, Y); g.rotate(v * 0.25 + zapp); rund(g, -0.2, -0.16, 0.4, 0.26, 0.11); voll(g, "#3b3048"); rund(g, v > 0 ? -0.08 : -0.28, -0.3, 0.36, 0.2, 0.09); voll(g, "#3b3048"); g.restore(); } g.restore();
      if (!deck) { g.globalAlpha = 1 - ab2 * 0.6; g.fillStyle = licht.wand[1]; scheibe(g, 0.05, 0.1, 1.05, 0.36); g.fill(); g.fillStyle = licht.wand[0]; scheibe(g, -0.04, 0.02, 0.92, 0.28); g.fill(); g.globalAlpha = 1; }
    }
    g.restore();
  }
  // Ein Ball in der Luft, mit Schatten auf dem Schnee
  function maleKommt(b, f, geduckt) {
    const o = kern.ballOrt(b, f), x = o.x * view.st, u = o.u, r = (0.35 * o.g + 0.32 * u * u * u) * (b.riesig ? 2.9 : 1), y = geduckt && u > 0.8 ? lerp(o.y, 6.2, (u - 0.8) * 5) : o.y; g.fillStyle = `rgba(${licht.schatten},.3)`; scheibe(g, x, Math.min(o.boden, K.KAMM - 0.2), r * 1.1, r * 0.36); g.fill();
    for (let i = 3; i > 0; i -= 1) { const p = kern.ballOrt(b, f - i * 1.8); g.globalAlpha = 0.34 - i * 0.08; g.fillStyle = "#fff"; scheibe(g, p.x * view.st, geduckt && u > 0.8 ? lerp(p.y, 6.2, (u - 0.8) * 5) : p.y, r * (1 - i * 0.18)); g.fill(); } g.globalAlpha = 1; ball(g, x, y, r, 0.045 + 0.03 * o.g);
    if (b.riesig && b.leben < 2) { g.strokeStyle = "#4b6299"; g.lineWidth = 0.06; g.beginPath(); g.moveTo(x - r * 0.5, y - r * 0.6); g.lineTo(x - r * 0.1, y - r * 0.1); g.lineTo(x - r * 0.3, y + r * 0.2); g.lineTo(x + r * 0.2, y + r * 0.7); g.moveTo(x - r * 0.1, y - r * 0.1); g.lineTo(x + r * 0.5, y - r * 0.3); g.stroke(); }
  }
  const HAND = [0.9, 4.75];
  function maleWurf(S, w, f) {
    const u = clamp((w.t + f) / w.T, 0, 1), d1 = 1 + kern.TIEF * w.z, d = lerp(1, d1, u); let zx = w.x, zy = w.y;
    // Trifft er, so fliegt er am Schluss genau auf ihn und nicht an der Schulter vorbei.
    if (w.ball) { const b = S.kommt.find((k) => k.nr === w.ball); if (b) { const o = kern.ballOrt(b, f); zx = o.x; zy = o.y; } } else { let nah = 1; for (const q of S.leute) { if (!kern.zuSehen(q)) continue; const o = kern.koerper(q), a = Math.abs(w.x - o.x) / o.a, b = Math.abs(w.y - o.y) / o.b; if (a <= 1 && b <= 1 && (a * a + b * b) / 2 < nah) { nah = (a * a + b * b) / 2; zx = lerp(w.x, o.x, 0.8 * u); zy = lerp(w.y, o.y, 0.5 * u); } } }
    const H = kern.HORIZONT, x = lerp(HAND[0], zx * view.st * d1, u) / d, y = H + lerp(HAND[1] - H, (zy - H) * d1, u) / d - 0.5 * Math.sin(u * Math.PI) / d, r = 0.34 / d; if (u > 0.12) { g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = r * 1.3; g.lineCap = "round"; const v = u - 0.12, e = lerp(1, d1, v); g.beginPath(); g.moveTo(lerp(HAND[0], zx * view.st * d1, v) / e, H + lerp(HAND[1] - H, (zy - H) * d1, v) / e - 0.5 * Math.sin(v * Math.PI) / e); g.lineTo(x, y); g.stroke(); } ball(g, x, y, r, 0.05);
  }

  // ---------------------------------------------------------------------------
  // Der Spieler: im Stehen von hinten, geduckt sitzt er mit dem Rücken zur Mauer und formt.
  // ---------------------------------------------------------------------------
  const ICH = { m: "klein", jacke: ["#2f55a8", "#22407f"], hose: "#54416f", haut: "#f7cfae", haar: "#6b4230", muetze: "deine", mfarbe: ["#d8343f", "#a8202f"], schal: "#f2c033", brille: false, zopf: false, spott: 0 };
  const TRAEGT = (S) => S.muetze && ich.hut <= 0;
  function maleIch(S, zeit) {
    const d = ich.d, mitte = K.KAMM; if (d < 0.55) {
      const atmen = Math.sin(zeit * 2.3) * 0.03, w = ich.wurf, wurf = clamp(1 - w / 0.24, 0, 1), dreh = clamp(ich.wx * 0.08, -0.22, 0.22) * wurf, tr = ich.getroffen < 0.6 ? Math.sin(ich.getroffen * 26) * 0.16 * (1 - ich.getroffen / 0.6) : 0, sx = 0;
      g.save(); g.translate(sx, d * 5); g.translate(0, mitte + 3.4); g.rotate(dreh * 0.5 + tr); g.translate(0, -mitte - 3.4); const [a, b] = ICH.jacke, y = mitte + atmen;
      // linker Arm auf der Mauer, rechter mit dem Ball
      glied(g, -0.82, y - 0.45, -1.5, y + 0.02, 0.3, 0.42, a); scheibe(g, -1.55, y + 0.02, 0.27, 0.22); voll(g, ICH.schal);
      for (const v of [-1, 1]) { glied(g, v * 0.46, mitte + 1.5, v * 0.52, mitte + view.wz - 0.2, 0, 0.6, ICH.hose); rund(g, v * 0.52 - 0.38, mitte + view.wz - 0.52, 0.76, 0.5, 0.2); voll(g, "#3b3048", 0.07); }
      const saum = mitte + 1.95, rumpf = () => { g.beginPath(); g.moveTo(-0.72, y - 0.86); g.quadraticCurveTo(-1.4, y - 0.3, -1.3, saum - 0.1); g.quadraticCurveTo(0, saum + 0.34, 1.3, saum - 0.1); g.quadraticCurveTo(1.4, y - 0.3, 0.72, y - 0.86); g.closePath(); }; rumpf(); voll(g, a, 0); g.save(); g.clip(); g.fillStyle = b; g.beginPath(); g.moveTo(0.56, y - 1); g.quadraticCurveTo(1.05, y + 0.8, 0.66, saum + 0.4); g.lineTo(1.6, saum + 0.4); g.lineTo(1.6, y - 1); g.closePath(); g.fill(); g.strokeStyle = b; g.lineWidth = 0.07; for (const k of [0.42, 1.12]) { g.beginPath(); g.moveTo(-1.5, y + k); g.quadraticCurveTo(0, y + k + 0.26, 1.5, y + k); g.stroke(); } g.fillStyle = b; g.fillRect(-1.6, saum - 0.2, 3.2, 0.5); g.restore(); rumpf(); g.lineWidth = 0.08; g.strokeStyle = UMRISS; g.stroke();
      const kx = dreh * 1.6, ky = y - 1.62; for (const v of [-1, 1]) { scheibe(g, kx + v * 0.78, ky + 0.12, 0.15, 0.19); voll(g, TRAEGT(S) ? "#f1bd95" : "#ee8f78", 0.06); }
      scheibe(g, kx, ky, 0.8, 0.82); voll(g, ICH.haar, 0.07); if (TRAEGT(S)) { const P = [["#d8343f", "#a8202f"]]; g.save(); g.translate(kx, ky + 0.02); g.rotate(dreh); g.scale(1.02, 1.1); muetzeMalen(g, "deine", 0.8, P[0], "", Math.sin(zeit * 3) + wurf * 3); g.restore(); } else { g.fillStyle = ICH.haar; g.strokeStyle = UMRISS; g.lineWidth = 0.06; g.beginPath(); g.moveTo(kx - 0.6, ky - 0.5); g.lineTo(kx - 0.62, ky - 1.05); g.lineTo(kx - 0.3, ky - 0.76); g.lineTo(kx - 0.16, ky - 1.22); g.lineTo(kx + 0.1, ky - 0.8); g.lineTo(kx + 0.42, ky - 1.12); g.lineTo(kx + 0.5, ky - 0.62); g.lineTo(kx + 0.82, ky - 0.74); g.lineTo(kx + 0.64, ky - 0.3); g.stroke(); g.fill(); if (ich.getroffen < 3) { g.fillStyle = "#fff"; for (const [x, yy, r] of [[-0.3, -0.5, 0.26], [0.1, -0.66, 0.3], [0.4, -0.4, 0.2]]) { scheibe(g, kx + x, ky + yy + ich.getroffen * 0.05, r * (1 - ich.getroffen / 3.4)); g.fill(); } } }
      rund(g, -0.74, y - 1.08, 1.48, 0.42, 0.2); voll(g, ICH.schal, 0.07); g.fillStyle = "#fff"; for (const x of [-0.45, 0, 0.45]) g.fillRect(x - 0.07, y - 1.04, 0.14, 0.34); g.save(); g.translate(-0.45, y - 0.78); g.rotate(0.14 + Math.sin(zeit * 2) * 0.06 + wurf * 0.5); rund(g, -0.2, 0, 0.42, 1.25, 0.1); voll(g, ICH.schal, 0.07); g.fillStyle = "#fff"; g.fillRect(-0.18, 0.3, 0.38, 0.18); g.fillRect(-0.18, 0.72, 0.38, 0.18); g.restore();
      const hx = lerp(1.32, 1.02 + ich.wx * 0.07, Math.sin(Math.min(1, w / 0.2) * Math.PI)), hy = lerp(y - 1.35, y - 2.45, w < 0.2 ? Math.sin(w / 0.2 * Math.PI) : 0); glied(g, 0.86, y - 0.4, hx, hy, -0.26, 0.42, b); if (S.baelle > 0 && w > 0.13 && !S.aus) ball(g, hx + 0.03, hy - 0.26, 0.32); scheibe(g, hx, hy, 0.27); voll(g, ICH.schal); g.restore(); return;
    }
    const e = clamp((d - 0.55) / 0.45, 0, 1), k = Math.min(1.16, (view.wz + 0.3) / 2.75), P = HALTUNG(), f = clamp(S.form / K.FORM, 0, 1), voller = S.baelle >= K.BAELLE, r = Math.sin(zeit * 17) * (voller ? 0 : 0.09); g.save(); g.translate(0, K.KAMM + view.wz - 0.24 + (1 - e) * 1.5); g.scale(k, k);
    P.hub = 0.62; P.fl = [-0.72, -0.02]; P.fr = [0.72, -0.02]; P.l = [-0.24 + r, -0.86]; P.r = [0.3 + r, -0.9 - r]; P.ohneMuetze = !TRAEGT(S); P.blick = voller ? [0, -1] : [0.1, 0.9]; P.mund = voller ? "grins" : "zungenspitze"; P.augen = "offen"; if (ich.knall < 0.4) { P.augen = "zu"; P.mund = "zaehne"; P.hub = 0.7; }
    g.fillStyle = `rgba(${licht.schatten},.3)`; scheibe(g, 0, 0.04, 1.35, 0.24); g.fill(); mensch(g, ICH, P, true); ball(g, 0.04, -0.98 - Math.abs(r) * 0.3, voller ? 0.3 : 0.12 + 0.2 * f); for (const v of [-1, 1]) { scheibe(g, v * 0.26 + 0.04 + r, -0.84, 0.19); voll(g, ICH.schal, 0.06); } g.restore();
  }
  // Die Bälle auf dem Kamm: von aussen nach innen verbraucht
  const LIEGT = [-2.2, 2.2, -3.1, 3.1, -4, 4];
  function maleMauer(S, u) {
    const dy = -0.26 * ich.d, a = view.dpr * view.s; g.setTransform(1, 0, 0, 1, view.wx, view.wy); for (const b of altBild ? [altBild, bild] : [bild]) { g.globalAlpha = b === altBild || !altBild ? 1 : weich(u * 1.6 - 0.3); g.drawImage(b.mauer.c, Math.round(b.mauer.x), Math.round(b.mauer.y + dy * a)); } g.globalAlpha = 1; stellen(g, view.wx / a, view.wy / a, 1);
    for (const e of ich.delle) { g.globalAlpha = 0.9; g.fillStyle = `rgba(${licht.schatten},.3)`; scheibe(g, e.x, K.KAMM + dy - 0.1, e.r, e.r * 0.42); g.fill(); g.globalAlpha = 1; }
    for (let i = 0; i < Math.min(S.baelle, 6); i += 1) { const x = LIEGT[i] * Math.min(view.st, 1.25), k = ich.klopf[i]; g.fillStyle = `rgba(${licht.schatten},.3)`; scheibe(g, x + 0.1, K.KAMM + dy + 0.02, 0.36, 0.12); g.fill(); ball(g, x, K.KAMM + dy - 0.28 - Math.sin(k * Math.PI) * 0.4, 0.35); }
    // Die Serie, mit dem Finger in den Schnee geschrieben
    const weg = clamp(ich.wisch / 0.3, 0, 1), n = S.serie || (weg < 1 ? ich.schrieb : 0); inPunkten(); const X = (x) => view.ox + x * view.s, Y = (y) => view.oy + (y + dy) * view.s, schreib = (text, x, y, gr, alpha) => { const px = gr * view.s; g.font = `800 ${Math.round(px)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.globalAlpha = alpha; g.fillStyle = "rgba(255,255,255,.95)"; g.fillText(text, X(x) + px * 0.035, Y(y) + px * 0.045); g.fillStyle = `rgba(${licht.schatten},.66)`; g.fillText(text, X(x), Y(y)); g.globalAlpha = 1; };
    const ort = Math.min(3.2 * Math.min(view.st, 1.25), view.B - 1.4), mitte = K.KAMM + view.wz * 0.5; if (n > 0) { const pop = S.serie ? 1 + 0.45 * Math.max(0, 1 - ich.serieT / 0.18) : 1; schreib(`×${n}`, ort, mitte, Math.min(1.5, view.wz * 0.48) * pop, S.serie ? 1 : 1 - weg); }
    // Wo man sich festhält: ein Handabdruck, bis man es einmal getan hat
    if (!ich.geduckt && !state.demo && state.phase !== "zuschauen") { schreib("halten", -ort, mitte + 0.95, 0.62, 0.95); stellen(g, -ort + view.wx / a, mitte - 0.25 + dy, 1); g.fillStyle = `rgba(${licht.schatten},.5)`; g.beginPath(); g.ellipse(0, 0.16, 0.42, 0.5, 0, 0, TAU); g.ellipse(-0.5, 0.04, 0.17, 0.32, -0.7, 0, TAU); g.fill(); }
    stellen(g, view.wx / a, view.wy / a, 1);
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return; if (bild.W !== S.W || bild.platz !== S.platz) wechseln(S);
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), w = state.ruck * state.ruck * 9 * view.dpr; view.wx = Math.round(Math.sin(state.zeit * 71) * w); view.wy = Math.round(Math.cos(state.zeit * 57) * w);
    const u = boeStand(S, f); if (altBild && u >= 1) { frei = altBild.grund; altBild = null; bild.nebel = null; } licht = altBild && u < 0.5 ? altBild.F : bild.F;
    vorarbeiten(S); for (const e of S.decken) if (e.platz === bild.platz && e.h >= K.AUF && !bild.fest.has(e.d)) { bild.fest.add(e.d); const d = deckBild(e.d, e.platz), q = bild.grund.getContext("2d"); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(d.h, d.hx, d.hy); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!altBild) g.drawImage(bild.grund, view.wx, view.wy); else {
      // Was die Böe schon hinter sich hat, ist neu, was vor ihr liegt, noch alt.
      const W = canvas.width, H = canvas.height, [l, r] = S.boeR > 0 ? [bild, altBild] : [altBild, bild], n = 16; for (let i = 0; i < n; i += 1) {
        const y0 = Math.round(H * i / n), h = Math.round(H * (i + 1) / n) - y0, X = clamp(Math.round(view.dpr * (view.ox + (boeX(S, u) + S.boeR * krumm((y0 + h / 2) / view.dpr / view.s - view.T)) * view.s)), 0, W);
        if (X > 0) g.drawImage(l.grund, 0, y0, X, h, view.wx, view.wy + y0, X, h); if (X < W) g.drawImage(r.grund, X, y0, W - X, h, view.wx + X, view.wy + y0, W - X, h);
      }
    }
    maleWelt(S, f, u); maleZahlen();
  }
  // Wie weit die Böe ist (0 bis 1), wo sie gerade steht, und ob sie an x schon vorbei ist
  const boeStand = (S, f) => clamp((S.tick + f - S.platzAb) / K.BOE, 0, 1), boeX = (S, u) => { const r = Math.max(8 * view.st, view.B + NEBEL); return S.boeR * lerp(-r, r, u); };
  const vorbei = (S, u, x) => !altBild || (x - boeX(S, u)) * S.boeR < 0;
  // Ein neuer Platz: Ist er schon gemalt und zieht die Böe gerade durch, wird gewischt, sonst steht er gleich da.
  function wechseln(S) {
    const n = naechstes; if (!n || n.b.W !== S.W || n.b.platz !== S.platz || bild.W !== S.W || S.tick - S.platzAb > K.BOE * 0.25) { vormalen(); return; }
    while (!n.fertig) n.fertig = n.male.next().done; altBild = bild; bild = n.b; naechstes = null;
  }
  // In jedem Bild ein Stück am nächsten Platz malen. Der eine Bildpunkt lässt den Browser gleich fertig rechnen.
  function vorarbeiten(S) {
    if (altBild || S.aus || state.stumm || S.tick < S.platzAb + K.BOE + 40 || S.tick < 90) return; if (!naechstes || naechstes.b.W !== S.W || naechstes.b.platz !== S.platz + 1) { const b = { W: S.W, platz: S.platz + 1 }; naechstes = { b, male: maleSchritte(b), fertig: false }; }
    if (naechstes.fertig) return; naechstes.fertig = naechstes.male.next().done; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(naechstes.b.grund, 0, 0, 1, 1, 0, 0, 1, 1);
  }
  const REIHE = [];
  function maleWelt(S, f, u) {
    const a = view.dpr * view.s, zeit = state.zeit, E = state.endet ? state.zeit - state.endet : -1; stellen(g, view.wx / a, view.wy / a, 1); g.lineJoin = "round"; REIHE.length = 0;
    // Schatten und Pfosten der Deckungen, die gerade kommen oder gehen (die andern stecken im Grund)
    g.setTransform(1, 0, 0, 1, view.wx, view.wy); for (const e of S.decken) { const neu = e.platz === bild.platz; if (neu ? bild.fest.has(e.d) : !vorbei(S, u, e.d.x * view.st)) continue; const d = deckBild(e.d, e.platz); g.globalAlpha = e.h / K.AUF; g.drawImage(d.h, d.hx, d.hy); } g.globalAlpha = 1; stellen(g, view.wx / a, view.wy / a, 1);
    for (const e of S.decken) REIHE.push({ z: e.d.z - 0.002, e }); for (const q of S.leute) REIHE.push({ z: q.y !== null ? 2 : q.zust === kern.ZUST.LAUF || q.zust === kern.ZUST.DA || q.zust === kern.ZUST.QUER ? q.z - 0.006 : q.z, q }); for (const e of GEFALLEN) if (e.q.y === null || e.platz === bild.platz || !vorbei(S, u, e.x)) REIHE.push({ z: e.q.y !== null ? 2 : e.q.z - (e.q.zust >= kern.ZUST.LAUF ? 0.006 : 0), fallen: e });
    REIHE.sort((x, y) => y.z - x.z); let sims = false; const simse = () => { if (sims) return; sims = true; for (const b of [bild, altBild]) if (b) for (const h of S.W.plaetze[b.platz % S.W.plaetze.length].hoch) if (vorbei(S, u, h.x * view.st) === (b === bild)) simsVorn(g, h.x * view.st, h.y); if (altBild) maleBoee(S, u); };
    for (const r of REIHE) { if (r.z < 2) simse(); if (r.e) maleDeckung(r.e, a); else if (r.q) maleWer(S, r.q, f, zeit); else maleGefallen(r.fallen); } simse();
    for (const h of HUETE) { g.save(); g.translate(h.x, h.y); g.rotate(h.w); g.scale(h.k, h.k); g.globalAlpha = clamp((1.9 - h.t) * 2, 0, 1); g.translate(0, h.r * 0.6); muetzeMalen(g, h.art, h.r, h.f, h.haar); g.restore(); }
    // Was gleich da ist, fliegt vor dem eigenen Kopf, nicht dahinter.
    const nahe = (b) => b.t / b.T > 0.6 && ich.d < 0.5; for (const b of S.kommt) if (!nahe(b)) maleKommt(b, f, ich.d > 0.5); for (const w of S.wuerfe) maleWurf(S, w, f); maleTeile(); maleFlocken(zeit, S, u);
    maleMauer(S, u); maleNachschub(); if (E < 0 || S.grund === "seife" || S.grund === "schneemann") maleIch(S, zeit); for (const b of S.kommt) if (E < 0 && nahe(b)) maleKommt(b, f, false); maleHut(S);
    if (E >= 0) maleSchluss(S, E);
  }
  // Die Deckung wächst aus dem Schnee oder versinkt darin.
  function maleDeckung(e, a) {
    const d = deckBild(e.d, e.platz), c = d.v; g.setTransform(1, 0, 0, 1, view.wx, view.wy); if (e.h >= K.AUF) { g.drawImage(c, d.x, d.y); stellen(g, view.wx / a, view.wy / a, 1); return; }
    const h = Math.round(c.height * weich(e.h / K.AUF)); if (h > 0) g.drawImage(c, 0, 0, c.width, h, d.x, d.y + c.height - h, c.width, h); stellen(g, view.wx / a, view.wy / a, 1);
    const k = kern.gross(e.d.z), x = e.d.x * view.st, y = kern.fuss(e.d.z) + 0.3 * k; g.fillStyle = licht.wand[1]; scheibe(g, x + 0.05 * k, y + 0.1 * k, e.d.w * 0.64 * k, 0.5 * k); g.fill(); g.fillStyle = licht.wand[0]; scheibe(g, x - 0.05 * k, y, e.d.w * 0.58 * k, 0.4 * k); g.fill();
  }
  // Der Schleier der Böe und die Flocken, die sie mitreisst. Er liegt hinter den Leuten: Zu sehen ist immer alles, was zählt.
  function maleBoee(S, u) {
    const m = view.dpr * view.s, X = boeX(S, u); g.setTransform(1, 0, 0, 1, view.wx, 0); g.drawImage(bild.nebel, Math.round(view.dpr * view.ox + X * m - bild.nebel.width / 2), 0); stellen(g, view.wx / m, view.wy / m, 1);
    g.fillStyle = "rgba(255,255,255,.9)"; g.beginPath(); for (let i = 0; i < 64; i += 1) { const [b, c, d, e] = FLOCKEN[i], h = view.T + 6.6, x = X + S.boeR * (((b * 9 + state.zeit * (3 + 5 * d)) % 9) - 5), y = ((c * h + state.zeit * (1 + d)) % h) - view.T + 0.3 * Math.sin(state.zeit * 3 + e), r = 0.03 + 0.07 * d * d; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill();
  }
  function maleFlocken(zeit, S, u) {
    const n = Math.min(FLOCKEN.length, Math.round(altBild ? lerp(altBild.F.flocken, bild.F.flocken, u) + 130 * u * (1 - u) : bild.F.flocken)), { B, T, U } = view; g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); for (let i = 0; i < n; i += 1) { const [a, b, c, d] = FLOCKEN[i], h = T + U, y = ((b * h + zeit * (1.1 + 1.6 * c)) % h) - T, x = (((a * 2 * B + ich.weht * c + Math.sin(zeit * 0.9 + d) * 0.4) % (2 * B)) + 2 * B) % (2 * B) - B, r = 0.03 + 0.055 * c * c; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fill();
  }
  // Was vom Schlitten auf die eigene Mauer fliegt
  function maleNachschub() { for (const e of NACHSCHUB) { const u = clamp(e.t / 0.42 - e.i * 0.06, 0, 1); if (u <= 0 || u >= 1) continue; ball(g, lerp(e.x, LIEGT[e.i] * Math.min(view.st, 1.25), u), lerp(e.y, K.KAMM - 0.3, u) - Math.sin(u * Math.PI) * 2, lerp(0.18, 0.35, u)); } }
  // Die eigene Mütze: fliegt weg, und wer sie aufliest, trägt sie. Trifft man ihn, kommt sie zurück.
  function maleHut(S) {
    if (ich.ab) { const e = ich.ab, u = e.t / 0.85; if (u < 1) { g.save(); g.translate(lerp(0, e.x, u), lerp(4.2, e.y, u) - Math.sin(u * Math.PI) * 2.4); g.rotate(u * 9); const k = lerp(1, 0.5, u); g.scale(k, k); muetzeMalen(g, "deine", 0.8, ICH.mfarbe, ""); g.restore(); } }
    if (ich.hut > 0) { const u = 1 - ich.hut / 0.5; g.save(); g.translate(lerp(ich.hx, 0, u), lerp(ich.hy, ich.d > 0.5 ? 7.2 : 4.9, u) - Math.sin(u * Math.PI) * 2); g.rotate((1 - u) * 8); const k = lerp(0.55, 1, u); g.scale(k, k); muetzeMalen(g, "deine", 0.8, ICH.mfarbe, ""); g.restore(); }
  }

  // ---------------------------------------------------------------------------
  // Der Schluss: derselbe Ball, derselbe Werfer. Alles andere steht still.
  // ---------------------------------------------------------------------------
  // [x, y, Grösse, wie schnell er rinnt, wann er sich löst, Richtung eines Spritzers]
  const KLATSCH = []; { const z = kern.wuerfel(41); for (let i = 0; i < 22; i += 1) { const w = z() * TAU, d = Math.sqrt(z()) * 0.62; KLATSCH.push([Math.cos(w) * d, Math.sin(w) * d, 0.2 + 0.2 * z(), 0.1 + 0.9 * z() * z(), 0.2 + 0.6 * z(), null]); } for (let i = 0; i < 26; i += 1) { const w = (i + 0.7 * z()) / 26 * TAU, d = 0.84 + 0.36 * z() * z(); KLATSCH.push([Math.cos(w) * d, Math.sin(w) * d, 0.035 + 0.075 * z(), 0.2 + 0.8 * z(), 0.1 + 0.5 * z(), w]); } }
  function maleSchluss(S, t) {
    const { B, T, U } = view, e = state.ende || {};
    if (S.grund === "seife" || S.grund === "schneemann") { // beide Hände voll Schnee, und dann ins Gesicht
      const k = Math.min(1.16, (view.wz + 0.3) / 2.75), y = K.KAMM + view.wz - 0.24 - 1.72 * k, an = weich(t / 0.25); for (const v of [-1, 1]) { const r = Math.sin(t * 26 + v) * 0.3 * (t < 1.3 ? 1 : 0), hx = v * 0.55 * k + r, hy = lerp(K.KAMM - 1, y + 0.1 + r * v * 0.6, an); glied(g, v * 0.72, K.KAMM - 0.62, hx, hy, v * 0.5, 0.42, e.farbe || "#f08a3c"); scheibe(g, hx, hy, 0.3); voll(g, "#ffffff", 0.06); }
      if (t > 0.2) { g.fillStyle = "#fff"; const n = clamp((t - 0.2) * 1.6, 0, 1); for (const [x, yy, r] of [[0, 0.05, 0.72], [-0.5, -0.2, 0.4], [0.5, -0.1, 0.42], [-0.3, 0.55, 0.42], [0.4, 0.5, 0.4], [0, -0.6, 0.44]]) { scheibe(g, x * k, y + yy * k, r * k * n); g.fill(); } if (t > 1.3) { g.fillStyle = "#22223f"; const zu = t % 0.5 < 0.1 ? 0.02 : 0.11; for (const v of [-1, 1]) { scheibe(g, v * 0.24 * k, y - 0.02, 0.1 * k, zu * k); g.fill(); } } } return;
    }
    // Der Ball wächst, bis er das Bild trifft; dann rinnt der Schnee herunter.
    const an = 0.16; if (t < an) { const u = t / an; ball(g, 0, lerp(4.9, 3, u), lerp(e.riesig ? 1.4 : 0.56, 5, u * u), 0.1); return; }
    const r = clamp(B * 0.72, 5.2, 7.4), u = t - an, auf = Math.min(1, 0.72 + u * 4.5), m = 2.3, LAGEN = [[0.16, "#b9cdec"], [0, "#ffffff"]];
    for (const [tief, farbe] of LAGEN) { g.fillStyle = farbe; g.beginPath(); for (const [x, y, gr, lauf, sp, w] of KLATSCH) {
      const fall = Math.max(0, u - 0.12 - sp * 0.8), yy = m + y * r * auf + fall * fall * (3 + 8 * lauf) + fall * lauf, R = gr * r * auf * Math.max(0, 1 - fall * 0.4), lang = R * (1 + Math.min(1.1, fall * (0.5 + lauf))); if (R <= 0.02 || yy - lang > U) continue;
      if (w === null) { g.moveTo(x * r * auf + R, yy + tief); g.ellipse(x * r * auf, yy + tief, R, lang, 0, 0, TAU); } else { const c = Math.cos(w), d = Math.sin(w); g.moveTo(x * r * auf + R, yy + tief); g.ellipse(x * r * auf, yy + tief, R * (1.9 - fall * 0.9 > 1 ? 1.9 - fall * 0.9 : 1), R, w * Math.max(0, 1 - fall), 0, TAU); }
    } g.fill(); }
    // ein paar Klumpen darin, damit es nach Schnee aussieht
    g.fillStyle = "rgba(160,186,226,.34)"; for (let i = 2; i < 20; i += 3) { const [x, y, gr, lauf, sp] = KLATSCH[i], fall = Math.max(0, u - 0.12 - sp * 0.8), R = gr * r * 0.3 * Math.max(0, 1 - fall * 0.6); scheibe(g, x * r * auf + R, m + y * r * auf + R + fall * fall * (3 + 8 * lauf) + fall * lauf, R, R * 0.6); g.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    if (!S.ereignis.length) return; const st = view.st, T = ton, leise = state.stumm;
    for (const e of S.ereignis) {
      if (e.art === "ende") { schluss(S, e); continue; } if (e.art === "runter") ich.geduckt = true; if (leise) continue; const x = (e.x || 0) * st, k = kern.gross(e.z || 0);
      if (e.art === "wurf") { ich.wurf = 0; ich.wx = e.x; T("schneeballschlacht.wurf", { hoehe: 1.1 - 0.25 * (e.z || 0) }, 30); } else if (e.art === "leer") { ich.leer = 0; T("schneeballschlacht.leer", {}, 200); } else if (e.art === "runter") { ich.wisch = 0; ich.schrieb = e.serie; T("schneeballschlacht.ducken", {}, 120); } else if (e.art === "form") { ich.klopf[e.n - 1] = 1; T("schneeballschlacht.form", { hoehe: 0.86 + 0.05 * e.n }); } else if (e.art === "treffer") {
        const q = e.wer, A = aussehen(q), kk = kern.gross(q.z), M = MASS[A.m], r = x < 0 ? -1 : 1; GEFALLEN.push({ q, A, x, t: 0, r, platz: S.W.plaetze[S.platz % S.W.plaetze.length].hoch.includes(q.deck) ? S.platz : -1 }); zerstieben(x, e.y, kk * 1.25, q.art === kern.ART.GROSSER ? 26 : 18);
        HUETE.push({ art: q.art === kern.ART.SCHNEEMANN ? "pfanne" : q.deine ? "ohren" : A.muetze === "dutt" || A.muetze === "band" ? "nurband" : A.muetze, r: M.r, f: q.art === kern.ART.SCHNEEMANN ? ["#3a3750", "#3a3750"] : A.mfarbe, haar: A.haar, x, y: e.y - 0.5 * kk, vx: r * zufallig(0.6, 2.6) * kk, vy: -zufallig(6, 9) * kk, w: 0, vw: r * zufallig(5, 11), k: kk, boden: q.y !== null ? 0.3 : kern.fuss(q.z) + 0.1, t: 0 }); if (q.deine || q.art === kern.ART.SCHLITTEN) HUETE.pop();
        if (q.art === kern.ART.SCHNEEMANN) zerstieben(x, e.y + 0.6 * kk, kk * 1.8, 20); ich.serieT = 0; ich.schrieb = e.mal; zahl(`+${e.punkte}`, x, e.y - 1.1 * kk, e.mal >= 4 ? "#ffd659" : "#ffffff", 0.6 + Math.min(0.5, e.punkte * 0.018)); T("schneeballschlacht.treffer", { hoehe: (q.art === kern.ART.GROSSER ? 0.72 : 1) * (0.92 + 0.045 * Math.min(10, e.mal)) }, 30); if (e.mal > 1) T("schneeballschlacht.serie", { hoehe: Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17][Math.min(10, e.mal - 2)] / 12) }, 30); ruck(0.22);
      } else if (e.art === "luft") { zerstieben(x, e.y, e.g * (e.riesig ? 2.6 : 1.3), e.riesig ? 30 : 16); ich.serieT = 0; ich.schrieb = e.mal; zahl(`+${e.punkte}`, x, e.y - 0.5, e.mal >= 4 ? "#ffd659" : "#ffffff", 0.58 + Math.min(0.5, e.punkte * 0.018)); T("schneeballschlacht.luft", { hoehe: e.riesig ? 0.7 : 1 }, 30); } else if (e.art === "angeknackt") { zerstieben(x, e.y, e.g * 1.2, 10); T("schneeballschlacht.luft", { hoehe: 0.6, laut: 0.8 }, 30); } else if (e.art === "wankt") { zerstieben(x, e.y, k * 1.2, 14); T("schneeballschlacht.treffer", { hoehe: 0.6, laut: 0.8 }, 30); } else if (e.art === "deckel") { zerstieben(x, e.y, k * 0.8, 10); T("schneeballschlacht.deckel", {}, 40); } else if (e.art === "daneben") { zerstieben(x, e.y, k * 0.75, 7); T("schneeballschlacht.daneben", { laut: 0.5 + 0.5 * k }, 40); } else if (e.art === "kommt") { if (e.wer === kern.ART.GROSSER) T("schneeballschlacht.riese", { laut: 0.7 }); else T("schneeballschlacht.kommt", { hoehe: e.wer === kern.ART.WERFERIN ? 1.25 : 1 }, 60); } else if (e.art === "holt" && e.wer === kern.ART.GROSSER) T("schneeballschlacht.stemmt");
      else if (e.art === "mauer") { ich.knall = 0; const X = zufallig(-1, 1); ich.delle.push({ x: X, r: e.riesig ? 1.2 : zufallig(0.25, 0.5), t: 0 }); zerstieben(X, K.KAMM - 0.3, e.riesig ? 2.2 : 1.1, e.riesig ? 40 : 16); ruck(e.riesig ? 1 : 0.42); T(e.riesig ? "schneeballschlacht.krach" : "schneeballschlacht.wand", {}, 40); zittern(e.riesig ? 40 : 12); } else if (e.art === "weggefegt") for (let i = 0; i < e.n; i += 1) { for (let j = 0; j < 5; j += 1) teil(LIEGT[i], K.KAMM - 0.3, zufallig(-3, 3), zufallig(-8, -2), 0.7, zufallig(0.1, 0.22), "#fff", 16); }
      else if (e.art === "vorbei") T("schneeballschlacht.kommt", { hoehe: 1.5, laut: 0.7 }, 60); else if (e.art === "muetze") { ich.getroffen = 0; ich.ab = { t: 0, x: zufallig(-2.5, 2.5) * st, y: 2 }; ich.wisch = 0; ich.schrieb = 0; zerstieben(0, 4.9, 1.7, 30); ruck(0.95); T("schneeballschlacht.muetze"); zittern([20, 30, 40]); } else if (e.art === "zurueck") { ich.hut = 0.5; ich.hx = x; ich.hy = e.y; T("schneeballschlacht.zurueck"); } else if (e.art === "nachschub") { for (let i = 0; i < 6; i += 1) NACHSCHUB.push({ i, x, y: e.y, t: 0 }); T("schneeballschlacht.nachschub"); } else if (e.art === "da") T("schneeballschlacht.schaben", {}, 200); else if (e.art === "schlitten") T("schneeballschlacht.schlitten"); else if (e.art === "ski") T("schneeballschlacht.ski"); else if (e.art === "deckAb" || e.art === "deckAuf") zerstieben(x, kern.fuss(e.z) + 0.2 * k, k * 0.9, 12, 0.7); else if (e.art === "platz") { zahl(`+${e.punkte}`, 0, 3.5, "#ffd659", 0.9); for (let i = e.hatte; i < K.BAELLE; i += 1) ich.klopf[i] = 1; T("schneeballschlacht.geraeumt", { laut: 0.8 }); }
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, seife: 2.3, schneemann: 2.3 }, ENDE_SONST = 1.9;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund; const q = S.leute.find((p) => p.nr === e.wer?.nr), A = q ? aussehen(q) : null;
    state.ende = { nr: e.wer?.nr || 0, riesig: e.grund === "riese", farbe: e.grund === "schneemann" ? "#5b3f3f" : A?.jacke[0] }; allesLos();
    if (state.stumm) return;
    if (e.grund !== "zeit") { const seife = e.grund === "seife" || e.grund === "schneemann"; ruck(seife ? 0.5 : 1); ton(seife ? "schneeballschlacht.seife" : "schneeballschlacht.ende"); if (!seife) ton("schneeballschlacht.jubel"); }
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
  /*
   * Zwei Orte, sonst nichts: Wer die eigene Mauer hält (Finger im unteren
   * Teil, Leertaste, Pfeil nach unten oder rechte Maustaste), duckt sich,
   * solange er hält. Jeder Tipp darüber wirft sofort genau dorthin. Mit zwei
   * Händen geht beides zugleich: Dann schaut man nur für den Wurf hervor.
   */
  const haelt = new Set(), imFeldFinger = new Set(); const mauerHaelt = () => haelt.size > 0;
  function halten(wer) { const neu = haelt.size === 0; haelt.add(wer); if (neu) handle(TU.DUCKEN); }
  function lassen(wer) { if (haelt.delete(wer) && haelt.size === 0) handle(TU.AUF); }
  const allesLos = () => { const war = haelt.size > 0; haelt.clear(); imFeldFinger.clear(); if (war) handle(TU.AUF); };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // start: Der Tipp, der die Runde beginnt, wirft noch nicht.
  function fingerAn(id, x, y, start = false) { const [wx, wy] = zuWelt(x, y); if (wy > K.KAMM - 0.15) halten(id); else { imFeldFinger.add(id); if (!start) handle(TU.WURF, kern.packe(wx, wy)); } }
  // Wer vom Feld hinunter auf die Mauer rutscht, hält sie.
  function fingerZug(id, x, y) { if (!imFeldFinger.has(id)) return; if (zuWelt(x, y)[1] > K.KAMM + 0.5) { imFeldFinger.delete(id); halten(id); } }
  function fingerAus(id) { imFeldFinger.delete(id); lassen(id); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || !canvas) return; const rechts = event.button === 2; if (event.button > 0 && !rechts) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); if (rechts) halten("rechts"); else fingerAn(event.pointerId, ...ortIm(event), true); } return; }
    if (state.phase !== "spiel" || state.endet) return; if (rechts) halten("rechts"); else fingerAn(event.pointerId, ...ortIm(event));
  });
  // Ist schon eine Maustaste unten, meldet der Browser die zweite nur als Bewegung.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && state.phase === "spiel" && !state.endet) { if (event.button === 2) { if (event.buttons & 2) halten("rechts"); else lassen("rechts"); } else if (event.button === 0) { if (event.buttons & 1) fingerAn(event.pointerId, ...ortIm(event)); else fingerAus(event.pointerId); } if (!(event.buttons & 2)) lassen("rechts"); }
    fingerZug(event.pointerId, ...ortIm(event));
  });
  const aus = (event) => { if (event.pointerType === "mouse") { lassen("rechts"); } fingerAus(event.pointerId); };
  window.addEventListener("pointerup", aus); window.addEventListener("pointercancel", aus);
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const HALTETASTEN = ["Space", "ArrowDown", "KeyS", "ShiftLeft"];
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const taste = HALTETASTEN.includes(event.code); if (!taste && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); if (!event.repeat) { losGehts(); if (taste) halten(event.code); } return; }
    if (state.phase === "spiel") { event.preventDefault(); if (taste && !event.repeat && !state.endet) halten(event.code); }
  });
  document.addEventListener("keyup", (event) => lassen(event.code));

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
  // (jede an einem andern Platz: Dorfplatz, Waldrand, Gasse)
  const DEMO_SAATEN = [9, 90, 150], DEMO_S = 24, demoDa = (S) => S.platz >= demoNr + 1 && S.tick > S.platzAb + 320 && S.serie >= 2 && S.muetze;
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
  function anfang(S) { for (const p of TEILE) p.leben = 0; for (const l of [ZAHLEN, GEFALLEN, HUETE, NACHSCHUB]) l.length = 0; Object.assign(ich, { d: S?.unten ? 1 : 0, wurf: 9, wx: 0, hut: 0, getroffen: 9, ab: null, serieT: 9, wisch: 9, schrieb: 0, knall: 9, delle: [], geduckt: (S?.stand || 1) > 1, leer: 9 }); ich.klopf.fill(0); }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Lautlos und ohne Bild nachrechnen (Spulen, verspätete Züge)
  function stummBis(f) { state.stumm = true; f(); state.stumm = false; if (kern.imUmzug(state.S)) bild.W = null; anfang(state.S); state.punkte = state.S.punkte; shell.setCount(state.punkte); }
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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt sbs-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const MAUS = Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches);
  const PROMPT = MAUS
    ? "Ein Klick wirft genau dorthin. Mit der Leertaste duckst du dich und formst neue Bälle. Im Stehen zählt jeder Treffer mehr."
    : "Ein Tipp wirft genau dorthin. Halte deine Mauer, und du duckst dich und formst neue Bälle. Im Stehen zählt jeder Treffer mehr.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = {
    zeit: "", kind: "Ein Knirps hat dich erwischt", werferin: "Die Werferin war schneller", riese: "Der Riesenball war grösser als du", deckel: "Der mit dem Pfannendeckel hat getroffen",
    oben: "Das Grosi am Fenster trifft besser", seife: "Du wurdest eingeseift", schneemann: "Der Schneemann war gar keiner",
  };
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
      rechnung: [["treffer", "Treffer"], ["luft", "Bälle abgeschossen"], ["platz", "Plätze geschafft"]].filter(([k]) => S.zahl[k]).map(([k, was]) => ({ was, mal: S.zahl[k], punkte: S.teile[k] })),
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Schneeballschlacht", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "snowFight", fassung: "z2", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "snowFight", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const W = state.S.W, z = kern.wuerfel(W.saat), l = []; for (const P of W.plaetze.slice(0, 4)) for (const d of P.d) l.push(`${d.was} ${d.x.toFixed(3)} ${d.z.toFixed(3)}`); while (l.length < n) l.push(z().toFixed(4)); return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSchneeballschlacht = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, mauerHaelt, zuBild, zuWelt, anfang, schluss, ich, vormalen,
    bereit: () => Boolean(g && view.cssW > 0),
    // Zieht gerade eine Böe durch, und ist der nächste Platz schon gemalt?
    uebergang: () => ({ wischt: Boolean(altBild), bereit: Boolean(naechstes?.fertig) }),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
