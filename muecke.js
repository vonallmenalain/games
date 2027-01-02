/*
 * muecke.js – Mücke
 * ---------------------------------------------------------------------------
 * Drei Uhr nachts, und man ist die Mücke. Der Finger auf einer Körperstelle:
 * Sie sitzt dort und saugt, solange er liegt; loslassen, und sie ist weg. Der
 * erste Tropfen zählt 1, der zweite 2, der dritte 3 … Gutgeschrieben wird erst,
 * wer wegfliegt. Merkt er etwas, stockt das Schnarchen, die Hand hebt sich, ihr
 * Schatten wird dichter, sie holt aus und fällt. Lässt man nach dem Ausholen
 * los, trifft er sich selbst, und alles zählt doppelt; fällt sie schon, dreifach.
 * Zwei Hände zählen zusammen. Trifft er, ist die Runde aus.
 *
 * Gestochene Stellen schwellen an und geben eine Weile wenig. Die Nase gibt am
 * schnellsten, der Zeh ist am sichersten. Hat er sich genug geohrfeigt, ist er
 * k. o., und es geht durchs Fenster zum Nächsten: fünf Leute mit eigener Art –
 * Ohrfeige, Schnippfinger, Taschenlampe, Zeitung, zwei Hände, Kissen – und wer
 * nur die Hand hebt, um sich zu kratzen, meint einen nicht. Ohne Blut wird die
 * Mücke matt, sinkt und stürzt ab. Alles an ihnen wird schneller.
 *
 * Gezeichnet ist es als Linolschnitt: Nachtblau, Papier, Rot, und Gelb, sobald
 * Licht brennt. Es gibt keine Bilddateien.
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
    const TU = { START: 0, LANDEN: 1, WEG: 2, SCHLUSS: 7 };

    // -----------------------------------------------------------------------
    // Die Körperstellen. schluck: so viele Schritte braucht ein Tropfen.
    // ruhe: so viel länger geht es, bis er etwas merkt. hand: so viel länger
    // braucht die Hand dorthin.
    // -----------------------------------------------------------------------
    const STELLEN = [
      { name: "stirn", schluck: 28, ruhe: 1, hand: 1 }, { name: "nase", schluck: 20, ruhe: 0.72, hand: 0.86 },
      { name: "wangeL", schluck: 26, ruhe: 1, hand: 1 }, { name: "wangeR", schluck: 26, ruhe: 1, hand: 1 },
      { name: "hals", schluck: 24, ruhe: 0.86, hand: 0.94 }, { name: "bauch", schluck: 32, ruhe: 1.15, hand: 1.1 }, { name: "zeh", schluck: 38, ruhe: 1.4, hand: 1.3 },
    ];
    const GESICHT = [0, 1, 2, 3];
    const linie = (P, t) => { if (t <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i += 1) if (t <= P[i][0]) { const a = P[i - 1], b = P[i]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); } return P[P.length - 1][1]; };
    const K = {
      TAKT_MS,
      KULANZ: 3,             // die Hand liegt schon auf: So viele Schritte gilt Loslassen noch
      EINSTICH: 16,          // so lange geht es nach dem Landen, bis es fliesst
      BEULE: 540,            // so lange ist eine gestochene Stelle geschwollen
      BEULE_X: 1.6,          // … und so viel langsamer fliesst es dort
      LIEGT: 46,             // so lange liegt die Hand nach einer Ohrfeige auf der Stelle
      WECHSEL: 40,           // der Flug ins nächste Zimmer
      SATT: 20, SATT_N: 8,   // ein Tropfen hält so viele Schritte vor, jeder weitere um so viel mehr
      KO: 20, KO_MEHR: 5, KO_MAX: 60, // k. o.: so viele Punkte, beim nächsten so viele mehr
      SCHLAG: 2, SPAET: 3,   // mal so viel: beim Ausholen los, im Fallen los
      BEIDE: 0.45,           // so oft kommt, wo beide Hände wach sind, die zweite gleich hinterher
      LICHT_MERKT: 16,       // so lange steht das Licht auf einem, bis er einen sieht
    };
    // Über die Zeit (Sekunden)
    const KURVE = {
      // Alles an ihm wird schneller: wie lang die vier Teile eines Schlags dauern
      hand: [[0, 1.06], [10, 1], [22, 0.78], [38, 0.58], [58, 0.41], [84, 0.29], [112, 0.205], [148, 0.13], [194, 0.07], [230, 0.045]],
      // … wie bald er etwas merkt
      ruhe: [[0, 1.2], [12, 1.05], [40, 0.9], [80, 0.76], [130, 0.62], [200, 0.48]],
      // … wie rasch ein Tropfen fliesst (je wacher er ist, desto schneller schlägt sein Herz)
      puls: [[0, 1.4], [12, 1.25], [35, 1], [70, 0.74], [110, 0.54], [170, 0.4]],
      // … und wie viele Schritte man es ohne Blut aushält
      hunger: [[0, 480], [30, 400], [70, 320], [130, 230], [220, 160]],
    };
    // Was er tun kann. zuckt: Das Schnarchen stockt, die Finger regen sich. hebt:
    // Die Hand kommt hoch, ihr Schatten fällt. holt: Sie steht über dir. faellt.
    // In holt und faellt gilt Loslassen als ausgewichen – er trifft sich selbst.
    const SCHLAEGE = {
      hand: { zuckt: 36, hebt: 36, holt: 25, faellt: 10, haende: 1 },
      schnipp: { zuckt: 30, hebt: 50, holt: 38, faellt: 5, haende: 1 },
      zeitung: { zuckt: 32, hebt: 44, holt: 18, faellt: 13, haende: 1 },
      klatsch: { zuckt: 34, hebt: 34, holt: 30, faellt: 8, haende: 2 },
      kissen: { zuckt: 40, hebt: 56, holt: 22, faellt: 15, haende: 2 },
      kratzt: { zuckt: 36, hebt: 36, holt: 0, faellt: 64, haende: 1 },
    };
    // Die Leute, zu denen man fliegt. kann: was sie tun, mit Gewicht. voll: so
    // viel Ohrfeigen (×2 zählt zwei, ×3 drei) hält einer aus. links: auch die
    // zweite Hand ist wach. paar: Beide Hände können zugleich unterwegs sein.
    const LEUTE = [
      { wer: "schnauz", voll: 8, links: false, kann: [["hand", 1]] },
      { wer: "wickel", voll: 11, links: true, kann: [["hand", 3], ["schnipp", 3], ["kratzt", 2]], neu: "schnipp" },
      { wer: "camper", voll: 13, links: false, licht: true, kann: [["hand", 4], ["kratzt", 1]] },
      { wer: "reise", voll: 14, links: true, kann: [["zeitung", 4], ["hand", 2], ["schnipp", 1], ["kratzt", 1]], neu: "zeitung" },
      { wer: "karate", voll: 16, links: true, paar: true, kann: [["klatsch", 3], ["hand", 4], ["kratzt", 1]], neu: "klatsch" },
      { wer: "schnauz", voll: 17, links: true, paar: true, wach: true, kann: [["kissen", 3], ["hand", 3], ["zeitung", 2], ["kratzt", 1]], neu: "kissen" },
      { wer: "wickel", voll: 18, links: true, paar: true, wach: true, licht: true, kann: [["hand", 3], ["schnipp", 3], ["klatsch", 2], ["kratzt", 1]] },
      { wer: "camper", voll: 18, links: true, paar: true, wach: true, kann: [["zeitung", 3], ["hand", 3], ["kissen", 2], ["kratzt", 1]] },
      { wer: "reise", voll: 19, links: true, paar: true, wach: true, licht: true, kann: [["zeitung", 3], ["klatsch", 2], ["schnipp", 2], ["hand", 2], ["kratzt", 1]] },
      { wer: "karate", voll: 20, links: true, paar: true, wach: true, kann: [["klatsch", 3], ["hand", 3], ["kissen", 2], ["schnipp", 2], ["kratzt", 1]] },
    ];
    const leute = (nr) => LEUTE[nr < LEUTE.length ? nr : 5 + (nr - 5) % 5];

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        nr: -1, L: null, schlaege: 0, voll: 0, wechsel: 0,
        st: -1, n: 0, summe: 0, rest: 0, seit: 0, schlucke: 0, // die Mücke: wo sie sitzt (−1 fliegt), Tropfen, zusammen, Schritte bis zum nächsten
        bauch: KURVE.hunger[0][1], reiz: 0, schwelle: 0, stiche: 0, angriffe: 0, kennt: {}, zuletzt: "",
        stelle: null, hand: null, licht: null, offen: [], tempo: 1, angriffNr: 0,
        teile: { tropfen: 0, mal: 0, ko: 0 }, ohrfeigen: 0, spaete: 0, besterStich: 0, treffer: null,
      };
      naechster(S); S.wechsel = 0; S.schwelle = 150; return S;
    }
    // Der nächste Schläfer: andere Gewohnheiten, kein Stich, keine Beule
    function naechster(S) {
      S.nr += 1; S.L = leute(S.nr); S.schlaege = 0; S.voll = S.L.voll; S.angriffe = 0; S.stiche = 0; S.reiz = 0; S.zuletzt = "";
      S.stelle = STELLEN.map(() => ({ beule: 0, zu: 0, rot: 0 })); S.hand = [0, 1].map(() => ({ was: "ruht", t: 0, a: null }));
      S.licht = S.L.licht ? { st: -1, von: -1, t: 0, bis: 150, drauf: 0 } : null; S.schwelle = frist(S, 0); S.wechsel = K.WECHSEL;
    }
    const sek = (S) => S.tick / HZ;
    // So lange (Schritte, an einer ruhigen Stelle) saugt man, bis er etwas merkt
    function frist(S) { return (84 + 76 * S.z()) * linie(KURVE.ruhe, sek(S)) * (S.L.wach ? 0.85 : 1) / (1 + 0.05 * Math.max(0, Math.min(S.stiche, 40) - 3)); }

    // Schluss. Was danach kommt, ist nur noch Bild. Was schon ausgewichen ist, zählt.
    function ende(S, grund) { if (S.aus) return; for (const o of S.offen) gutschrift(S, o); S.offen = []; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }
    function gutschrift(S, o) {
      const p = o.summe * Math.max(1, o.mal); S.punkte += p; S.teile.tropfen += o.summe; S.teile.mal += p - o.summe; if (p > S.besterStich) S.besterStich = p;
      S.ereignis.push({ art: "zaehlt", st: o.st, summe: o.summe, mal: o.mal, punkte: p });
    }

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.LANDEN) {
        if (!(p >= 0 && p < STELLEN.length) || S.st === p) return false; if (S.st >= 0) weg(S);
        S.st = p; S.n = 0; S.summe = 0; S.seit = S.tick; S.rest = K.EINSTICH + tropfzeit(S, p); S.stiche += 1; S.schwelle *= 0.97; S.ereignis.push({ art: "sticht", st: p }); return true;
      }
      if (art === TU.WEG) { if (S.st < 0) return false; weg(S); return true; }
      return false;
    }
    const tropfzeit = (S, st) => Math.round(STELLEN[st].schluck * linie(KURVE.puls, sek(S)) * (S.stelle[st].beule > 0 ? K.BEULE_X : 1));
    // Loslassen: Sie ist weg, im selben Augenblick. Jede Hand, die schon über ihr
    // stand, trifft ihn nun selbst – und jede zählt für sich.
    function weg(S) {
      const st = S.st; let mal = 0, letzte = null;
      for (const h of S.hand) if (h.a && h.a.st === st && h.was === "schlaegt" && !h.a.frei && h.a.nr !== letzte?.nr) { const f = h.t >= h.a.fall ? K.SPAET : K.SCHLAG; h.a.frei = true; h.a.mal = f; mal += f; letzte = h.a; }
      S.st = -1; if (S.n > 0) { S.stelle[st].beule = K.BEULE; S.stelle[st].rot += 1; }
      S.ereignis.push({ art: "weg", st, summe: S.summe, mal, nr: letzte ? letzte.nr : 0 });
      if (S.summe > 0) { const o = { st, summe: S.summe, mal, nr: letzte ? letzte.nr : 0 }; if (letzte) S.offen.push(o); else gutschrift(S, o); }
      S.n = 0; S.summe = 0;
    }

    // -----------------------------------------------------------------------
    // Die Hände
    // -----------------------------------------------------------------------
    const ruht = (h) => h.was === "ruht";
    function waehlen(S) {
      const frei = S.hand.filter(ruht).length, l = S.L.kann.filter(([a]) => SCHLAEGE[a].haende <= frei && !(a === "kratzt" && (S.angriffe < 2 || S.zuletzt === "kratzt" || S.hand.some((h) => h.a)))
        && !(a === "kissen" && S.st > 3));
      if (S.L.neu && !S.kennt[S.L.neu] && S.angriffe >= 1 && l.some((x) => x[0] === S.L.neu)) return S.L.neu;
      let g = 0; for (const x of l) g += x[1]; let w = S.z() * g; for (const x of l) { w -= x[1]; if (w < 0) return x[0]; } return "hand";
    }
    // nach: so viele Schritte später als sonst – die zweite Hand gleich hinter der ersten
    function angriff(S, wie = null, nach = 0) {
      const art = wie || waehlen(S), A = SCHLAEGE[art], st = S.st, neu = !S.kennt[art], f = S.tempo * (S.angriffNr === 0 ? 1.5 : S.angriffNr === 1 || neu ? 1.25 : 1); S.kennt[art] = true; S.zuletzt = art;
      let hand = S.L.links && S.z() < 0.5 ? 1 : 0; if (!ruht(S.hand[hand])) hand = 1 - hand;
      const weit = STELLEN[st].hand, r = (x) => Math.max(1, Math.round(x));
      // Wohin er kratzt: eine andere Stelle als die, wo die Mücke sitzt
      let wo = st; if (art === "kratzt") { const l = [2, 3, 4, 5].filter((i) => i !== st); wo = l[Math.floor(S.z() * l.length)]; }
      S.angriffNr += 1; S.angriffe += 1;
      const zuckt = r(A.zuckt * f) + nach, hebt = r(A.hebt * f * weit), holt = A.holt ? r(A.holt * f) : 0, faellt = r(A.faellt * (A.holt ? f : 1));
      const a = { nr: S.angriffNr, art, st: wo, zuckt, hebt: zuckt + hebt, fall: zuckt + hebt + holt, ganz: zuckt + hebt + holt + faellt, frei: false, mal: 0, hand, seit: S.tick };
      for (const i of A.haende === 2 ? [0, 1] : [hand]) S.hand[i] = { was: "zuckt", t: 0, a };
      S.reiz = 0; S.schwelle = frist(S); S.ereignis.push({ art: "zuckt", was: art, hand, st: wo, nr: a.nr });
      if (S.L.paar && art === "hand" && !wie && S.hand.some(ruht) && S.z() < K.BEIDE) angriff(S, "hand", Math.max(2, Math.round(holt * 0.6)));
    }
    function haendeTakt(S) {
      let fertig = 0;
      for (let i = 0; i < 2; i += 1) {
        const h = S.hand[i], a = h.a; if (h.was === "ruht") continue; h.t += 1; const erste = a && (a.hand === i || SCHLAEGE[a.art].haende === 1);
        if (h.was === "zuckt" && h.t >= a.zuckt) { h.was = "hebt"; if (erste) S.ereignis.push({ art: "hebt", was: a.art, hand: i, st: a.st, nr: a.nr }); }
        if (h.was === "hebt" && h.t >= a.hebt) {
          if (a.art === "kratzt") { h.was = "kratzt"; S.ereignis.push({ art: "kratzt", hand: i, st: a.st }); continue; }
          // Ist sie schon weg, lässt er die Hand wieder sinken.
          if (S.st !== a.st) { h.was = "zurueck"; h.t = 0; h.a = null; if (erste) S.ereignis.push({ art: "sinkt", hand: i }); continue; }
          h.was = "schlaegt"; if (erste) S.ereignis.push({ art: "holt", was: a.art, hand: i, st: a.st, nr: a.nr });
        }
        if (h.was === "schlaegt") {
          if (h.t === a.fall && erste) S.ereignis.push({ art: "faellt", was: a.art, hand: i, st: a.st });
          if (a.frei ? h.t >= a.ganz : h.t >= a.ganz + K.KULANZ) { if (!a.da) { a.da = true; einschlag(S, a); if (S.aus) return; if (S.schlaege >= S.voll) fertig = a.nr; } h.was = "liegt"; h.t = 0; }
        }
        else if (h.was === "liegt" && h.t >= Math.round(K.LIEGT * (0.45 + 0.55 * S.tempo) * (a.art === "kissen" ? 1.5 : 1))) { h.was = "zurueck"; h.t = 0; h.a = null; }
        else if (h.was === "kratzt" && h.t >= a.ganz) { h.was = "zurueck"; h.t = 0; h.a = null; }
        else if (h.was === "zurueck" && h.t >= Math.round(26 * (0.4 + 0.6 * S.tempo))) { h.was = "ruht"; h.t = 0; }
      }
      if (fertig) ko(S);
    }
    function einschlag(S, a) {
      if (!a.frei && S.st === a.st) { S.treffer = { was: a.art, st: a.st, summe: S.summe }; S.summe = 0; ende(S, a.art); return; }
      // Sass sie gleich wieder dort, trifft er sie doch.
      if (a.frei && S.st === a.st) { for (const o of S.offen) if (o.nr === a.nr) o.mal = 0; S.treffer = { was: a.art, st: a.st, summe: S.summe }; ende(S, a.art); return; }
      const mal = a.mal || K.SCHLAG; S.schlaege += mal; S.ohrfeigen += 1; if (mal >= K.SPAET) S.spaete += 1;
      for (const i of a.art === "kissen" ? GESICHT : [a.st]) S.stelle[i].zu = Math.round(K.LIEGT * (0.45 + 0.55 * S.tempo) * (a.art === "kissen" ? 1.5 : 1)) + 4;
      S.ereignis.push({ art: "klatsch", was: a.art, st: a.st, hand: a.hand, mal, nr: a.nr });
      for (const o of S.offen) if (o.nr === a.nr) { gutschrift(S, o); o.nr = -1; } S.offen = S.offen.filter((o) => o.nr >= 0);
    }
    // Er hat sich selbst k. o. geschlagen: Durchs Fenster geht es zum Nächsten.
    function ko(S) {
      for (const o of S.offen) gutschrift(S, o); S.offen = []; const p = Math.min(K.KO_MAX, K.KO + K.KO_MEHR * S.nr); if (S.summe > 0) gutschrift(S, { st: S.st, summe: S.summe, mal: 0 }); S.n = 0; S.summe = 0;
      S.punkte += p; S.teile.ko += p; S.ereignis.push({ art: "ko", nr: S.nr, punkte: p }); naechster(S); S.bauch = Math.max(S.bauch, linie(KURVE.hunger, sek(S)) * 0.8); if (S.st >= 0) S.rest = K.EINSTICH + tropfzeit(S, S.st);
      S.ereignis.push({ art: "neu", nr: S.nr, wer: S.L.wer });
    }
    // Die Taschenlampe wandert von Stelle zu Stelle. Wen sie trifft, den sieht er.
    function lichtTakt(S) {
      const L = S.licht; L.t += 1;
      if (L.t >= L.bis) { L.von = L.st; let n = Math.floor(S.z() * STELLEN.length); if (n === L.st) n = (n + 1 + Math.floor(S.z() * 5)) % STELLEN.length; if (S.st >= 0 && S.z() < 0.3) n = S.st; L.st = n; L.t = 0; L.drauf = 0; L.weg = Math.round(34 * (0.5 + 0.5 * S.tempo)); L.bis = L.weg + Math.round((62 + 40 * S.z()) * (0.45 + 0.55 * S.tempo)); S.ereignis.push({ art: "licht", st: n }); }
      if (L.st >= 0 && L.t >= L.weg && S.st === L.st) { L.drauf += 1; if (L.drauf === K.LICHT_MERKT) { S.ereignis.push({ art: "gesehen", st: S.st }); S.reiz = S.schwelle; } }
    }
    function schritt(S) {
      if (S.aus) return; S.tick += 1; S.tempo = linie(KURVE.hand, sek(S));
      for (const q of S.stelle) { if (q.beule > 0) q.beule -= 1; if (q.zu > 0) q.zu -= 1; }
      if (S.wechsel > 0) { S.wechsel -= 1; if (S.wechsel === 0) S.ereignis.push({ art: "da", wer: S.L.wer }); return; }
      haendeTakt(S); if (S.aus || S.wechsel > 0) return;
      if (S.licht) lichtTakt(S);
      // Die Mücke
      if (S.st < 0 || S.stelle[S.st].zu > 0) { S.bauch -= 1; if (S.bauch <= 0) { ende(S, "hunger"); return; } }
      else {
        const q = STELLEN[S.st]; S.rest -= 1;
        if (S.rest <= 0) { S.n += 1; S.summe += S.n; S.schlucke += 1; S.rest = tropfzeit(S, S.st); S.bauch = Math.min(linie(KURVE.hunger, sek(S)), S.bauch + K.SATT + K.SATT_N * S.n); S.ereignis.push({ art: "schluck", st: S.st, n: S.n, summe: S.summe }); }
        // Solange eine Hand unterwegs ist, kommt die zweite nur bei denen, die beide zugleich brauchen können.
        const unterwegs = S.hand.some((h) => h.a && h.a.art !== "kratzt" && h.was !== "liegt");
        if (!unterwegs || S.L.paar) S.reiz += (unterwegs ? 0.7 : 1) / q.ruhe * (S.stelle[S.st].beule > 0 ? 1.25 : 1);
        if (S.reiz >= S.schwelle) { if (S.hand.some(ruht) && (!unterwegs || S.L.paar)) angriff(S); else S.reiz = S.schwelle; }
      }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const WAS = { ruht: 0, zuckt: 1, hebt: 2, schlaegt: 3, liegt: 4, zurueck: 5, kratzt: 6 };
    function abdruck(S) {
      let q = 17; const mix = (z) => { q = Math.imul(q ^ Math.round(z), 16777619) >>> 0; };
      for (const s of S.stelle) { mix(s.beule); mix(s.zu * 64 + s.rot); } for (const h of S.hand) { mix(WAS[h.was] * 4096 + h.t); if (h.a) { mix(h.a.ganz * 1000 + h.a.st); mix(h.a.nr * 8 + h.a.mal); } } if (S.licht) { mix(S.licht.st * 1000 + S.licht.t); mix(S.licht.bis); } for (const o of S.offen) mix(o.summe * 10 + o.mal);
      return [S.tick, S.punkte, S.nr, S.schlaege, S.wechsel, S.st + 1, S.n, S.summe, S.rest, S.bauch, Math.round(S.reiz * 1000), Math.round(S.schwelle * 1000), q];
    }

    // -----------------------------------------------------------------------
    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. Er sieht die Hand erst nach
    // verzug Schritten, schätzt, wann sie aufschlägt, und lässt vorher los.
    //   verzug   so spät sieht er, dass etwas geschieht (Schritte)
    //   streut   so weit liegt sein Loslassen daneben (Schritte)
    //   luft     so viel früher will er weg sein (Schritte)
    //   mut      so oft wartet er auf die Hand, statt beim ersten Zucken zu gehen
    //   traum    so oft merkt er es erst, wenn die Hand schon oben ist
    //   irrt     so oft hält er ein Kratzen für einen Schlag
    //   pause    so lange braucht er bis zur nächsten Stelle
    //   wahl     so gut wählt er sie (0 irgendeine, 1 die beste)
    // -----------------------------------------------------------------------
    const GUETE = {
      neuling: { verzug: 31, streut: 9, luft: 17, mut: 0.6, traum: 0.13, irrt: 0.6, pause: 46, wahl: 0.15 },
      geuebt: { verzug: 20, streut: 5.6, luft: 11, mut: 0.86, traum: 0.045, irrt: 0.25, pause: 24, wahl: 0.6 },
      koenner: { verzug: 14, streut: 3.3, luft: 7, mut: 0.97, traum: 0.012, irrt: 0.07, pause: 13, wahl: 0.9 },
      perfekt: { verzug: 9, streut: 1.1, luft: 4, mut: 1, traum: 0, irrt: 0, pause: 5, wahl: 1 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 40, los: 0, kennt: 0, H: { a: 0, b: 0, c: 0 } }; }
    const glocke = (P) => (P.z() + P.z() + P.z() + P.z() - 2) * 1.73;
    function aussuchen(S, P) {
      let best = 0, wert = -1e9;
      for (let i = 0; i < STELLEN.length; i += 1) { if (S.hand.some((h) => h.a && h.a.frei && h.a.st === i)) continue; const q = S.stelle[i], A = STELLEN[i]; let w = 30 / A.schluck * (0.6 + 0.4 * A.ruhe) - (q.beule > 0 ? 0.5 : 0) - (q.zu > 20 ? 1 : 0) - (S.licht && S.licht.st === i ? 0.5 : 0); w = w * P.wahl + P.z() * (1.15 - P.wahl); if (w > wert) { wert = w; best = i; } } return best;
    }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      if (S.st < 0) { P.los = 0; if (P.warte > 0) { P.warte -= 1; return []; } if (S.wechsel > 12) return []; P.kennt = S.angriffNr; for (const h of S.hand) if (h.a && h.a.frei === false && h.a.st >= 0) P.kennt = Math.min(P.kennt, h.a.nr - 1); return [{ art: TU.LANDEN, p: aussuchen(S, P) }]; }
      // Eine neue Hand?
      const H = S.hand, erst = H[0].a && H[1].a && H[1].a.nr < H[0].a.nr ? 1 : 0;
      for (const h of [H[erst], H[1 - erst]]) if (h.a && h.a.nr > P.kennt) {
        const a = h.a; P.kennt = a.nr; const sieht = a.seit + P.verzug * (0.8 + 0.4 * P.z()) + (P.z() < P.traum ? a.hebt : 0);
        if (a.art === "kratzt") { if (P.z() < P.irrt && !P.los) P.los = Math.round(Math.max(sieht, a.seit + a.zuckt + P.verzug * P.z())); continue; }
        // Wer es nicht wagt, geht, sobald er etwas merkt. Sonst schätzt er den Aufschlag.
        const wann = P.z() < P.mut ? Math.max(sieht, a.seit + a.ganz - P.luft + glocke(P) * P.streut) : sieht + P.z() * 20; P.los = P.los ? Math.min(P.los, Math.round(wann)) : Math.round(wann);
      }
      if (P.los && S.tick >= P.los) { P.los = 0; P.warte = Math.round(P.pause * (0.7 + 0.6 * P.z())); return [{ art: TU.WEG, p: 0 }]; }
      return [];
    }

    return { K, DT, HZ, TU, GUETE, STELLEN, SCHLAEGE, LEUTE, KURVE, GESICHT, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, linie, leute, neueWelt, neuerLauf, naechster, angriff, tropfzeit, tu, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("mck-stage");
  if (document.body.dataset.page !== "muecke" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("mosquitoNight");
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
    ? cloudApi.register({ key: "lernapp.muecke", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  function kulissenAn() { kulissenAus(); stand = [0, 0, 0]; kulissen = ["muecke.fluegel", "muecke.nacht", "muecke.zug"].map((n) => klang()?.kulisse?.(n, { laut: 0 }) || null); }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Ihre Flügel summen tief, solange sie fliegt; wer nichts getrunken hat, summt matter.
  let stand = [0, 0, 0];
  function kulissenTakt(S) {
    if (!kulissen.length || !S) return; const ort = WER[S.L.wer].ort, fliegt = S.st < 0 && !S.aus, v = fliegt ? Math.min(1, Math.hypot(B.m.vx || 0, B.m.vy || 0) / 9) : 0;
    [S.aus ? 0 : fliegt ? 0.34 + 0.26 * v : 0.05, S.aus ? 0.06 : ort === "zelt" ? 0.16 : ort === "zug" ? 0 : 0.07, ort === "zug" ? 0.42 : 0].forEach((z, i) => { const k = kulissen[i]; if (!k) return; const neu = stand[i] + (z - stand[i]) * (i ? 0.03 : 0.25); if (Math.abs(neu - (k.war ?? -1)) > 0.012) { k.war = neu; k.laut?.(neu); } stand[i] = neu; }); if (fliegt) kulissen[0]?.setze?.(0.06 + 0.2 * v + 0.12 * (1 - B.m.b) * B.m.satt);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };
  // ---------------------------------------------------------------------------
  // Der Druck: Linolschnitt bei Nacht. Vier Farben: Tinte, Blau, Papier, Rot –
  // und Gelb, sobald Licht brennt. Umrisse sind unten rechts dicker, Schatten
  // sind Schnitte mit dem Hohleisen (spitz an beiden Enden).
  // Alles hier malt in Einheiten: der Kopf liegt im Nullpunkt und ist etwa drei
  // Einheiten gross, der Körper liegt nach unten (+y).
  // ---------------------------------------------------------------------------
  const TINTE = "#0b1230", N1 = "#131f4a", N2 = "#1f3474", N3 = "#3a5aa6", L1 = "#8fb0d6", L2 = "#c8dbea", PAPIER = "#f0ecdc", HAUT = "#f1e4cc", ROT = "#d5322b", GELB = "#f5c34b";
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // Streuung, die bei jedem Malen gleich ausfällt
  const streu = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const oval = (c, x, y, rx, ry, w = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), w, 0, TAU); };
  // Ein Ding mit Umriss: pfad legt den Weg, farbe füllt ihn.
  function druck(c, pfad, farbe, w = 0.075) {
    c.strokeStyle = TINTE; c.lineJoin = "round"; c.lineCap = "round"; c.lineWidth = w; c.beginPath(); pfad(c); c.stroke();
    c.translate(w * 0.3, w * 0.45); c.beginPath(); pfad(c); c.stroke(); c.translate(-w * 0.3, -w * 0.45);
    c.beginPath(); pfad(c); if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  // Ein Schnitt: von (x, y) in Richtung w, l lang, b dick, k krumm. Mehrere auf einmal füllen.
  function schnitt(c, x, y, l, b, w, k = 0) {
    const co = Math.cos(w), si = Math.sin(w), ex = x + co * l, ey = y + si * l, mx = x + co * l * 0.45 - si * k, my = y + si * l * 0.45 + co * k;
    c.moveTo(x, y); c.quadraticCurveTo(mx - si * b, my + co * b, ex, ey); c.quadraticCurveTo(mx + si * b, my - co * b, x, y);
  }
  const schnitte = (c, farbe, l) => { c.fillStyle = farbe; c.beginPath(); for (const s of l) schnitt(c, ...s); c.fill(); };
  // Ein Feld voller Schnitte, leicht unregelmässig
  function schraffe(c, farbe, x, y, b, h, abstand, l, dick, w, nr = 1) {
    c.fillStyle = farbe; c.beginPath(); let n = nr; const co = Math.cos(w), si = Math.sin(w);
    for (let v = 0; v <= h; v += abstand) for (let u = (Math.round(v / abstand) % 2) * l * 0.5; u <= b; u += l * 1.15) { n += 1; schnitt(c, x + u - si * 0 + (streu(n) - 0.5) * abstand, y + v + (streu(n + 0.5) - 0.5) * abstand * 0.5, l * (0.6 + 0.5 * streu(n + 0.3)), dick * (0.6 + 0.8 * streu(n + 0.7)), w + (streu(n + 0.9) - 0.5) * 0.12); } c.fill();
    return co;
  }
  // Der Druck ist nie ganz satt: feine helle und dunkle Flecken (nur beim Vormalen)
  function korn(c, w, h, menge = 1) {
    const n = Math.round(w * h / 900 * menge); for (const [f, k] of [["rgba(240,236,220,.11)", 0], ["rgba(5,8,26,.16)", 0.5]]) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n; i += 1) { const x = streu(i + k) * w, y = streu(i * 1.7 + k + 3) * h, r = 0.3 + streu(i * 2.3 + k) * 1.1; c.rect(x, y, r * (1 + 2 * streu(i + 9)), r); } c.fill(); }
  }
  const kapsel = (c, x0, y0, x1, y1, r) => { const w = Math.atan2(y1 - y0, x1 - x0); c.moveTo(x0 + Math.cos(w + Math.PI / 2) * r, y0 + Math.sin(w + Math.PI / 2) * r); c.arc(x0, y0, r, w + Math.PI / 2, w + Math.PI * 1.5); c.arc(x1, y1, r, w - Math.PI / 2, w + Math.PI / 2); c.closePath(); };
  const eck = (c, x, y, b, h, r) => { c.moveTo(x + r, y); c.arcTo(x + b, y, x + b, y + h, r); c.arcTo(x + b, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + b, y, r); c.closePath(); };

  // ---------------------------------------------------------------------------
  // Hände: die Handwurzel liegt im Nullpunkt, die Finger zeigen nach oben (−y).
  // Man sieht den Handrücken. s: −1 spiegelt (der Daumen auf der anderen Seite).
  // ---------------------------------------------------------------------------
  // je Finger: Ansatz x, y, Winkel (0 gerade hinauf), Länge, dick
  const HALTUNG = {
    offen: [[-0.32, -0.62, -0.3, 0.52, 0.115], [-0.11, -0.72, -0.09, 0.66, 0.125], [0.11, -0.72, 0.09, 0.62, 0.125], [0.31, -0.62, 0.28, 0.46, 0.11], [-0.36, -0.22, -1.05, 0.46, 0.135]],
    locker: [[-0.3, -0.6, -0.12, 0.3, 0.12], [-0.1, -0.68, -0.03, 0.36, 0.13], [0.11, -0.68, 0.05, 0.34, 0.13], [0.3, -0.58, 0.14, 0.26, 0.115], [-0.34, -0.2, -0.7, 0.34, 0.135]],
    kralle: [[-0.28, -0.6, 0.02, 0.2, 0.125], [-0.1, -0.68, 0, 0.58, 0.125], [0.11, -0.66, 0.02, 0.2, 0.13], [0.3, -0.56, 0.05, 0.15, 0.12], [-0.3, -0.28, -0.25, 0.28, 0.13]],
    schnipp: [[-0.3, -0.56, 0.55, 0.3, 0.125], [-0.08, -0.72, 0.03, 0.44, 0.13], [0.12, -0.7, 0.14, 0.5, 0.125], [0.3, -0.58, 0.3, 0.4, 0.11], [-0.34, -0.26, 0.05, 0.5, 0.14]],
    strecke: [[-0.3, -0.62, -0.1, 0.72, 0.125], [-0.08, -0.72, 0.03, 0.44, 0.13], [0.12, -0.7, 0.14, 0.5, 0.125], [0.3, -0.58, 0.3, 0.4, 0.11], [-0.34, -0.26, -0.5, 0.42, 0.14]],
    griff: [[-0.3, -0.44, 0.1, 0.1, 0.15], [-0.1, -0.5, 0.03, 0.12, 0.155], [0.11, -0.5, -0.03, 0.12, 0.155], [0.31, -0.42, -0.1, 0.1, 0.145], [-0.36, -0.2, 0.5, 0.34, 0.145]],
    kante: [[-0.24, -0.62, -0.03, 0.56, 0.12], [-0.08, -0.7, -0.01, 0.64, 0.125], [0.09, -0.7, 0.01, 0.6, 0.125], [0.25, -0.62, 0.03, 0.46, 0.115], [-0.34, -0.24, -0.35, 0.36, 0.13]],
  };
  function handPfad(c, haltung, s = 1) {
    // Gespiegelt wird die Ebene, nicht die Zahlen: So laufen alle Teilwege gleich herum und decken sich lückenlos.
    c.scale(s, 1); const H = HALTUNG[haltung] || HALTUNG.offen; for (const [x, y, w, l, r] of H) kapsel(c, x, y, x + Math.sin(w) * l, y - Math.cos(w) * l, r);
    c.moveTo(-0.2, 0.16); c.bezierCurveTo(-0.42, 0.02, -0.46, -0.5, -0.34, -0.68); c.bezierCurveTo(-0.16, -0.84, 0.18, -0.84, 0.34, -0.66); c.bezierCurveTo(0.46, -0.46, 0.4, 0, 0.2, 0.16); c.closePath(); c.scale(s, 1);
  }
  function maleHand(c, haltung, s = 1, farbe = HAUT) {
    druck(c, (q) => handPfad(q, haltung, s), farbe, 0.07); const H = HALTUNG[haltung] || HALTUNG.offen;
    // Fingernägel, Knöchel und der Schatten auf der Seite des kleinen Fingers
    c.fillStyle = L2; c.strokeStyle = TINTE; c.lineWidth = 0.022;
    for (const [x, y, w, l, r] of H) { if (l < 0.24) continue; const ex = (x + Math.sin(w) * l) * s, ey = y - Math.cos(w) * l; c.beginPath(); c.ellipse(ex, ey - r * 0.1, r * 0.5, r * 0.58, w * s, 0, TAU); c.fill(); c.stroke(); }
    const l = []; for (let i = 0; i < 4; i += 1) { const [x, y] = H[i]; l.push([(x - 0.05) * s, y + 0.09, 0.1 * s, 0.014, 0.1, 0.02]); } for (let i = 0; i < 5; i += 1) l.push([(0.1 + i * 0.055) * s, -0.5 + i * 0.05, 0.42 - i * 0.05, 0.016, Math.PI / 2 - 0.12 * s]); schnitte(c, N2, l);
  }
  // Der Schatten der Hand: erst wenige Schnitte, dann immer dichter, zuletzt ganz dunkel
  function handSchatten(c, pfad, dicht, gr = 1) {
    c.save(); c.beginPath(); pfad(c); c.clip(); c.fillStyle = TINTE; c.globalAlpha = 0.42 + 0.3 * dicht; const n = 15, h = 2.3 * gr; c.beginPath();
    for (let i = 0; i < n; i += 1) { const y = -1.75 * gr + (i + 0.5) * h / n, b = h / n * (0.12 + 0.95 * dicht) * 0.5; c.rect(-1.5 * gr, y - b, 3 * gr, b * 2); } c.fill(); c.restore();
  }
  // Ein Arm: Schulter → Ellbogen → Handgelenk, Ärmel in zwei Farben
  function maleArm(c, x0, y0, xe, ye, x1, y1, dick, M) {
    const weg = () => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(xe, ye, x1, y1); }; c.lineCap = "butt"; c.lineJoin = "round";
    const dx = x1 - xe, dy = y1 - ye, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; c.fillStyle = TINTE; oval(c, x0, y0, dick / 2 + 0.08, dick / 2 + 0.1); c.fill(); c.strokeStyle = TINTE; c.lineWidth = dick + 0.15; weg(); c.stroke(); c.translate(0.03, 0.045); weg(); c.stroke(); c.translate(-0.03, -0.045); c.fillStyle = M.b || M.a; oval(c, x0, y0, dick / 2, dick / 2); c.fill();
    c.strokeStyle = M.a; c.lineWidth = dick; weg(); c.stroke();
    if (M.b) { c.lineCap = "butt"; c.strokeStyle = M.b; c.setLineDash(M.strich || [0.17, 0.17]); weg(); c.stroke(); c.setLineDash([]); }
    // Bündchen
    c.lineCap = "butt"; c.strokeStyle = TINTE; c.lineWidth = dick + 0.16; c.beginPath(); c.moveTo(x1 - ux * 0.06, y1 - uy * 0.06); c.lineTo(x1 + ux * 0.2, y1 + uy * 0.2); c.stroke(); c.strokeStyle = M.c || L2; c.lineWidth = dick + 0.02; c.beginPath(); c.moveTo(x1 - ux * 0.01, y1 - uy * 0.01); c.lineTo(x1 + ux * 0.14, y1 + uy * 0.14); c.stroke(); c.lineCap = "round";
  }

  // ---------------------------------------------------------------------------
  // Die Schläfer: Kopf und Gesicht. Sie unterscheiden sich in Haar, Bart,
  // Kleidern und Zimmer; die Stellen liegen bei allen am selben Ort.
  // M (Miene): aL, aR Augen 0 zu bis 1 offen · gx, gy Blick · zorn Brauen · mund
  // 0 zu bis 1 offen · wie der Mund steht: schnarcht, grimmig, autsch · platt Backe
  // eingedrückt (−1 links, 1 rechts) · zaus zerzaust · ko
  // ---------------------------------------------------------------------------
  const WER = {
    schnauz: { b: 1, k: 1.02, kinn: 1.04, aermel: { a: L2, b: N3, c: PAPIER }, decke: "streifen", hemd: "streifen", ort: "bett" },
    wickel: { b: 0.95, k: 0.9, kinn: 0.98, aermel: { a: L1, b: PAPIER, c: PAPIER, strich: [0.05, 0.21] }, decke: "blumen", hemd: "punkte", ort: "zimmer" },
    camper: { b: 1, k: 1.05, kinn: 1.02, aermel: { a: N3, b: N1, c: L1, strich: [0.1, 0.1] }, decke: "schlafsack", hemd: "karo", ort: "zelt" },
    reise: { b: 0.92, k: 0.86, kinn: 1.06, aermel: { a: PAPIER, b: L2, c: L2, strich: [0.03, 0.15] }, decke: "wolle", hemd: "weste", ort: "zug" },
    karate: { b: 1.02, k: 1.1, kinn: 1, aermel: { a: PAPIER, b: null, c: L2 }, decke: "wellen", hemd: "gi", ort: "dojo" },
  };
  const AUGE_X = 0.56, AUGE_Y = -0.2;
  function schaedel(c, W) {
    const b = 1.42 * W.b, k = 1.2 * W.k, n = 1.48 * W.kinn; c.moveTo(0, -1.6);
    c.bezierCurveTo(b * 0.68, -1.6, b, -1.06, b, -0.2); c.bezierCurveTo(b, 0.36, k * 1.12, 0.7, k * 0.94, 1.0); c.bezierCurveTo(k * 0.72, n * 0.95, 0.42, n, 0, n);
    c.bezierCurveTo(-0.42, n, -k * 0.72, n * 0.95, -k * 0.94, 1.0); c.bezierCurveTo(-k * 1.12, 0.7, -b, 0.36, -b, -0.2); c.bezierCurveTo(-b, -1.06, -b * 0.68, -1.6, 0, -1.6); c.closePath();
  }
  function locke(c, x, y, r, w) { c.save(); c.translate(x, y); c.rotate(w); druck(c, (q) => eck(q, -r * 1.35, -r * 0.72, r * 2.7, r * 1.44, r * 0.5), L1, 0.055); schnitte(c, TINTE, [-0.8, -0.35, 0.1, 0.55, 0.95].map((i) => [i * r, -r * 0.62, r * 1.2, r * 0.09, Math.PI / 2 + 0.1])); c.restore(); }
  // Hinter dem Kopf: Ohren, Haar, Dutt
  function kopfHinten(c, wer, W, M, haut) {
    const b = 1.42 * W.b;
    if (wer === "wickel") { c.fillStyle = TINTE; oval(c, 0, -0.5, b + 0.22, 1.36); c.fill(); for (const [x, y, w] of [[-1.36, -0.62, 1.25], [1.36, -0.62, -1.25], [-1.44, 0.02, 1.5], [1.44, 0.02, -1.5]]) locke(c, x, y, 0.24, w); }
    if (wer === "karate") { druck(c, (q) => q.ellipse(0.02, -1.78, 0.36, 0.3, 0, 0, TAU), N1, 0.08); schnitte(c, L1, [[-0.18, -1.9, 0.3, 0.02, 0.3, 0.05], [-0.12, -1.76, 0.3, 0.02, 0.2, 0.05]]); for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 1.3, -0.95); q.quadraticCurveTo(s * 1.95, -0.9, s * 2.0, -0.35); q.lineTo(s * 1.78, -0.45); q.quadraticCurveTo(s * 1.66, -0.68, s * 1.3, -0.72); q.closePath(); }, PAPIER, 0.06); }
    if (wer !== "wickel" && wer !== "camper") for (const s of [-1, 1]) { druck(c, (q) => q.ellipse(s * (b + 0.1), 0.02, 0.26, 0.42, s * 0.12, 0, TAU), haut, 0.075); schnitte(c, N2, [[s * (b + 0.14), -0.2, 0.36, 0.05, Math.PI / 2, s * 0.06]]); }
    if (wer === "schnauz") for (const s of [-1, 1]) { const z = M.zaus; druck(c, (q) => { q.moveTo(s * (b - 0.1), -0.72); q.lineTo(s * (b + 0.2 + z * 0.3), -0.92 - z * 0.25); q.lineTo(s * (b + 0.12), -0.62); q.lineTo(s * (b + 0.34 + z * 0.35), -0.58 - z * 0.1); q.lineTo(s * (b + 0.14), -0.38); q.lineTo(s * (b + 0.32 + z * 0.2), -0.22); q.lineTo(s * (b - 0.1), -0.1); q.closePath(); }, N1, 0.05); }
  }
  // Was vor der Stirn und im Gesicht liegt
  function haarVorn(c, wer, W, M) {
    const b = 1.42 * W.b, z = M.zaus;
    if (wer === "schnauz") { c.strokeStyle = TINTE; c.lineCap = "round"; c.lineWidth = 0.045; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.moveTo(-0.34 + i * 0.16, -1.56); c.quadraticCurveTo(-0.1 + i * 0.16, -1.74 - z * 0.25 * (i % 2 ? 1 : 0.5), 0.2 + i * 0.14 + z * 0.2 * (i % 2 ? -1 : 1), -1.58 - z * 0.3); c.stroke(); } schnitte(c, PAPIER, [[-0.75, -1.2, 0.5, 0.05, -0.55, -0.06]]); }
    else if (wer === "wickel") {
      druck(c, (q) => { q.moveTo(-b - 0.02, -0.3); q.bezierCurveTo(-b - 0.1, -1.3, -0.8, -1.86, 0, -1.86); q.bezierCurveTo(0.8, -1.86, b + 0.1, -1.3, b + 0.02, -0.3); q.bezierCurveTo(b - 0.14, -0.86, 0.7, -1.3, 0, -1.3); q.bezierCurveTo(-0.7, -1.3, -b + 0.14, -0.86, -b - 0.02, -0.3); q.closePath(); }, N1, 0.06);
      for (const [x, y, w, i] of [[-0.98, -1.28, -0.75, 0], [-0.36, -1.6, -0.22, 1], [0.36, -1.6, 0.22, 2], [0.98, -1.28, 0.75, 3]]) if (!(z > 0.55 && i === 2) || z > 9) locke(c, x, y - z * 0.1, 0.27, w + z * (i % 2 ? 0.5 : -0.4)); else { c.strokeStyle = TINTE; c.lineWidth = 0.05; c.beginPath(); c.moveTo(0.3, -1.6); c.bezierCurveTo(0.5, -2.1, 0.8, -1.7, 0.9, -2.1); c.stroke(); locke(c, 0.95, -2.12, 0.2, 0.9); }
    } else if (wer === "camper") {
      // Wollmütze, rutscht mit jedem Schlag
      c.save(); c.translate(z * 0.12, -z * 0.1); c.rotate(z * 0.16); druck(c, (q) => { q.moveTo(-b - 0.1, -0.98); q.bezierCurveTo(-b - 0.12, -1.8, -0.7, -2.12, 0, -2.12); q.bezierCurveTo(0.7, -2.12, b + 0.12, -1.8, b + 0.1, -0.98); q.closePath(); }, N2, 0.08);
      schraffe(c, L1, -1.05, -1.84, 2.0, 0.42, 0.14, 0.2, 0.022, Math.PI / 2, 4); druck(c, (q) => eck(q, -b - 0.16, -1.32, 2 * b + 0.32, 0.4, 0.14), L1, 0.07); schnitte(c, N2, Array.from({ length: 15 }, (_, i) => [-1.42 + i * 0.2, -1.26, 0.28, 0.022, Math.PI / 2])); druck(c, (q) => q.arc(0, -2.2, 0.2, 0, TAU), L1, 0.06); c.restore();
    } else if (wer === "reise") {
      druck(c, (q) => { q.moveTo(-b - 0.04, -0.42); q.bezierCurveTo(-b - 0.16, -1.3, -0.9, -1.84, 0.05, -1.82); q.bezierCurveTo(0.95, -1.84, b + 0.14, -1.3, b + 0.04, -0.42); q.bezierCurveTo(b - 0.1, -0.9, 0.98, -1.16, 0.62, -1.26); q.bezierCurveTo(0.1, -1.36, -0.5, -1.3, -0.74, -1.46); q.bezierCurveTo(-0.86, -1.1, -b + 0.1, -0.9, -b - 0.04, -0.42); q.closePath(); }, N2, 0.065);
      schnitte(c, L1, [[-0.5, -1.56, 1.1, 0.03, 0.08, -0.08], [-0.3, -1.68, 0.9, 0.03, 0.1, -0.06], [-1.1, -1.2, 0.5, 0.03, -0.9, -0.04], [0.8, -1.5, 0.5, 0.03, 0.75, -0.05]]);
      if (z > 0.15) { c.strokeStyle = TINTE; c.lineWidth = 0.07; for (const [x, l, d] of [[-0.6, 0.45, -0.3], [-0.3, 0.6, 0.1], [0.2, 0.5, 0.4]]) { c.beginPath(); c.moveTo(x, -1.7); c.quadraticCurveTo(x + d * 0.2, -1.8 - l * z * 0.7, x + d * z, -1.78 - l * z); c.stroke(); } }
    } else if (wer === "karate") {
      druck(c, (q) => { q.moveTo(-b - 0.02, -0.6); q.bezierCurveTo(-b - 0.06, -1.34, -0.8, -1.7, 0, -1.7); q.bezierCurveTo(0.8, -1.7, b + 0.06, -1.34, b + 0.02, -0.6); q.lineTo(b - 0.1, -1.02); q.quadraticCurveTo(0, -1.42, -b + 0.1, -1.02); q.closePath(); }, N1, 0.06); schnitte(c, L1, [[-0.9, -1.24, 0.7, 0.025, -0.62, -0.05], [0.3, -1.6, 0.7, 0.025, 0.62, -0.05], [-0.1, -1.66, 0.4, 0.02, 0.5]]);
      c.save(); c.rotate(z * 0.06); druck(c, (q) => { q.moveTo(-b - 0.05, -1.0); q.quadraticCurveTo(0, -1.5, b + 0.05, -1.0); q.lineTo(b + 0.06, -0.72); q.quadraticCurveTo(0, -1.2, -b - 0.06, -0.72); q.closePath(); }, PAPIER, 0.065); schnitte(c, N3, [[-1.1, -0.98, 0.5, 0.02, -0.35], [0.66, -1.16, 0.5, 0.02, 0.36]]); c.restore();
      if (z > 0.3) { c.strokeStyle = TINTE; c.lineWidth = 0.05; for (const [x, d] of [[-0.9, -0.5], [0.7, 0.5], [0.95, 0.7]]) { c.beginPath(); c.moveTo(x, -1.3); c.quadraticCurveTo(x + d * 0.3, -1.8, x + d * z, -1.7 - z * 0.25); c.stroke(); } }
    }
  }
  function auge(c, x, y, auf, M, s, wer, haut) {
    const rx = 0.35, ry = 0.3;
    if (M.ko) { c.strokeStyle = TINTE; c.lineWidth = 0.055; c.beginPath(); for (let i = 0; i <= 26; i += 1) { const w = i * 0.52 + M.t * 5 * s, r = 0.02 + i * 0.011; c[i ? "lineTo" : "moveTo"](x + Math.cos(w) * r, y + Math.sin(w) * r); } c.stroke(); return; }
    if (auf < 0.08) { // zu: ein schweres Lid
      druck(c, (q) => { q.moveTo(x - rx, y + 0.06); q.quadraticCurveTo(x - rx * 0.6, y - ry * 0.95, x, y - ry * 0.95); q.quadraticCurveTo(x + rx * 0.6, y - ry * 0.95, x + rx, y + 0.06); q.quadraticCurveTo(x, y + ry * 1.15, x - rx, y + 0.06); q.closePath(); }, haut, 0.045);
      c.strokeStyle = TINTE; c.lineWidth = 0.085; c.lineCap = "round"; c.beginPath(); c.moveTo(x - rx, y + 0.06); c.quadraticCurveTo(x, y + ry * 1.15, x + rx, y + 0.06); c.stroke(); if (wer === "wickel") { c.lineWidth = 0.035; for (const q of [-0.7, -0.25, 0.25, 0.7]) { c.beginPath(); c.moveTo(x + q * rx, y + 0.19 - Math.abs(q) * 0.1); c.lineTo(x + q * rx * 1.35, y + 0.34 - Math.abs(q) * 0.12); c.stroke(); } }
      schnitte(c, N3, [[x - 0.2, y - 0.02, 0.4, 0.022, 0.05, -0.05], [x - 0.15, y + 0.4, 0.34, 0.022, 0.05, 0.06]]); return;
    }
    const h = ry * (0.25 + 0.85 * auf), R = Math.min(1.25, 0.9 + auf * 0.3); druck(c, (q) => q.ellipse(x, y, rx * R, h, 0, 0, TAU), PAPIER, 0.06); c.save(); oval(c, x, y, rx * R, h); c.clip();
    const px = x + M.gx * 0.16, py = y + M.gy * 0.12, pr = auf > 1 ? 0.075 : 0.12; oval(c, px, py, pr, pr); c.fillStyle = TINTE; c.fill(); oval(c, px + 0.035, py - 0.04, pr * 0.3, pr * 0.3); c.fillStyle = PAPIER; c.fill();
    if (auf < 0.95) { c.fillStyle = haut; c.fillRect(x - 0.5, y - 0.6, 1, 0.6 - h + 2 * h * (1 - auf) * 0.5); c.fillStyle = TINTE; c.fillRect(x - 0.5, y - h + 2 * h * (1 - auf) * 0.5 - 0.02, 1, 0.065); } c.restore();
    schnitte(c, N3, [[x - 0.22, y + h + 0.1, 0.44, 0.028, 0.04, 0.07]]);
  }
  function mund(c, M, wer) {
    const y = 0.96;
    if (M.wie === "autsch") { const a = 0.24 + 0.06 * Math.sin(M.t * 40); druck(c, (q) => { q.moveTo(-0.42, y - 0.02); q.quadraticCurveTo(-0.2, y - a, 0.02, y - 0.08); q.quadraticCurveTo(0.24, y - a * 0.9, 0.42, y - 0.03); q.quadraticCurveTo(0.34, y + a, 0.02, y + a * 0.9); q.quadraticCurveTo(-0.34, y + a * 1.1, -0.42, y - 0.02); q.closePath(); }, TINTE, 0.05); c.fillStyle = PAPIER; c.beginPath(); c.rect(-0.26, y - 0.1, 0.5, 0.075); c.fill(); return; }
    if (M.wie === "grimmig") { c.strokeStyle = TINTE; c.lineWidth = 0.085; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.34, y + 0.07); c.quadraticCurveTo(-0.05, y - 0.09, 0.34, y + 0.02); c.stroke(); schnitte(c, N3, [[-0.16, y + 0.17, 0.32, 0.03, 0, 0.05]]); return; }
    if (M.wie === "froh") { c.strokeStyle = TINTE; c.lineWidth = 0.085; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.44, y - 0.1); c.quadraticCurveTo(0, y + 0.3, 0.44, y - 0.1); c.stroke(); return; }
    const o = M.mund, rx = 0.17 + o * 0.13, ry = 0.05 + o * 0.25; druck(c, (q) => q.ellipse(M.ko ? 0.08 : 0, y + ry * 0.35, rx, ry, 0, 0, TAU), TINTE, wer === "wickel" ? 0.15 : 0.08);
    if (wer === "wickel") { c.strokeStyle = N3; c.lineWidth = 0.075; oval(c, 0, y + ry * 0.35, rx + 0.02, ry + 0.02); c.stroke(); }
    if (M.ko) { druck(c, (q) => { q.moveTo(-0.02, y + 0.12); q.quadraticCurveTo(-0.06, y + 0.52, 0.16, y + 0.54); q.quadraticCurveTo(0.34, y + 0.5, 0.26, y + 0.1); q.closePath(); }, L1, 0.05); schnitte(c, TINTE, [[0.12, y + 0.18, 0.26, 0.02, 1.5]]); }
  }
  function bart(c, wer, M) {
    const y = 0.72 - M.mund * 0.05, f = M.wie === "autsch" ? 0.1 * Math.sin(M.t * 38) : M.pust * 0.07;
    if (wer === "schnauz") { druck(c, (q) => { q.moveTo(0, y - 0.13); q.bezierCurveTo(0.3, y - 0.3, 0.74, y - 0.12, 1.02, y + 0.16 - f); q.bezierCurveTo(0.78, y + 0.2, 0.34, y + 0.26 - f, 0, y + 0.08); q.bezierCurveTo(-0.34, y + 0.26 - f, -0.78, y + 0.2, -1.02, y + 0.16 - f); q.bezierCurveTo(-0.74, y - 0.12, -0.3, y - 0.3, 0, y - 0.13); q.closePath(); }, N1, 0.055); schnitte(c, L1, [[0.14, y - 0.08, 0.6, 0.024, 0.32, -0.04], [0.1, y + 0.03, 0.5, 0.02, 0.22, -0.02], [-0.14, y - 0.08, 0.6, 0.024, Math.PI - 0.32, 0.04], [-0.1, y + 0.03, 0.5, 0.02, Math.PI - 0.22, 0.02]]); }
    else if (wer === "reise") { for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 0.02, y - 0.03); q.quadraticCurveTo(s * 0.3, y - 0.15, s * 0.56, y + 0.04 - f); q.quadraticCurveTo(s * 0.68, y - 0.06 - f, s * 0.62, y - 0.17 - f); q.quadraticCurveTo(s * 0.8, y + 0.16, s * 0.4, y + 0.15); q.quadraticCurveTo(s * 0.16, y + 0.14, s * 0.02, y + 0.05); q.closePath(); }, N2, 0.04); }
    else if (wer === "karate") { for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 0.06, y - 0.04); q.quadraticCurveTo(s * 0.5, y - 0.12, s * 0.58, y + 0.36); q.lineTo(s * (0.6 + f), y + 0.76); q.quadraticCurveTo(s * 0.42, y + 0.3, s * 0.3, y + 0.1); q.quadraticCurveTo(s * 0.16, y + 0.06, s * 0.06, y + 0.06); q.closePath(); }, N1, 0.035); }
  }
  // Die Nase: Sie steht vor und ist die beste Stelle.
  function nase(c, W, M, haut, wer) {
    const g = wer === "wickel" ? 0.8 : wer === "reise" ? 0.92 : 1, y = 0.26, r = 0.37 * g, q0 = M.platt * 0.2;
    c.strokeStyle = TINTE; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.13 * g, -0.42); c.quadraticCurveTo(-0.2 * g, -0.1, -0.26 * g, 0.08); c.stroke();
    druck(c, (q) => { q.moveTo(q0 - r * 1.04, y + 0.06); q.bezierCurveTo(q0 - r * 1.1, y - r * 0.8, q0 - r * 0.5, y - r, q0, y - r); q.bezierCurveTo(q0 + r * 0.5, y - r, q0 + r * 1.1, y - r * 0.8, q0 + r * 1.04, y + 0.06); q.bezierCurveTo(q0 + r * 1.1, y + r * 0.62, q0 + r * 0.42, y + r * 0.84, q0, y + r * 0.76); q.bezierCurveTo(q0 - r * 0.42, y + r * 0.84, q0 - r * 1.1, y + r * 0.62, q0 - r * 1.04, y + 0.06); q.closePath(); }, haut, 0.062);
    c.fillStyle = TINTE; oval(c, q0 - r * 0.42, y + r * 0.5, 0.075 * g, 0.05 * g, -0.3); c.fill(); oval(c, q0 + r * 0.42, y + r * 0.5, 0.075 * g, 0.05 * g, 0.3); c.fill(); schnitte(c, N3, [[q0 + r * 0.62, y - r * 0.5, r * 0.9, 0.04, 1.5, -0.05], [q0 + r * 0.4, y - r * 0.62, r * 0.7, 0.03, 1.45, -0.04]]); schnitte(c, "#fffdf2", [[q0 - r * 0.56, y - r * 0.2, r * 0.5, 0.05, -1.0, 0.03]]);
  }
  function brille(c, M, wer) {
    if (wer !== "reise") return; c.save(); c.translate(M.zaus * 0.16, M.zaus * 0.1); c.rotate(0.05 + M.zaus * 0.32); c.strokeStyle = TINTE; c.lineWidth = 0.085; for (const s of [-1, 1]) { oval(c, s * 0.56, -0.18, 0.46, 0.44); c.fillStyle = "rgba(200,219,234,.24)"; c.fill(); c.stroke(); schnitte(c, PAPIER, [[s * 0.56 - 0.26, -0.14, 0.32, 0.03, -0.95]]); } c.beginPath(); c.moveTo(-0.13, -0.26); c.quadraticCurveTo(0, -0.38, 0.13, -0.26); c.stroke();
    if (M.zaus > 0.5) { c.lineWidth = 0.028; c.beginPath(); c.moveTo(0.3, -0.5); c.lineTo(0.58, -0.2); c.lineTo(0.5, 0.02); c.moveTo(0.58, -0.2); c.lineTo(0.92, -0.32); c.stroke(); } c.restore();
  }
  // marken: was die Ohrfeigen im Gesicht hinterlassen haben (male), liegt auf der Haut, unter Haar und Bart.
  function maleKopf(c, wer, M, haut, marken) {
    const W = WER[wer]; c.save(); const pl = Math.abs(M.platt); c.scale(1 - pl * 0.05, 1 + pl * 0.035); kopfHinten(c, wer, W, M, haut);
    druck(c, (q) => schaedel(q, W), haut, 0.095); c.save(); c.beginPath(); schaedel(c, W); c.clip();
    // Schatten auf der abgewandten Seite: Schnitte, die dem Gesicht folgen
    const l = []; for (let i = 0; i < 13; i += 1) { const y = -1.15 + i * 0.19, r = 1.42 * W.b * Math.sqrt(Math.max(0.1, 1 - (y / 1.75) * (y / 1.75))); l.push([r + 0.06, y, 0.3 + 0.22 * streu(i + 3) + (i > 7 ? 0.24 : 0), 0.042, Math.PI - 0.22, 0.03]); } for (let i = 0; i < 8; i += 1) l.push([-0.7 + i * 0.2, 1.5 * W.kinn, 0.3 + 0.1 * (i % 2), 0.035, -Math.PI / 2 + (i - 3.5) * 0.1, 0]); schnitte(c, N3, l);
    marken?.(c); c.restore();
    // Backe, in die geschlagen wurde
    if (pl > 0.05) { const s = Math.sign(M.platt); schnitte(c, TINTE, [0, 1, 2].map((i) => [s * (1.02 + i * 0.1), 0.1 + i * 0.22, 0.3, 0.03, s > 0 ? 2.6 : 0.5, 0.05 * s])); }
    if (wer === "camper") { druck(c, (q) => { q.moveTo(-1.36, -0.02); q.bezierCurveTo(-1.56, 0.8, -1.3, 1.42, -0.5, 1.58); q.lineTo(-0.25, 1.7); q.lineTo(0, 1.6); q.lineTo(0.3, 1.72); q.lineTo(0.52, 1.58); q.bezierCurveTo(1.3, 1.42, 1.56, 0.8, 1.36, -0.02); q.bezierCurveTo(1.3, 0.42, 1.28, 0.66, 1.05, 0.78); q.bezierCurveTo(0.6, 0.48, 0.3, 0.52, 0, 0.6); q.bezierCurveTo(-0.3, 0.52, -0.6, 0.48, -1.05, 0.78); q.bezierCurveTo(-1.28, 0.66, -1.3, 0.42, -1.36, -0.02); q.closePath(); }, N1, 0.06); const s = []; for (let i = 0; i < 26; i += 1) { const x = -1.18 + (i % 13) * 0.197, y = i < 13 ? 0.88 + 0.08 * streu(i) : 1.18 + 0.08 * streu(i); if (Math.abs(x) < 0.36 && i < 13) continue; s.push([x, y - (1 - Math.abs(x)) * 0.06, 0.3 + 0.1 * streu(i + 5), 0.03, Math.PI / 2 - x * 0.35, 0.03]); } schnitte(c, L1, s); }
    mund(c, M, wer); bart(c, wer, M); auge(c, -AUGE_X, AUGE_Y, M.aL, M, -1, wer, haut); auge(c, AUGE_X, AUGE_Y, M.aR, M, 1, wer, haut);
    // Brauen
    const dick = wer === "wickel" ? 0.06 : wer === "karate" ? 0.19 : wer === "camper" ? 0.17 : 0.14; for (const s of [-1, 1]) { const hoch = (s < 0 ? M.bL : M.bR) * 0.16, x = s * AUGE_X, y = AUGE_Y - 0.46 - hoch; c.fillStyle = TINTE; c.beginPath(); schnitt(c, x - s * 0.34, y + M.zorn * 0.15 + 0.03, 0.72, dick, s > 0 ? -0.05 - M.zorn * 0.3 : Math.PI + 0.05 + M.zorn * 0.3, s * -0.07); c.fill(); }
    nase(c, W, M, haut, wer); brille(c, M, wer); haarVorn(c, wer, W, M);
    if (M.feder) for (const [x, y, w] of [[-0.9, -1.3, 0.5], [0.5, -1.6, -0.3], [1.1, 0.6, 1.1]]) { c.save(); c.translate(x, y); c.rotate(w); druck(c, (q) => { q.moveTo(0, 0.3); q.quadraticCurveTo(-0.2, 0, 0, -0.34); q.quadraticCurveTo(0.2, 0, 0, 0.3); q.closePath(); }, PAPIER, 0.035); c.restore(); }
    c.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Körper und die fünf Orte. Alles Stille wird vorgemalt.
  // ---------------------------------------------------------------------------
  const LAGE = { schulterX: 1.68, schulterY: 2.06, bauchY: 3.35, deckeY: 3.86, fussX: 0.78, fussY: 5.5 };
  // Muster auf Hemd und Decke, in den schon gesetzten Umriss hinein
  function muster(c, art, x0, y0, x1, y1) {
    const s = [];
    if (art === "streifen") { c.fillStyle = N3; for (let x = x0; x < x1; x += 0.44) { c.beginPath(); c.moveTo(x, y0); c.lineTo(x + 0.2, y0); c.lineTo(x + 0.23, y1); c.lineTo(x - 0.02, y1); c.fill(); } for (let i = 0; i < 40; i += 1) s.push([x0 + streu(i) * (x1 - x0), y0 + streu(i + 7) * (y1 - y0), 0.3, 0.02, Math.PI / 2, 0]); schnitte(c, PAPIER, s); }
    else if (art === "punkte") { c.fillStyle = PAPIER; c.beginPath(); for (let y = y0, r = 0; y < y1; y += 0.3, r += 1) for (let x = x0 + (r % 2) * 0.2; x < x1; x += 0.4) { c.moveTo(x + 0.06, y); c.arc(x, y, 0.062, 0, TAU); } c.fill(); }
    else if (art === "karo") { c.fillStyle = N1; for (let x = x0; x < x1; x += 0.52) c.fillRect(x, y0, 0.2, y1 - y0); c.globalAlpha = 0.75; for (let y = y0; y < y1; y += 0.52) c.fillRect(x0, y, x1 - x0, 0.2); c.globalAlpha = 1; for (let x = x0 + 0.36; x < x1; x += 0.52) s.push([x, y0, y1 - y0, 0.02, Math.PI / 2, 0]); for (let y = y0 + 0.36; y < y1; y += 0.52) s.push([x0, y, x1 - x0, 0.02, 0, 0]); schnitte(c, L1, s); }
    else if (art === "blumen") { for (let y = y0, r = 0; y < y1 + 0.3; y += 0.56, r += 1) for (let x = x0 + (r % 2) * 0.42; x < x1 + 0.3; x += 0.84) { c.fillStyle = r % 2 ? L2 : PAPIER; c.beginPath(); for (let i = 0; i < 5; i += 1) { const w = i * 1.2566 + r + x; c.moveTo(x, y); c.ellipse(x + Math.cos(w) * 0.14, y + Math.sin(w) * 0.14, 0.13, 0.08, w, 0, TAU); } c.fill(); c.fillStyle = N1; oval(c, x, y, 0.07, 0.07); c.fill(); s.push([x + 0.24, y + 0.14, 0.26, 0.05, 0.6, 0.04]); } schnitte(c, L1, s); }
    else if (art === "schlafsack") { for (let y = y0; y < y1; y += 0.42) { s.push([x0, y, x1 - x0, 0.045, 0, 0.05]); for (let x = x0; x < x1; x += 0.3) s.push([x + streu(x + y) * 0.1, y + 0.08, 0.2, 0.03, 1.2, 0.02]); } schnitte(c, TINTE, s); const h = []; for (let y = y0 + 0.12; y < y1; y += 0.42) for (let x = x0; x < x1; x += 0.5) h.push([x, y + 0.02, 0.38, 0.035, 0.05, 0.02]); schnitte(c, L1, h); c.fillStyle = PAPIER; c.fillRect(-0.05, y0, 0.1, y1 - y0); c.fillStyle = TINTE; for (let y = y0; y < y1; y += 0.12) c.fillRect(-0.05, y, 0.1, 0.045); }
    else if (art === "wolle") { c.fillStyle = N1; c.fillRect(x0, y0 + 0.42, x1 - x0, 0.2); c.fillRect(x0, y0 + 0.72, x1 - x0, 0.08); c.fillRect(x0, y1 - 0.5, x1 - x0, 0.2); for (let i = 0; i < 230; i += 1) s.push([x0 + streu(i) * (x1 - x0), y0 + streu(i + 91) * (y1 - y0), 0.16, 0.022, 0.5 + streu(i + 2) * 0.5, 0]); schnitte(c, L1, s); }
    else if (art === "wellen") { c.strokeStyle = PAPIER; c.lineWidth = 0.04; for (let y = y0 + 0.26, r = 0; y < y1 + 0.5; y += 0.25, r += 1) for (let x = x0 + (r % 2) * 0.38; x < x1 + 0.4; x += 0.76) { c.beginPath(); for (const k of [0.36, 0.24, 0.12]) { c.moveTo(x - k, y); c.arc(x, y, k, Math.PI, TAU); } c.stroke(); } }
    else if (art === "gi") { schraffe(c, L2, x0, y0, x1 - x0, y1 - y0, 0.15, 0.24, 0.02, 0.1, 5); }
    else if (art === "weste") { schraffe(c, N3, x0, y0, x1 - x0, y1 - y0, 0.11, 0.2, 0.018, Math.PI / 2, 8); }
  }
  // Hemd mit Kragen, ein Stück hinaufgerutscht
  function maleHemd(c, wer, haut) {
    const h = WER[wer].hemd, farbe = { streifen: L2, punkte: L1, karo: N3, weste: N2, gi: PAPIER }[h], X = LAGE.schulterX;
    druck(c, (q) => { q.moveTo(-0.52, 1.2); q.lineTo(0.52, 1.2); q.lineTo(0.66, 1.95); q.lineTo(-0.66, 1.95); q.closePath(); }, haut, 0.07); schnitte(c, N3, [[-0.42, 1.5, 0.84, 0.05, 0.02, 0.09], [-0.36, 1.66, 0.7, 0.03, 0.02, 0.07], [0.3, 1.3, 0.5, 0.05, 1.4]]);
    const weg = (q) => { q.moveTo(-0.54, 1.74); q.bezierCurveTo(-1.0, 1.72, -X - 0.3, 1.7, -X - 0.34, 2.2); q.bezierCurveTo(-X - 0.34, 2.7, -X - 0.16, 3.0, -X - 0.14, 3.5); q.lineTo(-1.1, 3.52); q.bezierCurveTo(-0.9, 2.86, -0.45, 2.66, 0, 2.66); q.bezierCurveTo(0.45, 2.66, 0.9, 2.86, 1.1, 3.52); q.lineTo(X + 0.14, 3.5); q.bezierCurveTo(X + 0.16, 3.0, X + 0.34, 2.7, X + 0.34, 2.2); q.bezierCurveTo(X + 0.3, 1.7, 1.0, 1.72, 0.54, 1.74); q.quadraticCurveTo(0, 2.16, -0.54, 1.74); q.closePath(); };
    druck(c, weg, farbe, 0.085); c.save(); c.beginPath(); weg(c); c.clip(); muster(c, h, -2.1, 1.66, 2.1, 3.6); const l = []; for (let i = 0; i < 12; i += 1) l.push([1.98, 1.8 + i * 0.15, 0.5 + 0.3 * streu(i), 0.05, Math.PI - 0.1, 0]); schnitte(c, h === "karo" || h === "weste" ? TINTE : N3, l); c.restore();
    if (h === "gi") for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 0.5, 1.7); q.lineTo(s * 0.74, 1.72); q.lineTo(-s * 0.1, 2.72); q.lineTo(-s * 0.3, 2.6); q.closePath(); }, PAPIER, 0.06);
    else if (h === "weste") { druck(c, (q) => { q.moveTo(-0.56, 1.72); q.lineTo(0.56, 1.72); q.lineTo(0, 2.66); q.closePath(); }, PAPIER, 0.05); druck(c, (q) => { q.moveTo(-0.13, 1.94); q.lineTo(0.15, 1.96); q.lineTo(0.34, 2.5); q.lineTo(0.16, 2.78); q.lineTo(-0.02, 2.52); q.closePath(); }, N3, 0.05); schnitte(c, PAPIER, [[0.0, 2.2, 0.26, 0.03, 0.5], [0.05, 2.38, 0.26, 0.03, 0.5]]); for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 0.52, 1.66); q.lineTo(s * 0.66, 1.94); q.lineTo(s * 0.2, 2.08); q.lineTo(s * 0.03, 1.94); q.closePath(); }, PAPIER, 0.05); }
    else { for (const s of [-1, 1]) druck(c, (q) => { q.moveTo(s * 0.56, 1.66); q.lineTo(s * 0.92, 1.9); q.lineTo(s * 0.44, 2.3); q.lineTo(s * 0.02, 2.0); q.closePath(); }, h === "karo" ? L1 : PAPIER, 0.06); c.fillStyle = TINTE; for (const y of [2.28, 2.52]) { oval(c, 0.03, y, 0.055, 0.055); c.fill(); } }
  }
  function maleDecke(c, wer) {
    const d = WER[wer].decke, farbe = { streifen: L1, blumen: N2, schlafsack: N2, wolle: N3, wellen: N2 }[d], y = LAGE.deckeY;
    const weg = (q) => { q.moveTo(-2.3, y + 0.06); q.bezierCurveTo(-1.5, y - 0.2, -0.9, y + 0.12, 0, y - 0.02); q.bezierCurveTo(0.9, y - 0.16, 1.6, y + 0.1, 2.3, y - 0.04); q.bezierCurveTo(2.5, y + 0.6, 2.34, 5.0, 2.2, 5.56); q.bezierCurveTo(1.5, 5.72, 1.3, 5.34, 0.6, 5.5); q.bezierCurveTo(-0.2, 5.7, -1.2, 5.5, -2.16, 5.62); q.bezierCurveTo(-2.4, 5.0, -2.5, 4.6, -2.3, y + 0.06); q.closePath(); };
    druck(c, weg, farbe, 0.095); c.save(); c.beginPath(); weg(c); c.clip(); muster(c, d, -2.6, y - 0.2, 2.6, 5.9);
    const l = []; for (let i = 0; i < 12; i += 1) l.push([2.5, y + 0.1 + i * 0.15, 0.7 + 0.4 * streu(i), 0.055, Math.PI - 0.08, 0.02]); for (let i = 0; i < 9; i += 1) l.push([-0.5 + i * 0.16, 5.7, 0.5 + 0.5 * streu(i + 4), 0.05, -Math.PI / 2 + (i - 4) * 0.08, 0.06]); schnitte(c, TINTE, l);
    // Umschlag
    c.restore(); druck(c, (q) => { q.moveTo(-2.34, y + 0.02); q.bezierCurveTo(-1.5, y - 0.24, -0.9, y + 0.08, 0, y - 0.06); q.bezierCurveTo(0.9, y - 0.2, 1.6, y + 0.06, 2.34, y - 0.08); q.lineTo(2.36, y + 0.26); q.bezierCurveTo(1.6, y + 0.4, 0.9, y + 0.14, 0, y + 0.28); q.bezierCurveTo(-0.9, y + 0.42, -1.5, y + 0.12, -2.36, y + 0.36); q.closePath(); }, d === "schlafsack" ? N3 : d === "wolle" ? PAPIER : L2, 0.065); schnitte(c, N3, Array.from({ length: 16 }, (_, i) => [-2.1 + i * 0.28, y + 0.16 + 0.05 * streu(i), 0.2, 0.022, 1.3]));
  }
  function maleFuss(c, haut, wackel) {
    c.save(); c.translate(LAGE.fussX, LAGE.fussY); c.rotate(0.16 + wackel * 0.5);
    druck(c, (q) => { q.moveTo(-0.24, -0.3); q.bezierCurveTo(-0.3, 0, -0.44, 0.12, -0.42, 0.36); q.bezierCurveTo(-0.3, 0.52, 0.3, 0.46, 0.36, 0.28); q.bezierCurveTo(0.34, 0.1, 0.24, 0, 0.22, -0.3); q.closePath(); }, haut, 0.075);
    for (const [x, y, r] of [[0.33, 0.34, 0.085], [0.2, 0.42, 0.095], [0.05, 0.47, 0.105]]) druck(c, (q) => kapsel(q, x, y - 0.06, x, y + 0.04, r), haut, 0.055);
    druck(c, (q) => kapsel(q, -0.11, 0.42, -0.11, 0.52, 0.11), haut, 0.055); c.save(); c.translate(-0.33, 0.36); c.rotate(wackel); druck(c, (q) => kapsel(q, 0, 0, 0, 0.16, 0.17), haut, 0.065); druck(c, (q) => q.ellipse(0, 0.22, 0.09, 0.08, 0, 0, TAU), L2, 0.03); c.restore(); schnitte(c, N3, [[0.24, -0.1, 0.4, 0.04, 1.3], [0.14, -0.14, 0.34, 0.03, 1.35]]); c.restore();
  }
  function maleBauch(c, haut, atem) {
    const y = LAGE.bauchY, r = 0.9 + atem * 0.07; druck(c, (q) => q.ellipse(0, y, 1.52 + atem * 0.05, r, 0, 0, TAU), haut, 0.085);
    const l = []; for (let i = 0; i < 9; i += 1) l.push([1.5 - Math.abs(i - 4) * 0.07, y - 0.5 + i * 0.13, 0.34 + 0.2 * streu(i), 0.045, Math.PI - 0.12, 0.03]); schnitte(c, N3, l); c.fillStyle = TINTE; c.beginPath(); schnitt(c, -0.02, y + 0.02, 0.24, 0.08, Math.PI / 2, 0.03); c.fill(); schnitte(c, N3, [[-0.16, y + 0.0, 0.34, 0.03, -0.5, -0.09]]);
  }

  // --- Orte. P: Farben, einmal für die Nacht, einmal für dort, wo Licht hinfällt ---
  const NACHT = { boden: N1, linie: "#0a1029", holz: "#1a2a60", bett: "#101a42", laken: "#2b488c", kissen: "#4f72b8", hell: "#5f82c6", zart: "#22356f", ding: "#33529a", dingH: "#6d8fce" };
  const MOND = { boden: "#4565a8", linie: "#1b2b62", holz: "#6283c2", bett: "#26396f", laken: L1, kissen: "#dfeaf0", hell: PAPIER, zart: "#6d8ec8", ding: L2, dingH: PAPIER };
  const LAMPE = { boden: "#a87c36", linie: "#4a3418", holz: "#c79a48", bett: "#5b4020", laken: "#eebf5c", kissen: "#fae7ae", hell: "#fff6d8", zart: "#d2a04a", ding: "#f3d78e", dingH: "#fff6d8" };
  function malKissen(c, P, x = 0, y = -0.35, b = 2.5, h = 1.95) {
    druck(c, (q) => { q.moveTo(x - b, y - h); q.bezierCurveTo(x - b * 0.5, y - h * 0.84, x + b * 0.5, y - h * 0.84, x + b, y - h); q.bezierCurveTo(x + b * 0.9, y - h * 0.4, x + b * 0.9, y + h * 0.4, x + b, y + h); q.bezierCurveTo(x + b * 0.5, y + h * 0.84, x - b * 0.5, y + h * 0.84, x - b, y + h); q.bezierCurveTo(x - b * 0.9, y + h * 0.4, x - b * 0.9, y - h * 0.4, x - b, y - h); q.closePath(); }, P.kissen, 0.1);
    const l = []; for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 5; i += 1) l.push([x + sx * (b - 0.2 - i * 0.05), y + sy * (h - 0.25 - i * 0.02), 0.5 + 0.35 * streu(i + sx), 0.05, Math.atan2(-sy, -sx) + (i - 2) * 0.26, 0.03]); schnitte(c, P.laken, l); schnitte(c, P.hell, [[x - b * 0.5, y - h * 0.72, b * 0.8, 0.045, 0.03, -0.04], [x - b * 0.3, y - h * 0.62, b * 0.5, 0.035, 0.03, -0.03], [x - b * 0.84, y - h * 0.4, h * 0.6, 0.045, Math.PI / 2, 0.05]]);
  }
  const malBett = (c, P, o = {}) => {
    druck(c, (q) => eck(q, -2.86, -2.9, 5.72, 9.5, 0.4), P.bett, 0.12); druck(c, (q) => eck(q, -2.64, -2.62, 5.28, 8.95, 0.35), P.laken, 0.07); const l = []; for (let i = 0; i < 26; i += 1) l.push([-2.5 + streu(i) * 1.1 + (i % 2) * 3.8, 0.9 + streu(i + 20) * 5.0, 0.6 + 0.6 * streu(i + 3), 0.045, (i % 2 ? 2.6 : 0.5) + streu(i + 8) * 0.5, 0.07]); schnitte(c, P.zart, l);
    if (!o.ohne) { druck(c, (q) => eck(q, -3.1, -3.35, 6.2, 0.62, 0.28), P.holz, 0.11); schraffe(c, P.linie, -2.9, -3.2, 5.6, 0.36, 0.12, 0.7, 0.025, 0.02, 3); }
  };
  const diele = (c, P, q, breit = 1.15) => { c.fillStyle = P.boden; c.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); c.fillStyle = P.linie; for (let x = Math.floor(q.x0 / breit) * breit, i = 0; x < q.x1; x += breit, i += 1) { c.fillRect(x - 0.035, q.y0, 0.07, q.y1 - q.y0); for (let y = q.y0 - streu(i + 40) * 4; y < q.y1; y += 4.3) c.fillRect(x, y, breit, 0.06); } schraffe(c, P.zart, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 0.34, 1.3, 0.03, Math.PI / 2, 9); };
  // Dinge am Boden und auf dem Nachttisch; (x, y) die Mitte, aufrecht auf dem Schirm gemalt
  function wecker(c, P) { druck(c, (q) => q.arc(0, 0, 0.5, 0, TAU), P.ding, 0.1); for (const s of [-1, 1]) { druck(c, (q) => q.arc(s * 0.34, -0.56, 0.19, 0, TAU), P.ding, 0.07); } druck(c, (q) => q.arc(0, 0, 0.36, 0, TAU), P.dingH, 0.05); c.strokeStyle = TINTE; c.lineCap = "round"; c.lineWidth = 0.07; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.2, 0.01); c.stroke(); c.lineWidth = 0.05; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.02, -0.28); c.stroke(); }
  function pantoffel(c, P, s = 1) { druck(c, (q) => q.ellipse(0, 0, 0.27, 0.62, 0, 0, TAU), P.zart, 0.08); druck(c, (q) => { q.moveTo(-0.28, 0.02); q.quadraticCurveTo(0, 0.2, 0.28, 0.02); q.bezierCurveTo(0.34, -0.5, 0.16, -0.66, 0, -0.66); q.bezierCurveTo(-0.16, -0.66, -0.34, -0.5, -0.28, 0.02); q.closePath(); }, P.ding, 0.07); if (s > 1) druck(c, (q) => q.arc(0, -0.34, 0.14, 0, TAU), P.dingH, 0.05); schnitte(c, P.linie, [[-0.14, -0.5, 0.4, 0.03, 1.4], [0.02, -0.54, 0.4, 0.03, 1.5]]); }
  function tisch(c, P) { druck(c, (q) => eck(q, -1.15, -1.1, 2.3, 2.2, 0.14), P.holz, 0.1); schraffe(c, P.linie, -1.0, -0.95, 1.9, 1.9, 0.22, 0.8, 0.025, 0.03, 12); }
  function katze(c, P) { druck(c, (q) => { q.ellipse(0, 0, 0.95, 0.72, 0.2, 0, TAU); }, P.bett, 0.08); druck(c, (q) => { q.moveTo(-0.9, 0.5); q.bezierCurveTo(-0.3, 1.1, 0.9, 0.8, 0.86, 0.1); q.bezierCurveTo(0.7, 0.6, -0.2, 0.76, -0.62, 0.36); q.closePath(); }, P.bett, 0.06); druck(c, (q) => { q.moveTo(-0.98, -0.5); q.lineTo(-0.9, -0.16); q.bezierCurveTo(-1.0, 0.3, -0.3, 0.36, -0.32, -0.12); q.lineTo(-0.26, -0.52); q.lineTo(-0.5, -0.34); q.lineTo(-0.74, -0.34); q.closePath(); }, P.bett, 0.06); schnitte(c, P.dingH, [[-0.82, -0.08, 0.16, 0.03, 0.2, 0.03], [-0.54, -0.08, 0.16, 0.03, 0.1, 0.03], [0.1, -0.5, 0.5, 0.04, 0.3, -0.06], [0.2, -0.34, 0.5, 0.04, 0.4, -0.06], [0.24, -0.16, 0.46, 0.04, 0.5, -0.06]]); }
  function buch(c, P) { druck(c, (q) => eck(q, -0.55, -0.4, 1.1, 0.8, 0.06), P.ding, 0.07); schnitte(c, P.linie, [[-0.4, -0.2, 0.34, 0.025, 0], [-0.4, -0.05, 0.34, 0.025, 0], [0.08, -0.2, 0.34, 0.025, 0], [0.08, -0.05, 0.34, 0.025, 0], [0.08, 0.1, 0.3, 0.025, 0], [-0.4, 0.1, 0.34, 0.025, 0], [0, -0.38, 0.76, 0.03, Math.PI / 2]]); }
  function glas(c, P) { druck(c, (q) => q.arc(0, 0, 0.3, 0, TAU), P.zart, 0.06); druck(c, (q) => q.arc(0, 0, 0.19, 0, TAU), P.dingH, 0.04); schnitte(c, PAPIER, [[-0.2, -0.16, 0.24, 0.03, -0.5, -0.03]]); }
  const ORTE = {
    bett: { scheiben: [3, 2], male(c, P, q, ding) {
      diele(c, P, q); druck(c, (k) => eck(k, -6.4, 0.6, 12.8, 5.4, 0.1), P.zart, 0.08); schnitte(c, P.hell, Array.from({ length: 46 }, (_, i) => [(i % 2 ? 6.35 : -6.35), 0.74 + Math.floor(i / 2) * 0.23, 0.4, 0.045, i % 2 ? 0.05 : Math.PI - 0.05])); c.strokeStyle = P.laken; c.lineWidth = 0.09; for (let i = -1; i < 2; i += 2) for (let k = 0; k < 5; k += 1) { const x = i * 4.6, y = 1.3 + k * 1.0; c.beginPath(); c.moveTo(x, y - 0.42); c.lineTo(x + 0.7, y); c.lineTo(x, y + 0.42); c.lineTo(x - 0.7, y); c.closePath(); c.stroke(); }
      malBett(c, P); malKissen(c, P); ding(-4.5, -1.6, -6.4, 1.0, 1.15, (k) => { tisch(k, P); k.save(); k.translate(-0.35, -0.2); wecker(k, P); k.restore(); k.save(); k.translate(0.62, 0.4); glas(k, P); k.restore(); }); ding(4.5, 2.2, 8.4, -1.3, 1, (k) => { k.rotate(0.3); k.translate(-0.4, 0); pantoffel(k, P); k.translate(0.8, 0.3); k.rotate(-0.5); pantoffel(k, P); }); ding(-4.6, 4.3, 8.6, 1.4, 1.2, (k) => katze(k, P)); ding(4.7, -2.2, -6.2, -1.6, 1, (k) => { k.rotate(-0.3); buch(k, P); });
    } },
    zimmer: { scheiben: [2, 2], male(c, P, q, ding) {
      diele(c, P, q, 0.8); druck(c, (k) => k.ellipse(-0.4, 3.4, 6.6, 3.9, 0, 0, TAU), P.zart, 0.09); c.strokeStyle = P.laken; c.lineWidth = 0.1; for (const r of [0.94, 0.8]) { oval(c, -0.4, 3.4, 6.6 * r, 3.9 * r); c.stroke(); } const bl = []; for (let i = 0; i < 28; i += 1) { const w = i / 28 * TAU; bl.push([-0.4 + Math.cos(w) * 5.75, 3.4 + Math.sin(w) * 3.38, 0.4, 0.11, w + 1.9, 0.05]); } schnitte(c, P.hell, bl);
      malBett(c, P, { ohne: true }); druck(c, (k) => k.ellipse(0, -2.95, 3.0, 0.5, 0, Math.PI, TAU), P.ding, 0.1); for (const x of [-2.8, 2.8]) druck(c, (k) => k.arc(x, -3.0, 0.26, 0, TAU), P.dingH, 0.08); malKissen(c, P); ding(-4.5, -1.5, -6.3, 1.0, 1.1, (k) => { tisch(k, P); k.translate(-0.1, -0.1); druck(k, (z) => eck(z, -0.6, -0.34, 1.2, 0.76, 0.2), P.ding, 0.09); druck(k, (z) => kapsel(z, -0.6, -0.34, 0.6, -0.34, 0.19), P.dingH, 0.08); druck(k, (z) => z.arc(0, 0.1, 0.22, 0, TAU), P.dingH, 0.05); });
      ding(4.5, 1.9, 8.3, -1.2, 1, (k) => { k.rotate(-0.2); k.translate(-0.4, 0); pantoffel(k, P, 2); k.translate(0.8, -0.2); k.rotate(0.4); pantoffel(k, P, 2); }); ding(4.5, -1.9, 8.5, 1.5, 1.05, (k) => { druck(k, (z) => eck(z, -0.7, -0.5, 1.4, 1.1, 0.12), P.ding, 0.08); schraffe(k, P.linie, -0.56, -0.36, 1.1, 0.8, 0.16, 0.26, 0.025, 0.4, 2); });
    } },
    zelt: { zelt: true, male(c, P, q, ding) {
      c.fillStyle = P.boden; c.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); schraffe(c, P.zart, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 0.24, 0.34, 0.035, Math.PI / 2 - 0.15, 21);
      // Zeltboden und Wände, die oben zusammenlaufen
      druck(c, (k) => eck(k, -5.2, -4.2, 10.4, 11.8, 0.3), P.bett, 0.14); for (const s of [-1, 1]) { const l = []; for (let i = 0; i < 17; i += 1) l.push([s * 5.1, -3.9 + i * 0.68, 2.1, 0.07, s > 0 ? Math.PI + 0.12 : -0.12, s * 0.12]); schnitte(c, P.holz, l); druck(c, (k) => { k.moveTo(s * 5.2, -4.2); k.lineTo(s * 3.1, -3.7); k.lineTo(s * 3.1, 7.1); k.lineTo(s * 5.2, 7.6); k.closePath(); }, null, 0.07); }
      for (const [x, y] of [[-5.2, -4.2], [5.2, -4.2], [-5.2, 7.6], [5.2, 7.6]]) { c.strokeStyle = P.hell; c.lineWidth = 0.06; c.beginPath(); c.moveTo(x, y); c.lineTo(x * 1.35, y * 1.28); c.stroke(); }
      druck(c, (k) => eck(k, -2.6, -2.7, 5.2, 9.3, 0.5), P.laken, 0.1); schnitte(c, P.zart, Array.from({ length: 31 }, (_, i) => [-2.5, -2.4 + i * 0.29, 5.0, 0.04, 0, 0])); malKissen(c, { ...P, kissen: P.ding }, 0, -0.6, 2.2, 1.6);
      ding(-4.1, -1.9, -3.9, 1.9, 0.9, (k) => { druck(k, (z) => eck(z, -0.42, -0.5, 0.84, 1.0, 0.16), P.dingH, 0.09); druck(k, (z) => eck(z, -0.52, 0.42, 1.04, 0.26, 0.08), P.ding, 0.07); druck(k, (z) => eck(z, -0.52, -0.7, 1.04, 0.26, 0.08), P.ding, 0.07); k.strokeStyle = TINTE; k.lineWidth = 0.07; k.beginPath(); k.arc(0, -0.7, 0.42, Math.PI, TAU); k.stroke(); }); ding(4.2, 2.6, 7.6, -1.6, 1.0, (k) => { for (const s of [-1, 1]) { k.save(); k.translate(s * 0.42, s * 0.14); k.rotate(s * 0.14); druck(k, (z) => { z.moveTo(-0.28, 0.7); z.bezierCurveTo(-0.34, 0, -0.34, -0.7, 0, -0.74); z.bezierCurveTo(0.34, -0.7, 0.34, 0, 0.28, 0.7); z.quadraticCurveTo(0, 0.86, -0.28, 0.7); z.closePath(); }, P.ding, 0.09); schnitte(k, TINTE, [0, 1, 2, 3].map((i) => [-0.16, -0.3 + i * 0.2, 0.34, 0.035, 0.1])); k.restore(); } }); ding(-4.2, 3.4, 7.8, 1.7, 1.15, (k) => { druck(k, (z) => eck(z, -0.75, -0.85, 1.5, 1.7, 0.4), P.holz, 0.1); druck(k, (z) => eck(z, -0.55, 0.05, 1.1, 0.7, 0.16), P.ding, 0.07); schnitte(k, P.linie, [[-0.5, -0.5, 1.0, 0.06, 0], [-0.3, -0.84, 0.9, 0.07, 1.57], [0.3, -0.84, 0.9, 0.07, 1.57]]); });
    } },
    zug: { scheiben: [1, 2], zug: true, male(c, P, q, ding) {
      c.fillStyle = P.holz; c.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); schraffe(c, P.linie, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 0.2, 1.5, 0.03, 0.02, 5); c.fillStyle = P.linie; for (let y = Math.floor(q.y0 / 2.6) * 2.6; y < q.y1; y += 2.6) c.fillRect(q.x0, y, q.x1 - q.x0, 0.09);
      // Gang mit Läufer, Leiste, Schrauben
      for (const s of [-1, 1]) { druck(c, (k) => eck(k, s > 0 ? 3.05 : -3.55, q.y0 - 1, 0.5, q.y1 - q.y0 + 2, 0.08), P.ding, 0.09); c.fillStyle = TINTE; for (let y = Math.ceil(q.y0); y < q.y1; y += 1.3) { oval(c, s * 3.3, y, 0.07, 0.07); c.fill(); } }
      druck(c, (k) => eck(k, -2.78, -3.1, 5.56, 9.9, 0.3), P.bett, 0.12); druck(c, (k) => eck(k, -2.6, -2.9, 5.2, 9.4, 0.25), P.laken, 0.07); schraffe(c, P.zart, -2.4, 0.8, 4.8, 5.2, 0.4, 0.7, 0.04, 0.4, 7); malKissen(c, P, 0, -0.5, 2.35, 1.7);
      ding(-4.9, -1.4, -5.0, 1.5, 1.0, (k) => { druck(k, (z) => eck(z, -1.0, -0.72, 2.0, 1.44, 0.14), P.ding, 0.1); for (const x of [-0.6, 0.6]) druck(k, (z) => z.rect(x - 0.09, -0.72, 0.18, 1.44), P.zart, 0.04); k.strokeStyle = TINTE; k.lineWidth = 0.09; k.beginPath(); k.moveTo(-0.28, -0.74); k.quadraticCurveTo(0, -1.1, 0.28, -0.74); k.stroke(); }); ding(4.9, 2.6, 8.4, -1.4, 1, (k) => { for (const s of [-1, 1]) { k.save(); k.translate(s * 0.4, s * 0.1); k.rotate(s * 0.1); druck(k, (z) => { z.moveTo(-0.25, 0.66); z.bezierCurveTo(-0.34, 0, -0.26, -0.74, 0, -0.76); z.bezierCurveTo(0.26, -0.74, 0.34, 0, 0.25, 0.66); z.closePath(); }, P.bett, 0.08); schnitte(k, P.dingH, [[-0.1, -0.5, 0.3, 0.05, 1.3, 0.04]]); k.restore(); } }); ding(4.9, -1.8, 8.4, 1.5, 1, (k) => { druck(k, (z) => z.ellipse(0, 0, 0.95, 0.8, 0, 0, TAU), P.bett, 0.09); druck(k, (z) => z.ellipse(0, -0.04, 0.55, 0.45, 0, 0, TAU), P.zart, 0.08); schnitte(k, P.dingH, [[-0.7, -0.4, 0.6, 0.05, -0.6, -0.06]]); });
    } },
    dojo: { scheiben: [3, 4], male(c, P, q, ding) {
      c.fillStyle = P.holz; c.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); schraffe(c, P.zart, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0, 0.13, 0.8, 0.02, 0, 31); c.fillStyle = P.linie; for (let x = Math.floor(q.x0 / 4.2) * 4.2 + 2.1; x < q.x1; x += 4.2) c.fillRect(x - 0.14, q.y0, 0.28, q.y1 - q.y0); for (let y = Math.floor(q.y0 / 4.6) * 4.6 - 0.6; y < q.y1; y += 4.6) c.fillRect(q.x0, y, q.x1 - q.x0, 0.14);
      druck(c, (k) => eck(k, -2.75, -2.8, 5.5, 9.5, 0.55), P.laken, 0.11); schraffe(c, P.zart, -2.5, -2.5, 5.0, 8.6, 0.5, 0.8, 0.045, 0.3, 17); malKissen(c, P, 0, -0.5, 2.2, 1.6);
      ding(-4.4, -1.3, -5.6, 1.4, 1.1, (k) => { for (const s of [-1, 1]) { k.save(); k.translate(s * 0.56, s * 0.12); k.rotate(s * 0.22); druck(k, (z) => { z.moveTo(-s * 0.48, -0.66); z.lineTo(s * 0.5, -0.66); z.lineTo(s * 0.5, 0.66); z.lineTo(-s * 0.48, 0.66); z.lineTo(-s * 0.36, 0.3); z.lineTo(-s * 0.56, 0.05); z.lineTo(-s * 0.34, -0.25); z.closePath(); }, P.ding, 0.09); schraffe(k, P.linie, -0.4, -0.5, 0.7, 0.9, 0.2, 0.5, 0.025, 1.5, 3); k.restore(); } }); ding(4.5, 2.6, 8.3, -1.3, 1.05, (k) => { druck(k, (z) => eck(z, -0.8, 0.3, 1.6, 0.42, 0.08), P.ding, 0.09); k.strokeStyle = TINTE; k.lineWidth = 0.17; k.lineCap = "round"; k.beginPath(); k.moveTo(0, 0.3); k.bezierCurveTo(-0.3, 0, 0.4, -0.2, 0, -0.6); k.stroke(); for (const [x, y, r] of [[-0.35, -0.5, 0.34], [0.42, -0.3, 0.3], [0.05, -0.86, 0.34]]) druck(k, (z) => z.ellipse(x, y, r * 1.25, r * 0.75, 0, 0, TAU), P.zart, 0.07); }); ding(4.5, -1.9, 8.4, 1.6, 1, (k) => { k.strokeStyle = TINTE; k.lineWidth = 0.34; k.lineCap = "round"; const w = () => { k.beginPath(); k.moveTo(-0.9, 0.4); k.bezierCurveTo(-0.3, -0.7, 0.3, 0.7, 0.9, -0.3); }; w(); k.stroke(); k.strokeStyle = P.bett; k.lineWidth = 0.22; w(); k.stroke(); });
    } },
  };
  // Mondlicht durch ein Fenster: [Spalten, Zeilen] Scheiben, schräg über das Bett gelegt
  function scheibenWeg(c, O) {
    if (O.zelt) { c.moveTo(-0.4, -7.5); c.lineTo(4.2, 8.5); c.lineTo(-3.4, 8.5); c.closePath(); return; }
    const [n, m] = O.scheiben, ux = 5.3, uy = 0.9, vx = -1.35, vy = 7.6, x0 = -1.75, y0 = -3.5, l = 0.05; for (let i = 0; i < n; i += 1) for (let k = 0; k < m; k += 1) { const a = i / n + l / n * 1.2, b = (i + 1) / n - l / n * 1.2, d = k / m + l / m, e = (k + 1) / m - l / m; [[a, d], [b, d], [b, e], [a, e]].forEach(([s, t], j) => c[j ? "lineTo" : "moveTo"](x0 + ux * s + vx * t, y0 + uy * s + vy * t)); c.closePath(); }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit; (ox, oy) die Mitte des Kopfes. Im Querformat
  // liegt der Schläfer quer (w = −90°), der Kopf ist ein Stück aufgerichtet (kw).
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 60, ox: 0, oy: 0, oben: 56, quer: false, w: 0, kw: 0, kx: 0, ky: 0, kz: 1 };
  function buildPlatz() {
    const platz = shell.el("div", "mck-platz"); feld = shell.el("div", "mck-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "mck-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH * 1.12;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); BILDER.clear(); vormalen();
  }
  // Der Ausschnitt: überall derselbe Schläfer, vom Scheitel bis zum grossen Zeh.
  const WELT = { oben: -2.5, unten: 6.35, halb: 2.86 };
  function planen() {
    const H = view.cssH - view.oben, lang = WELT.unten - WELT.oben;
    if (view.quer) { view.w = -Math.PI / 2; view.kw = 0.86; view.s = Math.min(view.cssW / (lang + 0.5), H / (2 * WELT.halb + 0.1)); view.ox = (view.cssW - lang * view.s) / 2 - WELT.oben * view.s; view.oy = view.oben + H / 2; }
    else { view.w = 0; view.kw = 0; view.s = Math.min(view.cssW / (2 * WELT.halb - 0.06), H / (lang + 0.1)); view.ox = view.cssW / 2; view.oy = view.oben + (H - lang * view.s) / 2 - WELT.oben * view.s; }
    view.co = Math.cos(view.w); view.si = Math.sin(view.w);
  }
  // Körper → Bild (mit Kamera) und zurück
  function zuBild(x, y) { const a = view.ox + view.s * (view.co * x - view.si * y), b = view.oy + view.s * (view.si * x + view.co * y), mx = view.cssW / 2, my = view.cssH / 2; return [mx + (a - mx) * view.kz + view.kx, my + (b - my) * view.kz + view.ky]; }
  function zuWelt(X, Y) { const mx = view.cssW / 2, my = view.cssH / 2, a = (X - view.kx - mx) / view.kz + mx - view.ox, b = (Y - view.ky - my) / view.kz + my - view.oy; return [(view.co * a + view.si * b) / view.s, (-view.si * a + view.co * b) / view.s]; }
  // Kopf → Körper: gedreht um den Hals
  const HALS = 1.3, kopfDreh = { w: 0, x: 0, y: 0 };
  function kopfPunkt(x, y, w = view.kw + kopfDreh.w) { const c = Math.cos(w), s = Math.sin(w), v = y - HALS; return [c * x - s * v + kopfDreh.x, s * x + c * v + HALS + kopfDreh.y]; }
  // Wo die Stellen liegen: die ersten vier am Kopf, die anderen am Körper
  const PUNKT = [[0, -0.98], [0, 0.2], [-0.98, 0.42], [0.98, 0.42], [0.02, 1.84], [0, 3.3], [0.5, 6.0]];
  const ortVon = (st, ruhig0 = false) => (st < 4 ? kopfPunkt(PUNKT[st][0], PUNKT[st][1], ruhig0 ? view.kw : undefined) : PUNKT[st]);
  // Welche Stelle liegt unter (X, Y)? Die nächste, grosszügig. Ein Finger liegt meist etwas unter dem, was er meint.
  function stelleBei(X, Y, touch = false) {
    const tief = touch ? Math.min(20, view.s * 0.18) : 0; let best = -1, d = 1e9; for (let i = 0; i < PUNKT.length; i += 1) { const [x, y] = ortVon(i, true), [a, b] = zuBild(x, y), q = Math.hypot(a - X, b - (Y - tief)); if (q < d) { d = q; best = i; } }
    return d < Math.max(1.5 * view.s, 62) ? best : -1;
  }
  const koerperLage = (c) => { const d = view.dpr, mx = view.cssW / 2, my = view.cssH / 2, k = view.kz; c.transform(k, 0, 0, k, mx * (1 - k) + view.kx, my * (1 - k) + view.ky); c.translate(view.ox, view.oy); c.rotate(view.w); c.scale(view.s, view.s); return d; };

  // Vorgemalt: je Ort der Grund, je Schläfer Hemd und Decke. Der nächste Ort wird
  // in kleinen Stücken vorbereitet, während man spielt.
  const BILDER = new Map(); let folgt = null;
  const ortName = (L) => `${WER[L.wer].ort}${L.wach ? "L" : ""}`;
  // Gemalt wird in Stücken: bild.rest sind die, die noch fehlen. So stockt nichts, wenn der Nächste dran ist.
  function grundBild(L) {
    const name = ortName(L); if (BILDER.has(name)) return BILDER.get(name); const O = ORTE[WER[L.wer].ort], rand = Math.ceil(Math.max(0.5 * view.s, 58)), w = view.cssW + 2 * rand, h = view.cssH + 2 * rand, b = leinwand(w * view.dpr, h * view.dpr), c = b.getContext("2d"), bild = { b, rand, rest: [] }; BILDER.set(name, bild);
    const q = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }, kx = view.kx, ky = view.ky, kz = view.kz; view.kx = view.ky = 0; view.kz = 1; for (const [X, Y] of [[-rand, -rand], [w, -rand], [-rand, h], [w, h]]) { const [x, y] = zuWelt(X, Y); q.x0 = Math.min(q.x0, x - 0.2); q.x1 = Math.max(q.x1, x + 0.2); q.y0 = Math.min(q.y0, y - 0.2); q.y1 = Math.max(q.y1, y + 0.2); } view.kx = kx; view.ky = ky; view.kz = kz;
    c.setTransform(view.dpr, 0, 0, view.dpr, rand * view.dpr, rand * view.dpr); c.translate(view.ox, view.oy); c.rotate(view.w); c.scale(view.s, view.s);
    // Dinge stehen auf dem Schirm aufrecht; je Format an einem anderen Ort: (x, y) hoch, (längs, quer) im Querformat.
    const ding = (x, y, lang, quer, gr, male) => { c.save(); if (view.quer) c.translate(quer, lang); else c.translate(x, y); c.rotate(-view.w); c.scale(gr, gr); male(c); c.restore(); };
    bild.rest = [
      () => { c.save(); O.male(c, NACHT, q, ding); c.restore(); },
      () => { c.save(); c.beginPath(); if (L.wach) c.arc(-0.6, 0.4, 6.1, 0, TAU); else scheibenWeg(c, O); c.clip(); O.male(c, L.wach ? LAMPE : MOND, q, ding); c.restore(); if (L.wach) { c.strokeStyle = TINTE; c.globalAlpha = 0.25; c.lineWidth = 0.9; c.beginPath(); c.arc(-0.6, 0.4, 5.65, 0, TAU); c.stroke(); c.globalAlpha = 1; } },
      () => { c.setTransform(1, 0, 0, 1, 0, 0); korn(c, b.width, b.height, 0.8); },
    ]; return bild;
  }
  const hautVon = (L) => (L.wach ? "#f8dda2" : HAUT);
  function kleiderBild(L) {
    const name = `k-${L.wer}${L.wach ? "L" : ""}`; if (BILDER.has(name)) return BILDER.get(name); const d = view.s * view.dpr, teil = (x0, y0, b, h, male) => { const k = view.quer ? leinwand(h * d, b * d) : leinwand(b * d, h * d), c = k.getContext("2d"); if (view.quer) c.setTransform(0, -d, d, 0, -y0 * d, (x0 + b) * d); else c.setTransform(d, 0, 0, d, -x0 * d, -y0 * d); c.lineJoin = c.lineCap = "round"; male(c); return { k, x0, y0, b, h }; }, bild = { hemd: null, decke: null, arm: [null, null], rest: [] }; BILDER.set(name, bild);
    bild.rest = [() => { bild.hemd = teil(-2.3, 1.05, 4.6, 2.65, (c) => maleHemd(c, L.wer, hautVon(L))); }, () => { bild.decke = teil(-2.75, 3.45, 5.5, 2.5, (c) => maleDecke(c, L.wer)); }, ...[0, 1].map((i) => () => { const p = ruheOrt(i), x0 = Math.min(p.x - 0.95, i ? 1.2 : -3.1), x1 = Math.max(p.x + 0.95, i ? 3.1 : -1.2); bild.arm[i] = teil(x0, p.y - 1.75, x1 - x0, LAGE.schulterY + 0.75 - p.y + 1.75, (c) => maleArmHand(c, { wer: L.wer }, i, p, hautVon(L))); })]; return bild;
  }
  // Aufgelegt wird Punkt auf Punkt: Im Querformat ist es schon gedreht gemalt, und
  // solange die Kamera nicht näher rückt, wird nur kopiert statt neu gerechnet.
  function legen(c, t) {
    if (!t) return; const m = c.getTransform(), x = t.x0 + (view.quer ? t.b : 0), X = m.a * x + m.c * t.y0 + m.e, Y = m.b * x + m.d * t.y0 + m.f, k = Math.hypot(m.a, m.b) / (view.s * view.dpr), eins = Math.abs(k - 1) < 0.002;
    c.save(); c.setTransform(eins ? 1 : k, 0, 0, eins ? 1 : k, eins ? Math.round(X) : X, eins ? Math.round(Y) : Y); c.drawImage(t.k, 0, 0); c.restore();
  }
  const stueck = (L) => { const b = [grundBild(L), kleiderBild(L)].find((q) => q.rest.length); if (b) b.rest.shift()(); return Boolean(b); }, sofort = (L) => { while (stueck(L)); };
  function vormalen() { const S = lauf(); if (S) sofort(S.L); if (S) vorbereiten(S); }
  function vorbereiten(S) { folgt = kern.leute(S.nr + 1); const noetig = [S.L, folgt].flatMap((L) => [ortName(L), `k-${L.wer}${L.wach ? "L" : ""}`]); for (const k of [...BILDER.keys()]) if (BILDER.size > 6 && !noetig.includes(k)) BILDER.delete(k); }

  // ---------------------------------------------------------------------------
  // Was nur das Bild weiss: Miene, Haar, Abdrücke, wo die Mücke fliegt
  // ---------------------------------------------------------------------------
  const figurNeu = (L) => ({ L, wer: L.wer, schlag: 0, marken: [], feder: false, ko: false, schreck: 0, benommen: 0, atem: 0.2, stoss: 0, zausig: 0, vor: [null, null], M: { aL: 0, aR: 0, gx: 0, gy: 0, zorn: 0.1, mund: 0, wie: "schnarcht", platt: 0, zaus: 0, ko: false, t: 0, bL: 0, bR: 0, pust: 0, feder: false } });
  const B = { F: null, alt: null, m: { x: 1.4, y: 0.4, zx: 1.4, zy: 0.4, b: 0.5, puls: 0, da: 0, blick: -1, weg: 9 }, t: 0 };
  // Was eine Ohrfeige zurücklässt. st: wo, art: womit
  function marke(F, st, art, seite) {
    const k = st < 4, [x, y] = PUNKT[st], n = F.marken.length; if (art === "kissen") { F.feder = true; return; }
    F.marken.push({ k, art, x: x + (streu(n + F.L.voll) - 0.5) * 0.24, y: y + (streu(n * 3 + 1) - 0.5) * 0.2, w: -seite * (0.55 + streu(n + 5) * 0.5), s: seite, t: 0 }); if (F.marken.length > 9) F.marken.shift();
  }
  function maleMarke(c, q) {
    c.save(); c.translate(q.x, q.y); c.rotate(q.w); c.fillStyle = ROT; c.globalAlpha = 0.62;
    if (q.art === "schnipp") { c.beginPath(); c.arc(0, 0, 0.26, 0, TAU); c.arc(0, 0, 0.14, 0, TAU, true); c.fill(); oval(c, 0, 0, 0.07, 0.07); c.fill(); }
    else if (q.art === "zeitung") { c.beginPath(); for (let i = -2; i <= 2; i += 1) { c.rect(-0.24, i * 0.17 - 0.05, 0.48, 0.055); if (i % 2) c.rect(-0.24, i * 0.17 + 0.03, 0.3, 0.03); } c.rect(-0.3, -0.55, 0.035, 1.1); c.rect(0.265, -0.55, 0.035, 1.1); c.fill(); }
    else { c.scale(0.74, 0.74); c.translate(0, 0.5); c.beginPath(); if (q.art === "klatsch") { c.translate(-0.2, 0); } handPfad(c, q.art === "klatsch" ? "kante" : "offen", q.s); c.fill("nonzero"); }
    c.restore();
  }
  function maleBeulen(c, S, von, bis) {
    for (let st = von; st < bis; st += 1) { const q = S.stelle[st]; if (!q.rot) continue; const k = q.beule / K.BEULE, [x, y] = PUNKT[st], r = 0.07 + 0.15 * k; if (k > 0.02) { druck(c, (z) => z.ellipse(x, y, r * 1.15, r, 0, 0, TAU), "#ef8f78", 0.03); schnitte(c, "#fff3e2", [[x - r * 0.6, y - r * 0.3, r * 0.8, r * 0.16, -0.5, -0.04]]); } c.fillStyle = ROT; oval(c, x, y, 0.045, 0.045); c.fill(); }
  }
  // Die Miene: was er gerade merkt
  function mimik(F, S, dt) {
    const M = F.M, z = { aL: 0, aR: 0, zorn: 0.15, bL: 0, bR: 0, gx: 0, gy: 0 }, w = F.schlag / F.L.voll; let wie = "schnarcht", halt = false; M.t += dt;
    F.schreck = Math.max(0, F.schreck - dt); F.benommen = Math.max(0, F.benommen - dt); F.stoss *= Math.exp(-dt * 9); M.platt *= Math.exp(-dt * 7); if (F.schreck > 0.25) M.platt = M.platt || 0;
    if (F.L.wach) { z.aL = 0.62; z.aR = 0.7; z.zorn = 0.55; } else if (S.licht && S === lauf()) { z.aL = 0.25; z.aR = 0.6; z.zorn = 0.5; } else if (w > 0.66) { z.aL = 0.45; z.aR = 0.2; z.zorn = 0.5; } else if (w > 0.3) { z.aR = 0.24; z.zorn = 0.35; }
    if (!F.ko) for (const h of S.hand) if (h.a && !F.alt) {
      if (h.a.art === "kratzt") { if (h.was !== "zuckt") wie = "froh"; else halt = true; continue; }
      if (h.was === "zuckt") { halt = true; z.bL = Math.max(z.bL, 1); z.zorn = Math.max(z.zorn, 0.3); } else if (h.was === "hebt") { halt = true; wie = "grimmig"; z.bR = 0.5; z.aR = Math.max(z.aR, 0.5); z.zorn = 0.9; } else if (h.was === "schlaegt" && !h.a.da) { halt = true; wie = "grimmig"; z.aL = Math.max(z.aL, 0.55); z.aR = Math.max(z.aR, 0.75); z.zorn = 1.15; }
    }
    if (F.benommen > 0 && F.schreck <= 0) { z.aL = 0.3; z.aR = 0.12; z.zorn = -0.2; }
    if (F.schreck > 0) { z.aL = 1.3; z.aR = 1.3; z.bL = z.bR = 1.3; z.zorn = -0.5; wie = "autsch"; }
    if (F.zufrieden) { z.aL = z.aR = F.zufrieden > 1.2 ? 0 : 0.6; z.zorn = -0.15; wie = F.zufrieden > 1.25 ? "schnarcht" : "froh"; }
    // Der Blick folgt der Mücke
    { const [hx, hy] = kopfPunkt(0, 0), Z = F.zufrieden && B.blick ? B.blick : B.m, dx = Z.x - hx, dy = Z.y - hy, l = Math.hypot(dx, dy) || 1, c = Math.cos(-view.kw), s = Math.sin(-view.kw); if (F.schreck <= 0) { z.gx = (c * dx - s * dy) / l; z.gy = (s * dx + c * dy) / l; } }
    M.wie = wie; const k = 1 - Math.exp(-dt * (F.schreck > 0 ? 60 : 16)); for (const n of Object.keys(z)) M[n] += (z[n] - M[n]) * k;
    if (F.ko) { M.ko = true; M.wie = "schnarcht"; }
    // Der Atem: ein und aus, und er stockt, sobald er etwas merkt
    const vor = F.atem; if (!halt && F.schreck <= 0) F.atem = (F.atem + dt * (0.34 + 0.16 * w)) % 1; if (S === lauf() && !S.aus && vor < 0.02 && F.atem >= 0.02 && !F.ko) ton("muecke.schnarch", { hoehe: STIMME[F.wer], laut: 0.5 }, 700); if (S === lauf() && !S.aus && vor < 0.52 && F.atem >= 0.52 && !F.ko && M.wie === "schnarcht") ton("muecke.pfeif", { hoehe: STIMME[F.wer], laut: 0.35 }, 700);
    const a = F.atem < 0.5 ? weich(F.atem * 2) : weich(2 - F.atem * 2); F.brust = a; M.mund += ((M.wie === "schnarcht" ? (F.atem < 0.5 ? 0.35 + 0.65 * a : 0.2 + 0.2 * a) : 0.1) - M.mund) * Math.min(1, dt * 12); M.pust = F.atem > 0.52 && M.wie === "schnarcht" ? Math.sin((F.atem - 0.52) / 0.48 * Math.PI) * (0.7 + 0.3 * Math.sin(M.t * 50)) : 0;
    F.zausig += (clamp(w, 0, 1) - F.zausig) * Math.min(1, dt * 7); M.zaus = F.zausig; M.feder = F.feder;
  }
  const STIMME = { schnauz: 1, wickel: 1.5, camper: 0.86, reise: 1.2, karate: 1.08 };

  // ---------------------------------------------------------------------------
  // Wo eine Hand ist: aus dem Zustand des Kerns, zwischen den Schritten geglättet
  // ---------------------------------------------------------------------------
  const ruheOrt = (i) => { const s = i ? 1 : -1; return view.quer ? { x: i ? 2.3 : -2.05, y: i ? 0.0 : -0.95, w: i ? 0.5 : -0.25, h: 0, form: "locker", gr: 1 } : { x: s * 2.24, y: -0.5, w: s * 0.06, h: 0, form: "locker", gr: 1 }; };
  const KUGEL = { hand: "offen", schnipp: "schnipp", zeitung: "griff", klatsch: "kante", kissen: "griff", kratzt: "kralle" };
  const misch = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });
  // Wo sie aufliegt, und wo sie vorher in der Höhe steht
  function aufschlag(a, i) {
    const s = i ? 1 : -1, [zx, zy] = ortVon(a.art === "kissen" ? 1 : a.st, true), tief = a.st > 4, W = { hand: tief ? -s * 0.35 : -s * 0.72, schnipp: -s * 0.8, zeitung: -s * 0.95, klatsch: -s * 0.2, kissen: 0, kratzt: -s * 0.6 }[a.art];
    const reich = { hand: 0.52, schnipp: 1.2, zeitung: 1.72, klatsch: 0.66, kissen: 0, kratzt: 1.1 }[a.art], w = W + (view.quer && a.st < 4 ? 0.3 * s : 0), auf = { x: zx - Math.sin(w) * reich, y: zy + Math.cos(w) * reich, w, h: 0 }; if (a.art === "klatsch") auf.x += s * 0.16; if (a.art === "kissen") { auf.x = zx + s * 1.95; auf.y = zy + 0.1; auf.w = -s * 1.2; }
    const weit = { hand: [1.35, -0.75, 0.5], schnipp: [0.35, 0.3, 0.1], zeitung: [0.75, 0.35, 0.5], klatsch: [1.5, 0.1, 0.25], kissen: [0.05, -3.0, 0], kratzt: [0.5, -0.5, 0.2] }[a.art];
    const grenze = WELT.halb - 0.15, hoch = { x: clamp(auf.x + s * weit[0], -grenze, grenze), y: Math.max(auf.y + weit[1], a.art === "kissen" ? -9 : view.quer ? -3 : -1.3), w: w + s * weit[2], h: a.art === "schnipp" ? 0.45 : a.art === "kratzt" ? 0.5 : 1 };
    return { auf, hoch };
  }
  const groesse = (p) => 1 + (p.ding ? 0.34 : 0.62) * p.h;
  function handOrt(S, F, i, f) {
    const h = S.hand[i], a = h.a, R = ruheOrt(i), t = h.t + (S.aus ? 0 : f); let p = { ...R };
    if (h.was === "zurueck" && F.vor[i]) { const k = weich(t / 24); p = { ...misch(F.vor[i], R, k), form: k < 0.5 ? F.vor[i].form : "locker" }; if (F.vor[i].ding && k < 0.97) p.ding = F.vor[i].ding; p.gr = groesse(p); return p; }
    if (a) {
      const A = aufschlag(a, i), form = KUGEL[a.art], ding = a.art === "zeitung" || a.art === "kissen" ? a.art : null;
      if (h.was === "zuckt") { const k = t / a.zuckt; p.w += Math.sin(t * 0.9) * 0.1 * (k > 0.35 ? 1 : 0.4); p.y -= Math.abs(Math.sin(t * 0.45)) * 0.09; p.h = 0.06 * k; p.form = k > 0.55 ? form : "locker"; p.ding = k > 0.55 ? ding : null; }
      else if (h.was === "hebt") { const k = weich((t - a.zuckt) / Math.max(1, a.hebt - a.zuckt)); p = { ...misch(R, A.hoch, k), form, ding, schatten: a.art === "kratzt" ? 0.06 : k * 0.34, auf: A.auf }; }
      else if (h.was === "kratzt") { const k = weich((t - a.hebt) / 12), w = k * Math.sin(t * 0.55) * 0.13; p = { ...misch(A.hoch, A.auf, k), form }; p.x += w; p.y += w * 0.7; }
      else if (h.was === "schlaegt") {
        if (t < a.fall) { const k = (t - a.hebt) / Math.max(1, a.fall - a.hebt), z = weich(k); p = { ...A.hoch, form, ding, schatten: 0.34 + 0.5 * z, auf: A.auf }; const s = i ? 1 : -1; p.h += 0.3 * z * (a.art === "schnipp" ? 0.2 : 1); p.w += s * 0.24 * z; p.x += s * 0.12 * z; p.y -= 0.16 * z; if (a.art === "schnipp") { p.w += Math.sin(t * 2.6) * 0.03 * z; p.x += Math.sin(t * 3.1) * 0.025 * z; } }
        else { const k = clamp((t - a.fall) / Math.max(1, a.ganz - a.fall), 0, 1), z = k * k * (0.4 + 0.6 * k), s = i ? 1 : -1, H = { ...A.hoch, h: A.hoch.h + 0.3, w: A.hoch.w + s * 0.24 }; p = { ...misch(H, A.auf, z), form: a.art === "schnipp" && k > 0.3 ? "strecke" : form, ding, schatten: 0.84 + 0.16 * z, auf: A.auf }; }
      } else if (h.was === "liegt") { p = { ...A.auf, form: a.art === "schnipp" ? "strecke" : form, ding }; if (t > 16 && !S.aus && a.art !== "kissen") { p.x += Math.sin(t * 0.34) * 0.06; p.y += 0.05 + Math.cos(t * 0.34) * 0.05; } }
      p.gr = groesse(p); p.art = a.art; p.haupt = a.hand === i; F.vor[i] = p; return p;
    }
    p.gr = groesse(p); return p;
  }
  const rolle = (c) => eck(c, -0.25, -2.75, 0.5, 2.95, 0.16);
  function maleDing(c, ding) {
    if (ding !== "zeitung") return; druck(c, rolle, PAPIER, 0.08); const l = []; for (let i = 0; i < 19; i += 1) l.push([-0.17, -2.58 + i * 0.145, 0.2 + 0.12 * streu(i), 0.022, 0.06]); schnitte(c, TINTE, l); c.fillStyle = TINTE; c.fillRect(-0.16, -2.4, 0.32, 0.09); druck(c, (q) => q.ellipse(0, -2.74, 0.25, 0.1, 0, 0, TAU), L2, 0.05); c.strokeStyle = TINTE; c.lineWidth = 0.03; oval(c, 0.02, -2.74, 0.13, 0.05); c.stroke();
  }
  // Eine Hand mit ihrem Arm. Je höher sie ist, desto grösser: Sie kommt auf einen zu.
  function maleArmHand(c, F, i, p, haut) {
    const s = i ? 1 : -1, W = WER[F.wer], sx = s * LAGE.schulterX, sy = LAGE.schulterY, co = Math.cos(p.w), si = Math.sin(p.w), gx = p.x - si * 0.1, gy = p.y + co * 0.1, lang = Math.hypot(gx - sx, gy - sy), knick = clamp(1.55 - lang * 0.35, 0.25, 1.05), ex = clamp((sx + gx) / 2 + s * knick, -2.95, 2.95), ey = (sy + gy) / 2 + 0.42;
    maleArm(c, sx, sy, ex, ey, gx, gy, 0.66 + 0.16 * p.h, W.aermel);
    c.save(); c.translate(p.x, p.y); c.rotate(p.w); c.scale(p.gr, p.gr); if (p.ding === "zeitung") { maleDing(c, "zeitung"); c.translate(0, 0.1); } maleHand(c, p.form, -s, haut); c.restore();
  }
  function maleHandSchatten(c, p, i) {
    if (!p.schatten || !p.auf || p.h < 0.03) return; const s = i ? 1 : -1, v = p.h * 0.22; c.save();
    if (p.ding === "kissen") { if (p.haupt) { const [x, y] = ortVon(1, true); c.translate(x, y); c.scale(1 + v * 0.4, 1 + v * 0.4); handSchatten(c, (q) => eck(q, -1.9, -1.6, 3.8, 3.3, 0.7), p.schatten, 1.5); } c.restore(); return; }
    c.translate(p.auf.x - v * 0.5, p.auf.y + v * 0.6); c.rotate(p.auf.w); c.scale(1.12 + v, 1.12 + v); handSchatten(c, (q) => { if (p.ding === "zeitung") rolle(q); handPfad(q, p.form, -s); }, p.schatten, p.ding === "zeitung" ? 1.7 : 1); c.restore();
  }
  function maleKissenHand(c, P, warm) { // das Kissen zwischen beiden Händen
    const a = P[0], b = P[1], x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, k = 1 + (a.gr - 1) * 0.3; c.save(); c.translate(x, y - 0.05); c.scale(k, k); malKissen(c, warm ? LAMPE : MOND, 0, 0, 2.0, 1.66); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Mücke. Der Stechrüssel sitzt im Nullpunkt; (bauch 0 bis 1) je voller, desto
  // runder und röter. Rundum ein heller Schnitt, damit sie auch im Dunkeln steht.
  // ---------------------------------------------------------------------------
  function maleMuecke(c, o) {
    const b = o.bauch, t = o.t, rx = 0.25 + 0.13 * b, ry = 0.075 + 0.27 * b, ax = 0.47 + 0.1 * b, ay = -0.33 + 0.05 * b, w = 0.34 - 0.2 * b;
    c.save(); if (o.kopf) c.scale(1, -1); if (o.seite < 0) c.scale(-1, 1); if (o.fliegt) c.rotate(o.neig || 0);
    const beine = () => { c.beginPath(); for (const [kx, ky, fx, fy] of o.fliegt ? [[0.02, -0.02, 0.1, 0.24], [0.2, 0, 0.26, 0.28], [0.42, -0.02, 0.56, 0.24]] : [[-0.1, -0.5, -0.24, 0.04], [0.14, -0.56, 0.1, 0.06], [0.5, -0.62, 0.66, 0.05], [0.34, -0.58, 0.42, 0.1]]) { c.moveTo(0.22, -0.34); c.lineTo(kx, ky); c.lineTo(fx, fy); } c.stroke(); };
    const fluegel = (hoch) => { c.beginPath(); schnitt(c, 0.22, -0.4, 0.66, 0.15, hoch, 0.03); schnitt(c, 0.2, -0.4, 0.58, 0.13, hoch - 0.35, 0.02); };
    const schlag = o.fliegt ? -0.75 + Math.sin(t * (o.matt ? 46 : 92)) * 0.55 : -0.52 + Math.sin(t * 9) * 0.03;
    const koerper = (r) => { c.beginPath(); c.ellipse(ax, ay, rx + r, ry + r, w, 0, TAU); c.moveTo(0.33 + r, -0.37); c.arc(0.23, -0.37, 0.105 + r, 0, TAU); c.moveTo(0.17 + r, -0.27); c.arc(0.08, -0.27, 0.075 + r, 0, TAU); };
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = PAPIER; c.lineWidth = 0.1; beine(); c.fillStyle = PAPIER; koerper(0.045); c.fill(); c.beginPath(); c.moveTo(0.05, -0.24); c.lineTo(0, 0); c.stroke();
    c.strokeStyle = TINTE; c.lineWidth = 0.034; beine(); fluegel(schlag); c.fillStyle = "rgba(226,238,246,.86)"; c.fill(); c.lineWidth = 0.026; c.stroke();
    c.fillStyle = TINTE; koerper(0); c.fill(); c.lineWidth = 0.04; c.beginPath(); c.moveTo(0.05, -0.23); c.lineTo(0, 0); c.stroke();
    // Der Bauch: rot, mit dunklen Ringen und einem Glanz
    if (b > 0.02) { c.save(); c.translate(ax, ay); c.rotate(w); c.fillStyle = ROT; oval(c, 0.01, 0, rx * 0.9, Math.max(0.02, ry * 0.86)); c.fill(); c.save(); oval(c, 0.01, 0, rx * 0.9, ry * 0.86); c.clip(); c.fillStyle = TINTE; for (const q of [-0.42, 0.08, 0.56]) { c.beginPath(); schnitt(c, q * rx, -ry, 2 * ry, 0.03, Math.PI / 2, -0.03); c.fill(); } c.restore(); c.fillStyle = "#ffe3d2"; c.beginPath(); schnitt(c, -rx * 0.5, -ry * 0.5, rx * 0.8, 0.035 + 0.03 * b, 0.05, -0.05); c.fill(); c.restore(); }
    c.fillStyle = PAPIER; oval(c, 0.055, -0.29, 0.03, 0.035); c.fill(); c.strokeStyle = TINTE; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0.05, -0.33); c.lineTo(-0.08, -0.44); c.moveTo(0.08, -0.34); c.lineTo(-0.02, -0.5); c.stroke(); c.restore();
  }
  function mueckeTakt(S, dt) {
    const m = B.m; m.da += dt; m.weg += dt; m.puls *= Math.exp(-dt * 9); const voll = kern.linie(kern.KURVE.hunger, S.tick / HZ), satt = clamp(S.bauch / voll, 0, 1);
    if (S.st >= 0) { const [x, y] = ortVon(S.st), k = 1 - Math.exp(-dt * 46); m.x += (x - m.x) * k; m.y += (y - m.y) * k; m.b += ((S.n ? 0.16 + 0.84 * Math.min(1, S.summe / 45) : 0.1) - m.b) * Math.min(1, dt * 14); m.satt = satt; return; }
    const sink = satt < 0.45 ? (1 - satt / 0.45) * 1.5 : 0, t = B.t, ux = Math.sin(t * 1.9) * 0.34 + Math.sin(t * 4.3) * 0.12, uy = Math.cos(t * 2.3) * 0.2, k = 1 - Math.exp(-dt * (m.weg < 0.2 ? 17 : 7)); const dx = view.quer ? -sink : 0, dy = view.quer ? 0 : sink;
    m.x += (m.zx + ux + dx - m.x) * k; m.y += (m.zy + uy + dy - m.y) * k; m.b += (0.62 * satt - m.b) * Math.min(1, dt * 1.6); m.satt = satt;
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten des Körpers)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 160; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.art = o.art || ""; p.bremse = o.bremse ?? 3; p.w = o.w ?? Math.random() * TAU; p.wd = o.wd || 0;
  }
  // Schlagsplitter: helle Schnitte, die von der Stelle wegfliegen
  function splitter(x, y, n, tempo, farbe, gr = 0.3) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = (i + Math.random() * 0.7) / m * TAU, t = tempo * (0.7 + Math.random() * 0.6); teil(x + Math.cos(w) * 0.5, y + Math.sin(w) * 0.5, Math.cos(w) * t, Math.sin(w) * t, zufallig(0.16, 0.34), gr * zufallig(0.7, 1.3), farbe, { art: "schnitt", w, bremse: 5 }); } }
  const ZAHLEN = [];
  // Eine Zahl; danach, was daraus wird («21 × 3» → «63»)
  function zahl(text, x, y, o = {}) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, dann: o.dann || "", x, y, farbe: o.farbe || PAPIER, gr: o.gr || 0.7, t: 0, dauer: o.dann ? 1.25 : 0.85 }); if (ZAHLEN.length > 8) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy *= b; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > ZAHLEN[i].dauer) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 3.2); state.blitz = Math.max(0, state.blitz - dt * 6);
  }
  function maleTeile(c) {
    for (const p of TEILE) if (p.leben > 0) {
      const k = Math.min(1, p.leben / p.max * 1.5); c.fillStyle = p.f; if (p.art === "schnitt") { c.beginPath(); schnitt(c, p.x, p.y, p.r * 1.8 * k, p.r * 0.34 * k, p.w); c.fill(); }
      else if (p.art === "feder") { c.save(); c.translate(p.x, p.y); c.rotate(p.w); c.globalAlpha = Math.min(1, k * 1.4); druck(c, (q) => { q.moveTo(0, p.r); q.quadraticCurveTo(-p.r * 0.6, 0, 0, -p.r); q.quadraticCurveTo(p.r * 0.6, 0, 0, p.r); q.closePath(); }, p.f, 0.035); c.restore(); c.globalAlpha = 1; }
      else { oval(c, p.x, p.y, p.r * k, p.r * k); c.fill(); }
    }
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function text(t, X, Y, gr, farbe, alpha = 1) { const rand = 6, px = Math.max(13, gr); g.globalAlpha = alpha; g.font = `900 ${Math.round(px)}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; const b = g.measureText(t).width / 2 + rand, x = clamp(X, b, view.cssW - b), y = Math.max(view.oben + px * 0.6, Y); g.lineWidth = Math.max(4, px * 0.24); g.strokeStyle = TINTE; g.strokeText(t, x, y); g.fillStyle = farbe; g.fillText(t, x, y); g.globalAlpha = 1; }
  function maleZahlen() {
    for (const q of ZAHLEN) { const [X, Y] = zuBild(q.x, q.y), da = q.dann && q.t > 0.42, u = da ? q.t - 0.42 : q.t, k = u < 0.1 ? 0.7 + u * 4.5 : Math.max(1, 1.15 - (u - 0.1) * 1.5), s = Math.max(view.s, 44); text(da ? q.dann : q.text, X, Y - weich(q.t * 1.1) * 0.8 * s, q.gr * s * k * (da ? 1.25 : 1), q.farbe, clamp((q.dauer - q.t) * 5, 0, 1)); }
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Liegt der Finger auf, rückt das Bild ein wenig hinauf, damit die Mücke über ihm bleibt.
  function kameraTakt(S, dt) {
    let zx = 0, zy = 0, zz = 1; if (S.st >= 0 && !S.aus) { if (finger.id !== null && finger.touch && !state.autopilot) { const [x, y] = ortVon(S.st, true), a = view.oy + view.s * (view.si * x + view.co * y); zy = -clamp(66 - (finger.y - a), 0, 44); } }
    if (S.aus && S.grund !== "zeit" && S.grund !== "hunger") zz = 1.08; const k = 1 - Math.exp(-dt * (S.st >= 0 ? 9 : 20)); view.kx += (zx - view.kx) * k; view.ky += (zy - view.ky) * k; view.kz += (zz - view.kz) * k;
  }
  // Das Zimmer wird bloss kopiert, Punkt auf Punkt, nie vergrössert.
  function maleGrund(L, dx) { sofort(L); const q = grundBild(L), d = view.dpr, r = (z) => Math.round(z * d) / d; g.drawImage(q.b, r(view.kx + dx) - q.rand, r(view.ky) - q.rand, q.b.width / d, q.b.height / d); }
  const WACKEL = [0, 0];
  // Ein Schläfer mit allem, was an ihm ist. vorn: Hände über dem Gesicht erst nach der Mücke
  function maleFigur(F, S, f, dx) {
    const L = F.L, haut = hautVon(L), K0 = BILDER.get(`k-${L.wer}${L.wach ? "L" : ""}`), lebt = S.L === L && !F.ko, P = lebt ? [handOrt(S, F, 0, f), handOrt(S, F, 1, f)] : [0, 1].map((i) => ({ ...ruheOrt(i), form: "locker", gr: 1 }));
    g.save(); g.translate(dx, 0); koerperLage(g); const unten = P.map((p, i) => !lebt || S.hand[i].was === "ruht" || S.hand[i].was === "zuckt");
    for (const i of [0, 1]) if (unten[i]) { if (K0?.arm[i] && (!lebt || S.hand[i].was === "ruht")) legen(g, K0.arm[i]); else maleArmHand(g, F, i, P[i], haut); }
    const atem = F.brust || 0; maleBauch(g, haut, atem); for (const q of F.marken) if (!q.k && q.y < 4.6) maleMarke(g, q); if (lebt) maleBeulen(g, S, 5, 6);
    g.save(); g.translate(0, atem * 0.035); legen(g, K0?.hemd); g.restore();
    maleFuss(g, haut, Math.sin(F.M.t * 1.3) * 0.06 + (lebt && S.st === 6 ? Math.sin(F.M.t * 17) * 0.07 : 0)); for (const q of F.marken) if (!q.k && q.y > 4.6) maleMarke(g, { ...q, x: q.x, y: q.y }); g.save(); g.translate(0, -atem * 0.03); legen(g, K0?.decke); g.restore(); if (lebt) { maleBeulen(g, S, 4, 5); maleBeulen(g, S, 6, 7); }
    // Der Kopf, um den Hals gedreht
    const roll = F.stoss * 0.2 + (F.ko ? 0.2 * Math.sin(F.M.t * 2.1) : 0) + Math.sin(F.atem * TAU) * 0.008; g.save(); g.translate(0, HALS + atem * 0.03); g.rotate(view.kw + roll); g.translate(F.stoss * 0.12, -HALS); maleKopf(g, F.wer, F.M, haut, (c) => { for (const q of F.marken) if (q.k) maleMarke(c, q); }); if (lebt) maleBeulen(g, S, 0, 4); g.restore();
    return { P, unten, fertig: () => g.restore(), haut };
  }
  function maleHaende(F, S, T) {
    const beide = T.P[0].ding === "kissen" && T.P[1].ding === "kissen";
    if (beide) { for (const i of [0, 1]) if (!T.unten[i]) { const p = T.P[i]; maleArm(g, (i ? 1 : -1) * LAGE.schulterX, LAGE.schulterY, (i ? 1 : -1) * 2.9, 1.2, p.x, p.y, 0.66, WER[F.wer].aermel); } maleKissenHand(g, T.P, F.L.wach); }
    for (const i of [0, 1]) if (!T.unten[i]) { if (beide) { const p = T.P[i]; g.save(); g.translate(p.x, p.y); g.rotate(p.w); g.scale(p.gr, p.gr); maleHand(g, "griff", i ? -1 : 1, T.haut); g.restore(); } else maleArmHand(g, F, i, T.P[i], T.haut); }
  }
  // Der Lichtkegel der Taschenlampe: Drumherum ist es noch dunkler.
  function maleLicht(S, f) {
    const L = S.licht; if (!L || L.st < 0 || S.wechsel > 0) return; const [x1, y1] = ortVon(L.st, true), [x0, y0] = L.von >= 0 ? ortVon(L.von, true) : [2.2, -3.4], k = weich((L.t + f) / Math.max(1, L.weg)), x = lerp(x0, x1, k), y = lerp(y0, y1, k), [X, Y] = zuBild(x, y), r = 1.18 * view.s * view.kz, [qx, qy] = zuBild(view.quer ? 3.3 : 3.2, view.quer ? -2.2 : -2.9);
    g.fillStyle = "rgba(7,11,34,.34)"; g.beginPath(); g.rect(-10, -10, view.cssW + 20, view.cssH + 20); g.arc(X, Y, r, 0, TAU, true); g.fill("evenodd"); const w = Math.atan2(Y - qy, X - qx), nx = -Math.sin(w), ny = Math.cos(w); g.fillStyle = "rgba(245,195,75,.16)"; g.beginPath(); g.moveTo(qx, qy); g.lineTo(X + nx * r, Y + ny * r); g.arc(X, Y, r, w + Math.PI / 2, w - Math.PI / 2, true); g.closePath(); g.fill(); g.fillStyle = "rgba(250,206,92,.3)"; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); g.strokeStyle = "rgba(250,206,92,.55)"; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, r * 0.93, 0.3, 2.2); g.stroke(); g.beginPath(); g.arc(X, Y, r * 0.93, 3.4, 5.1); g.stroke();
  }
  // Im Nachtzug ziehen draussen Lichter vorbei.
  function maleZuglicht() { const u = (B.t * 0.42) % 1, W = view.cssW, H = view.cssH, x = lerp(-0.5, 1.5, u) * W, b = 0.16 * W; g.fillStyle = "rgba(200,219,234,.13)"; g.beginPath(); for (const q of [0, 1.35]) { const a = x + q * b; g.moveTo(a, -5); g.lineTo(a + b, -5); g.lineTo(a + b - H * 0.22, H + 5); g.lineTo(a - H * 0.22, H + 5); g.closePath(); } g.fill(); }
  function mueckeBild(S, sitzt) {
    const m = B.m, [X, Y] = zuBild(m.x, m.y), s = Math.max(view.s, 46) * 1.0 * view.kz; g.save(); g.translate(X, Y); g.scale(s, s); const matt = !sitzt && m.satt < 0.45;
    maleMuecke(g, { bauch: clamp(m.b + m.puls * 0.1, 0, 1.1), t: B.t, fliegt: !sitzt, seite: m.seite || 1, matt, neig: sitzt ? 0 : matt ? 0.35 : Math.sin(B.t * 3) * 0.12 }); g.restore();
  }
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return; if (!B.F) anfang(S);
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), d = view.dpr, w = state.ruck > 0 ? state.ruck * state.ruck * 11 : 0; WACKEL[0] = Math.sin(state.zeit * 71) * w; WACKEL[1] = Math.cos(state.zeit * 57) * w;
    g.setTransform(d, 0, 0, d, WACKEL[0] * d, WACKEL[1] * d); const F = B.F, W = view.cssW; let u = 1;
    if (S.wechsel > 0 && B.alt) { u = clamp(1 - (S.wechsel - f) / K.WECHSEL, 0, 1); u = u * u * (3 - 2 * u); } const breit = W * 1.16, dx = (1 - u) * breit;
    if (dx > 0.5 && B.alt) { maleGrund(B.alt.L, dx - breit); maleFigur(B.alt, S, f, dx - breit).fertig(); }
    maleGrund(F.L, dx); const T = maleFigur(F, S, f, dx), sitzt = S.st >= 0 && !(S.aus && S.grund === "hunger"), tot = S.aus && S.treffer;
    if (!S.aus) for (const i of [0, 1]) if (!T.unten[i]) maleHandSchatten(g, T.P[i], i);
    if (sitzt && !tot && S.wechsel === 0) { g.save(); g.setTransform(d, 0, 0, d, WACKEL[0] * d, WACKEL[1] * d); mueckeBild(S, true); g.restore(); }
    if (S.aus && S.grund !== "hunger" && S.grund !== "zeit") schlussHaende(S, F, T); else maleHaende(F, S, T); maleTeile(g); T.fertig();
    if (dx > 0.5 && B.alt) { const x = dx - (breit - W); g.fillStyle = TINTE; g.fillRect(x - 2, -10, breit - W + 4, view.cssH + 20); g.fillStyle = N2; for (let y = 0; y < view.cssH; y += 15) g.fillRect(x + 8 + 6 * streu(y), y, (breit - W) * 0.66, 2.5); g.fillStyle = L1; g.fillRect(x + 1, -10, 3, view.cssH + 20); g.fillRect(x + breit - W - 4, -10, 3, view.cssH + 20); }
    if (WER[F.wer].ort === "zug" && dx < 1) maleZuglicht(); maleLicht(S, f); if (S.licht && sitzt && !tot && S.wechsel === 0 && !S.hand.some((h) => h.a && h.was === "schlaegt" && h.t >= h.a.fall)) mueckeBild(S, true);
    if (!sitzt || S.wechsel > 0) { if (!tot) mueckeBild(S, false); }
    else if (!tot && S.summe > 0) { const [X, Y] = zuBild(B.m.x, B.m.y), s = Math.max(view.s, 46); text(String(S.summe), X + s * 0.1, Y - s * (0.98 + 0.14 * B.m.b), s * (0.5 + 0.42 * Math.min(1, S.summe / 45)) * (1 + B.m.puls * 0.28), PAPIER); }
    if (state.blitz > 0) { g.fillStyle = `rgba(240,236,220,${state.blitz * 0.5})`; g.fillRect(-20, -20, W + 40, view.cssH + 40); }
    maleZahlen();
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  const seiteVon = (hand) => (hand ? 1 : -1);
  function fortfliegen(S, st, hand) {
    // Weg von der Hand, ein Stück hinauf, und im Bild bleiben
    const m = B.m, [x, y] = ortVon(st, true), s = hand === null ? (x > 0.2 ? -1 : 1) : -seiteVon(hand); m.seite = s; m.weg = 0; m.zx = clamp(x + s * 1.5, -2.2, 2.2); m.zy = clamp(y - 0.9, view.quer ? -0.6 : -1.3, 5.2); if (view.quer) m.zx = clamp(m.zx, -1.9, 1.9);
  }
  function ereignisse(S) {
    if (!S.ereignis.length) return; if (!B.F) anfang(S);
    for (const e of S.ereignis) {
      const F = B.F, m = B.m;
      if (e.art === "sticht") { m.da = 0; m.b = Math.min(m.b, 0.16); const [x] = ortVon(e.st, true); m.seite = x > 0.5 ? -1 : 1; ton("muecke.stich", {}, 20); zittern(6); }
      else if (e.art === "schluck") { m.puls = 1; ton("muecke.schluck", { hoehe: 1 + Math.min(e.n, 14) * 0.055, laut: 0.55 + Math.min(e.n, 10) * 0.04 }, 20); }
      else if (e.art === "weg") { const h = S.hand.findIndex((q) => q.a && q.a.st === e.st && q.was !== "kratzt"); fortfliegen(S, e.st, h < 0 ? null : h); ton("muecke.weg", { hoehe: 1.15 - B.m.b * 0.4 }, 20); if (e.mal >= K.SPAET) { state.ruck = Math.max(state.ruck, 0.25); } }
      else if (e.art === "zuckt") ton("muecke.stutzt", { hoehe: STIMME[F.wer] }, 60);
      else if (e.art === "hebt") ton(e.was === "zeitung" ? "muecke.raschelt" : e.was === "kissen" ? "muecke.kissen" : "muecke.hebt", { hoehe: e.was === "kratzt" ? 1.3 : 1, laut: e.was === "kratzt" ? 0.4 : 0.7 }, 40);
      else if (e.art === "holt") ton(e.was === "schnipp" ? "muecke.spannt" : "muecke.holt", { hoehe: 1 / Math.max(0.5, S.tempo + 0.2) }, 30);
      else if (e.art === "faellt") ton("muecke.saust", { hoehe: e.was === "zeitung" ? 0.8 : e.was === "schnipp" ? 1.5 : 1 }, 20);
      else if (e.art === "kratzt") ton("muecke.kratzt", {}, 60);
      else if (e.art === "sinkt") ton("muecke.brummelt", { hoehe: STIMME[F.wer], laut: 0.4 }, 200);
      else if (e.art === "klatsch") {
        const [x, y] = ortVon(e.st, true), s = seiteVon(e.hand); F.schlag += e.mal; marke(F, e.st, e.was, s); F.schreck = 0.5; F.benommen = 1.25; if (e.st < 4) { F.stoss = -s * (e.mal > 2 ? 1.25 : 1); F.M.platt = e.st === 2 ? -1 : e.st === 3 ? 1 : 0.35 * s; }
        splitter(x, y, e.mal > 2 ? 15 : 11, e.mal > 2 ? 9 : 7, e.mal > 2 ? PAPIER : L2, 0.3); ruck(e.mal > 2 ? 1 : 0.75); if (e.was === "kissen") for (let i = 0; i < 14; i += 1) teil(x + zufallig(-1.6, 1.6), y + zufallig(-1.4, 1.4), zufallig(-4, 4), zufallig(-4, 3), zufallig(0.9, 1.9), zufallig(0.12, 0.22), PAPIER, { art: "feder", bremse: 2.2, wd: zufallig(-3, 3) });
        ton({ schnipp: "muecke.schnippt", zeitung: "muecke.zeitung", klatsch: "muecke.doppelt", kissen: "muecke.pfumpf" }[e.was] || "muecke.ohrfeige", { hoehe: (e.mal > 2 ? 0.94 : 1.06) * (e.st === 5 ? 0.75 : e.st === 6 ? 1.15 : 1), laut: 1 }, 20); ton("muecke.autsch", { hoehe: STIMME[F.wer] * (0.95 + 0.1 * streu(e.nr)), laut: 0.7 }, 120); zittern(e.mal > 2 ? [14, 20, 22] : 16);
        if (!state.demo && !state.stumm && e.mal > 2) state.halt = Math.max(state.halt, 0.05);
      } else if (e.art === "zaehlt") {
        const [x, y] = ortVon(e.st, true), s = x > 0.3 ? -1 : 1, px = view.quer ? x + 1.0 : x + s * 0.5, py = view.quer ? y + s * 0.3 : y - 0.75; if (e.mal > 1) { zahl(`${e.summe} × ${e.mal}`, px, py, { dann: String(e.punkte), gr: e.mal > 2 ? 0.86 : 0.74 }); } else zahl(`+${e.summe}`, px, py, { gr: 0.56, farbe: L2 });
      } else if (e.art === "ko") { B.alt = F; F.ko = true; F.M.ko = true; zahl("K. o.", view.quer ? 0.3 : 0, view.quer ? 3.4 : 2.5, { dann: `+${e.punkte}`, gr: 1.0, farbe: GELB }); ton("muecke.ko", {}, 200); if (!state.demo && !state.stumm) state.halt = Math.max(state.halt, 0.14); }
      else if (e.art === "neu") { B.F = figurNeu(S.L); m.zx = view.quer ? 0.4 : 1.5; m.zy = view.quer ? 3.0 : 2.2; ton("muecke.fenster", {}, 200); sofort(S.L); }
      else if (e.art === "da") { B.alt = null; vorbereiten(S); }
      else if (e.art === "licht") ton("muecke.lampe", { laut: 0.5 }, 100);
      else if (e.art === "gesehen") ton("muecke.stutzt", { hoehe: STIMME[F.wer] * 1.25 }, 60);
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, hunger: 1.8 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    if (e.grund === "hunger") { B.m.fx = B.m.x; B.m.fy = B.m.y; ton("muecke.matt", {}); }
    else if (e.grund !== "zeit") { const [x, y] = ortVon(S.treffer.st, true); B.fleck = { x, y, t: 0 }; splitter(x, y, 18, 10, ROT, 0.34); state.blitz = 1; ruck(1.1); ton("muecke.patsch", {}); ton({ zeitung: "muecke.zeitung", kissen: "muecke.pfumpf" }[e.grund] || "muecke.ohrfeige", { hoehe: 0.8, laut: 1 }, 0); window.setTimeout(() => ton("muecke.zufrieden", { hoehe: STIMME[B.F.wer] }), 1050); }
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  // Nach dem Treffer: Die Hand liegt, hebt sich langsam, und er betrachtet zufrieden, was daran klebt.
  // Ein roter Klecks mit ein paar Spritzern, und mittendrin, platt gedrückt, was von ihr übrig ist.
  const KLECKS = [[0, 0, 1, 0.82], [0.62, -0.42, 0.5, 0.42], [-0.66, 0.3, 0.46, 0.5], [0.3, 0.66, 0.42, 0.36], [-0.5, -0.6, 0.34, 0.3], [1.36, -0.7, 0.17, 0.15], [-1.42, 0.62, 0.15, 0.17], [0.62, 1.36, 0.13, 0.14], [-0.3, -1.34, 0.12, 0.13], [1.5, 0.5, 0.1, 0.1]];
  function klecks(c, x, y, r, tier = false) {
    c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = ROT; for (const [a, b, rx, ry] of KLECKS) { c.beginPath(); oval(c, a, b, rx, ry); c.fill(); }
    if (tier) { c.rotate(-0.5); c.strokeStyle = TINTE; c.lineWidth = 0.13; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); for (const [a, b, d, e, f, h] of [[-0.1, -0.1, -0.5, -0.9, -1.05, -1.0], [0, -0.1, 0.15, -1.0, 0.6, -1.25], [0.1, -0.1, 0.8, -0.7, 1.2, -0.95], [-0.1, 0.1, -0.7, 0.7, -1.15, 0.65], [0, 0.1, 0.0, 0.95, -0.35, 1.25], [0.1, 0.1, 0.7, 0.8, 1.1, 0.7]]) { c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, h); } c.moveTo(-0.5, 0); c.lineTo(-1.1, 0.12); c.stroke(); c.fillStyle = PAPIER; c.lineWidth = 0.09; for (const w of [-0.55, 0.5]) { c.save(); c.rotate(w); c.beginPath(); oval(c, 0.66, 0, 0.55, 0.19); c.fill(); c.stroke(); c.restore(); } c.fillStyle = TINTE; c.beginPath(); oval(c, 0.14, 0, 0.5, 0.17); oval(c, -0.44, 0, 0.17, 0.16); c.fill(); }
    c.restore();
  }
  function schlussHaende(S, F, T) {
    const t = state.zeit - state.endet, a = S.treffer, [x, y] = ortVon(a.st, true), k = weich((t - 0.62) / 0.6); if (F) F.zufrieden = Math.max(0, t - 0.6) || 0;
    klecks(g, x, y, 0.19);
    for (const i of [0, 1]) { const h = S.hand[i], p = T.P[i]; if (T.unten[i]) continue; if (!h.a || h.a.nr !== (S.hand.find((q) => q.a && q.a.art === S.grund && q.a.st === a.st)?.a.nr ?? -1)) { maleArmHand(g, F, i, p, T.haut); continue; }
      const s = i ? 1 : -1, A = aufschlag(h.a, i).auf, Z = view.quer ? { x: s > 0 ? 1.5 : -0.9, y: s > 0 ? 2.1 : 1.9, w: s > 0 ? 0.9 : 0.3, h: 0.5 } : { x: s * 1.95, y: 1.15, w: s * 0.16, h: 0.5 }, q = { ...misch(A, Z, k), form: h.a.art === "schnipp" ? "strecke" : k > 0.4 ? "offen" : KUGEL[h.a.art], ding: h.a.art === "zeitung" ? "zeitung" : null }; q.gr = 1 + 0.62 * q.h; if (k > 0.2) B.blick = { x: q.x, y: q.y - (q.ding ? 1 : 0.2) };
      if (h.a.art === "kissen") { if (h.a.hand !== i) continue; const P = [0, 1].map((n) => { const B0 = aufschlag(h.a, n).auf; return { ...B0, y: B0.y + k * 2.4, gr: 1 + 0.1 * k }; }); for (const n of [0, 1]) maleArm(g, (n ? 1 : -1) * LAGE.schulterX, LAGE.schulterY, (n ? 1 : -1) * 2.9, 1.2, P[n].x, P[n].y, 0.66, WER[F.wer].aermel); maleKissenHand(g, P, F.L.wach); if (k > 0.3) { klecks(g, (P[0].x + P[1].x) / 2, (P[0].y + P[1].y) / 2, 0.3, true); } for (const n of [0, 1]) { g.save(); g.translate(P[n].x, P[n].y); g.rotate(P[n].w); maleHand(g, "griff", n ? -1 : 1, T.haut); g.restore(); } continue; }
      // Ab der Mitte dreht er sie um und zeigt sich die Innenseite.
      maleArmHand(g, F, i, q, T.haut); if (k > 0.45 && !q.ding) { g.save(); g.translate(q.x, q.y); g.rotate(q.w); g.scale(q.gr, q.gr); druck(g, (z) => handPfad(z, q.form, -s), T.haut, 0.07); schnitte(g, N3, [[-0.22, -0.4, 0.4, 0.025, 0.25, 0.05], [-0.2, -0.24, 0.42, 0.025, 0.1, -0.06], [-s * 0.2, -0.05, 0.42, 0.025, -1.2, 0.08]]); klecks(g, 0.02, -0.38, 0.2, true); g.restore(); } else if (q.ding && k > 0.3) { g.save(); g.translate(q.x, q.y); g.rotate(q.w); g.scale(q.gr, q.gr); klecks(g, 0, -1.7, 0.2, true); g.restore(); }
    }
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
  // Ein Finger auf einer Körperstelle: Die Mücke sitzt dort und saugt, solange er
  // liegt. Mit der Leertaste hält man die zuletzt gewählte Stelle, die Pfeile wechseln sie.
  const finger = { id: null, x: 0, y: 0, touch: false }; let stelle = 0; const TASTE = "taste";
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  function fingerAn(id, x, y, touch = false) {
    finger.touch = touch; finger.x = x; finger.y = y; const st = stelleBei(x, y, touch); if (st < 0) return false; finger.id = id; stelle = st; return handle(TU.LANDEN, st);
  }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; handle(TU.WEG, 0); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return; const an = () => fingerAn(event.pointerId, ...ortIm(event), event.pointerType === "touch");
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); an(); } return; }
    if (state.phase !== "spiel" || state.endet) return; an();
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => { if (finger.id !== null) fingerAus(finger.id); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  // Von einer Stelle zur nächsten: die, die auf dem Schirm am besten in dieser Richtung liegt
  function nachbar(dx, dy) { const [x0, y0] = zuBild(...ortVon(stelle, true)); let best = stelle, wert = 1e9; for (let i = 0; i < PUNKT.length; i += 1) { if (i === stelle) continue; const [x, y] = zuBild(...ortVon(i, true)), a = (x - x0) * dx + (y - y0) * dy, q = Math.abs((x - x0) * dy) + Math.abs((y - y0) * dx); if (a > 6 && a + q * 1.6 < wert) { wert = a + q * 1.6; best = i; } } return best; }
  const PFEIL = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return; const pfeil = PFEIL[event.code], halt = event.code === "Space" || event.code === "Enter"; if (!pfeil && !halt) return;
    if (state.phase === "bereit" && !shell.live && !event.repeat) { event.preventDefault(); losGehts(); } else if (state.phase === "spiel") event.preventDefault(); if (event.repeat || state.phase !== "spiel" || state.endet) return;
    if (pfeil) { stelle = nachbar(...pfeil); if (finger.id === TASTE) handle(TU.LANDEN, stelle); return; }
    finger.touch = false; finger.id = TASTE; handle(TU.LANDEN, stelle);
  });
  document.addEventListener("keyup", (event) => { if ((event.code === "Space" || event.code === "Enter") && finger.id === TASTE) fingerAus(TASTE); });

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
  const DEMO_SAATEN = [3, 5, 8], DEMO_S = 24, demoDa = (S) => S.nr === 1 && S.schlaege >= 4 && S.st >= 0 && S.n >= 2;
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
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; if (!S) return; const F = B.F = figurNeu(S.L); B.alt = null; B.fleck = B.blick = null; F.schlag = S.schlaege; F.zausig = clamp(S.schlaege / S.voll, 0, 1);
    // Mitten hinein (Vorführung, Zuschauen): Was er schon abbekommen hat, sieht man ihm an.
    for (let i = 0, n = 0; n < S.schlaege; i += 1, n += 2.5) marke(F, [3, 0, 2, 5, 3, 2, 0, 3][i % 8], "hand", i % 2 ? -1 : 1);
    const m = B.m, [x, y] = S.st >= 0 ? ortVon(S.st, true) : [1.6, 0.9]; Object.assign(m, { x, y, zx: 1.6, zy: 0.9, b: S.st >= 0 ? 0.4 : 0.3, puls: 0, da: 0, weg: 9, satt: 1, seite: 1 }); view.kx = view.ky = 0; view.kz = 1; kopfDreh.w = 0;
    if (view.cssW) { sofort(S.L); vorbereiten(S); }
  }
  // Was sich bewegt, ohne dass der Kern etwas davon weiss
  function bildTakt(dt) {
    const S = lauf(); if (!S) return; if (!B.F) anfang(S); B.t += dt; const tot = S.aus && state.endet; mimik(B.F, S, dt); if (B.alt) mimik(B.alt, S, dt); kameraTakt(S, dt);
    if (tot && S.grund === "hunger") { const t = state.zeit - state.endet, k = Math.min(1, t / 0.9), m = B.m, f = k * k, [X, Y] = [m.fx, m.fy]; if (view.quer) m.x = lerp(X, -2.5, f); else m.y = lerp(Y, Math.min(6, Y + 3), f); m.b = Math.max(0, m.b - dt); m.satt = 0; } else if (!tot) mueckeTakt(S, dt);
    if (folgt && !tot && !state.stumm && !S.hand.some((h) => h.a)) stueck(folgt);
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    bildTakt(dt); teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt mck-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Halten saugt, loslassen fliegt weg. Lass erst los, wenn die Hand schon ausholt – dann trifft er sich selbst, und es zählt bis zu dreifach.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", hand: "Die Ohrfeige sass", schnipp: "Der Finger war schneller", zeitung: "Die Zeitung hat getroffen", klatsch: "Zwischen zwei Hände geraten", kissen: "Unter dem Kissen geblieben", hunger: "Mit leerem Bauch abgestürzt" };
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
      rechnung: S.teile.mal + S.teile.ko > 0 ? [{ was: "Blut", punkte: S.teile.tropfen }, S.teile.mal ? { was: "Er traf sich selbst", mal: `${S.ohrfeigen}×`, punkte: S.teile.mal } : null, S.teile.ko ? { was: "K. o.", mal: `${S.nr}×`, punkte: S.teile.ko } : null].filter(Boolean) : null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Mücke", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "mosquitoNight", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "mosquitoNight", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const z = kern.wuerfel(state.S.W.saat), l = []; for (let i = 0; i < n; i += 1) l.push(z().toFixed(4)); return l.join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMuecke = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, bildTakt, teileTakt, ereignisse, ortVon, stelleBei, bild: B,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
