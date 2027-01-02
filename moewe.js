/*
 * moewe.js – Möwe
 * ---------------------------------------------------------------------------
 * Eine freche Möwe an der Seepromenade. Halten ist Sturzflug, loslassen zieht
 * sie in weichem Bogen wieder hoch; dazwischen schnappt sie den Leuten Glace,
 * Pommes und Fischbrötli aus den Händen. Was sie in einem einzigen Sturz holt,
 * zählt immer mehr (1 + 2 + 3 + …) – gesichert ist es aber erst oben, wo sie es
 * hinunterschluckt. Wer bestohlen wird, schreit: Alle in der Nähe drehen sich
 * um und holen mit der Zeitung aus. Schnell ist sie daran vorbei, langsam nicht,
 * und wer schon viel im Schnabel hat, dem droht sie früher.
 *
 * Ohne Beute wird sie dünn und matt und kommt nicht mehr hoch: Warten hilft
 * nichts. Im Weg stehen Sonnenschirme (von oben federt man darauf ab, von vorn
 * klappt er zu), Laternen, Sprungtürme, Masten und eine zweite Möwe, die einem
 * die Hälfte abnimmt – oder der man sie von oben abnimmt. Die Strecke führt von
 * der Promenade am Morgen über die Badi, den Hafen mit dem Kursschiff und den
 * Jahrmarkt am Abend ins Gewitter und ins Feuerwerk. Schiffshorn, Donner und
 * Feuerwerk machen kurz alle taub: Dann schreit man vergebens.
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
    const betrag = (x) => (x < 0 ? -x : x);
    function sinus(x) {
      let w = x - TAU * Math.floor(x / TAU + 0.5); if (w > PI / 2) w = PI - w; else if (w < -PI / 2) w = -PI - w;
      const q = w * w; return w * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q / 362880))));
    }
    const cosinus = (x) => sinus(x + PI / 2);
    // Ein Würfel mit Saat (mulberry32)
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    // x: der Weg der Promenade entlang, h: die Höhe über dem Boden. Eine Einheit
    // ist gut ein halber Mensch; die Möwe ist etwas grösser als in Wirklichkeit.
    const K = {
      TAKT_MS, EIN,
      // Flug: Tempo im Gleiten (am Anfang, dazu mit der Strecke), Spitze im Sturz
      VC: 4.2, VCZU: 1.15, VMAX: 9.5,
      // Halten: so steil (rad), so schnell dreht die Nase hinab, so zieht es
      STEIL: -1.2, NICK: 7.5, SOG: 6.2,
      // Loslassen: der Bogen hinauf – eng, solange die Nase unten ist, weiter danach
      ENG: 1.55, BOGEN: 2.85, AUF: 3, BREMS: 1.8, REIB: 0.3,
      GLEIT: 8, MATT: 4.9, DECKE: 11,
      // Ab dieser Höhe schluckt sie, was sie im Schnabel hat
      SCHLUCK: 4.6,
      // Der Griff: so weit vor und zurück, so weit darüber und darunter
      GRIFF_X: 0.8, GRIFF_O: 1.15, GRIFF_U: 0.8,
      // Der Schrei: so weit hört man ihn, so lange geht es, bis die Zeitung oben ist
      HOER: 6, HOERZU: 2.2, WACH: 1.5, WACHAB: 0.45, WACHMIN: 1.1, HALT: 2.6, SCHLAG_X: 0.68, SCHLAG_H: 3.2,
      ORT: 90, ORTE: 6, STOSS: -2.3,
    };
    // Was man klauen kann. zaehlt: Grosses ist so viel wert wie drei Dinge.
    const GUT = ["glace", "pommes", "broetli", "wurst", "waehe", "watte", "torte"], TORTE = 6;
    const zaehlt = (g) => (g === TORTE ? 3 : 1);
    // Wer da steht. h: so hoch hält er das Essen, r: so weit reicht der Schlag mit
    // der Zeitung (0: wehrt sich nicht, hält es nur fest)
    const WER = {
      mann: { h: 1.8, r: 3.2 }, frau: { h: 1.62, r: 3.1 }, kind: { h: 1.15, r: 2.5 }, sitzt: { h: 1.05, r: 2.6 }, liegt: { h: 0.55, r: 0 },
      kellner: { h: 2.3, r: 3.2 }, velo: { h: 1.25, r: 0 }, hund: { h: 1.5, r: 0 }, tisch: { h: 1.05, r: 0 }, waechter: { h: 0, r: 3.25 },
    };
    const SCHIRM_TIEF = 0.8;
    const rechnung = (n) => n * (n + 1) / 2;

    // ---- Der Flug -----------------------------------------------------------
    // B: { x, h, v (Tempo), w (Winkel, hinab negativ) }. zu: Flügel angelegt.
    // vc: Gleittempo, hc: so hoch trägt die Kraft, matt: gar keine Kraft mehr
    function flug(B, zu, vc, hc, matt, dt) {
      const si = sinus(B.w), vor = B.w;
      if (zu) {
        B.w += clamp((K.STEIL - B.w) * 13, -K.NICK, K.NICK) * dt;
        B.v += (-K.SOG * si - 0.1 * (B.v > vc ? B.v - vc : 0)) * dt;
      } else {
        const ueber = B.v - vc, fehlt = hc - B.h; let soll = clamp(ueber * 0.42, 0, 1.08);
        if (matt) soll = ueber > 1.7 ? soll * 0.6 : -0.3;
        else if (fehlt > 0) { const f = 0.64 * clamp(fehlt / 1.3, 0, 1); if (f > soll) soll = f; } else soll = ueber > 0.15 ? soll * clamp((K.DECKE - B.h) / 2.1, 0, 1) : -0.07;
        if (B.w < soll) B.w += Math.min(B.v / (B.w < 0 ? K.ENG : K.BOGEN), (soll - B.w) * 9) * dt; else B.w += Math.max(-2.4, (soll - B.w) * 5) * dt;
        B.v += (-(si < 0 ? K.SOG : K.AUF) * si - K.REIB * ueber) * dt;
        if (!matt && B.v < vc * 0.93 && B.w > 0) B.v += 7 * (vc * 0.93 - B.v) * dt;
        // Die Flügel gehen auf: Das bremst.
        if (B.w > vor && vor < 0) B.v -= K.BREMS * (B.w - vor) * clamp((B.v - vc) / 2.6, 0, 1);
      }
      B.v = clamp(B.v, 2.1, K.VMAX); B.x += B.v * cosinus(B.w) * dt; B.h += B.v * sinus(B.w) * dt;
      if (B.h > K.DECKE) { B.h = K.DECKE; if (B.w > 0) B.w = 0; }
    }
    const haerte = (x) => clamp(x / 600, 0, 1);
    const tempo = (x) => K.VC + K.VCZU * clamp(x / 860, 0, 1);
    // So viel Kraft kostet eine Sekunde; es wird nie weniger.
    const hunger = (x) => 1 / (x < 480 ? lerp(20, 7.4, weich(x / 480)) : Math.max(3.2, 7.4 - (x - 480) * 0.0055));
    const traegt = (satt) => lerp(K.MATT, K.GLEIT, clamp(satt / 0.45, 0, 1));
    // So lange (s) geht es vom Schrei bis zur erhobenen Zeitung. Ganz am Anfang sind sie langsam: Da lernt man erst, was
    // der Schrei bewirkt. Bis drei Stück im Schnabel (n) bleibt es dabei, danach sind sie mit jedem weiteren rascher: Wer nur
    // tief den Leuten entlangfährt, statt aufzusteigen, kommt damit nicht weit.
    const wachIn = (x, n = 0) => { const s = K.WACH - K.WACHAB * haerte(x) + 1.6 * (1 - clamp((x - 50) / 110, 0, 1)); return Math.min(s, lerp(s, K.WACHMIN, clamp((n - 3) / 4, 0, 1))); };
    const hoerWeit = (x) => K.HOER + K.HOERZU * haerte(x);
    const boden = (S, x) => {
      for (const s of S.stufen) if (x > s.x0 - s.rampe && x < s.x1 + s.rampe) return s.h * (x < s.x0 ? (x - s.x0 + s.rampe) / s.rampe : x > s.x1 ? (s.x1 + s.rampe - x) / s.rampe : 1);
      for (const s of S.wasser) if (x > s.x0 && x < s.x1) return -0.55; return 0;
    };
    const imWasser = (S, x) => { for (const s of S.wasser) if (x > s.x0 && x < s.x1) return true; return false; };
    // Die Wurst für den Hund fliegt alle 2,1 s in die Höhe.
    const WURF = Math.round(2.1 * HZ);
    function gutHoehe(q, tick) {
      if (q.wer !== "hund") return q.b + q.h; const t = ((tick + q.takt) % WURF) / WURF; return q.b + (t < 0.3 ? q.h : q.h + 2.3 * 4 * ((t - 0.3) / 0.7) * (1 - (t - 0.3) / 0.7));
    }
    const schirmOben = (s, dx) => s.h - SCHIRM_TIEF * (dx / s.r) * (dx / s.r);

    // ---- Die Promenade ------------------------------------------------------
    // Gebaut wird sie nur aus der Saat und der Strecke, nie aus dem, was man tut:
    // Gleiche Saat, gleiche Promenade.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }
    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        B: { x: 0, h: 7.5, v: K.VC, w: -0.05, px: 0, ph: 7.5, pw: -0.05 }, zu: false,
        satt: 1, n: 0, schnabel: [], klau: 0, kette: 0, schlucke: 0, platt: 0, benommen: 0, sternen: false, trippelt: false,
        leute: [], schirme: [], pfosten: [], rivalen: [], stufen: [], wasser: [],
        taub: 0, knallIn: 0, nr: 0, bau: 12.5, szene: 0, zuvor: -1, ortVor: 0,
      };
      bauen(S); return S;
    }
    const mal = (S, a, b) => a + (b - a) * S.z();
    const aus = (S, liste) => liste[Math.min(liste.length - 1, Math.floor(S.z() * liste.length))];
    function mensch(S, x, wer, o = {}) {
      const A = WER[wer], q = { nr: S.nr, wer, x, px: x, b: 0, v: 0, h: A.h, r: A.r, fx: S.z() < 0.5 ? -0.3 : 0.3, gut: -1, weg: 0, wach: wer === "waechter" ? 1 : 0, hort: 0, bis: 0, takt: 0, art: Math.floor(S.z() * 4096), ...o };
      S.nr += 1; if (q.gut < 0 && wer !== "waechter") q.gut = Math.floor(S.z() * 6); if (wer === "hund") { q.gut = 3; q.takt = Math.floor(S.z() * WURF); } S.leute.push(q); return q;
    }
    const schirm = (S, x, o = {}) => { const s = { nr: S.nr, x, px: x, r: 1.3, h: 3, v: 0, t: -999, art: Math.floor(S.z() * 64), stand: 0, ...o }; S.nr += 1; S.schirme.push(s); return s; };
    const pfosten = (S, x, h, art) => { S.pfosten.push({ nr: S.nr, x, h, art }); S.nr += 1; };
    // Wer hier so herumsteht, je Ort
    const VOLK = [
      ["mann", "frau", "kind", "frau", "mann"], ["kind", "sitzt", "frau", "kind", "mann"], ["mann", "frau", "mann", "frau", "kind"],
      ["kind", "frau", "mann", "kind", "frau"], ["mann", "frau", "frau", "mann", "kind"], ["frau", "mann", "kind", "mann", "frau"],
    ];
    const ESSEN = [[0, 2, 1, 4], [0, 1, 0, 4], [2, 2, 3, 1], [5, 3, 1, 5], [3, 1, 4, 2], [3, 5, 1, 0]];
    // Eine Reihe Leute ab x. Gibt das Ende zurück.
    function reihe(S, x, n, weit, o = {}) {
      const ort = S.ort, volk = o.volk || VOLK[ort]; let y = x;
      for (let i = 0; i < n; i += 1) { const wer = aus(S, volk); mensch(S, y, wer, { gut: aus(S, ESSEN[ort]), b: o.b || 0, v: o.v || 0 }); if (i < n - 1) y += weit * mal(S, 0.85, 1.2); } return y;
    }
    // Schirm mit Tisch: zwei sitzen darunter, das Essen steht in Griffhöhe
    function tisch(S, x, torte) { schirm(S, x); mensch(S, x - 0.55, torte ? "tisch" : "sitzt", torte ? { gut: TORTE, fx: 0.3 } : { gut: aus(S, ESSEN[S.ort]), fx: 0.3 }); if (!torte) mensch(S, x + 0.75, "sitzt", { gut: aus(S, ESSEN[S.ort]), fx: -0.3 }); return x + 1.3; }

    // Der Anfang: zuerst nur Leute, damit die ersten Stürze glücken. Dann jede Gefahr einmal für sich allein, mit viel
    // Platz davor und dahinter: der Schirm (gut 18 s), die Zeitung (26 s), die Laterne (34 s). ab: nie vor dieser Strecke,
    // höchstens etwas danach; frei: so viel Platz danach zusätzlich. Unter dem ersten Schirm sitzt einer mit einer Glace, etwas hinter der
    // Stange: Wer auf ihn hinabstürzt, federt meist auf dem Tuch ab und hat den Trick gesehen.
    const ANFANG = [
      { m: (S, x) => mensch(S, x, "mann", { gut: 0, fx: 0.3 }).x },
      { m: (S, x) => { mensch(S, x, "frau", { gut: 1 }); return mensch(S, x + 1.9, "mann", { gut: 0 }).x; } },
      { m: (S, x) => reihe(S, x, 3, 1.8) },
      { m: (S, x) => reihe(S, reihe(S, x, 2, 1.8) + 3.6, 2, 1.8) },
      { m: (S, x) => velo(S, x) + 1.5 },
      { m: (S, x) => reihe(S, x, 4, 1.75) },
      { m: (S, x) => reihe(S, x, 3, 1.75) },
      { ab: 81, frei: 2, m: (S, x) => { schirm(S, x); return mensch(S, x + 0.75, "sitzt", { gut: 0, fx: -0.3 }).x; } },
      { m: (S, x) => reihe(S, x, 2, 1.75), frei: 1.5 },
      { ab: 113, frei: 2.5, m: (S, x) => mensch(S, x, "waechter").x },
      { m: (S, x) => reihe(S, x, 3, 1.75) },
      { m: (S, x) => reihe(S, x, 4, 1.7), frei: 1.5 },
      { ab: 148, frei: 2.5, m: (S, x) => { pfosten(S, x, 3.7, "laterne"); return x; } },
      { m: (S, x) => reihe(S, x, 3, 1.75) },
      { m: (S, x) => { S.wasser.push({ x0: x + 0.4, x1: x + 7.6 }); pfosten(S, x, 4.1, "turm"); for (const u of [3.6, 5.6]) mensch(S, x + u, "sitzt", { b: -0.25, gut: aus(S, ESSEN[1]) }); return x + 7.8; } },
    ];
    // Was überall vorkommt. d: 0 am Anfang bis 1
    const UEBERALL = [
      (S, x, d) => reihe(S, x, 3 + Math.floor(mal(S, 0, 1 + 3 * d)), lerp(1.85, 1.4, d)),
      (S, x, d) => { const e = reihe(S, x, 2 + Math.floor(mal(S, 0, 1 + 2 * d)), lerp(1.75, 1.4, d)); schirm(S, e + 2.9); return reihe(S, e + 5.3, 1 + Math.floor(mal(S, 0, 1.4 + 2 * d)), lerp(1.75, 1.4, d)); },
      (S, x, d) => { const e = reihe(S, x, 2 + Math.floor(mal(S, 0, 1 + 2 * d)), lerp(1.75, 1.4, d)); mensch(S, e + lerp(2.7, 2.1, d), "waechter"); return S.z() < 0.25 + 0.5 * d ? reihe(S, e + 4.7, 1 + Math.floor(mal(S, 0, 1 + 2 * d)), 1.6) : e + 2.7; },
      (S, x, d) => { const e = reihe(S, x, 2 + Math.floor(mal(S, 0, 1.4 + 2 * d)), lerp(1.75, 1.4, d)); pfosten(S, e + lerp(3.5, 2.8, d), 3.7, "laterne"); return S.z() < 0.3 + 0.4 * d ? reihe(S, e + 5.7, 2, 1.6) : e + 3.5; },
      (S, x, d) => { const a = tisch(S, x + 0.9, S.z() < 0.3), e = reihe(S, a + 1.5, 1 + Math.floor(mal(S, 0, 1 + d)), 1.6); return S.z() < 0.5 ? tisch(S, e + 2.5) : e; },
    ];
    const velo = (S, x) => mensch(S, x + 4.4, "velo", { v: -1.3 - S.z() * 0.4, gut: 2, fx: -0.55 }).x - 3.6;
    const kellner = (S, x, d) => { const e = S.z() < 0.5 ? reihe(S, x, 2, 1.65) + 1.8 : x; mensch(S, e, "kellner", { gut: TORTE, v: 0.4, fx: 0.25 }); return d > 0.4 ? reihe(S, e + 2.2, 2, 1.6) : e; };
    const hund = (S, x, d) => { const e = reihe(S, x, 1 + Math.floor(mal(S, 0, 1 + d)), 1.75); return mensch(S, e + 2, "hund", { fx: 0.75 }).x; };
    const rivale = (S, x, d) => { const h = mal(S, 5.4, 6.5); S.rivalen.push({ nr: S.nr, x: x + 4, px: x + 4, h, ph: h, h0: h, v: 2.3 + 0.5 * d, vh: 0, gut: aus(S, ESSEN[S.ort]), weg: 0, takt: Math.floor(S.z() * 200) }); S.nr += 1; return reihe(S, x + 2, 3 + Math.floor(mal(S, 0, 1 + 2 * d)), lerp(1.75, 1.4, d)); };
    // Was es nur an einem Ort gibt; das erste davon kommt dort zuerst.
    const ORTSACHEN = [
      [velo, kellner],
      [ // Badi: Badetücher (tief!), der Sprungturm, das Becken mit dem Gummiboot
        (S, x, d) => { let y = x; for (let i = 0, n = 2 + Math.floor(mal(S, 0, 1 + 2 * d)); i < n; i += 1) { mensch(S, y, "liegt", { gut: aus(S, ESSEN[1]) }); y += mal(S, 2, 2.5); } return y - 2; },
        (S, x) => { S.wasser.push({ x0: x + 3.4, x1: x + 10.6 }); mensch(S, x, "kind", { gut: 0 }); pfosten(S, x + 3, 4.1, "turm"); mensch(S, x + 6.6, "sitzt", { b: -0.25, gut: aus(S, ESSEN[1]) }); mensch(S, x + 8.6, "sitzt", { b: -0.25, gut: aus(S, ESSEN[1]) }); return x + 10.8; },
        hund,
      ],
      [ // Hafen: das Kursschiff mit Leuten auf dem Deck, Masten, Wasser
        (S, x, d) => { const n = 4 + Math.floor(mal(S, 0, 1 + 2 * d)), l = n * 1.65 + 2.6; S.wasser.push({ x0: x + 1, x1: x + l + 6.4 }); S.stufen.push({ x0: x + 3.4, x1: x + 3.4 + l, h: 1.25, rampe: 1.4 }); mensch(S, x - 0.4, "mann", { gut: 2 }); reihe(S, x + 4.4, n, 1.6, { b: 1.25, volk: ["frau", "mann", "frau", "kind"] }); return x + l + 6.8; },
        (S, x, d) => { const e = reihe(S, x, 2 + Math.floor(mal(S, 0, 1 + d)), 1.65); S.wasser.push({ x0: e + 1, x1: e + 6.4 }); pfosten(S, e + 3.7, 4.2, "mast"); return reihe(S, e + 7.1, 2, 1.65); },
        rivale,
      ],
      [ // Jahrmarkt: die Bude mit Vordach und Schlange davor, Leute dicht
        (S, x, d) => { const e = reihe(S, x, 4 + Math.floor(mal(S, 0, 1 + 2 * d)), 1.35); schirm(S, e + 2.9, { r: 1.6, h: 3.1, stand: 1 }); return reihe(S, e + 5.5, 2, 1.5); },
        (S, x, d) => { const e = reihe(S, x, 3, 1.35); mensch(S, e + 1.8, "kellner", { gut: TORTE, fx: 0.25 }); return reihe(S, e + 3.6, 2 + Math.floor(mal(S, 0, 1 + d)), 1.4); },
        rivale,
      ],
      [ // Gewitter: wer einen Schirm hat, geht darunter; wer keinen hat, rennt
        (S, x, d) => { let y = x; for (let i = 0, n = 4 + Math.floor(mal(S, 0, 1 + 2 * d)); i < n; i += 1) { const v = -0.5; if (i % 2) { mensch(S, y, aus(S, VOLK[4]), { gut: aus(S, ESSEN[4]), v }); } else { const q = mensch(S, y, "frau", { gut: aus(S, ESSEN[4]), v, fx: -0.3 }); schirm(S, y + 0.1, { r: 0.85, h: 2.75, v, stand: 2 }); q.h = 1.25; } y += 2.2; } return y - 2.2; },
        (S, x, d) => reihe(S, x + 4.3, 4 + Math.floor(mal(S, 0, 1 + 2 * d)), 1.65, { v: -1 }) - 3.5,
        kellner,
      ],
      [ // Feuerwerk: alle sind da
        (S, x, d) => reihe(S, x, 6 + Math.floor(mal(S, 0, 2 + 2 * d)), 1.25),
        (S, x, d) => { const e = reihe(S, x, 4, 1.25); mensch(S, e + 1.7, "kellner", { gut: TORTE, fx: 0.25 }); return reihe(S, e + 3.4, 3, 1.25); },
        rivale,
      ],
    ];
    const ortBei = (x) => Math.floor(Math.max(0, x) / K.ORT);
    function bauen(S) {
      while (S.bau < S.B.x + 34) {
        const A = ANFANG[S.szene], soll = A?.ab > S.bau ? A.ab + S.z() * 4 : S.bau, k = ortBei(soll), neu = k !== S.ortVor, x = neu ? Math.max(S.bau, k * K.ORT) : soll, d = haerte(x); S.ort = k % K.ORTE; let e;
        // Das erste im neuen Ort ist immer, was es nur dort gibt – auch wenn der Anfang noch nicht vorbei ist.
        if (A && !neu) { e = A.m(S, x, d) + (A.frei || 0); S.szene += 1; } else {
          const eigen = ORTSACHEN[S.ort]; let i;
          if (neu) i = 100; else { i = Math.floor(S.z() * 9); i = i < 5 ? i : 100 + i % eigen.length; if (i === S.zuvor) i = i >= 100 ? 0 : (i + 1) % 5; }
          S.zuvor = i; S.ortVor = k; e = i >= 100 ? eigen[i - 100](S, x, d) : UEBERALL[i](S, x, d);
        }
        S.bau = e + lerp(6, 3.7, d) * mal(S, 0.85, 1.25);
      }
    }

    // ---- Ein Schritt --------------------------------------------------------
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund, o = {}) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund, x: S.B.x, h: S.B.h, n: S.n, ...o }); }
    const melde = (S, art, o = {}) => { if (S.ereignis.length < 60) S.ereignis.push({ art, x: S.B.x, h: S.B.h, ...o }); };

    function klauen(S, gut, o = {}) {
      S.klau += 1; S.n += zaehlt(gut); S.schnabel.push(gut); if (S.n > S.kette) S.kette = S.n; melde(S, "klau", { gut, n: S.n, ...o });
    }
    // Der Schrei: Wer ihn hört, dreht sich um und holt mit der Zeitung aus.
    function schrei(S, x) {
      if (S.tick < S.taub) return; const weit = hoerWeit(S.B.x);
      for (const q of S.leute) { const d = betrag(q.x - x); if (!q.weg && !q.hort && q.wer !== "waechter" && d < weit && d > 0.01) q.hort = S.tick + 2 + Math.round(d * 0.5); }
    }
    function schlucken(S) {
      const n = S.n, plus = rechnung(n); S.punkte += plus; S.schlucke += 1; S.satt = Math.min(1, S.satt + (S.satt > 0 ? 0.14 : 0) + 0.11 * n); melde(S, "schluck", { n, plus, stuecke: S.schnabel.length }); S.n = 0; S.schnabel.length = 0;
    }
    function verlieren(S, art, n) { const l = S.schnabel.splice(Math.max(0, S.schnabel.length - n), n); let w = 0; for (const g of l) w += zaehlt(g); S.n -= w; melde(S, art, { weg: l, n: w }); }

    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; const B = S.B, tick = S.tick; B.px = B.x; B.ph = B.h; B.pw = B.w;
      // Nach einem Aufschlag bleiben die Flügel offen, bis man einmal loslässt: Wer zu lange hielt, stürzt nicht gleich nochmals ab.
      if (S.sternen && H.a <= 0) S.sternen = false;
      const k0 = ortBei(B.x), zu = H.a > 0 && !S.sternen && tick >= S.benommen; if (zu !== S.zu) { S.zu = zu; melde(S, zu ? "sturz" : "fangen", { v: B.v, w: B.w }); }
      // Hunger: Sie wird matt und kommt immer weniger hoch.
      const satt0 = S.satt; S.satt = Math.max(0, S.satt - hunger(B.x) * DT); const matt = S.satt <= 0; if (satt0 > 0.4 && S.satt <= 0.4) melde(S, "knurren"); if (satt0 > 0 && matt) melde(S, "matt");
      flug(B, zu, tempo(B.x), traegt(S.satt), matt, DT);
      if (ortBei(B.x) !== k0) { melde(S, "ort", { k: ortBei(B.x) }); S.knallIn = 0; }
      bauen(S);

      // Lärm macht alle taub: Schiffshorn, Donner, Feuerwerk. Man sieht ihn eine Sekunde vorher kommen.
      const ort = ortBei(B.x) % K.ORTE;
      if (ort === 2 || ort >= 4) {
        if (!S.knallIn) S.knallIn = tick + Math.round(3 * HZ); const rest = S.knallIn - tick; if (rest === Math.round(1.1 * HZ)) melde(S, "knallVor", { ort });
        if (rest <= 0) { S.taub = tick + Math.round(1.7 * HZ); S.knallIn = tick + Math.round(5.2 * HZ); for (const q of S.leute) if (q.wer !== "waechter") { q.wach = 0; q.hort = 0; q.bis = 0; } melde(S, "knall", { ort }); }
      }

      // Die Leute
      const T = wachIn(B.x, S.n), taub = tick < S.taub;
      for (const q of S.leute) {
        q.px = q.x; q.x += q.v * DT; if (q.weg) continue;
        if (q.wer === "waechter") { q.wach = clamp(q.wach + (taub ? -6 : 4) * DT, 0, 1); continue; }
        if (q.hort && tick >= q.hort) { if (q.wach < 1) { q.wach = Math.min(1, q.wach + DT / T); if (q.wach >= 1) { q.bis = tick + Math.round(K.HALT * HZ); melde(S, "wach", { nr: q.nr, x: q.x }); } } else if (tick > q.bis) { q.hort = 0; } }
        else if (q.wach > 0) q.wach = Math.max(0, q.wach - 2.2 * DT);
      }
      for (const s of S.schirme) { s.px = s.x; s.x += s.v * DT; }

      // Boden und Wasser: flach geht, dann trippelt sie; steil schlägt sie auf.
      const grund = boden(S, B.x) + 0.42; S.trippelt = false;
      if (B.h < grund) {
        const nass = imWasser(S, B.x) && grund < 0.3, steil = B.v * sinus(B.w) < K.STOSS;
        if (steil || nass) {
          if (tick < S.platt) { B.h = grund; ende(S, nass ? "wasser" : "boden"); return; }
          S.platt = tick + Math.round(1.5 * HZ); S.benommen = tick + Math.round(0.3 * HZ); S.sternen = true; if (S.n) verlieren(S, "verloren", 99); melde(S, nass ? "platsch" : "aufschlag"); B.h = grund; B.w = 0.8; B.v = Math.max(tempo(B.x) * 1.15, B.v * 0.72);
        } else { B.h = grund; if (B.w < 0) B.w = 0; B.v = Math.max(2.6, B.v - 2.2 * DT); S.trippelt = true; if (matt) { ende(S, "hunger"); return; } }
      }

      // Sonnenschirme: Von oben federt man ab, von vorn bleibt man darin hängen.
      for (const s of S.schirme) {
        const dx = B.x - s.x; if (betrag(dx) > s.r + 0.2 || tick < s.t + 40) continue; const u = clamp(dx, -s.r, s.r), oben = schirmOben(s, u);
        if (B.h - 0.3 > oben || B.h + 0.28 < s.h - SCHIRM_TIEF - 0.1) continue;
        if (B.w < -0.3 || B.h > s.h - 0.1) { B.h = oben + 0.32; B.w = 1.05; B.v = clamp(B.v * 1.02, 6.6, K.VMAX); s.t = tick; melde(S, "feder", { nr: s.nr, x: s.x }); } else { ende(S, "schirm", { nr: s.nr, sx: s.x }); return; }
      }
      for (const p of S.pfosten) if (betrag(B.x - p.x) < 0.34 && B.h < p.h + 0.15) { ende(S, p.art, { nr: p.nr, sx: p.x }); return; }

      // Klauen und erwischt werden
      for (const q of S.leute) {
        const dx = q.x - B.x; if (q.weg || dx > 2 || dx < -2) continue;
        if (q.gut >= 0 && q.wach < 0.85) { const fx = q.x + q.fx, dh = B.h - gutHoehe(q, tick); if (betrag(fx - B.x) < K.GRIFF_X && dh < K.GRIFF_O && dh > -K.GRIFF_U) { q.weg = tick; klauen(S, q.gut, { nr: q.nr, x: fx, h: B.h - dh }); schrei(S, q.x); continue; } }
        if (q.wach >= 1 && q.r && betrag(dx) < K.SCHLAG_X && B.h < q.b + q.r) { ende(S, "zeitung", { nr: q.nr, sx: q.x }); return; }
      }

      // Die andere Möwe: Wer von oben kommt, klaut.
      for (const r of S.rivalen) {
        r.px = r.x; r.ph = r.h; const dx = r.x - B.x; if (dx > 22) continue; r.x += r.v * DT;
        if (r.weg) { r.h += 2.8 * DT; r.x += 1.8 * DT; continue; }
        const ziel = S.n > 0 && dx < 6 && dx > -2 ? clamp(B.h, 4.7, 7.8) : r.h0 + 0.5 * sinus((tick + r.takt) * 0.03); r.vh = clamp((ziel - r.h) * 2.5, -2, 2); r.h += r.vh * DT;
        if (betrag(dx) < 0.95 && betrag(r.h - B.h) < 0.85) {
          r.weg = tick; if (B.h > r.h + 0.18 || S.n === 0) { const g = r.gut; r.gut = -1; klauen(S, g, { x: r.x, h: r.h, rivale: r.nr }); } else { verlieren(S, "rivale", Math.ceil(S.schnabel.length / 2)); r.gut = 0; }
        }
      }

      // Oben schluckt sie. Ist sie ganz matt, schlingt sie es gleich hinunter.
      if (S.n > 0 && ((B.h > K.SCHLUCK && B.w > -0.12 && !zu) || matt)) schlucken(S);

      if (tick % 32 === 0) {
        const x = B.x - 24, da = (l, r = 0) => { for (let i = l.length - 1; i >= 0; i -= 1) if ((l[i].x1 ?? l[i].x) + r < x) l.splice(i, 1); }; da(S.leute); da(S.schirme); da(S.pfosten); da(S.rivalen); da(S.stufen, 2); da(S.wasser);
      }
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let q = 0; for (const p of S.leute) q += Math.round(p.x * 100) + Math.round(p.wach * 100) * 7 + (p.weg ? 13 : 0);
      return [S.tick, S.punkte, Math.round(S.B.x * 1e5), Math.round(S.B.h * 1e5), Math.round(S.B.v * 1e5), Math.round(S.B.w * 1e5), Math.round(S.satt * 1e5), S.n, S.klau, S.nr, S.leute.length, S.rivalen.length, q];
    }

    // ---- Der eingebaute Pilot -----------------------------------------------
    // Für Vorführung und Prüfung, und als nachgebildeter Mensch: Er rechnet seine
    // Bahn voraus und wählt unter einigen Plänen (wann halten, wann loslassen)
    // den besten. Was er plant, gilt erst nach seinem Verzug; Höhen schätzt er
    // ungenau, und die Finger treffen den Augenblick nicht ganz.
    // verzug: Schritte · schaetz: Fehler in der Höhe · zitter: Schritte daneben
    // plaene: so viele wägt er ab · weit: so viele Sekunden voraus · gier: was ihm
    // eine lange Kette wert ist · blind: so oft übersieht er etwas
    const GUETE = {
      neuling: { verzug: 34, schaetz: 0.9, zitter: 9, plaene: 5, weit: 1.3, gier: 0.9, rand: 0.2, blind: 0.65 },
      geuebt: { verzug: 24, schaetz: 0.5, zitter: 4, plaene: 9, weit: 1.8, gier: 0.6, rand: 0.36, blind: 0.15 },
      koenner: { verzug: 10, schaetz: 0.1, zitter: 0.8, plaene: 44, weit: 3.2, gier: 0.6, rand: 0.5, blind: 0.002 },
      perfekt: { verzug: 2, schaetz: 0, zitter: 0, plaene: 64, weit: 3.4, gier: 0.9, rand: 0.3, blind: 0 },
    };
    const PLANTAKT = 8;
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), folge: [], gemacht: 0, plan: null, sieht: new Map(), H: { a: 0, b: 0, c: 0 } }; }
    // Ein Plan ist eine Liste von Zeiten (s), abwechselnd loslassen und halten
    // Muss es ein Ende nehmen, dann möglichst spät: Bis dahin findet sich vielleicht noch ein Weg.
    const tot = (t) => -1000 + t * 200;
    const planBei = (p, t) => { let s = 0; for (let i = 0; i < p.length; i += 1) { s += p[i]; if (t < s) return i % 2; } return 0; };
    function werte(S, P, B0, n0, liste, p, t0, D0, weg0, l0) {
      const B = { x: B0.x, h: B0.h, v: B0.v, w: B0.w }, dt = DT * 2, vc = tempo(B.x), hc = traegt(S.satt), R = hoerWeit(B.x), D = D0.slice(); let n = n0, wert = 0, t = 0, tief = 0, l = l0;
      const N = Math.floor(P.weit / dt), taubBis = (S.taub - S.tick) * DT; let erste = 0; const weg = new Set(weg0); let satt = S.satt;
      for (let i = 0; i < N; i += 1) {
        flug(B, planBei(p, t), vc, hc, satt <= 0, dt); t += dt; const jetzt = t0 + t, T = wachIn(B.x, n); l += dt / T; satt -= hunger(B.x) * dt;
        const g = boden(S, B.x) + 0.42; if (B.h < g + P.rand * 0.3) { if (B.v * sinus(B.w) < K.STOSS + 0.3 || g < 0.3) return tot(t) * 0.5; if (B.h < g) { B.h = g; if (B.w < 0) B.w = 0; B.v -= 2.2 * dt; } }
        if (B.h < 4.9) tief = 1;
        while (erste < liste.length && liste[erste].x1 < B.x - 3) erste += 1;
        for (let j = erste; j < liste.length; j += 1) {
          const e = liste[j], ex = e.x + e.v * jetzt, dx = B.x - ex; if (e.x0 > B.x + 3) break; if (dx < -3 || dx > 2 || weg.has(e.nr)) continue;
          if (e.art === 1) {
            if (betrag(dx) < e.r + 0.2 + P.rand * 0.3) { const o = e.h - SCHIRM_TIEF * (clamp(dx, -e.r, e.r) / e.r) * (clamp(dx, -e.r, e.r) / e.r); if (B.h - 0.3 - P.rand * 0.6 < o && B.h + 0.28 + P.rand * 0.4 > e.h - SCHIRM_TIEF - 0.1) { if (B.w < -0.42 && B.h > o) { B.h = o + 0.32; B.w = 1.05; B.v = clamp(B.v, 6.6, K.VMAX); } else return tot(t); } }
          } else if (e.art === 2) { if (betrag(dx) < 0.34 + P.rand * 0.3 && B.h < e.h + 0.15 + P.rand) return tot(t); }
          else if (e.art === 3) {
            const fh = e.hund ? gutHoehe(e.q, S.tick + Math.round(jetzt / DT)) : e.h, dh = B.h - fh; let wach = e.wach;
            if (!e.q.hort && e.gut >= 0) { for (const d of D) if (betrag(d.x - ex) < R && d.t > taubBis) { wach = l - d.l - (0.03 + betrag(d.x - ex) * 0.5 * DT) / T; break; } } else if (e.q.hort && e.gut >= 0) wach = e.wach >= 1 ? ((S.tick + jetzt / DT) < e.q.bis + 20 ? 1 : 0) : e.wach + l;
            if (e.gut >= 0 && wach < 0.85 && betrag(dx - e.fx) < K.GRIFF_X && dh < K.GRIFF_O && dh > -K.GRIFF_U) { weg.add(e.nr); const m = zaehlt(e.gut); for (let u = 0; u < m; u += 1) { n += 1; if (wach < 0.78) wert += 0.5 + n * P.gier; } D.push({ x: ex, t: jetzt, l }); continue; }
            if (wach >= 0.93 - P.rand * 0.3 && e.r && betrag(dx) < K.SCHLAG_X + P.rand * 0.4 && B.h < e.b + e.r + P.rand * 0.5) return tot(t);
          } else if (e.art === 4 && betrag(dx) < 1.1 && betrag(B.h - e.h) < 1) { weg.add(e.nr); if (B.h > e.h + 0.3) { n += 1; wert += n * P.gier; } else if (n) wert -= n * n * 0.25; }
        }
        // Oben ist es sicher: je früher, desto lieber
        if (n && B.h > K.SCHLUCK && B.w > -0.1) { wert += n * (n + 1) / 2 * 0.25 + 1 + (1 - clamp(S.satt, 0, 1)) * 3 * n; n = 0; }
      }
      // Was noch im Schnabel ist, zählt fast; Höhe ist die nächste Gelegenheit
      return wert + (n ? n * (n + 1) / 2 * 0.1 : 0) + (B.h - 4.6) * 0.18 + (B.v - vc) * 0.1 - (tief && !n && wert < 0.4 ? 0.6 : 0);
    }
    function planen(S, P) {
      // So steht es, wenn wirkt, was er jetzt beschliesst
      const B = { x: S.B.x, h: S.B.h, v: S.B.v, w: S.B.w }, vc = tempo(B.x), hc = traegt(S.satt); const t0 = P.folge.length * EIN * DT, D0 = [], weg0 = new Set(); let n0 = S.n, l0 = 0;
      // Was er sieht, mit seinem Schätzfehler, der je Ding gleich bleibt
      const L = [], rausch = (nr) => { let f = P.sieht.get(nr); if (f === undefined) { f = [(P.z() + P.z() + P.z() - 1.5) * P.schaetz, P.z() < P.blind]; P.sieht.set(nr, f); if (P.sieht.size > 400) P.sieht.clear(); } return f; };
      const nah = (x) => x > S.B.x - 2 && x < S.B.x + 13.5;
      for (const q of S.leute) if (!q.weg && nah(q.x)) { const f = rausch(q.nr); if (f[1]) continue; L.push({ art: 3, nr: q.nr, q, x: q.x, x0: q.x + Math.min(0, q.v * 4), v: q.v, h: gutHoehe(q, S.tick) + f[0], b: q.b + f[0] * 0.5, r: q.r, fx: q.fx, gut: q.gut, wach: q.wer === "waechter" ? (S.tick < S.taub - 20 ? 0 : 1) : q.wach, hund: q.wer === "hund" }); }
      for (const s of S.schirme) if (nah(s.x)) { const f = rausch(s.nr); if (!f[1]) L.push({ art: 1, nr: s.nr, x: s.x, x0: s.x + Math.min(0, s.v * 4), v: s.v, h: s.h + f[0] * 0.5, r: s.r }); }
      for (const p of S.pfosten) if (nah(p.x)) { const f = rausch(p.nr); if (!f[1]) L.push({ art: 2, nr: p.nr, x: p.x, x0: p.x, v: 0, h: p.h + f[0] * 0.5 }); }
      for (const r of S.rivalen) if (!r.weg && nah(r.x)) L.push({ art: 4, nr: r.nr, x: r.x, x0: r.x, v: r.v, h: r.h });
      for (const e of L) e.x1 = e.x + Math.max(0, e.v * 4);
      for (let i = 1; i < L.length; i += 1) { const e = L[i]; let j = i - 1; while (j >= 0 && L[j].x0 > e.x0) { L[j + 1] = L[j]; j -= 1; } L[j + 1] = e; }
      // Was bis dahin schon geschieht, weiss er auch: Es ist ja beschlossen.
      for (let i = 0; i < P.folge.length; i += 1) {
        flug(B, P.folge[i], vc, hc, S.satt <= 0, DT * EIN); const t = (i + 1) * EIN * DT; l0 += EIN * DT / wachIn(B.x, n0);
        for (const e of L) if (e.art === 3 && e.gut >= 0 && e.wach < 0.8 && !weg0.has(e.nr)) { const ex = e.x + e.v * t, dh = B.h - e.h; if (betrag(ex + e.fx - B.x) < K.GRIFF_X && dh < K.GRIFF_O && dh > -K.GRIFF_U) { weg0.add(e.nr); n0 += zaehlt(e.gut); D0.push({ x: ex, t, l: l0 }); } }
        if (n0 && B.h > K.SCHLUCK && B.w > -0.1) n0 = 0;
      }
      let best = null, bw = -1e9; const pruefe = (p) => { const w = werte(S, P, B, n0, L, p, t0, D0, weg0, l0); if (w > bw) { bw = w; best = p; } };
      if (P.plan) pruefe(P.plan); pruefe([9]);
      for (let i = 0; i < P.plaene; i += 1) {
        const z = P.z; let p;
        if (P.plan && P.plan.length > 1 && z() < 0.5) p = P.plan.map((s) => Math.max(0, s + (z() - 0.5) * 0.24)); else if (B.h > 4.6) p = [z() < 0.3 ? 0 : z() * 1.5, 0.25 + z() * 0.75, 0.1 + z() * 0.6, z() * 0.25, 0.1 + z() * 0.5, z() * 0.2]; else p = [z() < 0.5 ? 0 : z() * 0.5, z() * 0.3, 0.05 + z() * 0.5, z() * 0.25, 0.1 + z() * 0.5, z() * 0.2];
        pruefe(p);
      }
      P.plan = best;
    }
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      // Der erste Plan gilt nach dem Verzug; solange bleibt die Hand ruhig.
      if (!P.gemacht) for (let i = 0; i < P.verzug / EIN; i += 1) P.folge.push(0);
      if (P.gemacht % (PLANTAKT / EIN) === 0) {
        planen(S, P); const s = P.zitter * DT * (P.z() + P.z() - 1); for (let i = 0; i < PLANTAKT / EIN; i += 1) P.folge.push(planBei(P.plan, i * EIN * DT + s + 1e-6));
        // Der Plan rückt nach
        let t = PLANTAKT * DT; const p = P.plan.slice(); for (let i = 0; i < p.length && t > 0; i += 1) { const u = Math.min(p[i], t); p[i] -= u; t -= u; } while (p.length > 2 && p[0] <= 1e-9 && p[1] <= 1e-9) p.splice(0, 2); P.plan = p;
      }
      P.gemacht += 1; P.H.a = P.folge.shift() ? 1 : 0; return P.H;
    }

    return { K, DT, HZ, GUETE, GUT, WER, TORTE, zaehlt, bauen, SCHIRM_TIEF, clamp, lerp, weich, sinus, cosinus, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, flug, tempo, traegt, hunger, haerte, wachIn, hoerWeit, boden, gutHoehe, schirmOben, rechnung, ortBei, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("mwe-stage");
  if (document.body.dataset.page !== "moewe" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("seagullDive");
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
    ? cloudApi.register({ key: "lernapp.moewe", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    // Nur fürs Bild: wann sie schluckte, schnappte, schrie; der nächste Knall; wer sie am Ende erwischt hat
    schluckZeit: null, klauZeit: -9, schreiZeit: 0, knall: null, blitzFarbe: "#ffffff", hauer: -1, endZeit: 0,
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
  // Der Wind schwillt mit dem Tempo an; dazu leise der See und die Leute, abends Grillen, im Gewitter Regen.
  let kWind = null, kSee = null, kLeute = null, kAbend = null, kRegen = null;
  function kulissenAn() { kulissenAus(); const k = klang(), an = (n) => k?.kulisse?.(n, { laut: 0 }) || null; kWind = an("moewe.wind"); kSee = an("moewe.see"); kLeute = an("moewe.leute"); kAbend = an("moewe.abend"); kRegen = an("moewe.regen"); kulissen = [kWind, kSee, kLeute, kAbend, kRegen]; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  function kulissenTakt(S) {
    if (!S || !kulissen.length) return; const B = S.B, v = S.aus ? 0 : clamp((B.v - 3.6) / 5.4, 0, 1), tief = clamp(1 - (B.h - 1) / 6, 0, 1), wo = (k) => (licht.k === k ? licht.u : licht.v === k ? 1 - licht.u : 0);
    kWind?.setze?.(0.04 + 0.5 * v * v); kWind?.laut?.(S.aus ? 0.04 : 0.1 + 0.75 * v * v); kSee?.laut?.(0.12 + 0.1 * tief); kLeute?.setze?.(0.15 + 0.3 * wo(3) + 0.3 * wo(5)); kLeute?.laut?.(S.aus ? 0.06 : 0.05 + 0.1 * tief + 0.05 * wo(3) + 0.05 * wo(5)); kAbend?.laut?.(0.16 * wo(5) + 0.1 * wo(3)); kRegen?.setze?.(0.5); kRegen?.laut?.(0.3 * wo(4));
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt, ohne Zoom; oy: wo der Boden liegt,
  // mx: wo die Möwe fliegt. oben: wie viel die Leiste verdeckt. Hochkant ist die
  // Möwe weit links, quer fast in der Mitte: So sieht man überall gleich weit
  // voraus, und quer dazu noch die Gesichter der Bestohlenen.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, sz: 30, ox: 0, oy: 0, mx: 0, oben: 56, quer: false };
  const VORAUS = 11.5, cam = { x: 0, zoom: 1, soll: 1 };
  function buildPlatz() {
    const platz = shell.el("div", "mwe-platz"); feld = shell.el("div", "mwe-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "mwe-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.max(1, Math.sqrt(3.4e6 / (cssW * cssH))));
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); vormalen();
  }
  function planen() {
    const { cssW: W, cssH: H, oben } = view; view.oy = view.quer ? H - clamp(H * 0.13, 34, 150) : H - clamp(H * 0.2, 60, 210);
    view.s = Math.min(W / 12, (view.oy - oben) / 11.3); view.mx = clamp(W - VORAUS * view.s, W * 0.185, W * 0.44);
  }
  const zuBild = (x, h) => [view.mx + (x - cam.x) * view.sz, view.oy - h * view.sz];
  const zuWelt = (x, y) => [(x - view.mx) / view.sz + cam.x, (view.oy - y) / view.sz];
  // Mit dem Tempo fährt die Kamera etwas heraus; quer geht sie in der Tiefe näher heran. Hochkant sieht man weiter, je schneller es wird.
  function kamera(S, dt) {
    const B = S.B, flott = clamp((B.v - 4.7) / 3.9, 0, 1); cam.soll = view.quer ? 1 + 0.2 * weich((7.8 - B.h) / 5.2) - 0.06 * flott : 1 - 0.1 * flott - 0.1 * clamp(B.x / 800, 0, 1);
    cam.zoom += (cam.soll - cam.zoom) * (1 - Math.exp(-dt * (cam.soll > cam.zoom ? 1.6 : 2.6)));
  }
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Farben: ein Plakat aus den Sechzigern, sechs Mal am Tag neu gedruckt
  // ---------------------------------------------------------------------------
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mische = (a, b, t) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
  const klar = (h, a) => { const [r, v, b] = rgb(h); return `rgba(${r},${v},${b},${a})`; };
  // himmel: oben, Mitte, unten · berg: fern, mittel, nah (je Licht- und Schattenseite) ·
  // see: fern, nah, Glanz · ton: so fällt das Licht auf alles im Vordergrund, zug: wie stark
  const ORTE = [
    { himmel: ["#7fd0d3", "#c9ecdf", "#fff1d0"], sonne: "#fff6d6", hof: "#ffe9b0", berg: [["#a9d6d6", "#8cc4ca"], ["#74b4bd", "#549aa9"], ["#3f8a94", "#2b7180"]], see: ["#4fb9bd", "#1b8f9d", "#e9fbf0"], ton: "#fff0cf", zug: 0.04, schatten: "#2a5b6c", wolke: "#fffaf0", nacht: 0 },
    { himmel: ["#27b0c6", "#7fd6db", "#dff6ea"], sonne: "#fffbe2", hof: "#eaf8d8", berg: [["#9ad2dc", "#79bccb"], ["#5aa9bd", "#3a8ca6"], ["#2a7f8c", "#1a6678"]], see: ["#22aebb", "#0a8399", "#f2fffa"], ton: "#ffffff", zug: 0, schatten: "#155a70", wolke: "#ffffff", nacht: 0 },
    { himmel: ["#f09a5b", "#fbc577", "#ffe7b4"], sonne: "#fff3cb", hof: "#ffdc93", berg: [["#e2ab8c", "#cf8f80"], ["#b9737a", "#995a6e"], ["#7c4964", "#623a58"]], see: ["#e3a877", "#3d8591", "#ffe9b8"], ton: "#ffc27a", zug: 0.16, schatten: "#5a3350", wolke: "#ffdfae", nacht: 0.12 },
    { himmel: ["#3c2f74", "#a94b7c", "#ff9a63"], sonne: "#ffdf9d", hof: "#ff9f6a", berg: [["#8d4a80", "#733c74"], ["#5b3270", "#472862"], ["#37215a", "#2a194a"]], see: ["#d9737a", "#4a3a7c", "#ffc98a"], ton: "#7d3f86", zug: 0.3, schatten: "#24133f", wolke: "#d76a7d", nacht: 0.62 },
    { himmel: ["#2b3d4b", "#4f6c74", "#93aaa2"], sonne: "#a8bab0", hof: "#9db1a8", berg: [["#6f8d90", "#5d7b81"], ["#48656f", "#38545f"], ["#2c4652", "#213743"]], see: ["#668689", "#2a4d59", "#a9c2ba"], ton: "#3d5d6c", zug: 0.34, schatten: "#14252f", wolke: "#3a525e", nacht: 0.42 },
    { himmel: ["#081031", "#15245a", "#35478c"], sonne: "#f5efd2", hof: "#8f9ad0", berg: [["#26376f", "#1f2e62"], ["#182552", "#121d45"], ["#0e1838", "#0a122c"]], see: ["#2c3f83", "#0f1d4b", "#c9d2f2"], ton: "#22306e", zug: 0.42, schatten: "#050a20", wolke: "#26356b", nacht: 1 },
  ];
  // licht: wie es gerade ist, zwischen zwei Orten gemischt
  const licht = { k: 0, v: 0, u: 1, ton: "#fff0cf", zug: 0, schatten: "#2a5b6c", nacht: 0, stufe: -1 };
  let GEFAERBT = new Map(), SCHATTEN = new Map();
  const WECHSEL = 16;
  function lichtBei(x) {
    const k = kern.ortBei(x), u = k ? clamp((x - k * K.ORT) / WECHSEL, 0, 1) : 1, st = k * 100 + Math.round(u * 20); if (st === licht.stufe) return;
    const a = ORTE[(k + 5) % 6], b = ORTE[k % 6], t = weich(u); Object.assign(licht, { k: k % 6, v: (k + 5) % 6, u, stufe: st, ton: mische(a.ton, b.ton, t), zug: lerp(a.zug, b.zug, t), schatten: mische(a.schatten, b.schatten, t), nacht: lerp(a.nacht, b.nacht, t) });
    GEFAERBT = new Map(); SCHATTEN = new Map();
  }
  // Eine Farbe im Licht der Stunde, und ihre Schattenseite
  const F = (f) => { let c = GEFAERBT.get(f); if (!c) { c = licht.zug ? mische(f, licht.ton, licht.zug) : f; GEFAERBT.set(f, c); } return c; };
  const D = (f) => { let c = SCHATTEN.get(f); if (!c) { c = mische(F(f), licht.schatten, 0.26); SCHATTEN.set(f, c); } return c; };

  // ---------------------------------------------------------------------------
  // Werkzeug zum Malen
  // ---------------------------------------------------------------------------
  const kasten = (q, f, x, y, w, h) => { q.fillStyle = f; q.fillRect(x, y, w, h); };
  const kreis = (q, f, x, y, r, ry = r, w = 0) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, Math.max(0, r), Math.max(0, ry), w, 0, TAU); q.fill(); };
  const strich = (q, f, b, ...p) => { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
  const vieleck = (q, f, ...p) => { q.fillStyle = f; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); q.fill(); };
  const mwuerfel = (n) => kern.wuerfel(n * 2654435 + 17);
  // Ein Bild auf Vorrat: m malt in Einheiten (y nach oben negativ), der Anker liegt bei ax, ay
  const VORRAT = new Map();
  function vorrat(key, w, h, ax, ay, m) {
    const p = view.s * view.dpr * 1.1; let q = VORRAT.get(key); if (q) return q; const c = leinwand(Math.ceil(w * p), Math.ceil(h * p)), z = c.getContext("2d"); z.scale(p, p); z.translate(ax, ay); z.lineCap = z.lineJoin = "round"; m(z); q = { c, w, h, ax, ay }; VORRAT.set(key, q); return q;
  }
  const lege = (q, X, Y, gr = 1, dreh = 0) => { const s = view.sz * gr; if (!dreh) { g.drawImage(q.c, X - q.ax * s, Y - q.ay * s, q.w * s, q.h * s); return; } g.save(); g.translate(X, Y); g.rotate(dreh); g.drawImage(q.c, -q.ax * s, -q.ay * s, q.w * s, q.h * s); g.restore(); };

  // ---------------------------------------------------------------------------
  // Hinten: Himmel, Berge, See – je Ort einmal gedruckt, dazwischen überblendet
  // ---------------------------------------------------------------------------
  const HORIZONT = () => view.oy - K.SCHLUCK * view.s * (view.quer ? 1.1 : 0.97);
  const SONNE = [[0.74, 0.44, 1.5], [0.8, 0.2, 1.25], [0.76, 0.62, 1.9], [0.7, 0.98, 2.4], [0.72, 0.4, 1.3], [0.78, 0.26, 1.05]];
  const DRUCK = []; let auftrag = null;
  // Die Bergkette ist den ganzen Tag dieselbe, nur das Licht ändert sich.
  function kette(saat, breit, n, tief, hoch) {
    const z = mwuerfel(saat), l = []; for (let i = 0; i < n; i += 1) l.push({ x: (i + 0.5 + (z() - 0.5) * 0.55) / n * breit, h: lerp(tief, hoch, z()), t: z(), k: z() }); return l;
  }
  function malKette(q, l, breit, hell, dunkel, rund, schnee) {
    const n = l.length, tal = (i) => { const a = l[((i % n) + n) % n], b = l[(((i + 1) % n) + n) % n], ax = a.x + Math.floor(i / n) * breit, bx = b.x + Math.floor((i + 1) / n) * breit; return [lerp(ax, bx, 0.35 + a.t * 0.3), Math.min(a.h, b.h) * (0.3 + a.k * 0.35)]; }, gipfel = (i) => { const a = l[((i % n) + n) % n]; return [a.x + Math.floor(i / n) * breit, a.h]; };
    const grat = () => { q.beginPath(); q.moveTo(-breit * 0.2, 0.2); for (let i = -1; i <= n; i += 1) { const [gx, gh] = gipfel(i), [tx, th] = tal(i); if (rund) { const [vx, vh] = tal(i - 1); if (i === -1) q.lineTo(vx, -vh); q.bezierCurveTo(lerp(vx, gx, 0.5), -lerp(vh, gh, 0.75), lerp(vx, gx, 0.7), -gh, gx, -gh); q.bezierCurveTo(lerp(gx, tx, 0.35), -gh, lerp(gx, tx, 0.5), -lerp(th, gh, 0.7), tx, -th); } else { q.lineTo(gx - 0.06, -gh); q.lineTo(gx + 0.12, -gh * 0.985); q.lineTo(lerp(gx, tx, 0.42), -lerp(gh, th, 0.58)); q.lineTo(tx, -th); } } q.lineTo(breit * 1.2, 0.2); q.closePath(); };
    q.fillStyle = hell; grat(); q.fill();
    // Licht von rechts oben: Die linken Flanken liegen im Schatten.
    q.fillStyle = dunkel; for (let i = -1; i <= n; i += 1) { const [gx, gh] = gipfel(i), [vx, vh] = tal(i - 1), b = gx - vx; if (rund) { q.beginPath(); q.moveTo(vx, -vh); q.bezierCurveTo(lerp(vx, gx, 0.5), -lerp(vh, gh, 0.75), lerp(vx, gx, 0.7), -gh, gx, -gh); q.bezierCurveTo(gx - b * 0.1, -gh * 0.6, gx - b * 0.34, -gh * 0.4, gx - b * 0.2, 0.2); q.lineTo(vx - 0.4, 0.2); q.closePath(); q.fill(); } else vieleck(q, dunkel, gx, -gh, gx + b * 0.1, -gh * 0.72, gx - b * 0.06, -gh * 0.6, gx + b * 0.14, -gh * 0.34, gx - b * 0.1, -gh * 0.2, gx + b * 0.02, 0.2, vx - 0.3, 0.2, vx, -vh); }
    if (schnee) for (let i = -1; i <= n; i += 1) { const [gx, gh] = gipfel(i), [tx, th] = tal(i), [vx, vh] = tal(i - 1); if (gh < 2.6) continue; const r = 0.3; vieleck(q, schnee[0], gx, -gh, lerp(gx, tx, r), -lerp(gh, th, r * 1.3), lerp(gx, tx, r * 0.62), -lerp(gh, th, r * 1.05), lerp(gx, tx, r * 0.3), -lerp(gh, th, r * 1.7), gx, -lerp(gh, th, r * 1.1)); vieleck(q, schnee[1], gx, -gh, gx, -lerp(gh, th, r * 1.1), lerp(gx, vx, r * 0.34), -lerp(gh, vh, r * 1.5), lerp(gx, vx, r * 0.6), -lerp(gh, vh, r * 0.95), lerp(gx, vx, r), -lerp(gh, vh, r * 1.3)); }
  }
  const wolke = (q, f, x, y, l, h) => { q.fillStyle = f; q.beginPath(); q.moveTo(x - l, y); q.bezierCurveTo(x - l * 1.05, y - h * 0.5, x - l * 0.6, y - h * 0.55, x - l * 0.5, y - h * 0.5); q.bezierCurveTo(x - l * 0.4, y - h * 1.15, x + l * 0.1, y - h * 1.2, x + l * 0.2, y - h * 0.7); q.bezierCurveTo(x + l * 0.45, y - h * 0.95, x + l * 0.75, y - h * 0.7, x + l * 0.72, y - h * 0.4); q.bezierCurveTo(x + l * 1.05, y - h * 0.42, x + l * 1.1, y, x + l, y); q.closePath(); q.fill(); };
  // Jeder Ort wird in drei Schritten gemalt, damit kein Bild stockt.
  function* drucke(k) {
    const { cssW: W, cssH: H, dpr, s, oy } = view, O = ORTE[k], hz = HORIZONT(), c = leinwand(W * dpr, Math.min(H, oy + 12) * dpr), q = c.getContext("2d", { alpha: false }), z = mwuerfel(k + 31); q.scale(dpr, dpr);
    const v = q.createLinearGradient(0, 0, 0, hz); v.addColorStop(0, O.himmel[0]); v.addColorStop(0.55, O.himmel[1]); v.addColorStop(1, O.himmel[2]); q.fillStyle = v; q.fillRect(0, 0, W, hz + 1);
    const [sx, sy, sr] = SONNE[k], X = W * sx, Y = view.oben * 0.6 + (hz - view.oben * 0.6) * sy, R = s * sr;
    if (k === 5) for (let i = 0; i < 90; i += 1) { q.globalAlpha = 0.25 + z() * 0.6; kreis(q, "#e9edff", z() * W, z() * hz * 0.86, 0.5 + z() * 0.9); } q.globalAlpha = 1;
    // Strahlen wie auf einem alten Plakat, die Scheibe flach gedruckt
    if (k < 4) { q.save(); q.beginPath(); q.rect(0, 0, W, hz); q.clip(); q.globalAlpha = k === 3 ? 0.13 : 0.16; q.fillStyle = O.sonne; const L = W + H; for (let i = 0; i < 22; i += 1) { const a = i / 22 * TAU + 0.07, b = a + TAU / 44; q.beginPath(); q.moveTo(X, Y); q.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L); q.lineTo(X + Math.cos(b) * L, Y + Math.sin(b) * L); q.fill(); } q.restore(); }
    for (const [m, a] of [[2.5, 0.16], [1.8, 0.22], [1.35, 0.3]]) { q.globalAlpha = k === 4 ? a * 0.5 : a; kreis(q, O.hof, X, Y, R * m); } q.globalAlpha = k === 4 ? 0.5 : 1; kreis(q, O.sonne, X, Y, R); q.globalAlpha = 1;
    if (k === 5) { kreis(q, mische(O.sonne, O.himmel[1], 0.25), X - R * 0.25, Y + R * 0.15, R * 0.2); kreis(q, mische(O.sonne, O.himmel[1], 0.2), X + R * 0.3, Y - R * 0.3, R * 0.13); }
    const nW = k === 4 ? 9 : k === 1 ? 2 : 4; for (let i = 0; i < nW; i += 1) { const l = s * (k === 4 ? 2.6 + z() * 3 : 1.1 + z() * 1.9), y = lerp(view.oben * 0.7, hz - s * 3.4, (i + z() * 0.6) / nW); q.globalAlpha = k === 4 ? 0.85 : 0.8; wolke(q, i % 2 ? O.wolke : mische(O.wolke, O.himmel[1], 0.3), z() * W, y, l, l * (k === 4 ? 0.5 : 0.36)); } q.globalAlpha = 1;
    yield;
    // Der See, gegen das Ufer immer satter, mit langen hellen Streifen
    const w = q.createLinearGradient(0, hz, 0, oy); w.addColorStop(0, O.see[0]); w.addColorStop(0.3, mische(O.see[0], O.see[1], 0.55)); w.addColorStop(1, O.see[1]); q.fillStyle = w; q.fillRect(0, hz, W, H - hz);
    q.globalAlpha = 0.3; kasten(q, mische(O.berg[2][1], O.see[1], 0.35), 0, hz, W, s * 0.22);
    for (let i = 0; i < 46; i += 1) { const t = z(), y = hz + s * 0.3 + t * t * (oy - hz - s * 1.2), l = s * (0.3 + t * 1.6) * (0.5 + z()), nah = Math.abs(z() - 0.5) * 2; q.globalAlpha = 0.1 + 0.3 * z(); kasten(q, O.see[2], (i % 2 ? X + (z() - 0.5) * s * (2 + t * 5) : z() * W) - l / 2, y, l, Math.max(1, s * (0.025 + 0.05 * t) * (1 - nah * 0.4))); } q.globalAlpha = 1;
    yield;
    // Die Berge: ein Streifen, der sich wiederholt
    const breit = Math.max(30, Math.ceil(W / s) + 4), hoch = 6.2, b = leinwand(breit * s * dpr, (hoch + 0.3) * s * dpr), m = b.getContext("2d"); m.scale(s * dpr, s * dpr); m.translate(0, hoch);
    const weiss = [mische("#fffdf4", O.himmel[2], k === 5 ? 0.75 : 0.18), mische(O.berg[0][1], "#ffffff", k === 5 ? 0.1 : 0.34)], nB = Math.round(breit / 5);
    malKette(m, kette(5, breit, nB, 2.8, 5.8), breit, ...O.berg[0], false, weiss); malKette(m, kette(12, breit, nB + 1, 1.5, 3.6), breit, ...O.berg[1], false, null); malKette(m, kette(23, breit, nB, 0.5, 1.5), breit, ...O.berg[2], true, null);
    // Ein Dorf am anderen Ufer; abends brennt Licht
    for (let i = 0; i < 3; i += 1) { const dx = breit * (0.18 + i * 0.31), fd = mische("#fff6e2", O.berg[2][0], k === 5 ? 0.62 : 0.34), r = mische("#e4573f", O.berg[2][1], 0.45); for (let j = 0; j < 7; j += 1) { const x = dx + j * 0.34 + z() * 0.1, h = 0.16 + z() * 0.16; kasten(m, fd, x, -h, 0.24, h + 0.02); vieleck(m, r, x - 0.03, -h, x + 0.12, -h - 0.12, x + 0.27, -h); if (O.nacht > 0.3) kasten(m, "#ffd98a", x + 0.06, -h + 0.05, 0.06, 0.06); } kasten(m, fd, dx + 1, -0.62, 0.13, 0.62); vieleck(m, r, dx + 0.97, -0.62, dx + 1.065, -1, dx + 1.16, -0.62); }
    DRUCK[k] = { grund: c, berge: b, breit, hoch };
  }
  const druckFertig = (k) => { if (!DRUCK[k]) { for (const _ of drucke(k)) { /* gleich ganz */ } } return DRUCK[k]; };
  function vormalen() { VORRAT.clear(); DRUCK.length = 0; auftrag = null; licht.stufe = -1; const S = lauf(); if (S) { lichtBei(S.B.x); druckFertig(licht.k); } }
  function vordrucken(S) {
    const k = (kern.ortBei(S.B.x) + 1) % 6; if (DRUCK[k] || S.B.x - kern.ortBei(S.B.x) * K.ORT < 26) return; if (!auftrag || auftrag.k !== k) auftrag = { k, g: drucke(k) }; if (auftrag.g.next().done) auftrag = null;
  }
  // Ein Segelboot, weit draussen
  const segel = (x, y, r, k, tag) => { const neigt = Math.sin(state.zeit * 0.9 + k) * 0.05; g.save(); g.translate(x, y); g.rotate(neigt); vieleck(g, tag ? F("#1f5a70") : D("#1f5a70"), -r * 0.6, 0, r * 0.62, 0, r * 0.45, r * 0.18, -r * 0.45, r * 0.18); vieleck(g, F(k % 3 === 1 ? "#ef6a50" : "#fff8e8"), -r * 0.02, -r * 0.06, -r * 0.02, -r * 1.6, r * 0.52, -r * 0.1); vieleck(g, D(k % 3 === 2 ? "#f3b53c" : "#fff8e8"), -r * 0.1, -r * 0.06, -r * 0.08, -r * 1.35, -r * 0.5, -r * 0.08); g.restore(); };
  function maleHinten(S, f, x0, x1) {
    const { cssW: W } = view, hz = HORIZONT(), s = view.s;
    const teil = (k, a) => { const q = druckFertig(k); g.globalAlpha = a; const bis = Math.min(q.grund.height, Math.ceil((view.oy + 12) * view.dpr)); g.drawImage(q.grund, 0, 0, q.grund.width, bis, 0, 0, W, bis / view.dpr); const d = view.dpr, P = q.berge.width, oben = Math.round((hz - q.hoch * s) * d) / d; for (let a = -Math.round(cam.x * 0.05 * s * d) % P; a < W * d; a += P) g.drawImage(q.berge, a / d, oben, P / d, q.berge.height / d); g.globalAlpha = 1; };
    if (licht.u < 1) { teil(licht.v, 1); teil(licht.k, weich(licht.u)); } else teil(licht.k, 1);
    kasten(g, F("#1b6f80"), 0, view.oy + 10, W, view.cssH - view.oy);
    // Blitz und Feuerwerk stehen über den Bergen
    if (state.blitz > 0) { g.globalAlpha = state.blitz * 0.5; kasten(g, licht.k === 5 ? state.blitzFarbe : "#eef6ff", 0, 0, W, hz); g.globalAlpha = 1; }
    maleHimmelsdinge(S, hz);
    // Segel: weiter hinten kleiner und langsamer
    for (const [par, tiefe, r, schritt] of [[0.1, 0.05, 0.42, 9], [0.22, 0.24, 0.85, 13]]) { const o = cam.x * par, i0 = Math.floor((o - 2) / schritt), i1 = Math.ceil((o + W / s + 2) / schritt); for (let i = i0; i <= i1; i += 1) { const z = mwuerfel(i * 7 + schritt), x = (i * schritt + z() * schritt * 0.6 - o + Math.sin(state.zeit * 0.1 + i) * 0.4) * s, n = Math.floor(z() * 9); if (licht.k === 4 && n % 2) continue; segel(x, lerp(hz, view.oy, tiefe + z() * 0.06), r * s, n, true); } }
    // Glitzern
    g.fillStyle = ORTE[licht.k].see[2]; for (let i = 0; i < 16; i += 1) { const t = (i * 0.618) % 1, a = Math.sin(state.zeit * 1.7 + i * 2.4); if (a < 0) continue; const l = s * (0.25 + t * 0.9) * a; g.globalAlpha = 0.5 * a; g.fillRect(((i * 0.377 + 0.1) % 1) * W - l / 2 - ((cam.x * (0.1 + t * 0.3) * s) % W) + (((i * 0.377 + 0.1) % 1) * W < ((cam.x * (0.1 + t * 0.3) * s) % W) ? W : 0), hz + s * 0.35 + t * (view.oy - hz - s * 1.4), l, Math.max(1, s * 0.05)); } g.globalAlpha = 1;
  }
  // Der Regen im Gewitter: schräge Striche nah und fern, am Boden springen Tropfen auf
  function maleRegen() {
    const r = licht.k === 4 ? weich(licht.u) : licht.v === 4 ? 1 - weich(licht.u) : 0; if (r <= 0.02) return; const W = view.cssW, H = view.oy, s = view.s, t = ruhig() ? 0.3 : state.zeit, weg = cam.x * s;
    g.strokeStyle = "#cfe3ea"; g.lineCap = "round"; for (const [n, tief, l, a] of [[46, 0.5, 0.5, 0.2], [26, 1, 1, 0.34]]) { g.globalAlpha = a * r; g.lineWidth = Math.max(1, s * 0.035 * tief); g.beginPath(); for (let i = 0; i < n; i += 1) { const u = (i * 0.6180 + t * (0.9 + tief * 0.9) * (1 + (i % 5) * 0.06)) % 1, y = u * (H + s * 2) - s, x = ((((i * 0.3819 * 1.37) % 1) * (W + 80) - u * s * 2.2 - weg * tief) % (W + 80) + W + 80) % (W + 80) - 20; g.moveTo(x, y); g.lineTo(x - s * 0.3 * l, y + s * 1.05 * l); } g.stroke(); }
    g.globalAlpha = 0.5 * r; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); for (let i = 0; i < 16; i += 1) { const u = (t * 2.2 + i * 0.37) % 1, k = Math.floor(t * 2.2 + i * 0.37), x = ((((i * 0.618 + k * 0.271) % 1) * W - weg) % W + W) % W, y = H + ((i * 7) % 5) * s * 0.16, b = s * (0.05 + u * 0.16); if (u > 0.7) continue; g.moveTo(x - b, y - u * s * 0.12); g.lineTo(x - b * 1.5, y - s * 0.1 - u * s * 0.12); g.moveTo(x + b, y - u * s * 0.12); g.lineTo(x + b * 1.5, y - s * 0.1 - u * s * 0.12); } g.stroke(); g.globalAlpha = 1;
  }
  // Was am Himmel geschieht: Dampf des Schiffshorns, Blitz, Raketen
  function maleHimmelsdinge(S, hz) {
    const s = view.s, W = view.cssW, K0 = state.knall;
    if (licht.k === 2 || licht.v === 2 && licht.u < 1) { // das grosse Kursschiff draussen auf dem See
      const x = W * (0.95 - ((state.zeit * 0.006) % 0.5)), y = lerp(hz, view.oy, 0.2), r = s * 1.15; vieleck(g, F("#fffaf0"), x - r * 2.3, y - r * 0.5, x + r * 2.1, y - r * 0.5, x + r * 1.8, y, x - r * 2, y); kasten(g, F("#ef5b45"), x - r * 2.05, y - r * 0.14, r * 3.9, r * 0.14); kasten(g, F("#fff3da"), x - r * 1.4, y - r * 0.92, r * 2.3, r * 0.42); for (let i = 0; i < 6; i += 1) kasten(g, D("#1f8a97"), x - r * 1.25 + i * r * 0.36, y - r * 0.82, r * 0.2, r * 0.2);
      vieleck(g, F("#f3b53c"), x - r * 0.3, y - r * 0.92, x - r * 0.24, y - r * 1.8, x + r * 0.14, y - r * 1.8, x + r * 0.12, y - r * 0.92); kasten(g, D("#1f4e66"), x - r * 0.26, y - r * 1.8, r * 0.42, r * 0.22);
      if (K0 && K0.ort === 2) { const t = state.zeit - K0.ab; for (let i = 0; i < 7; i += 1) { const u = t * 0.9 - i * 0.14; if (u < 0 || u > 1.9) continue; g.globalAlpha = clamp(1.3 - u * 0.7, 0, 0.95); kreis(g, "#ffffff", x - r * 0.05 - u * r * (0.9 + i * 0.1), y - r * (1.95 + u * 1.5), r * (0.14 + u * 0.42)); } g.globalAlpha = 1; }
    }
    if (!K0 || S.aus && !K0.da) return; const t = state.zeit - K0.ab;
    if (K0.ort === 4 && t > 0.55 && t < 1) { const z = mwuerfel(Math.floor(K0.ab * 100)), x = W * (0.35 + z() * 0.6); g.globalAlpha = clamp((1 - t) * 4, 0, 1); let px = x, py = 0; const l = [px, py]; for (let i = 1; i <= 7; i += 1) { px += (z() - 0.5) * s * 1.6; py = hz * i / 7; l.push(px, py); } strich(g, "#f4fbff", s * 0.16, ...l); strich(g, "#f4fbff", s * 0.07, l[6], l[7], l[6] - s * 1.4, l[7] + s * 1.5, l[6] - s * 1.2, l[7] + s * 2.4); g.globalAlpha = 1; }
    if (K0.ort === 5) { const z = mwuerfel(Math.floor(K0.ab * 100)), n = 2 + Math.floor(z() * 2), FB = ["#ff6a55", "#ffd166", "#6fe3d6", "#f7a6d0"];
      for (let i = 0; i < n; i += 1) {
        const x = W * (0.24 + 0.66 * ((i + z() * 0.8) / n)), y = lerp(view.oben + s, hz - s * 3, 0.15 + z() * 0.6), fb = FB[Math.floor(z() * 4)], ver = i * 0.14; const u = (t - ver) / 1.1;
        if (u > 0 && u < 1) { const yy = lerp(hz, y, 1 - (1 - u) * (1 - u)); g.globalAlpha = 0.9; strich(g, "#ffe9b0", s * 0.07, x, yy, x - s * 0.06, yy + s * 1.1 * (1 - u) + 2); g.globalAlpha = 1; }
        const v = t - 1.1 - ver; if (v > 0 && v < 1.5) { const R = s * 3.1 * (1 - Math.exp(-v * 3.4)), a = clamp(1.5 - v, 0, 1); g.globalCompositeOperation = "lighter"; for (let j = 0; j < 22; j += 1) { const w = j / 22 * TAU + i, rr = R * (j % 2 ? 1 : 0.68), fall = v * v * s * 0.7; g.globalAlpha = a; strich(g, j % 3 ? fb : "#fff2cf", s * 0.055, x + Math.cos(w) * rr * 0.72, y + Math.sin(w) * rr * 0.72 + fall * 0.7, x + Math.cos(w) * rr, y + Math.sin(w) * rr + fall); } g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Promenade: Geländer, Bäume und Buden dahinter, der Boden davor
  // ---------------------------------------------------------------------------
  const offen = (S, x) => S.wasser.some((w) => x > w.x0 - 0.1 && x < w.x1 + 0.1);
  // Dinge hinter dem Geländer: matter als alles, worauf es ankommt
  const matt = (f, k) => mische(mische(f, ORTE[k].ton, ORTE[k].zug), ORTE[k].see[0], 0.26);
  const DINGE = {
    palme: [5, 6.6, 2.5, 6.4, (q, k) => { const st = matt("#a9774c", k), d = matt("#7d5238", k); q.lineWidth = 0.24; q.strokeStyle = st; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(-0.25, -2.4, 0.15, -4.7); q.stroke(); q.lineWidth = 0.1; q.strokeStyle = d; q.beginPath(); q.moveTo(-0.08, 0); q.quadraticCurveTo(-0.34, -2.4, 0.06, -4.7); q.stroke(); for (let i = 0; i < 9; i += 1) { const w = -Math.PI * 1.08 + i * Math.PI * 1.16 / 8, l = 2.05 - Math.abs(i - 4) * 0.07, ex = 0.15 + Math.cos(w) * l, ey = -4.75 + Math.sin(w) * l * 0.62 + 0.75; q.fillStyle = matt(i % 2 ? "#2f8f6b" : "#1f6e5c", k); q.beginPath(); q.moveTo(0.15, -4.8); q.quadraticCurveTo(0.15 + Math.cos(w) * l * 0.55, -5.35 + Math.sin(w) * l * 0.5, ex, ey); q.quadraticCurveTo(0.15 + Math.cos(w) * l * 0.5, -4.75 + Math.sin(w) * l * 0.45, 0.15, -4.55); q.fill(); } }],
    platane: [4.6, 5.8, 2.3, 5.6, (q, k) => { q.lineWidth = 0.34; q.strokeStyle = matt("#8b6b55", k); q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -3); q.stroke(); for (const [x, y, r, f] of [[-0.9, -3.4, 1.15, "#1f6e5c"], [0.85, -3.5, 1.2, "#2f8f6b"], [0, -4.3, 1.2, "#2f8f6b"], [0.5, -4.1, 0.9, "#4da677"]]) kreis(q, matt(f, k), x, y, r, r * 0.85); }],
    saeule: [1.6, 3.4, 0.8, 3.2, (q, k) => { kasten(q, matt("#1f7f86", k), -0.6, -2.7, 1.2, 2.7); kasten(q, matt("#15606c", k), -0.6, -2.7, 0.3, 2.7); kasten(q, matt("#fff4dc", k), -0.34, -2.5, 0.8, 1.1); kasten(q, matt("#ef5b45", k), -0.34, -1.3, 0.8, 1); kreis(q, matt("#f3b53c", k), 0.12, -1.95, 0.26); vieleck(q, matt("#ef5b45", k), -0.2, -1.5, 0.1, -2, 0.36, -1.5); kasten(q, matt("#15606c", k), -0.7, -2.8, 1.4, 0.16); kreis(q, matt("#1f7f86", k), 0, -2.8, 0.5, 0.28); }],
    bank: [2.6, 1.2, 1.3, 1, (q, k) => { const f = matt("#fff4dc", k), d = matt("#8fb8b4", k); for (const x of [-0.95, 0.9]) kasten(q, d, x, -0.45, 0.09, 0.45); for (const y of [-0.5, -0.72, -0.9]) kasten(q, f, -1.15, y, 2.3, 0.11); }],
    kabinen: [5.4, 3.2, 2.7, 3, (q, k) => { const l = ["#ef5b45", "#f3b53c", "#1f8a97", "#ef5b45"]; l.forEach((f, i) => { const x = -2.5 + i * 1.25; kasten(q, matt("#fffaf0", k), x, -2, 1.15, 2); for (let j = 0; j < 3; j += 1) kasten(q, matt(f, k), x + 0.05 + j * 0.4, -2, 0.2, 2); kasten(q, matt("#1f5a70", k), x + 0.36, -1.45, 0.46, 1.45); vieleck(q, matt(f, k), x - 0.08, -2, x + 0.575, -2.7, x + 1.23, -2); }); }],
    wache: [2.4, 3.8, 1.2, 3.6, (q, k) => { const h = matt("#fffaf0", k); q.lineWidth = 0.12; for (const [a, b] of [[-0.8, -0.45], [0.8, 0.45]]) strich(q, h, 0.12, a, 0, b, -2.2); for (const y of [-0.7, -1.4]) strich(q, h, 0.09, -0.62, y, 0.62, y); kasten(q, matt("#ef5b45", k), -0.55, -2.35, 1.1, 0.2); kasten(q, matt("#ef5b45", k), -0.55, -3, 0.14, 0.7); kreis(q, matt("#dda67c", k), 0.05, -2.95, 0.2); kasten(q, matt("#ef5b45", k), -0.15, -2.75, 0.4, 0.45); kasten(q, matt("#fffaf0", k), -0.18, -3.16, 0.46, 0.1); }],
    kran: [5.2, 7.6, 1.6, 7.4, (q, k) => { const f = matt("#e88a3a", k), d = matt("#a85a3c", k); for (const x of [-0.7, 0.7]) strich(q, d, 0.16, x, 0, x * 0.45, -4.6); for (let i = 0; i < 4; i += 1) strich(q, d, 0.08, -0.62 + i * 0.07, -i * 1.1, 0.55 - i * 0.07, -1.1 - i * 1.1); kasten(q, f, -0.8, -5.5, 1.5, 1); strich(q, f, 0.2, 0.2, -5.1, 3.2, -6.9); strich(q, d, 0.05, 3.2, -6.9, 3.2, -4.2); kasten(q, d, 2.85, -4.2, 0.7, 0.6); }],
    kisten: [3.4, 2.2, 1.7, 2, (q, k) => { for (const [x, y, b, f] of [[-1.5, 0, 1.1, "#c98a55"], [-0.3, 0, 1, "#b3743f"], [0.8, 0, 0.8, "#c98a55"], [-0.9, -0.85, 0.95, "#d99f68"]]) { kasten(q, matt(f, k), x, y - 0.85, b, 0.85); strich(q, matt("#7d5238", k), 0.06, x + 0.05, y - 0.8, x + b - 0.05, y - 0.05); } }],
    bude: [4.4, 4, 2.2, 3.8, (q, k) => { kasten(q, matt("#4a2f6e", k), -1.7, -2.2, 3.4, 2.2); kasten(q, matt("#f0a866", k), -1.35, -1.95, 2.7, 0.95); for (const x of [-0.8, 0.1, 0.75]) kasten(q, matt("#7d4a7c", k), x, -1.5, 0.3, 0.5); for (let i = 0; i < 6; i += 1) { const x = -2 + i * 0.667; q.fillStyle = matt(i % 2 ? "#8a5a9c" : "#5b3a7a", k); q.beginPath(); q.moveTo(lerp(-1.5, 1.5, i / 6), -3.1); q.lineTo(lerp(-1.5, 1.5, (i + 1) / 6), -3.1); q.lineTo(x + 0.667, -2.15); q.quadraticCurveTo(x + 0.33, -1.85, x, -2.15); q.fill(); } for (let i = 0; i < 7; i += 1) kreis(q, "#ffe9a8", -1.5 + i * 0.5, -3.2, 0.07); }],
    buehne: [7, 5, 3.5, 4.8, (q, k) => { kasten(q, matt("#c4504a", k), -3, -0.8, 6, 0.8); kasten(q, matt("#3a2d5c", k), -2.8, -3.6, 5.6, 2.8); vieleck(q, matt("#ef5b45", k), -3.3, -3.5, 0, -4.7, 3.3, -3.5); for (const x of [-1.9, -0.6, 0.7, 1.9]) { kasten(q, matt("#15203f", k), x - 0.2, -1.7, 0.4, 0.9); kreis(q, matt("#dda67c", k), x, -1.9, 0.2); } kreis(q, matt("#f3b53c", k), 0.7, -1.4, 0.34); for (let i = 0; i < 13; i += 1) kreis(q, "#ffe9a8", -3 + i * 0.5, -3.45, 0.08); }],
  };
  const DEKO = [["palme", "palme", "saeule", "bank", "palme"], ["kabinen", "wache", "palme", "platane"], ["kran", "kisten", "platane", "kisten"], ["bude", "bude", "platane", "bude"], ["palme", "saeule", "bank", "palme"], ["bude", "palme", "buehne", "platane"]];
  const ding = (name, k) => { const [w, h, ax, ay, m] = DINGE[name]; return vorrat(`${name}${k}`, w, h, ax, ay, (q) => m(q, k)); };
  const schein = (f) => vorrat(`schein${f}`, 4, 4, 2, 2, (q) => { const v = q.createRadialGradient(0, 0, 0, 0, 0, 2); v.addColorStop(0, klar(f, 0.75)); v.addColorStop(0.25, klar(f, 0.3)); v.addColorStop(1, klar(f, 0)); q.fillStyle = v; q.fillRect(-2, -2, 4, 4); });
  const leuchte = (x, y, gr, a, f = "#ffc46b") => { if (a <= 0.02) return; g.globalCompositeOperation = "lighter"; g.globalAlpha = a; lege(schein(f), x, y, gr); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; };
  // Wechselt die Stunde, liegt der neue Druck immer deckender über dem alten.
  const imLicht = (male) => { if (licht.u < 1) { male(licht.v); g.globalAlpha = weich(licht.u); male(licht.k); g.globalAlpha = 1; } else male(licht.k); };
  const bogen = (x) => { const u = x / 6 - Math.floor(x / 6); return 5.9 - 4 * u * (1 - u) * 0.9; };
  function maleKulisse(S, x0, x1) {
    const sz = view.sz;
    // Das Riesenrad dreht sich hinter dem Jahrmarkt
    for (const k of [3, 9, 15]) { const X = zuBild(k * K.ORT + 40, 0)[0], x = view.mx + (X - view.mx) * 0.42, R = 4.1 * sz, y = view.oy - 5 * sz; if (x > -R * 1.2 && x < view.cssW + R * 1.2) { const w = state.zeit * 0.16, f = matt("#ffd98a", 3), d = matt("#b0487a", 3); strich(g, d, sz * 0.16, x - R * 0.5, view.oy, x, y, x + R * 0.5, view.oy); g.lineWidth = sz * 0.1; g.strokeStyle = f; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i < 12; i += 1) { const a = w + i * TAU / 12; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.lineWidth = sz * 0.04; g.stroke(); for (let i = 0; i < 12; i += 1) { const a = w + i * TAU / 12, gx = x + Math.cos(a) * R, gy = y + Math.sin(a) * R; kasten(g, matt(["#ef5b45", "#f3b53c", "#1f8a97"][i % 3], 3), gx - sz * 0.3, gy, sz * 0.6, sz * 0.45); kreis(g, "#ffeebb", gx, gy, sz * 0.07); } } }
    for (let i = Math.floor(x0 / 7.5) - 1; i <= Math.ceil(x1 / 7.5) + 1; i += 1) { const x = i * 7.5 + 2, k = kern.ortBei(x) % 6, l = DEKO[k], z = mwuerfel(i * 13 + 5); if (offen(S, x - 1.6) || offen(S, x + 1.6)) continue; const name = l[Math.floor(z() * l.length)], X = zuBild(x + z() * 1.6, 0)[0]; imLicht((n) => lege(ding(name, n), X, view.oy - 0.3 * sz)); }
    // Das Geländer
    const farbe = [F("#fffaf0"), F("#fffaf0"), F("#c98a55")], p = new Path2D(), y = view.oy - 0.3 * sz, a = Math.floor(x0); let los = null; const r = new Path2D(), zu = (bis) => { if (los !== null) for (const h of [0.95, 0.5]) { r.moveTo(zuBild(los, 0)[0], y - h * sz); r.lineTo(zuBild(bis, 0)[0], y - h * sz); } los = null; };
    for (let x = a; x <= x1; x += 1) { if (offen(S, x)) { zu(x - 1); continue; } if (los === null) los = x; const X = zuBild(x, 0)[0]; p.moveTo(X, y); p.lineTo(X, y - 1.02 * sz); } zu(Math.floor(x1));
    g.strokeStyle = farbe[licht.k === 2 ? 2 : 0]; g.lineWidth = Math.max(1.5, sz * 0.09); g.stroke(p); g.lineWidth = Math.max(1.2, sz * 0.07); g.stroke(r);
    // Lichterketten am Jahrmarkt und in der Nacht: über dem Geländer, nie im Weg
    for (const ort of [3, 5]) { const n = []; for (let x = Math.floor(x0 * 2) / 2; x <= x1; x += 0.5) if (kern.ortBei(x) % 6 === ort) n.push(x); if (n.length < 2) continue; g.strokeStyle = D("#3a2d5c"); g.lineWidth = Math.max(1, sz * 0.035); g.beginPath(); n.forEach((x, i) => { const [X, Y] = zuBild(x, bogen(x)); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); for (const x of n) if (x * 2 % 2) { const [X, Y] = zuBild(x, bogen(x) - 0.12); kreis(g, ["#ffe7a0", "#ffb38a", "#a8ece0"][Math.abs(Math.floor(x)) % 3], X, Y, sz * 0.1); } for (const x of n) if (x % 6 === 0) strich(g, D("#3a2d5c"), sz * 0.09, zuBild(x, 0)[0], view.oy - 0.3 * sz, zuBild(x, 0)[0], view.oy - 5.95 * sz); }
  }
  // Der Boden: je Ort eine Platte von vier Einheiten, die sich wiederholt, gedruckt im Licht der Stunde
  function platte(k, l) {
    const tief = (view.cssH - view.oy) / view.s * 1.2 + 0.6; return vorrat(`platte${k}/${l}`, 4, tief + 0.5, 0, 0.5, (q) => {
      const m = (f, t = 0) => { const c = mische(f, ORTE[l].ton, ORTE[l].zug); return t ? mische(c, ORTE[l].schatten, t) : c; };
      if (k === 1) { // Badi: gemähter Rasen, Platten, das Becken
        kasten(q, m("#9ecb6f"), 0, -0.34, 4, 1.7); kasten(q, m("#86b95f"), 0, -0.34, 2, 1.7); kasten(q, m("#b6da83"), 0, -0.34, 4, 0.08); kasten(q, m("#f6ecd2"), 0, 1.3, 4, 0.62); for (let i = 0; i < 4; i += 1) kasten(q, m("#d9c9a4"), i, 1.3, 0.05, 0.62); kasten(q, m("#1f8a97"), 0, 1.92, 4, 0.2); for (let i = 0; i < 8; i += 1) kasten(q, m("#fffaf0"), i * 0.5, 1.92, 0.25, 0.2); kasten(q, m("#35c2cc"), 0, 2.12, 4, tief); q.lineCap = "butt";
        for (let j = 0; j < 8; j += 1) { q.strokeStyle = m(j % 2 ? "#8fe6e2" : "#22a9b8"); q.lineWidth = 0.09; q.beginPath(); const y = 2.5 + j * 0.42; q.moveTo(0, y); q.bezierCurveTo(0.7, y - 0.22, 1.3, y + 0.22, 2, y); q.bezierCurveTo(2.7, y - 0.22, 3.3, y + 0.22, 4, y); q.stroke(); } return;
      }
      if (k === 2) { // Hafen: Bohlen auf Pfählen, darunter Wasser
        kasten(q, m("#d6a870"), 0, -0.34, 4, 1.3); for (let i = 0; i < 8; i += 1) { kasten(q, m(i % 3 ? "#c99c66" : "#dfb480"), i * 0.5, -0.34, 0.47, 1.25); kreis(q, m("#8f6238"), i * 0.5 + 0.23, -0.2, 0.03); } kasten(q, m("#a8743f"), 0, 0.9, 4, 0.3); kasten(q, m("#7d5233"), 0, 1.2, 4, 0.1); kasten(q, mische(ORTE[l].see[1], "#12303f", 0.35), 0, 1.3, 4, tief);
        kasten(q, m("#6b4630"), 0.5, 1.2, 0.34, tief); kasten(q, m("#8a5d3c"), 0.72, 1.2, 0.12, tief); kasten(q, m("#6b4630"), 2.5, 1.2, 0.34, tief); kasten(q, m("#8a5d3c"), 2.72, 1.2, 0.12, tief); q.globalAlpha = 0.5; for (let j = 0; j < 9; j += 1) kasten(q, ORTE[l].see[2], (j * 1.37) % 3.4, 1.9 + j * 0.37, 0.6, 0.05); q.globalAlpha = 1; return;
      }
      const stein = k === 3 ? "#e8c6a6" : "#f6e6c6", dunkel = k === 3 ? "#b5788a" : "#5f9fa6"; kasten(q, m(stein), 0, -0.34, 4, 3); kasten(q, m("#fffaf0"), 0, -0.34, 4, 0.1);
      // Wellen im Pflaster, wie an der Riviera
      for (const [y, h] of k === 3 ? [[0.72, 0.24]] : [[0.5, 0.26], [1.02, 0.34], [1.64, 0.42]]) { q.fillStyle = m(dunkel); q.beginPath(); q.moveTo(0, y); q.bezierCurveTo(0.35, y - h * 0.9, 0.65, y - h * 0.9, 1, y); q.bezierCurveTo(1.35, y + h * 0.9, 1.65, y + h * 0.9, 2, y); q.bezierCurveTo(2.35, y - h * 0.9, 2.65, y - h * 0.9, 3, y); q.bezierCurveTo(3.35, y + h * 0.9, 3.65, y + h * 0.9, 4, y); q.lineTo(4, y + h * 0.62); q.bezierCurveTo(3.65, y + h * 1.5, 3.35, y + h * 1.5, 3, y + h * 0.62); q.bezierCurveTo(2.65, y - h * 0.3, 2.35, y - h * 0.3, 2, y + h * 0.62); q.bezierCurveTo(1.65, y + h * 1.5, 1.35, y + h * 1.5, 1, y + h * 0.62); q.bezierCurveTo(0.65, y - h * 0.3, 0.35, y - h * 0.3, 0, y + h * 0.62); q.fill(); }
      if (k === 4) { q.globalAlpha = 0.5; for (const [x, y, r] of [[0.9, 0.35, 0.6], [2.9, 0.95, 0.8], [1.6, 1.6, 0.7]]) kreis(q, "#a9c2ba", x, y, r, r * 0.16); q.globalAlpha = 1; }
      kasten(q, m("#fffaf0"), 0, 2.15, 4, 0.16); kasten(q, m("#cdb791"), 0, 2.31, 4, 0.3);
      // Davor ein Beet
      kasten(q, m("#1d6a57"), 0, 2.6, 4, tief); const z = mwuerfel(k + 3); for (let i = 0; i < 22; i += 1) { const x = z() * 4, y = 2.75 + z() * (tief - 2.6), r = 0.22 + z() * 0.24, f = i % 5 === 0 ? "#f3b53c" : i % 3 === 0 ? "#ef5b45" : i % 2 ? "#2b8a68" : "#155247"; for (const o of [-4, 0, 4]) { kreis(q, m(f, 0.18), x + o - 0.05, y + 0.05, r); kreis(q, m(f), x + o + 0.03, y - 0.03, r * 0.82); } }
    });
  }
  function maleBoden(S, x0, x1) {
    const sz = view.sz, unten = view.cssH; for (let i = Math.floor(x0 / 4); i <= Math.floor(x1 / 4); i += 1) { const X = zuBild(i * 4, 0)[0], ort = kern.ortBei(i * 4 + 0.1) % 6; const a = Math.round(X * view.dpr) / view.dpr, b = Math.round(zuBild(i * 4 + 4, 0)[0] * view.dpr) / view.dpr; imLicht((n) => { const q = platte(ort, n); g.drawImage(q.c, 1, 0, q.c.width - 2, q.c.height, a, view.oy - 0.5 * sz, b - a + 0.5, q.h * sz); }); }
    for (const w of S.wasser) { if (w.x1 < x0 || w.x0 > x1) continue; const [a, yo] = zuBild(w.x0, 0.36), b = zuBild(w.x1, 0)[0], yw = zuBild(0, -0.35)[1], O = ORTE[licht.k]; kasten(g, O.see[1], a, yo, b - a, yw - yo + 2); kasten(g, mische(O.see[1], O.see[0], 0.28), a, yw, b - a, unten - yw); kasten(g, D("#cdb791"), a - sz * 0.16, yo, sz * 0.16, unten); kasten(g, F("#fff3da"), b, yo, sz * 0.16, unten);
      g.strokeStyle = O.see[2]; g.lineWidth = Math.max(1.5, sz * 0.07); for (let j = 0; j < 5; j += 1) { const y = yw + j * j * 0.16 * sz + j * 0.3 * sz; if (y > unten) break; g.globalAlpha = 0.85 - j * 0.14; g.beginPath(); for (let x = w.x0, n = 0; x < w.x1; x += 0.7, n += 1) { const X = Math.min(b, zuBild(x + 0.7, 0)[0]), M = zuBild(x + 0.35, 0)[0]; if (n === 0) g.moveTo(a, y); g.quadraticCurveTo(Math.min(b, M), y - sz * 0.13 * Math.sin(state.zeit * 2.2 + n * 1.7 + j), X, y); } g.stroke(); } g.globalAlpha = 1; }
    for (const s of S.stufen) if (s.x1 + 2 > x0 && s.x0 - 2 < x1) maleSchiff(s);
  }
  // Das Kursschiff am Steg, mit Leuten auf dem Deck
  function maleSchiff(s) {
    const sz = view.sz, X = (x) => zuBild(x, 0)[0], Y = (h) => zuBild(0, h)[1], a = s.x0 - s.rampe, b = s.x1 + s.rampe;
    kasten(g, D("#e9f1ea"), X(s.x0 + 0.6), Y(s.h + 2.15), (s.x1 - s.x0 - 1.6) * sz, 2.1 * sz); kasten(g, F("#ef5b45"), X(s.x0 + 0.3), Y(s.h + 2.3), (s.x1 - s.x0 - 1) * sz, 0.18 * sz); for (let x = s.x0 + 1; x < s.x1 - 1.6; x += 1.25) kasten(g, D("#2c7f8d"), X(x), Y(s.h + 1.75), 0.8 * sz, 0.75 * sz);
    const m = lerp(s.x0, s.x1, 0.4); vieleck(g, F("#f3b53c"), X(m), Y(s.h + 2.3), X(m + 0.12), Y(s.h + 3.5), X(m + 1.1), Y(s.h + 3.5), X(m + 1.1), Y(s.h + 2.3)); vieleck(g, F("#1f4e66"), X(m + 0.09), Y(s.h + 3.2), X(m + 0.12), Y(s.h + 3.5), X(m + 1.1), Y(s.h + 3.5), X(m + 1.1), Y(s.h + 3.2));
    g.fillStyle = F("#fffaf0"); g.beginPath(); g.moveTo(X(a + 0.3), Y(s.h * 0.5)); g.lineTo(X(s.x0), Y(s.h)); g.lineTo(X(s.x1), Y(s.h)); g.quadraticCurveTo(X(b - 0.3), Y(s.h * 1.05), X(b + 0.2), Y(s.h * 1.2)); g.quadraticCurveTo(X(b - 0.4), Y(0.1), X(b - 1.1), Y(-0.5)); g.lineTo(X(a + 0.7), Y(-0.5)); g.closePath(); g.fill();
    vieleck(g, F("#ef5b45"), X(a + 0.45), Y(-0.06), X(b - 0.72), Y(-0.06), X(b - 1.1), Y(-0.5), X(a + 0.7), Y(-0.5)); vieleck(g, F("#1f8a97"), X(s.x0 + 0.1), Y(s.h - 0.14), X(s.x1 + 0.8), Y(s.h - 0.14), X(s.x1 + 0.7), Y(s.h - 0.28), X(s.x0), Y(s.h - 0.28)); for (let x = s.x0 + 1; x < s.x1; x += 1.5) { kreis(g, F("#1f4e66"), X(x), Y(0.45), 0.17 * sz); kreis(g, D("#8fd0cf"), X(x) + sz * 0.02, Y(0.47), 0.1 * sz); }
  }

  // ---------------------------------------------------------------------------
  // Die Beute: gross und hell, damit man sie von Weitem erkennt
  // ---------------------------------------------------------------------------
  // Der Anker ist dort, wo die Hand zugreift. Einheit: wie in der Welt
  const TEIG = "#e9b566";
  const BEUTE = [
    (q) => { vieleck(q, "#d99a4e", -0.13, -0.3, 0.13, -0.3, 0.01, 0.16); strich(q, "#b87734", 0.025, -0.07, -0.28, 0.05, -0.02); strich(q, "#b87734", 0.025, 0.07, -0.28, -0.03, -0.05); kreis(q, "#f7887c", 0.02, -0.4, 0.19); kreis(q, "#fff3d6", -0.02, -0.6, 0.17); kreis(q, "#f05f52", 0.07, -0.73, 0.055); q.globalAlpha = 0.25; kreis(q, "#a33c4c", -0.09, -0.38, 0.1, 0.13); q.globalAlpha = 1; },
    (q) => { for (const [x, w, l] of [[-0.14, -0.22, 0.42], [-0.07, -0.08, 0.5], [0, 0.03, 0.46], [0.07, 0.12, 0.52], [0.14, 0.26, 0.4]]) { strich(q, "#f8c63d", 0.085, x, -0.1, x + w * 0.5, -0.1 - l); strich(q, "#ffe58c", 0.03, x + 0.02, -0.12, x + 0.02 + w * 0.5, -0.1 - l); } vieleck(q, "#fffaf0", -0.21, -0.3, 0.21, -0.3, 0.15, 0.16, -0.15, 0.16); vieleck(q, "#ee5140", -0.13, -0.3, -0.03, -0.3, -0.02, 0.16, -0.09, 0.16); vieleck(q, "#ee5140", 0.06, -0.3, 0.16, -0.3, 0.11, 0.16, 0.04, 0.16); },
    (q) => { kreis(q, "#c9853f", 0, -0.03, 0.33, 0.14); vieleck(q, "#7fb8c4", 0.2, -0.17, 0.5, -0.33, 0.46, -0.12, 0.52, 0.02, 0.24, -0.06); kreis(q, "#9ccbd1", 0.02, -0.15, 0.3, 0.09); kreis(q, "#6fae4f", -0.1, -0.15, 0.22, 0.06); kreis(q, TEIG, -0.01, -0.24, 0.33, 0.14); kreis(q, "#f6d79a", 0.07, -0.29, 0.17, 0.05); },
    (q) => { kreis(q, TEIG, 0, -0.03, 0.3, 0.13); q.lineCap = "round"; strich(q, "#a8452f", 0.17, -0.38, -0.2, -0.1, -0.13, 0.16, -0.14, 0.4, -0.24); strich(q, "#d4694a", 0.06, -0.34, -0.24, -0.1, -0.17, 0.16, -0.18, 0.36, -0.27); strich(q, "#ffd23f", 0.05, -0.26, -0.19, -0.14, -0.1, -0.02, -0.18, 0.1, -0.1, 0.22, -0.2); kreis(q, "#f6d79a", 0, 0.03, 0.26, 0.06); },
    (q) => { vieleck(q, "#c98a45", -0.4, -0.02, 0.36, -0.3, 0.42, 0.06, -0.32, 0.12); vieleck(q, "#f7b23e", -0.4, -0.05, 0.34, -0.36, 0.4, -0.02, -0.3, 0.05); for (const [x, y] of [[-0.14, -0.08], [0.06, -0.14], [0.25, -0.2], [0.14, -0.05], [0.31, -0.07]]) kreis(q, "#ee6f3c", x, y, 0.075, 0.055, -0.4); },
    (q) => { strich(q, "#fff6e0", 0.05, 0, 0.2, 0, -0.3); for (const [x, y, r, f] of [[0, -0.5, 0.33, "#f59ac0"], [-0.2, -0.42, 0.2, "#ee7fae"], [0.2, -0.45, 0.22, "#f7b3d2"], [0.03, -0.72, 0.21, "#f7b3d2"], [-0.08, -0.56, 0.16, "#fbcfe2"]]) kreis(q, f, x, y, r); },
    (q) => { kreis(q, "#e9f1ea", 0, 0.05, 0.62, 0.09); kasten(q, "#fff3da", -0.5, -0.3, 1, 0.34); kasten(q, "#e6c9a8", -0.5, -0.3, 0.2, 0.34); kasten(q, "#f2695c", -0.5, -0.3, 1, 0.09); kasten(q, "#fff3da", -0.34, -0.6, 0.68, 0.31); kasten(q, "#e6c9a8", -0.34, -0.6, 0.14, 0.31); kasten(q, "#f2695c", -0.34, -0.6, 0.68, 0.08); for (const x of [-0.4, -0.13, 0.13, 0.4]) kreis(q, "#f2695c", x, -0.19, 0.06); for (const x of [-0.2, 0, 0.2]) kreis(q, "#d52f3e", x, -0.67, 0.085); strich(q, "#3c8a55", 0.03, 0, -0.72, 0.06, -0.84); },
  ];
  const beute = (i) => vorrat(`beute${i}`, 1.5, 1.4, 0.75, 1, (q) => BEUTE[i](q));

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  const HAUT = ["#f6cfb0", "#eab68c", "#d69a6c", "#b5794e", "#8a5638"], HAAR = ["#4a2e22", "#1f1b22", "#b8632f", "#e6b95c", "#8f8b88", "#6a3b28"];
  const KLEID = ["#ef5b45", "#1f9aa3", "#f3b53c", "#fff6e2", "#f08a76", "#1f5a70", "#7cc4b0", "#fff6e2"];
  // Ein Arm oder Bein mit einem Gelenk, von a über das Gelenk zu b
  const glied = (f, b, ax, ay, gx, gy, bx, by) => { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(gx, gy, bx, by); g.stroke(); };
  /* gesicht: 0 zufrieden · 1 stutzt · 2 wütend · 3 Aufschrei · 4 weint. bx, by: wohin er schaut */
  function kopf(x, y, r, L, mund, bx, by, neig, t) {
    g.save(); g.translate(x, y); if (neig) g.rotate(neig); const h = F(L.haut), hd = D(L.haut), haar = F(L.haar);
    if (L.frisur === 1 || L.frisur === 3) kreis(g, D(L.haar), -r * 0.35, r * 0.25, r * 0.95, r * 1.25); // lange Haare hinten
    kreis(g, h, 0, 0, r, r * 1.08); g.fillStyle = hd; g.beginPath(); g.arc(0, 0, r, TAU * 0.3, TAU * 0.68); g.quadraticCurveTo(-r * 0.25, 0, r * Math.cos(TAU * 0.3), r * Math.sin(TAU * 0.3)); g.fill();
    vieleck(g, h, r * 0.82, -r * 0.16, r * 1.24, r * 0.2, r * 0.8, r * 0.3); // Nase
    if (L.frisur === 4) { kreis(g, haar, -r * 0.5, r * 0.02, r * 0.62, r * 0.5); } else { g.fillStyle = haar; g.beginPath(); g.moveTo(r * 0.72, -r * 0.5); g.quadraticCurveTo(r * 0.5, -r * 1.32, -r * 0.25, -r * 1.2); g.quadraticCurveTo(-r * 1.25, -r * 1.05, -r * 1.06, r * 0.3); g.quadraticCurveTo(-r * 0.62, r * 0.1, -r * 0.5, -r * 0.3); g.quadraticCurveTo(0, -r * 0.55, r * 0.72, -r * 0.5); g.fill(); if (L.frisur === 2) kreis(g, haar, -r * 0.5, -r * 1.25, r * 0.44); }
    if (L.hut === 1) { kreis(g, F(L.hutf), -r * 0.05, -r * 0.62, r * 1.75, r * 0.3, -0.06); g.fillStyle = F(L.hutf); g.beginPath(); g.ellipse(-r * 0.1, -r * 0.7, r * 0.95, r * 0.85, 0, Math.PI, 0); g.fill(); kasten(g, F("#ef5b45"), -r * 1.02, -r * 0.92, r * 1.84, r * 0.22); } else if (L.hut === 2) { g.fillStyle = F(L.hutf); g.beginPath(); g.ellipse(-r * 0.05, -r * 0.5, r * 1.06, r * 0.82, 0, Math.PI, 0); g.fill(); kreis(g, D(L.hutf), r * 0.7, -r * 0.5, r * 0.75, r * 0.14); } else if (L.hut === 3) { kasten(g, F(L.hutf), -r * 0.85, -r * 1.55, r * 1.65, r * 0.95); kreis(g, F(L.hutf), 0, -r * 0.62, r * 1.6, r * 0.2); kasten(g, F("#ef5b45"), -r * 0.85, -r * 0.9, r * 1.65, r * 0.22); }
    // Augen: gross, wenn er erschrickt
    const au = mund === 3 ? 0.3 : mund === 1 ? 0.25 : 0.17, px = clamp(bx, -1, 1) * r * 0.1, py = clamp(by, -1, 1) * r * 0.1; if (L.brille) { kreis(g, "#17394a", r * 0.2, -r * 0.1, r * 0.27, r * 0.22); kreis(g, "#17394a", r * 0.72, -r * 0.1, r * 0.22, r * 0.22); strich(g, "#17394a", r * 0.1, r * 0.1, -r * 0.18, r * 0.8, -r * 0.18); } else for (const ex of [0.2, 0.66]) { if (mund && mund !== 4) kreis(g, "#fffdf6", r * ex, -r * 0.12, r * au); if (mund === 0 && L.zu) strich(g, "#17394a", r * 0.1, r * (ex - 0.14), -r * 0.08, r * ex, -r * 0.16, r * (ex + 0.14), -r * 0.08); else if (mund === 4) strich(g, "#17394a", r * 0.11, r * (ex - 0.15), -r * 0.06, r * (ex + 0.13), -r * 0.16); else kreis(g, "#17394a", r * ex + px, -r * 0.12 + py, r * (mund ? 0.11 : 0.12)); }
    if (mund === 2) { strich(g, "#17394a", r * 0.13, r * 0, -r * 0.5, r * 0.36, -r * 0.32); strich(g, "#17394a", r * 0.13, r * 0.9, -r * 0.48, r * 0.56, -r * 0.32); } else if (mund === 1 || mund === 3) { strich(g, "#17394a", r * 0.09, r * 0.04, -r * 0.5, r * 0.34, -r * 0.56); strich(g, "#17394a", r * 0.09, r * 0.58, -r * 0.55, r * 0.84, -r * 0.48); }
    if (mund === 3) { kreis(g, "#7c1f2c", r * 0.45, r * 0.5, r * 0.3, r * (0.36 + 0.06 * Math.sin(t * 40))); kreis(g, "#ef7a72", r * 0.45, r * 0.68, r * 0.18, r * 0.13); } else if (mund === 2) { kreis(g, "#7c1f2c", r * 0.48, r * 0.45, r * 0.22, r * 0.15); kasten(g, "#fffdf6", r * 0.3, r * 0.34, r * 0.36, r * 0.09); } else if (mund === 4) { kreis(g, "#7c1f2c", r * 0.45, r * 0.48, r * 0.3, r * 0.26); } else if (mund === 1) kreis(g, "#7c1f2c", r * 0.5, r * 0.46, r * 0.1, r * 0.12); else { g.strokeStyle = "#7c1f2c"; g.lineWidth = r * 0.1; g.beginPath(); g.arc(r * 0.45, r * 0.24, r * 0.3, 0.35, 2.5); g.stroke(); kreis(g, F("#f08a76"), r * 0.02, r * 0.3, r * 0.17, r * 0.12); }
    if (L.bart) { g.fillStyle = haar; g.beginPath(); g.ellipse(r * 0.5, r * 0.3, r * 0.42, r * 0.14, 0, 0, TAU); g.fill(); }
    if (mund === 4) for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) { const u = (t * 2.2 + i / 3) % 1; kreis(g, "#9fe3e8", r * 0.4 + s * r * (0.5 + u * 1.1), -r * 0.2 - Math.sin(u * Math.PI) * r * 0.7 + u * r * 0.9, r * 0.12); }
    g.restore();
  }
  function zeitung(x, y, w, l) { g.save(); g.translate(x, y); g.rotate(w); kasten(g, "#17394a", -0.175, -l - 0.035, 0.35, l + 0.17); kasten(g, "#fffdf4", -0.14, -l, 0.28, l + 0.1); kasten(g, "#c9d3d2", -0.14, -l, 0.09, l + 0.1); kasten(g, "#ef5b45", -0.02, -l + 0.08, 0.14, 0.12); for (let i = 0; i < 4; i += 1) kasten(g, "#5d7480", -0.02, -l + 0.28 + i * 0.15, 0.13, 0.055); g.restore(); }
  const MENSCH = new Map();
  function aussehen(q) {
    let L = MENSCH.get(q.nr); if (L && L.art === q.art) return L; const a = q.art, n = (d, m) => Math.floor(a / d) % m, kind = q.wer === "kind";
    L = { art: a, haut: HAUT[n(1, 5)], haar: HAAR[n(3, 6)], kleid: KLEID[n(7, 8)], zwei: KLEID[(n(7, 8) + 2 + n(5, 4)) % 8], muster: n(11, 3), frisur: n(13, 5), hut: n(17, 4), hutf: ["#fff0cc", "#1f9aa3", "#f3b53c", "#ef5b45"][n(19, 4)], bart: false, brille: n(23, 7) === 0, zu: n(29, 3) === 0, weint: kind || n(31, 4) === 0 };
    if (q.wer === "mann" || q.wer === "hund") { L.frisur = [0, 4, 0, 4, 0][L.frisur]; L.bart = n(37, 3) === 0; if (L.hut === 1) L.hut = 3; } else if (kind) { L.hut = L.hut > 1 ? 2 : 0; L.brille = false; } else if (L.hut === 3 || L.hut === 2) L.hut = 0;
    if (q.wer === "kellner") Object.assign(L, { kleid: "#fffaf0", zwei: "#1c2f3c", muster: 0, hut: 0, bart: true, frisur: 0, brille: false, haar: "#1f1b22" });
    if (q.wer === "waechter") Object.assign(L, { kleid: "#17394a", zwei: "#17394a", muster: 0, hut: 3, hutf: "#17394a", bart: true, frisur: 4, brille: false, haar: "#8f8b88", haut: "#eab68c" });
    if (q.wer === "velo") Object.assign(L, { hut: 2, hutf: "#ef5b45" }); if (MENSCH.size > 300) MENSCH.clear(); MENSCH.set(q.nr, L); return L;
  }
  // Körper von der Hüfte bis zur Schulter, mit Muster und Schattenseite
  function rumpf(L, yo, yu, bo, bu, rock) {
    const f = F(L.kleid); g.fillStyle = f; g.beginPath(); g.moveTo(-bo, yo + 0.06); g.quadraticCurveTo(-bo, yo - 0.03, 0, yo - 0.05); g.quadraticCurveTo(bo, yo - 0.03, bo, yo + 0.06); g.lineTo(bu, yu); g.lineTo(-bu, yu); g.closePath(); g.fill();
    if (L.muster === 1) { g.fillStyle = F(L.zwei); for (let i = 1; i < 6; i += 2) { const t0 = i / 6, t1 = (i + 1) / 6, a = lerp(bo, bu, t0), b = lerp(bo, bu, t1), y0 = lerp(yo, yu, t0), y1 = lerp(yo, yu, t1); g.beginPath(); g.moveTo(-a, y0); g.lineTo(a, y0); g.lineTo(b, y1); g.lineTo(-b, y1); g.fill(); } } else if (L.muster === 2) for (const [x, t] of [[-0.3, 0.25], [0.35, 0.2], [0.02, 0.5], [-0.45, 0.72], [0.5, 0.7], [0.05, 0.88]]) kreis(g, F(L.zwei), x * lerp(bo, bu, t), lerp(yo, yu, t), 0.045);
    g.globalAlpha = 0.24; vieleck(g, licht.schatten, -bo, yo + 0.03, -bo * 0.35, yo, -bu * 0.3, yu, -bu, yu); g.globalAlpha = 1; if (rock) kasten(g, D(L.zwei), -bo * 0.86, lerp(yo, yu, 0.42), bo * 1.78, 0.06);
  }
  function maleMensch(S, q, f) {
    const [X, Y] = zuBild(lerp(q.px, q.x, f), q.b), L = aussehen(q), s = view.sz, tick = S.tick + f, t = state.zeit + q.nr, sicht = q.fx >= 0 ? 1 : -1, wer = q.wer, wg = q.weg ? (tick - q.weg) * kern.DT : -1, wach = q.wach, B = S.B;
    const kind = wer === "kind", k = kind ? 0.68 : 1, tief = wer === "sitzt" || wer === "tisch", taub = S.tick < S.taub && !q.weg;
    // Wohin er schaut: geradeaus auf sein Essen – oder hinauf zur Möwe
    const dx = (B.x - q.x) * sicht, dy = B.h - q.b - 1.6, da = Math.sqrt(dx * dx + dy * dy) + 0.1, stutzt = wach > 0.05 || q.hort || wer === "waechter";
    const neig = wg >= 0 ? -0.3 * Math.exp(-wg) - 0.1 : stutzt ? clamp(-Math.atan2(dy, Math.abs(dx) + 1.5), -0.8, 0.1) * Math.min(1, wach * 3 + (wer === "waechter" ? 1 : 0)) : taub ? -0.35 : 0.06 + 0.04 * Math.sin(t * 2);
    let mund = 0; if (wg >= 0) mund = wg < 1.1 ? 3 : L.weint ? 4 : 2; else if (wer === "waechter") mund = 2; else if (wach > 0.55) mund = 2; else if (stutzt) mund = 1; else if (taub) mund = 1;
    g.save(); g.translate(X, Y); g.globalAlpha = 0.22; if (q.b > -0.1) kreis(g, licht.schatten, -0.22 * s, 0.02 * s, 0.5 * k * s, 0.09 * s); g.globalAlpha = 1;
    g.scale(s * sicht, s); const hf = (kern.gutHoehe(q, S.tick) - q.b), huepf = wg >= 0 && wg < 1.4 ? Math.abs(Math.sin(wg * 9)) * 0.12 * Math.exp(-wg) : 0;
    if (wer === "liegt") { maleLiegend(q, L, wg, mund, wach, neig, dx / da, -dy / da, t); g.restore(); maleGut(S, q, f, wach, wg); return; }
    if (wer === "velo") { maleVelo(q, L, wg, mund, dx / da, -dy / da, t); g.restore(); if (wg < 0) lege(beute(q.gut), X + q.fx * s, Y - q.h * s, 0.95); return; }
    if (wer === "tisch") { maleTisch(); g.restore(); maleGut(S, q, f, 0, wg); return; }
    g.translate(0, -huepf); let hy; // Höhe der Schulter
    if (tief) {
      if (q.b < -0.1) { g.fillStyle = F("#ef5b45"); g.beginPath(); g.ellipse(0, -0.05, 0.72, 0.24, 0, 0, TAU); g.fill(); g.strokeStyle = F("#fffaf0"); g.lineWidth = 0.14; for (const a of [0.3, 1.5, 2.8, 4, 5.2]) { g.beginPath(); g.ellipse(0, -0.05, 0.62, 0.17, 0, a, a + 0.5); g.stroke(); } glied(F(L.haut), 0.13, 0.05, -0.2, 0.4, -0.42, 0.66, -0.12); } else { kasten(g, D("#fffaf0"), -0.34, -0.42, 0.08, 0.42); kasten(g, D("#fffaf0"), -0.38, -0.9, 0.08, 0.55); kasten(g, F("#fffaf0"), -0.38, -0.46, 0.6, 0.08); glied(F(L.muster ? L.zwei : L.haut), 0.15, 0, -0.5, 0.5, -0.56, 0.42, -0.02); kreis(g, F("#1f4e66"), 0.5, -0.03, 0.13, 0.05); }
      rumpf(L, -1.02, -0.42, 0.21, 0.2, false); hy = -0.95;
    } else {
      const geht = q.v ? Math.sin(t * (4 + Math.abs(q.v) * 5)) * 0.2 : wg >= 0 && wg < 1.6 ? Math.sin(wg * 24) * 0.12 : 0, bein = F(wer === "frau" && !kind ? L.haut : L.zwei === L.kleid ? "#1f5a70" : L.zwei), br = (wer === "frau" ? 0.1 : 0.15) * (kind ? 0.8 : 1);
      for (const [a, v] of [[-0.09, -geht], [0.09, geht]]) { glied(a < 0 ? mische(bein, licht.schatten, 0.22) : bein, br, a * k, -0.74 * k, (a + v * 0.4) * k, -0.4 * k, (a + v) * k, -0.05); kreis(g, F("#1f4e66"), (a + v) * k + 0.05, -0.035, 0.12 * k, 0.05); }
      if (wer === "frau" && !kind) rumpf(L, -1.28, -0.5, 0.19, 0.34, true); else rumpf(L, -1.28 * k, -0.68 * k, 0.24 * k, 0.2 * k, false); hy = -1.2 * k;
      if (wer === "kellner") { vieleck(g, F("#17394a"), 0.02, hy + 0.02, 0.14, hy - 0.05, 0.14, hy + 0.09); kasten(g, F("#17394a"), -0.19, -0.74, 0.39, 0.06); }
      if (wer === "waechter") { vieleck(g, F("#fffaf0"), 0.02, hy - 0.04, 0.16, hy - 0.04, 0.1, hy + 0.3); vieleck(g, F("#ef5b45"), 0.07, hy, 0.13, hy, 0.11, hy + 0.26); }
    }
    const r = kind ? 0.26 : 0.285, ky = hy - (kind ? 0.29 : 0.36), haut = F(L.haut), arm = wer === "kellner" || wer === "waechter" || L.muster === 1 ? F(L.kleid) : haut, armD = mische(arm, licht.schatten, 0.22), ab = kind ? 0.1 : 0.12;
    // Der hintere Arm: hängt – oder holt mit der Zeitung aus
    const hauen = S.aus && S.grund === "zeitung" && state.hauer === q.nr ? weich(state.endZeit * 7) : 0;
    if (wg < 0 && (wach > 0.02 || wer === "waechter") && !taub) {
      const a = weich(wach), zuck = wach >= 1 ? Math.sin(t * 9) * 0.05 : 0, hx = lerp(-0.34, 0.02, a) + hauen * 0.5, hh = lerp(hy + 0.5, hy - 0.62, a) + hauen * 0.15, w = lerp(-2.4, -0.28, a) + zuck + hauen * 1.1; if (kind) { g.save(); g.translate(hx, hh); g.rotate(w); strich(g, F("#c98a55"), 0.06, 0, 0.05, 0, -0.34); vieleck(g, F("#ef5b45"), -0.13, -0.34, 0.13, -0.34, 0.1, -0.64, -0.1, -0.64); g.restore(); } else zeitung(hx, hh, w, 0.95);
      glied(armD, ab, -0.16 * k, hy + 0.04, lerp(-0.42, -0.3, a) * k, lerp(hy + 0.25, hy - 0.15, a), hx, hh); kreis(g, haut, hx, hh, 0.075);
    } else if (wg >= 0) { // bestohlen
      if (wg < 1.1) { const u = weich(wg * 5), hoch = hy - 0.5 * u - 0.06 * Math.sin(wg * 30); glied(armD, ab, -0.16 * k, hy + 0.04, -0.46 * k, hy - 0.1, -0.36 * k, hoch); kreis(g, haut, -0.36 * k, hoch, 0.08); } else if (L.weint) { glied(armD, ab, -0.16 * k, hy + 0.04, -0.34 * k, hy + 0.3, -0.05, ky + 0.12); } else { const u = Math.sin(wg * 16) * 0.12; glied(armD, ab, -0.16 * k, hy + 0.04, -0.5 * k, hy + 0.1, -0.34 * k, hy - 0.42 + u); kreis(g, haut, -0.34 * k, hy - 0.42 + u, 0.1); }
    } else if (taub) { glied(armD, ab, -0.16 * k, hy + 0.04, -0.5 * k, hy - 0.05, -0.2, ky + 0.02); } else glied(armD, ab, -0.17 * k, hy + 0.04, -0.3 * k, hy + 0.3, -0.24 * k, hy + 0.56 * k);
    kopf(0.03, ky, r, L, mund, dx / da, -dy / da, neig, wg >= 0 ? wg : t);
    // Der vordere Arm trägt das Essen (oder streckt die leere Hand aus)
    if (wer === "waechter") { glied(arm, ab, 0.16, hy + 0.04, 0.42, hy + 0.3, 0.2, hy + 0.5); g.restore(); return; }
    if (wg >= 0) { const u = Math.min(1, wg * 4), hx = lerp(Math.abs(q.fx), 0.48, u) * (kind ? 0.9 : 1), hh = wg < 1.1 ? lerp(-hf, hy - 0.35, u) + Math.sin(wg * 26) * 0.04 : hy + 0.3; glied(arm, ab, 0.16 * k, hy + 0.04, 0.46 * k, hy + 0.12, hx, hh); kreis(g, haut, hx, hh, 0.08); g.restore(); return; }
    const v = weich(wach * 1.6), hx = lerp(Math.abs(q.fx), 0.12, v), hh = lerp(-hf, hy + 0.34, v); glied(arm, ab, 0.16 * k, hy + 0.04, 0.44 * k, (hy + 0.04 + hh) / 2 + 0.2, hx, hh + 0.04); kreis(g, haut, hx, hh + 0.06, 0.075); g.restore();
    lege(beute(q.gut), X + hx * sicht * s, Y + (hh - huepf) * s, kind ? 0.92 : 1.02, v ? sicht * v * 0.5 : Math.sin(t * 1.7) * 0.05);
    if (wer === "hund") maleHund(S, q, f, X, Y, tick);
  }
  function maleGut(S, q, f, wach, wg) { if (wg >= 0) return; const [X, Y] = zuBild(lerp(q.px, q.x, f) + q.fx * (1 - wach * 0.6), kern.gutHoehe(q, S.tick) - wach * 0.2); lege(beute(q.gut), X, Y, q.gut === kern.TORTE ? 1.1 : 1); }
  function maleTisch() { kasten(g, D("#fffaf0"), 0.26, -0.86, 0.09, 0.86); kreis(g, D("#fffaf0"), 0.3, -0.02, 0.3, 0.06); kreis(g, F("#fffaf0"), 0.3, -0.9, 0.75, 0.1); kreis(g, F("#7cc4b0"), 0.3, -0.93, 0.66, 0.07); }
  function maleLiegend(q, L, wg, mund, wach, neig, bx, by, t) {
    g.fillStyle = F(L.zwei); g.beginPath(); g.moveTo(-1.15, 0.06); g.lineTo(-1, -0.12); g.lineTo(0.95, -0.12); g.lineTo(1.05, 0.06); g.fill(); g.fillStyle = F("#fffaf0"); for (let i = 0; i < 5; i += 1) { const x = -0.95 + i * 0.4; g.beginPath(); g.moveTo(x - 0.06, 0.06); g.lineTo(x + 0.02, -0.12); g.lineTo(x + 0.18, -0.12); g.lineTo(x + 0.12, 0.06); g.fill(); }
    const haut = F(L.haut), auf = wg >= 0 ? Math.min(1, wg * 5) : 0; glied(mische(haut, licht.schatten, 0.2), 0.15, -0.35, -0.2, -0.7, -0.42 - 0.1 * Math.sin(t * 3), -1, -0.1); g.fillStyle = F(L.kleid); g.beginPath(); g.ellipse(-0.05, -0.26 - auf * 0.1, 0.42, 0.16, -0.2 - auf * 0.5, 0, TAU); g.fill();
    glied(haut, 0.11, 0.2, -0.32 - auf * 0.2, 0.42, -0.2, 0.3, -0.06); kopf(0.34, -0.58 - auf * 0.25, 0.22, L, mund, bx, by, neig * 0.6, wg >= 0 ? wg : t); if (wg < 0) glied(haut, 0.1, 0.15, -0.32, 0.1, -0.5, Math.abs(q.fx), -0.5); else glied(haut, 0.1, 0.15, -0.45, 0.6, -0.6, 0.62, -0.98 + Math.sin(wg * 25) * 0.05);
  }
  function maleVelo(q, L, wg, mund, bx, by, t) {
    const w = -t * 5, rad = (x) => { g.strokeStyle = F("#17394a"); g.lineWidth = 0.07; g.beginPath(); g.arc(x, -0.38, 0.36, 0, TAU); g.stroke(); g.lineWidth = 0.02; g.beginPath(); for (let i = 0; i < 4; i += 1) { const a = w + i * Math.PI / 4; g.moveTo(x - Math.cos(a) * 0.35, -0.38 - Math.sin(a) * 0.35); g.lineTo(x + Math.cos(a) * 0.35, -0.38 + Math.sin(a) * 0.35); } g.stroke(); }; rad(-0.55); rad(0.6);
    strich(g, F("#ef5b45"), 0.075, -0.55, -0.38, -0.2, -0.85, 0.42, -0.85, 0.05, -0.4, -0.55, -0.38); strich(g, F("#ef5b45"), 0.07, 0.05, -0.4, -0.22, -0.92); strich(g, F("#ef5b45"), 0.07, 0.6, -0.38, 0.4, -1.05, 0.28, -1.12); kasten(g, F("#17394a"), -0.36, -0.98, 0.3, 0.07);
    const p = Math.sin(t * 5) * 0.14; glied(F(L.zwei), 0.15, -0.2, -1, 0.28, -0.85 + p, 0.06, -0.4 + p); g.save(); g.translate(-0.18, -1); g.rotate(0.3); g.translate(0, 0.7); rumpf(L, -1.24, -0.68, 0.22, 0.19, false); g.restore(); glied(F(L.kleid), 0.11, 0.02, -1.42, 0.3, -1.3, 0.34, -1.12); kopf(0.1, -1.78, 0.25, L, mund, bx, by, -0.05, wg >= 0 ? wg : t);
    kasten(g, F("#c98a55"), 0.38, -1.06, 0.44, 0.3); kasten(g, D("#c98a55"), 0.38, -0.96, 0.44, 0.05);
  }
  // Der Dackel wartet auf die Wurst und springt ihr entgegen.
  function maleHund(S, q, f, X, Y, tick) {
    const W = Math.round(2.1 * kern.HZ), u = ((tick + q.takt) % W) / W, hoch = q.weg ? 0 : u > 0.72 ? Math.sin((u - 0.72) / 0.28 * Math.PI) * 0.75 : 0, s = view.sz, x = X + 1.55 * s, fell = F("#9a5a34"), hell = F("#c98250"), t = state.zeit; g.save(); g.globalAlpha = 0.2; kreis(g, licht.schatten, x - 0.1 * s, Y, 0.5 * s, 0.08 * s); g.globalAlpha = 1; g.translate(x, Y - hoch * s); g.scale(-s, s); g.rotate(-hoch * 0.7);
    for (const [a, v] of [[-0.34, 0.1], [-0.24, -0.1], [0.3, 0.1], [0.4, -0.06]]) glied(D("#9a5a34"), 0.09, a, -0.22, a, -0.1, a + (hoch ? v * 1.6 : 0), 0); g.fillStyle = fell; g.beginPath(); g.ellipse(0, -0.3, 0.52, 0.16, 0, 0, TAU); g.fill(); g.strokeStyle = fell; g.lineWidth = 0.07; g.beginPath(); g.moveTo(-0.46, -0.34); g.quadraticCurveTo(-0.68, -0.42, -0.7, -0.62 + Math.sin(t * 16) * 0.1); g.stroke(); kreis(g, fell, 0.52, -0.52, 0.17, 0.15); kreis(g, hell, 0.7, -0.5, 0.14, 0.085, 0.1); kreis(g, F("#17394a"), 0.83, -0.53, 0.04); kreis(g, "#17394a", 0.56, -0.57, 0.03); kreis(g, D("#6b3a22"), 0.42, -0.44, 0.08, 0.17, 0.2); if (hoch || u > 0.3 && !q.weg) strich(g, "#7c1f2c", 0.05, 0.62, -0.43, 0.78, -0.4); g.restore();
  }

  // ---------------------------------------------------------------------------
  // Was im Weg steht
  // ---------------------------------------------------------------------------
  function maleSchirm(S, s, f) {
    const [X, Y] = zuBild(lerp(s.px, s.x, f), 0), sz = view.sz, t = (S.tick + f - s.t) * kern.DT, federt = t < 1.2 ? Math.exp(-4 * t) * Math.cos(t * 24) : 0, zu = S.aus && S.grund === "schirm" && state.hauer === s.nr ? weich((state.endZeit - 0.1) * 5) : 0, paar = [["#ef5b45", "#fff6e2"], ["#1f9aa3", "#fff6e2"], ["#f3b53c", "#fff6e2"], ["#ef5b45", "#f9cf7c"]][s.art % 4], r = s.r * (1 + federt * 0.1) * (1 - zu * 0.72), oben = s.h - federt * 0.5, unten = s.h - kern.SCHIRM_TIEF - zu * 1.2;
    const yO = Y - oben * sz, yU = Y - unten * sz; if (!zu && s.stand !== 2) { g.globalAlpha = 0.16; kreis(g, licht.schatten, X - 0.5 * sz, Y + 0.05 * sz, s.r * 0.95 * sz, 0.16 * sz); g.globalAlpha = 1; }
    if (s.stand === 1) { kasten(g, F("#a4455f"), X - 1.15 * sz, Y - 1.1 * sz, 2.3 * sz, 1.1 * sz); kasten(g, F("#fffaf0"), X - 1.25 * sz, Y - 1.2 * sz, 2.5 * sz, 0.14 * sz); for (const x of [-1.1, 1.02]) kasten(g, F("#fffaf0"), X + x * sz, Y - 2.4 * sz, 0.09 * sz, 1.3 * sz); } else { strich(g, D("#fffaf0"), 0.1 * sz, X, s.stand === 2 ? Y - 1.25 * sz : Y, X, yO); strich(g, F("#fffaf0"), 0.045 * sz, X + 0.02 * sz, s.stand === 2 ? Y - 1.25 * sz : Y, X + 0.02 * sz, yO); }
    // Sechs Bahnen; die linke Seite liegt im Schatten
    const n = 6, kante = (i) => X + Math.sin((i / n - 0.5) * Math.PI) * r * sz; for (let i = 0; i < n; i += 1) { const a = kante(i), b = kante(i + 1), c = paar[i % 2]; g.fillStyle = i < 2 ? D(c) : F(c); g.beginPath(); g.moveTo(X, yO); g.quadraticCurveTo(lerp(X, a, 0.72), lerp(yO, yU, 0.1), a, yU); g.quadraticCurveTo((a + b) / 2, yU + 0.2 * sz, b, yU); g.quadraticCurveTo(lerp(X, b, 0.72), lerp(yO, yU, 0.1), X, yO); g.fill(); } kreis(g, F(paar[0]), X, yO - 0.03 * sz, 0.08 * sz);
    if (zu) { g.strokeStyle = F("#f39a2f"); g.lineWidth = 0.07 * sz; for (const d of [-0.12, 0.12]) { const w = Math.sin(state.zeit * 11 + d * 20) * 0.16; g.beginPath(); g.moveTo(X + d * sz, yU + 0.05 * sz); g.lineTo(X + (d + w * 0.5) * sz, yU + 0.45 * sz); g.lineTo(X + (d + w * 0.5 + 0.16) * sz, yU + 0.5 * sz); g.moveTo(X + (d + w * 0.5) * sz, yU + 0.45 * sz); g.lineTo(X + (d + w * 0.5 - 0.06) * sz, yU + 0.56 * sz); g.stroke(); } }
  }
  function malePfosten(p, S) {
    const [X, Y] = zuBild(p.x, 0), s = view.sz, H = p.h * s, wank = S.aus && state.hauer === p.nr ? Math.sin(state.endZeit * 30) * Math.exp(-state.endZeit * 3) * 0.06 : 0; g.save(); g.translate(X, Y); g.rotate(wank);
    if (p.art === "laterne") { kasten(g, D("#17394a"), -0.24 * s, -0.5 * s, 0.48 * s, 0.5 * s); kasten(g, F("#17394a"), -0.05 * s, -0.5 * s, 0.29 * s, 0.5 * s); kasten(g, D("#17394a"), -0.11 * s, -H + 0.5 * s, 0.22 * s, H - 0.9 * s); kasten(g, F("#1f5a70"), 0, -H + 0.5 * s, 0.11 * s, H - 0.9 * s); kasten(g, F("#17394a"), -0.26 * s, -H + 0.44 * s, 0.52 * s, 0.1 * s); kreis(g, licht.nacht > 0.3 ? "#fff0b8" : F("#fffaf0"), 0, -H + 0.2 * s, 0.3 * s); g.globalAlpha = 0.3; if (licht.nacht <= 0.3) kreis(g, licht.schatten, -0.1 * s, -H + 0.22 * s, 0.17 * s, 0.24 * s); g.globalAlpha = 1; kasten(g, F("#17394a"), -0.17 * s, -H - 0.12 * s, 0.34 * s, 0.09 * s); if (licht.nacht > 0.2) leuchte(0, -H + 0.2 * s, 1.6, licht.nacht * 0.8); }
    else if (p.art === "turm") { kasten(g, D("#fffaf0"), -0.3 * s, -H + 0.2 * s, 0.24 * s, H); kasten(g, F("#fffaf0"), 0.06 * s, -H + 0.2 * s, 0.24 * s, H); for (let y = 0.4; y < p.h - 0.2; y += 0.42) kasten(g, F("#1f9aa3"), -0.2 * s, -y * s, 0.4 * s, 0.1 * s); kasten(g, F("#ef5b45"), -0.5 * s, -H, 2.1 * s, 0.2 * s); kasten(g, D("#ef5b45"), -0.5 * s, -H + 0.14 * s, 2.1 * s, 0.07 * s); g.restore(); g.save(); g.translate(X + 1.25 * s, Y - H); g.scale(s, s); const z = Math.sin(state.zeit * 9) * 0.02; glied(F("#eab68c"), 0.12, -0.05, -0.5, -0.06, -0.25, -0.08 + z, 0); glied(F("#eab68c"), 0.12, 0.05, -0.5, 0.06, -0.25, 0.08 - z, 0); rumpf({ kleid: "#eab68c", zwei: "#ef5b45", muster: 0 }, -0.95, -0.5, 0.2, 0.15, false); kasten(g, F("#ef5b45"), -0.17, -0.56, 0.34, 0.14); glied(F("#eab68c"), 0.09, -0.15, -0.9, -0.3, -0.7, -0.06, -0.62); glied(F("#eab68c"), 0.09, 0.15, -0.9, 0.3, -0.7, 0.08, -0.62); kopf(0.02, -1.22, 0.22, { haut: "#eab68c", haar: "#1f1b22", frisur: 0, hut: 0 }, 1, 0.4, 1, 0.2, 0); }
    else { vieleck(g, F("#1f9aa3"), -1.5 * s, 0.1 * s, 1.9 * s, 0.1 * s, 1.4 * s, 0.75 * s, -1.2 * s, 0.75 * s); vieleck(g, F("#fffaf0"), -1.55 * s, 0, 2 * s, 0, 1.9 * s, 0.17 * s, -1.5 * s, 0.17 * s); kasten(g, D("#c98a55"), -0.09 * s, -H, 0.18 * s, H); kasten(g, F("#c98a55"), 0, -H, 0.09 * s, H); kasten(g, F("#a9703f"), -0.06 * s, -0.75 * s, 1.7 * s, 0.13 * s); kreis(g, F("#fffaf0"), 0.8 * s, -0.86 * s, 0.85 * s, 0.14 * s); strich(g, D("#17394a"), 0.03 * s, 0, -H, 1.9 * s, -0.05 * s); strich(g, D("#17394a"), 0.03 * s, 0, -H, -1.5 * s, -0.05 * s); const w = Math.sin(state.zeit * 6) * 0.08; vieleck(g, F("#ef5b45"), 0.06 * s, -H - 0.02 * s, 0.85 * s, (-p.h + 0.2 + w) * s, 0.06 * s, -H + 0.42 * s); }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Möwe
  // ---------------------------------------------------------------------------
  /*
   * Flügel in drei Gelenken, räumlich gerechnet und schräg aufs Blatt gelegt: z ist
   * die Richtung zum Betrachter. spann 0 angelegt bis 1 gespreizt, schlag der
   * Winkel nach oben, pfeil wie weit die Spitzen nach hinten zeigen. seite 1: der
   * nahe Flügel, −1 der ferne.
   */
  function fluegel(M, seite) {
    const sp = M.spann, l = lerp(0.62, 1.95, sp), a = M.schlag * (seite > 0 ? 1 : 0.92), ca = Math.cos(a), sa = Math.sin(a), knick = lerp(0.1, M.knick, sp);
    // Ein Punkt des Flügels: u entlang der Spannweite, x nach vorn
    const P = (u, x) => { const innen = Math.min(u, 0.45), aussen = Math.max(0, u - 0.45), zz = (innen * ca + aussen * Math.cos(a - knick)) * l * sp, yy = (innen * sa + aussen * Math.sin(a - knick)) * l * lerp(0.4, 1, sp), rueck = x - (1 - sp) * u * l * 1.5 - M.pfeil * u * u * l * 0.7; return [rueck + seite * zz * -0.2 + (seite < 0 ? 0.1 : 0), -0.1 - yy + seite * zz * 0.34]; };
    const o = [P(0, 0.3), P(0.25, 0.42), P(0.48, 0.44), P(0.78, 0.2), P(1, -0.22)], h = [P(0.86, -0.28), P(0.68, -0.3), P(0.5, -0.24), P(0.28, -0.26), P(0, -0.34)];
    const hell = seite > 0 ? M.grau : M.grauD; g.fillStyle = hell; g.beginPath(); g.moveTo(...o[0]); g.quadraticCurveTo(...o[1], ...o[2]); g.quadraticCurveTo(...o[3], ...o[4]); g.quadraticCurveTo(...P(0.92, -0.3), ...h[0]); g.quadraticCurveTo(...h[1], ...h[2]); g.quadraticCurveTo(...h[3], ...h[4]); g.closePath(); g.fill();
    // Weisser Saum hinten und die schwarze Spitze mit zwei Tupfen
    g.strokeStyle = M.weiss; g.lineWidth = 0.07; g.beginPath(); g.moveTo(...P(0.8, -0.24)); g.quadraticCurveTo(...P(0.66, -0.27), ...P(0.5, -0.21)); g.quadraticCurveTo(...P(0.28, -0.23), ...P(0.04, -0.3)); g.stroke();
    const s0 = P(0.76, 0.2), s1 = P(0.9, 0.02), s2 = P(1, -0.22), s3 = P(0.9, -0.31), s4 = P(0.82, -0.27); g.fillStyle = M.schwarz; g.beginPath(); g.moveTo(...s0); g.quadraticCurveTo(...s1, ...s2); g.quadraticCurveTo(...s3, ...s4); g.quadraticCurveTo(...P(0.84, -0.02), ...s0); g.fill(); if (sp > 0.5) { kreis(g, M.weiss, ...P(0.955, -0.17), 0.045); kreis(g, M.weiss, ...P(0.87, 0), 0.035); }
    if (seite > 0) { g.globalAlpha = 0.16; g.strokeStyle = licht.schatten; g.lineWidth = 0.035; g.beginPath(); for (const u of [0.3, 0.44, 0.58, 0.7]) { const p = P(u, 0.08), r = P(u - 0.02, -0.2); g.moveTo(...p); g.lineTo(...r); } g.stroke(); g.globalAlpha = 1; }
  }
  // Der ganze Vogel um den Nullpunkt, Schnabel nach rechts. M: die Haltung
  function vogel(M) {
    const w = M.weiss, wd = M.weissD, d = M.dick; fluegel(M, -1);
    // Schwanz, Füsse, Leib
    vieleck(g, wd, -0.42, -0.06, -1.05, -0.02 - M.faecher * 0.2, -1.1, 0.1, -1.02, 0.2 + M.faecher * 0.2, -0.4, 0.14); vieleck(g, w, -0.42, -0.08, -1.05, -0.04 - M.faecher * 0.2, -1.1, 0.06, -0.4, 0.06);
    if (M.fuesse > 0.05) for (const [a, v] of [[-0.06, 1], [-0.2, -1]]) { const lauf = M.lauf ? Math.sin(M.lauf + (v > 0 ? 0 : Math.PI)) : 0.2 * v; strich(g, M.gelb, 0.06, a, d * 0.8, a - 0.06 + lauf * 0.16, d * 0.8 + 0.17 * M.fuesse, a + 0.02 + lauf * 0.28, d * 0.8 + 0.34 * M.fuesse); vieleck(g, M.gelb, a + lauf * 0.28, d * 0.8 + 0.33 * M.fuesse, a + 0.2 + lauf * 0.28, d * 0.8 + 0.37 * M.fuesse, a - 0.04 + lauf * 0.28, d * 0.8 + 0.4 * M.fuesse); }
    g.fillStyle = w; g.beginPath(); g.moveTo(-0.62, 0.02); g.bezierCurveTo(-0.4, -d * 0.9, 0.2, -d * 1.05, 0.5, -0.16); g.lineTo(0.55, 0.1); g.bezierCurveTo(0.3, d * 1.25, -0.25, d * 1.2, -0.62, 0.02); g.fill();
    g.fillStyle = wd; g.beginPath(); g.moveTo(-0.62, 0.03); g.bezierCurveTo(-0.25, d * 1.2, 0.3, d * 1.25, 0.55, 0.1); g.bezierCurveTo(0.25, d * 0.72, -0.2, d * 0.7, -0.62, 0.03); g.fill();
    // Hals und Kopf; beim Schlucken wandert ein Kloss hinunter
    const kx = 0.66 + M.kopfX, ky = -0.24 - M.kopfY; g.strokeStyle = w; g.lineWidth = 0.34; g.beginPath(); g.moveTo(0.34, -0.06); g.quadraticCurveTo(0.5, -0.12, kx, ky); g.stroke(); if (M.kloss > 0 && M.kloss < 1) { const u = M.kloss; kreis(g, w, lerp(kx + 0.05, 0.3, u), lerp(ky + 0.08, 0.04, u) + 0.06, 0.24 * Math.sin(Math.PI * clamp(u, 0.1, 0.9)) + 0.05); }
    g.save(); g.translate(kx, ky); g.rotate(-M.nick); kreis(g, w, 0, 0, 0.25, 0.235); g.fillStyle = wd; g.beginPath(); g.arc(0, 0, 0.24, 0.5, 2.5); g.quadraticCurveTo(0, 0.1, 0.24 * Math.cos(0.5), 0.24 * Math.sin(0.5)); g.fill();
    const o = M.offen; g.fillStyle = M.gelbD; g.beginPath(); g.moveTo(0.19, 0.06); g.lineTo(0.56, 0.1 + o * 0.16); g.lineTo(0.5, 0.15 + o * 0.16); g.quadraticCurveTo(0.3, 0.16 + o * 0.05, 0.17, 0.13); g.fill(); if (o > 0.1) vieleck(g, "#d8433f", 0.2, 0.06, 0.46, 0.08 + o * 0.1, 0.22, 0.1);
    g.fillStyle = M.gelb; g.beginPath(); g.moveTo(0.19, -0.09); g.quadraticCurveTo(0.45, -0.1 - o * 0.06, 0.6, 0.02 - o * 0.05); g.quadraticCurveTo(0.64, 0.08 - o * 0.04, 0.58, 0.13 - o * 0.05); g.quadraticCurveTo(0.54, 0.07, 0.48, 0.07 - o * 0.02); g.lineTo(0.18, 0.07); g.fill(); kreis(g, "#e2452f", 0.43, 0.1 + o * 0.12, 0.035);
    // Das Auge: frech, wach, und je nach Lage gross oder müde
    kreis(g, "#fff3b8", 0.08, -0.06, 0.075 * (1 + M.schreck * 0.5)); kreis(g, "#14252f", 0.095 + M.blick * 0.015, -0.055 + M.blickY * 0.02, 0.042 * (1 - M.schreck * 0.25)); if (M.schwindel) { g.strokeStyle = "#14252f"; g.lineWidth = 0.025; g.beginPath(); for (let i = 0; i < 14; i += 1) { const u = i * 0.8 + M.schwindel * 6, r = 0.008 * i; g.lineTo(0.08 + Math.cos(u) * r, -0.06 + Math.sin(u) * r); } g.stroke(); }
    const lid = M.lid; strich(g, "#14252f", 0.045, -0.02, -0.135 + lid * 0.06, 0.1, -0.13 + lid * 0.09, 0.19, -0.085 + lid * 0.05); if (lid > 0.5) { g.fillStyle = wd; g.beginPath(); g.ellipse(0.08, -0.085, 0.09, 0.06 * lid, 0, Math.PI, TAU); g.fill(); }
    if (M.zunge) strich(g, "#f0776e", 0.07, 0.4, 0.12, 0.46, 0.3 + 0.03 * Math.sin(state.zeit * 9), 0.52, 0.36); g.restore();
    fluegel(M, 1);
  }
  // Die Haltung zieht dem Flug nach, aber rasch: Die Flügel gehen im selben Bild zu wie der Finger.
  const GROSS = 1.16;
  const H0 = () => ({ spann: 1, schlag: 0.25, knick: 0.5, pfeil: 0.1, dick: 0.3, faecher: 0, fuesse: 0, lauf: 0, kopfX: 0, kopfY: 0, nick: 0, kloss: 0, offen: 0, blick: 0, blickY: 0, schreck: 0, lid: 0, zunge: 0, schwindel: 0, weiss: "#fff", weissD: "#ccd", grau: "#aab", grauD: "#889", schwarz: "#234", gelb: "#fb3", gelbD: "#d82" });
  const M = H0(), haltung = { spann: 1, schlag: 0.2, phase: 0, pfeil: 0.1, pend: 0, pendV: 0, w: 0, gieren: 0 };
  function haltungTakt(S, dt) {
    const B = S.B, h = haltung, zu = S.aus ? S.zu : S.zu, zieh = (n, ziel, v) => { h[n] += (ziel - h[n]) * (1 - Math.exp(-v * dt)); }; const schub = !zu && B.v < kern.tempo(B.x) * 1.02 && B.w > 0.12, matt = S.satt <= 0;
    zieh("spann", zu ? 0.06 : S.trippelt ? 0.55 : 1, zu ? 30 : 24); h.phase += dt * (schub ? 13 : matt ? 17 : 0); const schlagen = schub || matt;
    const ziel = zu ? 0.35 : B.w < -0.1 ? 1.05 : schlagen ? 0.3 + 0.85 * Math.sin(h.phase) * (matt ? 0.5 : 1) : B.w > 0.25 ? 0.62 : 0.24 + 0.05 * Math.sin(state.zeit * 2.1); zieh("schlag", ziel, schlagen ? 40 : zu ? 26 : 16); zieh("pfeil", zu ? 0.9 : B.w > 0.3 && !schlagen ? 0.3 : 0.06, 14);
    // Das Bündel im Schnabel schwingt nach.
    const zug = -(B.w - B.pw) / kern.DT * 0.5; h.pendV += (-h.pend * 90 - h.pendV * 7 + zug * 14) * dt; h.pend = clamp(h.pend + h.pendV * dt, -1, 1);
    let nah = 0; for (const q of S.leute) if (!q.weg && q.gut >= 0 && q.x > B.x - 0.5 && q.x < B.x + 2.4 && B.h - q.h < 2.4) { nah = 1; break; } zieh("gieren", nah, 18);
  }
  function faerbeVogel(M, satt) { const n = licht.nacht, m = (f, a) => mische(f, licht.ton, a * (0.5 + n * 0.3)), blass = clamp(1 - satt / 0.4, 0, 1); M.weiss = m(mische("#ffffff", "#c9ccc4", blass * 0.5), licht.zug * 0.55); M.weissD = m(mische("#bcd3da", "#a8aaa4", blass * 0.6), licht.zug); M.grau = m(mische("#8fb0bf", "#9a9d9a", blass * 0.5), licht.zug); M.grauD = m("#6f93a4", licht.zug); M.schwarz = "#1a3442"; M.gelb = m(mische("#ffb62e", "#c9a46a", blass * 0.6), 0.1); M.gelbD = m("#e88f1c", 0.1); }
  function maleMoewe(S, f) {
    const B = S.B, x = lerp(B.px, B.x, f), h = lerp(B.ph, B.h, f), [X, Y] = zuBild(x, h), s = view.sz, e = S.aus ? state.endZeit : -1, h0 = haltung; let w = lerp(B.pw, B.w, f) * 0.92; if (e >= 0 && maleEnde(S, X, Y, s, e)) return;
    // Der Schatten auf dem Boden sagt, wo sie ist und wie hoch.
    const bo = kern.boden(S, x), ho = clamp((h - bo) / 8, 0, 1); g.globalAlpha = 0.3 - 0.2 * ho; kreis(g, licht.schatten, X - h * 0.05 * s, zuBild(0, bo)[1] + 0.12 * s, (0.95 + ho * 0.5) * s, (0.13 + ho * 0.04) * s); g.globalAlpha = 1;
    // Fahrtstriche
    const fl = clamp((B.v - 5.7) / 2.9, 0, 1); if (fl > 0 && !ruhig()) { g.globalAlpha = fl * 0.55; for (let i = 0; i < 5; i += 1) { const u = (state.zeit * 5 + i * 0.37) % 1, q = (i - 2) * 0.24, l = (0.7 + fl) * (0.6 + (i * 0.7) % 0.5), a = -0.9 - u * 1.6, cw = Math.cos(w), sw = Math.sin(w), px = (d, n) => [X + (d * cw - n * sw) * s, Y - (d * sw + n * cw) * s]; strich(g, "#ffffff", 0.035 * s, ...px(a, q), ...px(a - l, q)); } g.globalAlpha = 1; }
    faerbeVogel(M, S.satt); const t = state.zeit, sch = state.schluckZeit === null ? 9 : t - state.schluckZeit, matt = S.satt <= 0.4 ? clamp(1 - S.satt / 0.4, 0, 1) : 0, taumel = S.tick < S.benommen ? (S.benommen - S.tick) * 0.05 : 0;
    Object.assign(M, { spann: h0.spann, schlag: h0.schlag, knick: 0.35 + 0.4 * clamp(h0.schlag, 0, 1), pfeil: h0.pfeil, dick: lerp(0.19, 0.33, clamp(S.satt * 1.1, 0, 1)) + (sch < 0.9 ? 0.05 * Math.sin(Math.PI * sch / 0.9) : 0), faecher: !S.zu && B.w < 0.2 ? 0.8 : 0.1, fuesse: S.trippelt ? 1 : matt > 0.6 ? 0.9 : B.w < -0.15 && !S.zu ? 0.5 : 0, lauf: S.trippelt ? t * 30 : 0, kloss: sch < 0.5 ? sch / 0.5 : 0, kopfX: h0.gieren * 0.1, kopfY: sch < 0.6 ? 0.16 * Math.sin(Math.PI * sch / 0.6) : 0, nick: sch < 0.6 ? 0.7 * Math.sin(Math.PI * sch / 0.6) : -w * 0.25, offen: state.schreiZeit && t - state.schreiZeit < 0.4 ? 1 : h0.gieren && !S.n ? 0.75 : S.n ? 0.3 : 0, schreck: taumel ? 1 : 0, lid: matt > 0.2 ? 0.4 + matt * 0.6 : sch < 1.2 ? 0.9 : 0, zunge: matt > 0.35 ? 1 : 0, blick: 1, blickY: S.zu ? 1 : -w, schwindel: taumel ? t : 0 });
    g.save(); g.translate(X, Y); g.rotate(-w + taumel * 2.4); g.scale(s * GROSS, s * GROSS); vogel(M); if (S.schnabel.length) buendel(S.schnabel, 1.2 + M.kopfX, -0.12 - M.kopfY, w); g.restore();
    if (licht.nacht > 0.5 && !S.aus) leuchte(X, Y, 1, 0.1 * licht.nacht, "#bcd0ff");
  }
  // Was sie im Schnabel hat: Jedes Stück hängt am nächsten.
  function buendel(l, x, y, w) {
    g.save(); g.translate(x, y); g.rotate(w * 0.75 + haltung.pend * 0.5); const n = l.length, ab = Math.max(0, n - 14), gr = 0.8 - Math.min(0.24, n * 0.018);
    for (let i = n - 1; i >= ab; i -= 1) { const j = i - ab, r = 0.19 * Math.sqrt(j + 0.3), a = j * 2.4 + 1.2, q = beute(l[i]), m = gr * (i === n - 1 ? 1 + 0.35 * clamp(1 - (state.zeit - state.klauZeit) * 6, 0, 1) : 1); g.save(); g.translate(Math.cos(a) * r, 0.24 + r * 0.85 + Math.sin(a) * r * 0.8); g.rotate(Math.sin(j * 1.9) * 0.7); g.scale(m, m); g.drawImage(q.c, -q.ax, -q.ay, q.w, q.h); g.restore(); } g.restore();
  }
  // Die andere Möwe: dunkler, ein Schlitzohr mit etwas im Schnabel
  function maleRivale(S, r, f) {
    const [X, Y] = zuBild(lerp(r.px, r.x, f), lerp(r.ph, r.h, f)), s = view.sz, t = state.zeit + r.nr, N = H0(); faerbeVogel(N, 1); Object.assign(N, { weiss: F("#d9c8b2"), weissD: F("#a58c76"), grau: F("#7d6a5c"), grauD: F("#5f5048"), schlag: 0.3 + 0.75 * Math.sin(t * (r.weg ? 16 : 9)), knick: 0.5, spann: 1, offen: r.weg && r.gut < 0 ? 1 : 0.2, lid: 0.15, dick: 0.3 }); g.save(); g.translate(X, Y); g.rotate(-clamp((r.h - r.ph) * 6, -0.5, 0.5)); g.scale(s * 1.06, s * 1.06); vogel(N); if (r.gut >= 0) { const q = beute(r.gut); g.drawImage(q.c, 1.15 - q.ax * 0.8, 0.15 - q.ay * 0.8, q.w * 0.8, q.h * 0.8); } g.restore();
  }
  // Woran es lag: Das Unglück läuft noch ab, sonst steht die Welt still.
  function maleEnde(S, X, Y, s, e) {
    const B = S.B, grund = S.grund; faerbeVogel(M, 1); const sitz = (x, y, o = {}) => { Object.assign(M, H0Sitz(e), o); g.save(); g.translate(x, y); g.rotate(o.w === undefined ? -0.42 : o.w); g.scale(s * GROSS, s * GROSS); vogel(M); if (o.w === undefined && S.schnabel.length && grund !== "hunger") { const q = beute(S.schnabel[S.schnabel.length - 1]); g.translate(0.62 + M.kopfX, -0.44 - M.kopfY); const gut = S.schnabel[S.schnabel.length - 1], hut = gut < 2 || gut === 5; g.rotate((hut ? Math.PI + 0.5 : 0.34) + 0.06 * Math.sin(e * 7)); g.drawImage(q.c, -q.ax * 0.9, -q.ay * 0.9 + (hut ? 0.62 : 0.04), q.w * 0.9, q.h * 0.9); } g.restore(); };
    if (grund === "schirm") { if (e < 0.12) return false; return true; } // steckt im Schirm, siehe maleSchirm
    const boden = zuBild(0, kern.boden(S, B.x) + 0.42)[1], u = clamp(e / 0.55, 0, 1), fall = grund === "hunger" ? 0 : 1;
    if (grund === "wasser") { const auf = Math.sin(e * 3) * 0.04; if (e < 0.35) return true; sitz(X, zuBild(0, -0.4 + auf)[1], { fuesse: 0, w: 0.06 * Math.sin(e * 3) }); kreis(g, F("#3f9a68"), X + 0.72 * s, zuBild(0, auf + 0.1)[1], 0.3 * s, 0.07 * s); return true; }
    if (grund === "laterne" || grund === "turm" || grund === "mast") { // rutscht am Pfosten hinunter
      const y = lerp(Y, boden, weich((e - 0.35) / 0.9)), x = X - 0.25 * s; if (e < 1.25) { Object.assign(M, H0Sitz(e), { spann: 0.9, schlag: -0.2, fuesse: 1 }); g.save(); g.translate(x, y); g.rotate(-Math.PI / 2 * 0.9); g.scale(s * (e < 0.15 ? 0.7 : 0.85), s * 1.06); vogel(M); g.restore(); } else sitz(x - 0.2 * s, boden); return true; }
    if (grund === "zeitung" || grund === "boden") { const wirf = grund === "zeitung" ? 1 : 0.3, x = X - u * 1.5 * s * wirf, y = lerp(Y, boden, u * u) - Math.sin(Math.PI * u) * 0.7 * s * wirf; if (u < 1) { sitz(x, y, { w: -u * 7 * wirf, spann: 0.7, schlag: 1, fuesse: 1 }); return true; } sitz(x, boden); return true; }
    if (grund === "hunger") { sitz(X, lerp(Y, boden, u), { w: 0, lid: 1, schwindel: 0, zunge: 1, dick: 0.19, kopfY: -0.25 + 0.03 * Math.sin(e * 5) }); return true; }
    return false;
  }
  // So sitzt sie da: zerzaust, ein Flügel hängt, die Augen kreisen.
  const H0Sitz = (e) => ({ spann: 0.26, schlag: -0.15, knick: 0.2, pfeil: 0.5, dick: 0.31, faecher: 0.5, fuesse: 0.75, lauf: 0, kopfX: -0.05, kopfY: 0.14 + 0.03 * Math.sin(e * 7), nick: 0.12 * Math.sin(e * 5), kloss: 0, offen: 0.35, blick: 0, blickY: 0, schreck: 1, lid: 0, zunge: 0, schwindel: e + 0.1 });
  // Vorn: wie viel im Schnabel ist, gerade wert
  function maleVorn(S, f) {
    if (!S.n || S.aus) return; const [X, Y] = zuBild(lerp(S.B.px, S.B.x, f), lerp(S.B.ph, S.B.h, f)), k = clamp(1 - (state.zeit - state.klauZeit) * 5, 0, 1); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; ziffer(String(kern.rechnung(S.n)), X - 0.9 * view.sz, Y - 1.35 * view.sz, Math.max(20, view.s * (0.86 + Math.min(0.5, S.n * 0.04))) * (1 + k * 0.4), "#ffe08a");
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  // form: 0 rund, 1 eckig, 2 Feder
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.form = o.form || 0; p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t + (o.vx || 0), Math.sin(w) * t + (o.vy || 0), (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, { ...o, w, wd: zufallig(-6, 6) }); } }
  const federn = (x, y, n, tempo = 3) => funken(x, y, n, tempo, "#ffffff", { form: 2, r: 0.15, leben: 1.7, fall: -1.5, bremse: 2.4 });
  const ZAHLEN = [];
  function zahl(text, x, y, o = {}) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe: "#ffffff", gr: 0.8, t: 0, dauer: 0.8, steigt: 1, ...o }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > ZAHLEN[i].dauer) ZAHLEN.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 2.6);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y); if (x < -30 || x > view.cssW + 30) continue; const r = Math.max(0.5, p.r * view.sz * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.form === 1) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); }
      else if (p.form === 2) { const w = Math.sin(p.leben * 5 + p.w) * 0.9; g.save(); g.translate(x, y); g.rotate(w); g.beginPath(); g.moveTo(-r * 1.3, 0); g.quadraticCurveTo(0, -r * 0.8, r * 1.4, 0); g.quadraticCurveTo(0, r * 0.5, -r * 1.3, 0); g.fill(); g.restore(); }
      else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function ziffer(text, x, y, gr, farbe, alpha = 1) { g.globalAlpha = alpha; g.font = `900 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = Math.max(3, gr * 0.2); g.strokeStyle = "#17394a"; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); g.globalAlpha = 1; }
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x, q.y + weich(q.t * 1.6) * q.steigt), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1, gr = Math.max(17, q.gr * view.s); g.font = `900 ${Math.round(gr)}px ${schriftArt()}`; const b = g.measureText(q.text).width / 2 + 8; ziffer(q.text, clamp(x, b, view.cssW - b), Math.max(view.oben + gr, y), gr * k, q.farbe, clamp((q.dauer - q.t) * 4, 0, 1)); }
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
    view.sz = view.s * cam.zoom; cam.x = lerp(S.B.px, S.B.x, f); lichtBei(cam.x);
    // Am Ende geht die Kamera nah heran: Das Unglück soll man sehen.
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 8 : 0, nah = S.aus && S.grund !== "zeit" ? weich(state.endZeit / 0.55) : 0, m = (1 + wackel * 0.005) * (1 + nah * (view.quer ? 0.9 : 1.05)), d = view.dpr, W = view.cssW, H = view.cssH;
    const [bx, by] = zuBild(cam.x, Math.max(1, Math.min(S.B.h, 2.2))), px = lerp(W / 2, bx - view.s * 0.3, nah), py = lerp(H / 2, by, nah), zx = lerp(W / 2, W * 0.5, nah), zy = lerp(H / 2, H * (view.quer ? 0.56 : 0.5), nah);
    const tx = clamp(zx - px * m, W - W * m, 0), ty = clamp(zy - py * m, H - H * m, 0); g.setTransform(d * m, 0, 0, d * m, (tx + Math.sin(state.zeit * 71) * wackel * (1 - nah)) * d, (ty + Math.cos(state.zeit * 57) * wackel * (1 - nah)) * d);
    g.lineCap = g.lineJoin = "round"; maleWelt(S, f); maleTeile(); maleVorn(S, f); maleZahlen();
  }
  function maleWelt(S, f) {
    const x0 = cam.x - view.mx / view.sz - 2.5, x1 = cam.x + (view.cssW - view.mx) / view.sz + 2.5;
    maleHinten(S, f, x0, x1); maleKulisse(S, x0, x1); maleBoden(S, x0, x1);
    for (const p of S.pfosten) if (p.x > x0 && p.x < x1) malePfosten(p, S);
    for (const q of S.leute) if (q.x > x0 && q.x < x1 && q.wer !== "velo") maleMensch(S, q, f);
    for (const s of S.schirme) if (s.x > x0 && s.x < x1) maleSchirm(S, s, f);
    for (const q of S.leute) if (q.wer === "velo" && q.x > x0 && q.x < x1) maleMensch(S, q, f);
    for (const r of S.rivalen) if (r.x > x0 && r.x < x1) maleRivale(S, r, f);
    maleRegen(); maleMoewe(S, f);
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Was die Leute rufen, hört man etwas später als das Schnappen.
  const spaeter = (ms, f) => { if (!state.stumm && !state.demo) window.setTimeout(() => { if (state.phase === "spiel" || state.phase === "zuschauen") f(); }, ms); };
  function ereignisse(S) {
    if (!S.ereignis.length) return; const B = S.B;
    for (const e of S.ereignis) switch (e.art) {
      case "klau": {
        state.klauZeit = state.zeit; if (e.rivale !== undefined) { federn(e.x, e.h, 7); state.schreiZeit = state.zeit; ton("moewe.rivale", { hoehe: 1 }); }
        const wer = e.rivale === undefined ? S.leute.find((q) => q.nr === e.nr) : null; // vor dem Bauch des Bestohlenen: weder Gesicht noch Möwe verdeckt
        zahl(kern.zaehlt(e.gut) > 1 ? `+${e.n - 2}+${e.n - 1}+${e.n}` : `+${e.n}`, wer ? wer.x : e.x, wer ? wer.b + (wer.h > 1.4 ? 0.5 : 0.2) : e.h - 0.75, { gr: 0.5 + Math.min(0.24, e.n * 0.025), dauer: 0.75, steigt: 0.25 }); funken(e.x, e.h, 7, 2.6, ["#ffd34d", "#fff3d6", "#f7887c", "#e9b566"][e.gut % 4], { fall: -7, r: 0.07, leben: 0.5, vx: B.v * 0.4 });
        ruck(0.16 + Math.min(0.2, e.n * 0.02)); zittern(10); ton("moewe.schnapp", { hoehe: 0.9 + Math.min(12, e.n) * 0.045, laut: 0.9 }, 20); if (e.rivale === undefined) spaeter(110, () => ton("moewe.empoert", { hoehe: [0.8, 1.05, 0.9, 1.25, 1][e.nr % 5], laut: 0.75 }, 120)); break;
      }
      case "schluck": { state.schluckZeit = state.zeit; const n = e.n; zahl(n > 1 ? (n < 6 ? `${Array.from({ length: n }, (_, i) => i + 1).join("+")} = ${e.plus}` : `1+2+…+${n} = ${e.plus}`) : "+1", e.x + 0.4, e.h + 1.7, { farbe: "#ffe08a", gr: 0.74 + Math.min(0.24, n * 0.03), dauer: 1.25, steigt: 1.5 }); ton("moewe.schluck", { hoehe: 1.1 - Math.min(0.35, n * 0.03) }); if (n >= 4) { state.schreiZeit = state.zeit + 0.28; spaeter(280, () => ton("moewe.ruf", { hoehe: n >= 8 ? 0.94 : 1.04, laut: 0.8 })); } zittern(n > 4 ? [8, 30, 14] : 8); break; }
      case "fangen": if (e.v > 6) { ton("moewe.fluegel", { hoehe: 1.2 - e.v * 0.045, laut: clamp((e.v - 5.2) / 3.5, 0.2, 1) }, 220); if (e.v > 7.8 && Math.random() < 0.6) federn(B.x - 0.4, B.h, 1, 1); } break;
      case "sturz": if (B.h > 5) ton("moewe.anlegen", { laut: 0.5 }, 200); break;
      case "feder": ton("moewe.feder", { hoehe: 1 }); ruck(0.35); zittern(18); funken(e.x, B.h - 0.3, 5, 2, "#fffaf0", { r: 0.06, leben: 0.4 }); break;
      case "verloren": e.weg.forEach((gut, i) => { if (i < 10) teil(B.x + i * 0.1, B.h, zufallig(-2, 4), zufallig(3, 7), 1.1, 0.16, ["#f7887c", "#f8c63d", "#e9b566", "#a8452f", "#f7b23e", "#f59ac0", "#fff3da"][gut], { form: 1, fall: -14, bremse: 0.4, wd: 7 }); }); zahl(`−${kern.rechnung(e.n)}`, B.x, B.h + 1.6, { farbe: "#ff8f7a", gr: 0.9, dauer: 1 }); break;
      case "aufschlag": ton("moewe.aufschlag"); ruck(0.55); zittern(30); federn(B.x, B.h, 9); funken(B.x, B.h - 0.3, 8, 2.4, "#e8d3ab", { r: 0.1, fall: -4 }); break;
      case "platsch": ton("moewe.platsch"); ruck(0.45); zittern(30); wasserauf(B.x, 0); federn(B.x, B.h, 4); break;
      case "rivale": ton("moewe.rivale", { hoehe: 0.86 }); ruck(0.4); federn(B.x, B.h, 8); zahl(`−${e.n}`, B.x, B.h + 1.5, { farbe: "#ff8f7a", gr: 0.9 }); break;
      case "knurren": ton("moewe.knurren", {}, 2500); break;
      case "knallVor": state.knall = { ort: e.ort, ab: state.zeit, da: false }; ton(e.ort === 5 ? "moewe.rakete" : e.ort === 2 ? "moewe.dampf" : "moewe.regenstoss", { laut: 0.7 }); break;
      case "knall": if (!state.knall) state.knall = { ort: e.ort, ab: state.zeit - 1.1, da: true }; state.knall.da = true; state.blitz = e.ort === 2 ? 0 : 1; state.blitzFarbe = ["#ff8a70", "#ffd98a", "#8fe6dc", "#f7b6d8"][Math.floor(state.zeit * 7) % 4]; ruck(0.3); ton(e.ort === 2 ? "moewe.horn" : e.ort === 4 ? "moewe.donner" : "moewe.feuerwerk", { laut: 0.6 }); break;
      case "ende": schluss(S, e); break;
      default: break;
    }
    S.ereignis.length = 0;
  }
  function wasserauf(x, h) { funken(x, h, 16, 4, "#dff7f2", { fall: -13, vy: 5, r: 0.11, leben: 0.8, bremse: 0.4 }); funken(x, h, 8, 2.4, "#8fe0de", { fall: -11, vy: 3.4, r: 0.15, leben: 0.7, bremse: 0.4 }); }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    state.hauer = e.nr ?? -1; state.endZeit = 0; ruck(0.8); const B = S.B, art = e.grund;
    if (art !== "hunger") federn(B.x, B.h, 16, 4); if (S.n) ereignisseVerloren(S); if (art === "wasser") wasserauf(B.x, 0);
    ton(art === "schirm" ? "moewe.endeschirm" : art === "zeitung" ? "moewe.endezeitung" : art === "wasser" ? "moewe.platsch" : art === "hunger" ? "moewe.endehunger" : art === "boden" ? "moewe.aufschlag" : "moewe.endemast"); spaeter(art === "zeitung" ? 620 : 760, () => ton("moewe.ende"));
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  // Was sie im Schnabel hatte, fliegt davon.
  function ereignisseVerloren(S) { S.schnabel.forEach((gut, i) => { if (i < 12) teil(S.B.x + i * 0.08, S.B.h, zufallig(-3, 3), zufallig(3, 7), 1.3, 0.17, ["#f7887c", "#f8c63d", "#e9b566", "#a8452f", "#f7b23e", "#f59ac0", "#fff3da"][gut], { form: 1, fall: -13, bremse: 0.4, wd: 7 }); }); }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte);  } }


  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Halten ist Sturzflug: irgendein Finger irgendwo, die Maustaste oder eine Taste.
  // Auch ein Tipp, der kürzer ist als ein Schritt der Hand, wirkt: getippt merkt ihn sich.
  const finger = new Set(), tasten = new Set(); let getippt = false; const allesLos = () => { finger.clear(); tasten.clear(); getippt = false; };
  const gedrueckt = () => finger.size > 0 || tasten.size > 0;
  const fingerAn = (id) => { finger.add(id); getippt = true; }, fingerAus = (id) => { finger.delete(id); };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId);
  });
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  const TASTEN = ["Space", "ArrowDown", "KeyS", "Enter"];
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld() || !TASTEN.includes(event.code)) return;
    if (state.phase === "bereit" && !shell.live && !event.repeat) { event.preventDefault(); losGehts(); tasten.add(event.code); getippt = true; return; }
    if (state.phase === "spiel") { event.preventDefault(); if (!event.repeat && !state.endet) { tasten.add(event.code); getippt = true; } }
  });
  document.addEventListener("keyup", (event) => { tasten.delete(event.code); });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  function handLesen(H) { H.a = gedrueckt() || getippt ? 1 : 0; getippt = false; }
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
  // laufe schon. Drei geprüfte Läufe, still vorgespult: Zu sehen ist er erst, wenn demoDa zutrifft.
  const DEMO_SAATEN = [36, 8, 44], DEMO_S = 24, demoDa = (S) => S.B.x > K.ORT + 20 && S.B.h > 7 && S.n === 0;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { if (D.S.tick % K.EIN === 0) Object.assign(D.H, kern.pilot(D.S, D.P)); kern.schritt(D.S, D.H); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0, H: { a: 0, b: 0, c: 0 } };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) {
    for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; Object.assign(state, { schluckZeit: null, klauZeit: -9, schreiZeit: 0, knall: null, blitz: 0, hauer: -1, endZeit: 0 }); cam.zoom = 1;
    Object.assign(haltung, { spann: 1, schlag: 0.2, phase: 0, pfeil: 0.1, pend: 0, pendV: 0, gieren: 0 }); if (S && view.cssW) { kamera(S, 9); cam.zoom = cam.soll; lichtBei(S.B.x); druckFertig(licht.k); if (licht.u < 1) druckFertig(licht.v); }
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    const S = lauf(); if (S) { if (S.aus) state.endZeit += dt; else { kamera(S, dt); haltungTakt(S, dt); } if (!state.stumm) vordrucken(S); }
    teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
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
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    hand.a = hand.b = hand.c = 0; hand.aus = false;
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt mwe-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Halten ist Sturzflug, loslassen zieht hoch. Was du in einem Sturz klaust, zählt immer mehr – sicher ist es erst oben.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = {
    zeit: "", schirm: "Im Sonnenschirm gelandet", zeitung: "Die Zeitung war schneller", laterne: "Die Laterne übersehen", turm: "Gegen den Sprungturm geflogen", mast: "Am Mast hängen geblieben",
    boden: "Bruchlandung auf der Promenade", wasser: "Ins Wasser gefallen", hunger: "Zu hungrig zum Fliegen",
  };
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
      rechnung: null,
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Möwe", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "seagullDive", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "seagullDive", host, art: "tempo", fassung: "h1", zufall, uhr: () => state.ms }) || null;
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: das Erste, was einem begegnet – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < 60 && l.length < n; i += 1) { l.length = 0; for (const q of S.leute) l.push(`${q.wer}${q.gut}:${q.x.toFixed(3)}`); if (l.length >= n) break; S.B.x += 30; kern.bauen(S); } return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappMoewe = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerAus, gedrueckt, zuBild, zuWelt, anfang, schluss, cam, licht,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    grundText: (g) => GRUND[g] || "", halte: (saat) => zufall.halte?.(saat),
  };
})();
