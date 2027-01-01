/*
 * stosszeit.js – Stosszeit
 * ---------------------------------------------------------------------------
 * Ein aufgeschnittenes Hochhaus, ein Lift, und man zieht ihn mit dem Finger.
 * Jeder Stock hat seine Farbe, und wer sie trägt, will dorthin. Hält der Lift
 * bündig, gehen die Türen auf: zuerst steigt aus, wer hier hinwill, dann
 * steigt ein, wer wartet. Steigen mehrere am selben Ort aus, zählt jeder zwei
 * mehr als der davor: 1, 3, 5, 7, 9, 11 – sechs zusammen sind also 36 Punkte,
 * einzeln nur 6. Wer zu lange wartet, nimmt die Treppe, und es ist aus.
 *
 *   Kabine    sechs Plätze. Wer einsteigt, wartet nicht mehr, braucht aber Platz
 *   Schlange  wer ins Gleiche will, steht beisammen. Zwischen zwei Farben
 *             zögern sie kurz («Nach Ihnen»): Wer dann wegfährt, lässt die
 *             anderen stehen. Halten kostet Zeit, Fahren fast keine
 *   Tag       jede Tageszeit hat ihr Muster: am Morgen aus der Halle hinauf, am
 *             Mittag alle in die Kantine, am Feierabend hinunter, am Abend aufs
 *             Dach. Wer es kennt, plant voraus
 *   Haus      vier Stöcke am Anfang; bald setzt der Kran einen nach dem
 *             andern auf, bis es acht sind. Es kommen immer mehr Leute, und sie
 *             haben immer weniger Geduld
 *   Leute     Velo, Putzwagen und Paar brauchen zwei Plätze und zählen für zwei,
 *             das Klavier drei. Chefin und Pizza haben es eilig, drängeln sich
 *             nach vorn und geben fünf obendrauf. Die Schulklasse kommt zu viert
 *   Wut       wer lange wartet, bekommt einen roten Kopf und drängelt sich an die
 *             Tür vor. Ab da bleiben bei allen gleich viele Sekunden, ihn zu holen
 *
 * Der Reihe nach jeden Stock anfahren (Paternoster) trägt nicht: Die Kabine
 * füllt sich mit lauter Verschiedenen, und jeder Halt kostet.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 *
 * Das Bild ist ein Comic: Haus, Stadt (bei Tag und bei Nacht), Leute, Bewohner
 * und Fahrzeuge sind gezeichnet und liegen in Bogen bereit (bilder/stosszeit).
 * Die Kleider sind darin grau und bekommen hier Farbe und Muster des Ziels.
 * Lift, Türen, Seile, Kran und Himmel zeichnet das Skript, mit derselben
 * schwarzen Linie.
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

    // Die Eingabe: a = Höhe des Fingers in hundertstel Stockwerken (0 = Halle),
    // c = 1, solange er aufliegt. Sie gilt je zwei Schritte.
    const S_ = (s) => Math.round(s * HZ);
    const K = {
      TAKT_MS, EIN, FEIN: 100,
      STOECKE: 8, START: 4,     // so hoch wird das Haus, und so hoch fängt es an
      PLAETZE: 6,               // so viele haben in der Kabine Platz
      SCHLANGE: 7,              // so viele stehen auf einem Stock höchstens an
      TEMPO: 13,                // Stockwerke je Sekunde: praktisch am Finger
      RAST: 0.28,               // so nah an einem Stock steht der Lift bündig
      TUER: S_(0.34),           // bis die Türen offen sind
      RAUS: S_(0.11), REIN: S_(0.13), // je Platz, den jemand braucht
      LUFT: S_(0.28),           // «Nach Ihnen»: so lange zögern die Nächsten, die woandershin wollen
      KOMMT: S_(0.9),           // so lange geht einer von der Zimmertür bis in die Schlange
      BAU: [12, 25, 40, 56],    // Sekunden: dann setzt der Kran einen Stock auf
      // Wie es enger wird, je [Sockel, was dazukommt, nach so vielen Sekunden halb, stetig je Sekunde]:
      G: [4.4, 9.2, 36, 0.0096], MIND: 2.7, // so viele Sekunden geht es, bis einer rot wird (nimmt ab), und so viele mindestens
      ROT: S_(4),               // so lange ist er dann rot, bevor er geht: bei allen und immer gleich lang, damit man ihn noch holen kann
      R: [0.25, 0.35, 30, 0.0015], // Einzelne je Sekunde
      Q: [0.45, 0.8, 30, 0.004], W: [3, 0.02], // Anlässe je Sekunde: eine Gruppe ins selbe Ziel, so gross
      KLASSE: 45,               // ab dieser Sekunde kommt die Schulklasse
      MEHR: 2,                  // Steigen mehrere zusammen aus, zählt jeder um so viel mehr als der vor ihm
      HALT: 1.25,               // so viele Sekunden rechnet die Geduld je Stock, der vorher dran ist
      KRAN: S_(3.2),            // so früh kommt er damit angefahren
    };
    // Der Tag: Jede Zeit hat ihr Muster, und jeden Tag ist es dasselbe.
    // ab: Sekunden seit Tagesbeginn
    const TAG_S = 92;
    const ZEITEN = [
      { name: "morgen", ab: 0 }, { name: "vormittag", ab: 14 }, { name: "mittag", ab: 28 }, { name: "nachmittag", ab: 41 },
      { name: "feierabend", ab: 54 }, { name: "abend", ab: 67 }, { name: "nacht", ab: 79 },
    ];
    const zeitNr = (sek) => { const t = sek - TAG_S * Math.floor(sek / TAG_S); let i = 0; while (i + 1 < ZEITEN.length && t >= ZEITEN[i + 1].ab) i += 1; return i; };
    // platz: so viele Plätze braucht er in der Kabine, und so viel zählt er;
    // geduld: mal die gewöhnliche (ohne die rote Zeit); bonus: so viel gibt es obendrauf; vor: drängelt
    // sich nach vorn; ab: ab dieser Sekunde kommt er vor
    const ARTEN = {
      normal: { platz: 1, geduld: 1, bonus: 0 },
      velo: { platz: 2, geduld: 1.1, bonus: 0, ab: 20 },
      chefin: { platz: 1, geduld: 0.55, bonus: 5, vor: true, ab: 33 },
      kind: { platz: 1, geduld: 1.1, bonus: 0 }, // kommt nur als Schulklasse: vier auf einmal
      paar: { platz: 2, geduld: 1.1, bonus: 0, ab: 66 },
      putz: { platz: 2, geduld: 1, bonus: 0, ab: 78 },
      pizza: { platz: 1, geduld: 0.5, bonus: 5, vor: true, ab: 70 },
      klavier: { platz: 3, geduld: 1.3, bonus: 0, ab: 96 },
    };
    // Was mit der Zeit enger wird (t in Sekunden). Nichts davon hört je auf.
    const ruheBei = (t) => K.G[0] + K.G[1] / (1 + t / K.G[2]) - K.G[3] * Math.max(0, t - 60);
    const je = (A, t) => A[0] + A[1] * t / (t + A[2]) + A[3] * t, pauseBei = (t) => 1 / je(K.R, t), wellePause = (t) => 1 / je(K.Q, t);

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        y: 0, py: 0, soll: 0, halt: 0, tuer: 0, warte: 0, reihe: 0, letzt: -1, // halt: auf diesem Stock steht er (−1: fährt)
        n: K.START, bau: 0, kran: 0, kabine: [], platz: 0, stock: [], nr: 0, naechste: S_(2.6), welle: S_(4.4), warZiel: 0, bald: [], sonder: [], klassen: 0, ende: null,
        zahl: { leute: 0, fuhren: 0, zusammen: 0, bonus: 0, meiste: 0 },
      };
      for (let i = 0; i < K.STOECKE; i += 1) S.stock.push([]);
      // In der Halle stehen schon zwei, die in verschiedene Stöcke wollen.
      kommt(S, "normal", 0, 2); kommt(S, "normal", 0, 1);
      for (const p of S.stock[0]) p.da = 0;
      return S;
    }
    const sek = (S) => S.tick / HZ;
    // Wie weit es mit einem ist, 0 bis 1: bis WUT wird er unruhig, ab WUT ist er rot (die letzten K.ROT), bei 1 geht er.
    const WUT = 0.73;
    const unmut = (S, p) => { const w = S.tick - p.seit, r = Math.max(1, p.geduld - K.ROT); return w < r ? Math.max(0, w / r) * WUT : Math.min(1, WUT + (1 - WUT) * (w - r) / K.ROT); };
    // So viele Rote stehen schon zuvorderst an der Tür.
    const rote = (l) => { let n = 0; while (n < l.length && l[n].rot) n += 1; return n; };
    const schlange = (S, f) => { let n = 0; for (const p of S.stock[f]) n += p.platz; return n; };
    // Einer kommt auf Stock von aus seiner Tür und stellt sich an.
    function kommt(S, art, von, nach) {
      const A = ARTEN[art]; if (schlange(S, von) + A.platz > K.SCHLANGE) return null;
      const g = S_(Math.max(K.MIND, ruheBei(sek(S))) * A.geduld) + K.ROT;
      const p = { nr: S.nr, art, von, nach, platz: A.platz, bonus: A.bonus, geduld: g, rot: false, da: S.tick + K.KOMMT, seit: S.tick + K.KOMMT, wer: Math.floor(S.z() * 1e6) };
      S.nr += 1;
      // Nie mehr verlangen, als der Lift schaffen kann: Wer dort wartet, wo bis
      // dahin schon viele andere Stöcke dran sind, bekommt mehr Geduld.
      for (let v = 0, vorher = 0; v < S.n; v += 1) { let n = 1; for (let f = 0; f < S.n; f += 1) if (f !== von && S.stock[f].some((q) => q.seit + q.geduld <= p.seit + p.geduld)) n += 1; if (n === vorher) break; vorher = n; p.geduld = Math.max(p.geduld, S_(n * K.HALT + 0.8)); }
      // Wer ins Gleiche will, stellt sich zueinander; wer es eilig hat, drängelt sich nach vorn. Vor einen Roten stellt sich niemand.
      const l = S.stock[von], r = rote(l); let i = l.length; if (A.vor) { i = r; while (i < l.length && ARTEN[l[i].art].vor) i += 1; } else for (let j = l.length - 1; j >= r; j -= 1) if (l[j].nach === nach) { i = j + 1; break; }
      l.splice(i, 0, p);
      S.ereignis.push({ art: "kommt", p }); return p;
    }
    const ausser = (S, f, von = 0) => { const g = von + Math.floor(S.z() * (S.n - von - (f >= von ? 1 : 0))); return f >= von && g >= f ? g + 1 : g; };
    const frei = (S, f) => schlange(S, f) + 2 <= K.SCHLANGE;
    function woher(S, nicht) { let f = 0; for (let v = 0; v < 6; v += 1) { f = Math.floor(S.z() * S.n); if (f !== nicht && frei(S, f)) return f; } return f === nicht ? (f + 1) % S.n : f; }
    // Einzelne kommen kreuz und quer, den ganzen Tag.
    function einer(S) {
      const t = sek(S);
      // Besondere kommen der Reihe nach dazu, jeder zuerst einmal allein.
      const neu = Object.keys(ARTEN).find((a) => ARTEN[a].ab && t >= ARTEN[a].ab && !S.sonder.includes(a));
      let art = neu || "normal"; if (neu) S.sonder.push(neu); else if (S.sonder.length && S.z() < Math.min(0.45, 0.14 + 0.06 * S.sonder.length)) art = S.sonder[Math.floor(S.z() * S.sonder.length)];
      const von = art === "pizza" ? 0 : woher(S, -1); kommt(S, art, von, ausser(S, von)); return ARTEN[art].platz;
    }
    // Und immer wieder wollen viele zugleich ins Selbe: Wer sie zusammen bringt, verdient am meisten.
    // Die Tageszeit sagt, woher und wohin. Gibt, wie viele es sind.
    function anlass(S) {
      const t = sek(S), Z = ZEITEN[zeitNr(t)].name, oben = S.n - 1, viel = Math.min(7, Math.floor(K.W[0] + K.W[1] * t + S.z() * 1.5)); let von = -1, nach = -1;
      if (Z === "morgen") von = 0; else if (Z === "mittag") nach = 1; else if (Z === "nachmittag") von = S.z() < 0.5 ? 1 : -1; else if (Z === "feierabend") nach = 0; else if (Z === "abend") { von = 0; nach = oben; }
      if (nach < 0) { nach = ausser(S, von < 0 ? S.warZiel : von); if (nach === S.warZiel) nach = ausser(S, von < 0 ? nach : von); } S.warZiel = nach;
      if (t > K.KLASSE && S.z() < (S.klassen ? 0.16 : 1)) { const f = von >= 0 ? von : woher(S, nach); S.klassen += 1; for (let i = 0; i < 4; i += 1) S.bald.push({ tick: S.tick + S_(i * 0.25), von: f, nach, art: "kind" }); return 4; }
      for (let i = 0; i < viel; i += 1) { const f = von >= 0 && (i < 3 || S.z() < 0.6) ? von : woher(S, nach); if (f !== nach) S.bald.push({ tick: S.tick + S_(i * 0.45 + 0.3 * S.z()), von: f, nach }); } return viel;
    }

    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Wohin die Hand den Lift zieht: nahe an einem Stock bündig, dazwischen frei.
    function zielVon(S, H) {
      const t = clamp(H.a / K.FEIN, 0, S.n - 1), f = Math.floor(t + 0.5), d = t - f, w = d < 0 ? -d : d; if (!H.c || w <= K.RAST) return f;
      const u = (w - K.RAST) / (0.5 - K.RAST) * 0.5; return d < 0 ? f - u : f + u;
    }
    function schritt(S, H) {
      if (S.aus) return; S.tick += 1; S.py = S.y;
      S.soll = zielVon(S, H); const v = K.TEMPO * DT; S.y = Math.abs(S.soll - S.y) <= v ? S.soll : S.soll > S.y ? S.y + v : S.y - v;
      const f = Math.floor(S.y + 0.5), steht = S.y === f && S.soll === f;
      if (!steht) { if (S.halt >= 0) { S.ereignis.push({ art: "ab", f: S.halt, war: S.tuer }); S.halt = -1; } S.tuer = 0; S.reihe = 0; S.warte = 0; S.letzt = -1; }
      else {
        if (S.halt !== f) { S.halt = f; S.tuer = 0; S.reihe = 0; S.warte = 0; S.letzt = -1; }
        S.tuer += 1; if (S.warte > 0) S.warte -= 1; if (S.tuer === K.TUER) S.ereignis.push({ art: "auf", f });
        if (S.tuer >= K.TUER && S.warte === 0) umsteigen(S, f);
      }
      // Das Haus wächst.
      const k = S.n - K.START; if (k < K.BAU.length) { const t = S_(K.BAU[k]); if (S.tick === t - K.KRAN) { S.kran = S.tick; S.ereignis.push({ art: "kran" }); } if (S.tick >= t) { S.n += 1; S.bau = S.tick; S.ereignis.push({ art: "stock", f: S.n - 1 }); for (let i = 0; i < 3; i += 1) S.bald.push({ tick: S.tick + S_(0.4 * i), von: 0, nach: S.n - 1 }); } }
      if (S.tick >= S.naechste) { const viel = einer(S); S.naechste = S.tick + S_(pauseBei(sek(S)) * viel * (0.7 + 0.6 * S.z())); }
      if (S.tick >= S.welle) { const viel = anlass(S); S.welle = S.tick + S_(viel * wellePause(sek(S)) * (0.85 + 0.3 * S.z())); }
      for (let i = 0; i < S.bald.length; i += 1) if (S.tick >= S.bald[i].tick) { const b = S.bald[i]; S.bald.splice(i, 1); i -= 1; kommt(S, b.art || "normal", b.von, b.nach); }
      // Wer rot wird, drängelt sich an die Tür vor: Kommt der Lift noch, steigt er zuerst ein.
      for (let g = 0; g < S.n; g += 1) { const l = S.stock[g]; for (let i = 0; i < l.length; i += 1) { const p = l[i]; if (!p.rot && S.tick - p.seit >= p.geduld - K.ROT) { l.splice(i, 1); p.rot = true; l.splice(rote(l), 0, p); } } }
      // Wer zu lange wartet, nimmt die Treppe. Solange vor ihm die Tür offen steht und er Platz hat, wartet er noch.
      for (let g = 0; g < S.n; g += 1) for (const p of S.stock[g]) {
        if (S.halt === g && S.platz + p.platz <= K.PLAETZE) { if (S.tick - p.seit >= p.geduld) p.geduld = S.tick - p.seit + 1; continue; }
        if (S.tick - p.seit >= p.geduld) { S.ende = { f: g, p }; ende(S, `${p.art}-${g}`); return; }
      }
    }
    // Die Türen sind offen: zuerst raus, dann rein, einer nach dem anderen.
    function umsteigen(S, f) {
      const i = S.kabine.findIndex((p) => p.nach === f);
      if (i >= 0) {
        const p = S.kabine[i]; S.kabine.splice(i, 1); S.platz -= p.platz; let gibt = p.bonus; for (let k = 0; k < p.platz; k += 1) { S.reihe += 1; const g = 1 + K.MEHR * (S.reihe - 1); gibt += g; S.zahl.zusammen += g - 1; }
        S.punkte += gibt; S.zahl.leute += p.platz; S.zahl.bonus += p.bonus; S.zahl.meiste = Math.max(S.zahl.meiste, S.reihe); if (S.reihe === p.platz) S.zahl.fuhren += 1;
        S.warte = K.RAUS * p.platz; S.ereignis.push({ art: "raus", p, f, gibt, reihe: S.reihe, ab: S.tick }); return;
      }
      const l = S.stock[f], j = l.findIndex((p) => p.da <= S.tick && S.platz + p.platz <= K.PLAETZE); if (j < 0) return;
      const p = l[j]; if (S.letzt >= 0 && p.nach !== S.letzt) { S.letzt = p.nach; S.warte = K.LUFT; return; } S.letzt = p.nach; l.splice(j, 1); S.kabine.push(p); S.platz += p.platz; S.warte = K.REIN * p.platz; S.ereignis.push({ art: "rein", p, f });
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    const abdruck = (S) => { let w = 0, k = 0; for (let f = 0; f < S.n; f += 1) for (const p of S.stock[f]) w = (w * 31 + p.nr * 8 + f) % 1000003; for (const p of S.kabine) k = (k * 31 + p.nr + 1) % 1000003; return [S.tick, S.punkte, Math.round(S.y * 1e6), S.n, S.nr, k, w]; };

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. tief: so viele Halte denkt er
    // voraus; breit: so viele Möglichkeiten wägt er je Halt ab; waehlt: er
    // lässt auch einmal jemanden stehen; irrt: so oft landet er zuerst einen
    // Stock daneben; lau: so sehr verschätzt er sich; zoegern: so spät zieht er weg.
    const GUETE = {
      neuling: { verzug: 48, tief: 1, breit: 1, waehlt: false, irrt: 0.2, lau: 12, arm: 0.14, zoegern: 36, sammelt: 0.2, eng: 1, hofft: 0 }, geuebt: { verzug: 23, tief: 2, breit: 3, waehlt: false, irrt: 0.07, lau: 5, arm: 0.22, zoegern: 15, sammelt: 0.5, eng: 1, hofft: 0 },
      koenner: { verzug: 13, tief: 3, breit: 4, waehlt: true, irrt: 0.02, lau: 1.2, arm: 0.34, zoegern: 7, sammelt: 1, eng: 2, hofft: 0.5 }, perfekt: { verzug: 1, tief: 3, breit: 5, waehlt: true, irrt: 0, lau: 0, arm: 1, zoegern: 0, sammelt: 1, eng: 2, hofft: 0.5 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), ab: 0, plan: null, zu: -1, hand: 0, falsch: false, los: 0, H: { a: 0, b: 0, c: 1 } }; }
    const reihe = (k) => k + K.MEHR * k * (k - 1) / 2;
    // Eine Lage, wie er sie sich denkt: kab[c] so viele Plätze je Ziel, frei, fort[f] so viele sind dort schon drin, t Sekunden von jetzt
    function wert(S, P, kab, frei, fort, t) {
      let w = -P.eng * (frei < 1 ? 3 : frei < 2 ? 1.2 : frei < 3 ? 0.4 : 0); for (let c = 0; c < S.n; c += 1) if (kab[c]) w += reihe(kab[c]) * P.sammelt + P.hofft * kab[c];
      for (let f = 0; f < S.n; f += 1) { const l = S.stock[f]; for (let i = fort[f]; i < l.length; i += 1) { const r = (l[i].seit + l[i].geduld - S.tick) / HZ - t; w -= r < 0.5 ? 70 : r < 6 ? 0.8 + (6 - r) * (6 - r) * 0.45 : 0.8; } }
      return w;
    }
    // Ein Halt auf f: wer aussteigt, und die ersten nimm Gruppen, die hineinpassen. Gibt die neue Lage.
    function halte(S, kab, frei, fort, f, t, nimm) {
      const l = S.stock[f], war = kab[f]; let u = t + K.TUER / HZ + war * K.RAUS / HZ, fr = frei + war, gibt = reihe(war), vorher = -1, n = 0, k = 0;
      const k2 = kab.slice(), f2 = fort.slice(); k2[f] = 0;
      for (let i = fort[f]; i < l.length; i += 1) {
        const p = l[i]; if (p.nach !== vorher) { if (n === nimm) break; n += 1; if (vorher >= 0) u += K.LUFT / HZ; vorher = p.nach; }
        if (p.platz > fr || (p.da - S.tick) / HZ > u) break; fr -= p.platz; k2[p.nach] += p.platz; f2[f] += 1; k += 1; u += K.REIN * p.platz / HZ; gibt += p.bonus * 0.5;
      }
      return { f, kab: k2, frei: fr, fort: f2, t: u, gibt, n, k };
    }
    K.KOSTET = 2.4;
    function plane(S, P, kab, frei, fort, f0, t, tief) {
      const M = [];
      for (let f = 0; f < S.n; f += 1) {
        const l = S.stock[f]; if (f === f0 || (!kab[f] && l.length <= fort[f])) continue;
        const an = t + 0.12 + 0.07 * (f > f0 ? f - f0 : f0 - f) + P.verzug * 0.6 / HZ, spaet = l.length > fort[f] && (l[fort[f]].seit + l[fort[f]].geduld - S.tick) / HZ < an ? 70 : 0;
        let war = -1; for (let nimm = P.waehlt ? (kab[f] ? 0 : 1) : 9; nimm <= 9; nimm += nimm < 2 ? 1 : 7) { const h = halte(S, kab, frei, fort, f, an, nimm); if (h.k === war) break; war = h.k; if (!h.k && !kab[f]) continue; h.w = h.gibt - spaet - (h.t - t) * K.KOSTET; h.g = h.w + wert(S, P, h.kab, h.frei, h.fort, h.t) + (P.lau ? (P.z() * 2 - 1) * P.lau : 0); M.push(h); }
      }
      if (!M.length) return { g: wert(S, P, kab, frei, fort, t), f: -1 };
      M.sort((a, b) => b.g - a.g || a.f - b.f || a.k - b.k); if (tief <= 1) return M[0];
      let gut = null; for (let i = 0; i < M.length && i < P.breit; i += 1) { const h = M[i], r = plane(S, P, h.kab, h.frei, h.fort, h.f, h.t, tief - 1); h.g = h.w + r.g; if (!gut || h.g > gut.g) gut = h; } return gut;
    }
    const inKabine = (S) => { const kab = []; for (let i = 0; i < K.STOECKE; i += 1) kab.push(0); for (const p of S.kabine) kab[p.nach] += p.platz; return kab; };
    // Gibt die Hand für die nächsten zwei Schritte: { a, b, c }
    function pilot(S, P) {
      const f = S.halt;
      if (!P.plan && P.zu < 0 && f >= 0 && S.tick >= P.ab) {
        // Wie viele Gruppen hier noch mitnehmen, und dann wohin?
        const kab = inKabine(S), fort = kab.map(() => 0); let gut = null;
        for (let nimm = P.waehlt ? 0 : 9, war = -1; nimm <= 9; nimm += nimm < 2 ? 1 : 7) { const h = halte(S, kab, K.PLAETZE - S.platz, fort, f, -K.TUER / HZ, nimm); if (h.k === war) break; war = h.k; const r = plane(S, P, h.kab, h.frei, h.fort, f, h.t, P.tief), g = r.g + h.gibt - h.t * K.KOSTET; if (r.f >= 0 && (!gut || g > gut.g)) gut = { g, zu: r.f, k: h.k }; }
        if (gut) { P.plan = { zu: gut.zu, f, soll: gut.k, ab: S.tick, leute: S.stock[f].map((p) => p.nr).slice(0, gut.k) }; P.los = 0; } else P.ab = S.tick + 10;
      }
      if (P.plan && P.zu < 0) {
        const L = P.plan, warten = S.kabine.some((p) => p.nach === f) || (S.tick - L.ab < 260 && S.stock[f].some((p) => L.leute.includes(p.nr) && p.da <= S.tick + 30 && S.platz + p.platz <= K.PLAETZE));
        if (!warten) { if (!P.los) P.los = S.tick + Math.round(P.zoegern * (0.3 + 0.7 * P.z())); if (S.tick >= P.los) { P.zu = L.zu; P.falsch = P.z() < P.irrt; if (P.falsch) P.zu = clamp(L.zu + (P.z() < 0.5 ? 1 : -1), 0, S.n - 1); } }
      }
      if (P.zu >= 0) {
        const d = P.zu - P.hand, v = P.arm * EIN; P.hand = Math.abs(d) <= v ? P.zu : d > 0 ? P.hand + v : P.hand - v;
        if (P.hand === P.zu && S.halt === P.zu) { if (P.falsch) { if (S.tuer > 18) { P.falsch = false; P.zu = P.plan.zu; } } else { P.zu = -1; P.plan = null; P.ab = S.tick + P.verzug; } }
      }
      P.H.a = Math.round(P.hand * K.FEIN); return P.H;
    }

    return { K, DT, HZ, GUETE, ARTEN, ZEITEN, TAG_S, zeitNr, ruheBei, unmut, WUT, pauseBei, kommt, schlange, zielVon, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, schritt, ende, abdruck, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("stz-stage");
  if (document.body.dataset.page !== "stosszeit" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("liftRush");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich, unmut, WUT } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.stosszeit", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    halt: 0, ruck: 0, blitz: 0, neuling: false, schlussT: 0,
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
  let kSeil = null, kLeute = null, kNacht = null, seilJetzt = 0;
  function kulissenAn() { kulissenAus(); const k = klang(); kSeil = k?.kulisse?.("stosszeit.seil", { laut: 0 }) || null; kLeute = k?.kulisse?.("stosszeit.leute", { laut: 0 }) || null; kNacht = k?.kulisse?.("stosszeit.nacht", { laut: 0 }) || null; kulissen = [kSeil, kLeute, kNacht]; seilJetzt = 0; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Das Seil summt mit dem Tempo des Lifts, das Gemurmel wächst mit den Wartenden, nachts zirpt es draussen.
  function kulissenTakt(S) { if (!S || !kulissen.length) return; const v = S.aus ? 0 : Math.min(1, Math.abs(S.y - S.py) / (K.TEMPO * kern.DT)); seilJetzt += (v - seilJetzt) * 0.3; let n = 0; for (let f = 0; f < S.n; f += 1) n += S.stock[f].length; kSeil?.laut?.(0.3 * seilJetzt); kSeil?.setze?.(0.12 + 0.4 * seilJetzt); kLeute?.laut?.(S.aus ? 0.05 : 0.05 + 0.13 * clamp(n / 24, 0, 1)); kLeute?.setze?.(clamp(n / 26, 0, 1) * 0.5); kNacht?.laut?.(0.22 * licht.nacht); }

  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // Eine Einheit ist ein Stockwerk. x: 0 ist die Mitte des Lifts, y zählt vom
  // Boden der Halle nach oben. s: Bildpunkte (CSS) je Einheit; n: so viele
  // Stöcke hoch ist das Haus gerade im Bild (wächst weich mit); k: wie nah die
  // Kamera am Schluss herangeht. oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 60, ox: 0, oy: 0, oben: 56, boden: 34, quer: false, n: K.START, x0: 0, x1: 0, k: 0 };
  // Das Haus von links nach rechts: Fassade, Treppenhaus, Gang mit der Schlange, Schacht, Zimmer
  const HAUS = { links: -4.55, treppe: -2.98, gang: -2.46, schacht: 0.74, rechts: 3.45 };
  function buildPlatz() {
    const platz = shell.el("div", "stz-platz"); feld = shell.el("div", "stz-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "stz-canvas"; g = canvas.getContext("2d", { alpha: false }); }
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
  const massstab = (n) => Math.min(view.cssW / 4.9, (view.cssH - view.oben - view.boden) / (n + 0.8));
  // Der Ausschnitt: Das ganze Haus ist immer im Bild, vom Erdreich bis zum Dach.
  // Schmal füllt es das Bild, quer steht es in der Stadt.
  function planen() {
    view.boden = clamp(view.cssH * 0.055, 24, 54); view.s = massstab(view.n); const w = view.cssW / view.s, L = -0.56 - w / 2 + 0.16 * clamp(1 - (w - 4.9) / 2.5, 0, 1);
    view.ox = -L * view.s; view.oy = view.cssH - view.boden; view.x0 = L; view.x1 = L + w;
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy - y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (view.oy - y) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  // ---------------------------------------------------------------------------
  // Die Bilder: ein Comic, in Bogen gezeichnet (bilder/stosszeit)
  // ---------------------------------------------------------------------------
  //   haus      die acht Stöcke und das Dach, ein Streifen je Stock
  //   fenster   das Licht, das nachts in der Fassade brennt
  //   leute     fünfzehn Leute in zwölf Haltungen, die Kleider grau
  //   kleid     wo die Kleider sind: Dort kommt die Farbe des Ziels hin
  //   teile     Kabine, Bewohner, Fahrzeuge, Wolken, Gepäck, Sprechblase
  //   stadt-…   die Stadt dahinter, bei Tag und bei Nacht, genau übereinander
  // Alles liegt in der Grösse bereit, in der es gebraucht wird, und wird dann nur
  // noch aufgelegt (iPhones rastern Canvas 2D auf dem Prozessor).
  const ORT = "bilder/stosszeit/", STAND = "?v=1", TUSCHE = "#1a1420";
  const LEUTE_PUNKTE = 216, TEIL_PUNKTE = 322; // so hoch steht eine Figur im Bogen; Bildpunkte je Einheit bei den Teilen
  // Je Ding: x, y, Breite, Höhe im Bogen
  const DING = {
    velo: [1511, 766, 284, 190], putz: [855, 293, 211, 232], klavier: [1180, 293, 233, 230], decke: [1827, 1151, 217, 120], pizza: [550, 989, 155, 150], auto0: [1757, 989, 260, 118],
    auto1: [266, 989, 280, 154], auto2: [2, 1155, 300, 118], tram: [2, 538, 900, 224], ubahn: [709, 989, 900, 149], wolke0: [431, 293, 420, 236],
    wolke1: [883, 766, 420, 202], wolke2: [1570, 293, 420, 226], wolke3: [777, 2, 420, 250], sonne: [1307, 766, 200, 200], mond: [1613, 989, 140, 147],
    knall: [1152, 538, 300, 222], zack: [127, 293, 300, 239], fluch: [2, 989, 260, 162], a0: [511, 766, 92, 212], a1: [607, 766, 93, 212],
    a2: [432, 2, 122, 255], a3: [558, 2, 121, 255], a4: [1070, 293, 106, 231], a5: [383, 766, 124, 216], a6: [1456, 538, 133, 222],
    a7: [1741, 538, 135, 220], a8: [1201, 2, 100, 250], a9: [1305, 2, 83, 249], a10: [906, 538, 119, 224], a11: [1029, 538, 119, 223],
    b0: [200, 766, 179, 218], b1: [683, 2, 90, 254], b2: [1668, 2, 105, 244], b3: [2, 766, 194, 219], b4: [1593, 538, 144, 221],
    b5: [704, 766, 175, 211], b6: [1777, 2, 141, 244], b7: [1392, 2, 118, 249], b8: [1514, 2, 150, 246], b9: [1417, 293, 149, 227],
    b10: [2, 293, 121, 241], b11: [1922, 2, 122, 242], kabine: [2, 2, 426, 287],
  };
  // Je Figur zwölf Haltungen zu sechs Zahlen: x, y, Breite, Höhe, und wo im Bild die Füsse stehen
  const FIGUR = [
    [1451, 1600, 100, 219, 50.6, 217.7, 1555, 1600, 109, 219, 46.8, 216.9, 1668, 1600, 132, 219, 65.5, 217.7, 289, 1374, 175, 220, 87.6, 218.6, 1823, 465, 123, 223, 43.8, 221.1, 2, 2, 141, 230, 70.6, 234.7, 770, 236, 104, 224, 46.3, 222.4, 1209, 2047, 91, 218, 46.8, 217.3, 878, 236, 147, 224, 71.4, 222.4, 1346, 2270, 91, 217, 47.2, 216.9, 1029, 236, 132, 224, 44.6, 222, 1165, 236, 131, 224, 44.6, 222],
    [1804, 1600, 96, 219, 49.2, 217.6, 1304, 2047, 98, 218, 49.2, 216.4, 468, 1374, 114, 220, 57.4, 217.6, 586, 1374, 148, 220, 73.4, 219.1, 1239, 1147, 115, 222, 49.6, 221.1, 696, 2, 122, 229, 58.2, 233.6, 1300, 236, 101, 224, 50, 222.1, 1406, 2047, 98, 218, 49.2, 217, 2, 236, 133, 225, 67.2, 222.1, 1508, 2047, 99, 218, 49.2, 216.6, 2, 693, 122, 223, 50, 222.1, 1405, 236, 123, 224, 51.6, 222.1],
    [738, 1374, 84, 220, 40, 218.8, 1611, 2047, 98, 218, 37.7, 216.8, 1904, 1600, 119, 219, 56.7, 217.6, 826, 1374, 155, 220, 76.5, 218.4, 1358, 1147, 108, 222, 31.7, 220.8, 1799, 2, 132, 227, 67, 234.2, 1532, 236, 122, 224, 56.7, 222.1, 2, 1824, 86, 219, 42, 217.4, 128, 693, 134, 223, 63.8, 222.1, 1713, 2047, 91, 218, 45.2, 217, 1658, 236, 120, 224, 40.4, 222.1, 1782, 236, 118, 224, 40.8, 222.1],
    [92, 1824, 95, 219, 47.7, 217.2, 1470, 1147, 105, 222, 44.4, 220.1, 191, 1824, 126, 219, 61.9, 217.6, 985, 1374, 168, 220, 84, 218, 266, 693, 117, 223, 42, 220.9, 822, 2, 135, 229, 67.2, 233.5, 387, 693, 100, 223, 44.8, 221.7, 1808, 2047, 88, 218, 44.8, 216.8, 491, 693, 140, 223, 68.9, 221.7, 1441, 2270, 88, 217, 45.2, 216.4, 1904, 236, 126, 224, 42.4, 221.7, 635, 693, 126, 223, 42.8, 221.7],
    [321, 1824, 97, 219, 48.2, 217.6, 422, 1824, 106, 219, 44.9, 217.2, 532, 1824, 122, 219, 63.1, 217.2, 115, 1374, 170, 221, 85.3, 218.5, 765, 693, 120, 223, 42.9, 220.9, 147, 2, 136, 230, 68, 234.5, 2, 465, 101, 224, 45.8, 222.6, 1900, 2047, 90, 218, 45.3, 217.2, 107, 465, 143, 224, 70.1, 222.6, 2, 2270, 89, 218, 45.8, 216.8, 139, 236, 128, 225, 43.7, 222.6, 254, 465, 127, 224, 43.3, 222.6],
    [658, 1824, 107, 219, 57.8, 217.7, 769, 1824, 117, 219, 54.4, 217.3, 890, 1824, 130, 219, 64.9, 217.7, 1157, 1374, 173, 220, 86.7, 218.5, 889, 693, 131, 223, 53.6, 221.4, 961, 2, 144, 229, 74.1, 234, 385, 465, 117, 224, 60.3, 221.9, 95, 2270, 103, 218, 59, 216.4, 506, 465, 145, 224, 70.7, 221.4, 1533, 2270, 103, 217, 59, 216.4, 655, 465, 141, 224, 55.7, 221.4, 1024, 693, 142, 223, 56.9, 221.4],
    [1334, 1374, 95, 220, 47.9, 218.4, 1024, 1824, 104, 219, 43.8, 217.2, 1132, 1824, 119, 219, 61.7, 217.6, 1433, 1374, 167, 220, 83.6, 218.4, 1170, 693, 115, 223, 40.2, 221.3, 287, 2, 134, 230, 66.2, 235.1, 800, 465, 98, 224, 43.8, 222.5, 202, 2270, 85, 218, 44.3, 217.2, 902, 465, 140, 224, 69.4, 222.5, 291, 2270, 85, 218, 44.3, 217.2, 271, 236, 122, 225, 39.8, 222.5, 1046, 465, 122, 224, 39.8, 222.5],
    [1604, 1374, 94, 220, 47.4, 218, 1255, 1824, 103, 219, 43.8, 217.6, 1362, 1824, 124, 219, 61, 217.6, 1702, 1374, 153, 220, 75.5, 218.8, 1289, 693, 122, 223, 48.2, 221.6, 425, 2, 133, 230, 65, 234.5, 1172, 465, 106, 224, 51.4, 222.8, 1490, 1824, 96, 219, 48.2, 218, 1282, 465, 139, 224, 67.9, 222.8, 380, 2270, 97, 218, 48.2, 217.6, 397, 236, 130, 225, 49, 222.8, 1425, 465, 130, 224, 48.6, 222.8],
    [1859, 1374, 92, 220, 46, 218, 1640, 2270, 101, 217, 42.5, 215.2, 1590, 1824, 122, 219, 59.4, 217.6, 2, 1600, 150, 220, 75.1, 218.8, 1415, 693, 113, 223, 40.5, 221.1, 562, 2, 130, 230, 64.5, 234.1, 1532, 693, 97, 223, 44.1, 221.9, 481, 2270, 86, 218, 42.9, 216.8, 1633, 693, 135, 223, 66.9, 221.1, 1745, 2270, 87, 217, 43.3, 216.4, 1772, 693, 122, 223, 41.7, 221.5, 1898, 693, 121, 223, 41.3, 221.5],
    [1716, 1824, 90, 219, 47.2, 217.6, 1810, 1824, 107, 219, 44.7, 217.2, 1921, 1824, 123, 219, 59.4, 217.6, 156, 1600, 168, 220, 83.4, 218.8, 2, 920, 123, 223, 46, 221.3, 531, 236, 135, 225, 69.2, 231.9, 1579, 1147, 129, 222, 59.8, 221.1, 2, 2047, 100, 219, 48.4, 217.4, 1559, 465, 140, 224, 67.5, 221.9, 571, 2270, 105, 218, 50.4, 217, 129, 920, 127, 223, 46, 221.5, 260, 920, 126, 223, 46, 221.9],
    [106, 2047, 93, 219, 46.6, 217.6, 680, 2270, 101, 218, 41.1, 216.8, 203, 2047, 121, 219, 59.9, 217.6, 328, 1600, 162, 220, 81, 218.3, 1712, 1147, 110, 222, 38.3, 220.7, 1109, 2, 130, 229, 64.6, 233.6, 390, 920, 96, 223, 44.2, 221.5, 785, 2270, 83, 218, 43.4, 216.8, 490, 920, 135, 223, 67.3, 221.5, 1836, 2270, 83, 217, 43, 216.4, 629, 920, 118, 223, 39.1, 221.5, 751, 920, 116, 223, 38, 221.5],
    [328, 2047, 108, 219, 59.3, 217.2, 440, 2047, 119, 219, 56.9, 217.2, 872, 2270, 128, 218, 60.1, 216.8, 563, 2047, 169, 219, 81.4, 217.6, 1826, 1147, 137, 222, 60.5, 220.5, 1507, 2, 146, 228, 79, 232.8, 871, 920, 116, 223, 58.5, 220.9, 1923, 2270, 88, 217, 45, 215.6, 991, 920, 141, 223, 68.7, 220.9, 206, 2492, 89, 216, 45, 215.2, 1136, 920, 141, 223, 56.5, 220.9, 1281, 920, 143, 223, 58.1, 220.9],
    [494, 1600, 101, 220, 38.6, 218.2, 2, 2492, 96, 217, 39.7, 215.3, 736, 2047, 116, 219, 56.9, 217.5, 599, 1600, 155, 220, 77.9, 219, 2, 1374, 109, 222, 39.3, 220.9, 1243, 2, 124, 229, 61, 233.2, 670, 236, 96, 225, 46.4, 223.3, 1428, 920, 113, 223, 54.3, 221.1, 1545, 920, 130, 223, 64.4, 221.8, 758, 1600, 113, 220, 55, 218.1, 1703, 465, 116, 224, 41.6, 222.6, 1679, 920, 117, 223, 41.6, 222.2],
    [875, 1600, 109, 220, 55, 218.4, 856, 2047, 116, 219, 52, 217.2, 976, 2047, 116, 219, 56, 217.6, 988, 1600, 165, 220, 77.6, 219.2, 1800, 920, 133, 223, 55.2, 221.6, 1371, 2, 132, 229, 66.4, 235.2, 2, 1147, 114, 223, 56.8, 221.2, 1004, 2270, 101, 218, 46.4, 216.4, 120, 1147, 138, 223, 66.8, 221.2, 102, 2492, 100, 217, 46, 216, 262, 1147, 138, 223, 54.4, 221.2, 404, 1147, 134, 223, 52.8, 221.2],
    [1096, 2047, 109, 219, 58.2, 217.6, 1157, 1600, 118, 220, 53.7, 218, 1109, 2270, 119, 218, 58.6, 216.8, 1279, 1600, 168, 220, 79.3, 218.4, 542, 1147, 136, 223, 56.9, 220.9, 1657, 2, 138, 228, 70.8, 234.3, 682, 1147, 118, 223, 60.2, 221.3, 1232, 2270, 110, 218, 57.2, 216.4, 804, 1147, 141, 223, 67.9, 221.3, 299, 2492, 110, 216, 56.9, 215.6, 949, 1147, 141, 223, 56.9, 221.3, 1094, 1147, 141, 223, 58.6, 221.3],
  ];
  const BILD = new Map(), fehlt = new Set(); let bereit = false, allesDa = false;
  function ladeListe(liste, zugleich, melde) {
    let i = 0, fertig = 0; const neu = liste.filter((n) => !BILD.has(n)); melde?.(0);
    const einer = () => {
      if (i >= neu.length) return Promise.resolve(); const name = neu[i]; i += 1;
      return new Promise((ja) => {
        const b = new Image(); let mal = 0; b.decoding = "async";
        b.onload = () => { const da = () => { BILD.set(name, b); fehlt.delete(name); ja(); }; if (b.decode) b.decode().then(da, da); else da(); };
        // Bei schlechtem Netz noch dreimal, mit längeren Pausen; dann geht es ohne.
        b.onerror = () => { mal += 1; if (mal < 4) window.setTimeout(() => { b.src = `${ORT}${name}.webp${STAND}`; }, 500 * mal * mal); else { fehlt.add(name); ja(); } };
        b.src = `${ORT}${name}.webp${STAND}`;
      }).then(() => { fertig += 1; melde?.(fertig / neu.length); return einer(); });
    };
    return Promise.all(Array.from({ length: zugleich }, einer));
  }
  // Ein Ausschnitt in neuer Grösse. Stark verkleinert wird in halben Schritten,
  // sonst reissen die feinen Linien.
  function klein(bild, x, y, w, h, b, hh) {
    const c = leinwand(b, hh), q = c.getContext("2d"); q.imageSmoothingQuality = "high"; if (!bild) return c; let von = bild;
    while (w > c.width * 2.1 && h > c.height * 2.1) { const z = leinwand(w / 2, h / 2), m = z.getContext("2d"); m.imageSmoothingQuality = "high"; m.drawImage(von, x, y, w, h, 0, 0, z.width, z.height); von = z; x = y = 0; w = z.width; h = z.height; }
    q.drawImage(von, x, y, w, h, 0, 0, c.width, c.height); return c;
  }
  // Was fertig in der richtigen Grösse bereitliegt: { c, x, y (Ankerpunkt), p (Bildpunkte je Einheit) }.
  // Ändert sich der Massstab, wird je Bild nur ein Teil neu gemacht; so lange tut es das alte.
  const SPRITE = new Map(), SPRITE_MAX = 11e6; let spritePunkte = 0, spriteRest = 0;
  function sprite(key, p, mal) {
    let q = SPRITE.get(key); if (q) { SPRITE.delete(key); if (Math.abs(q.p - p) < 0.6 || spriteRest <= 0) { SPRITE.set(key, q); return q; } spritePunkte -= q.n; }
    spriteRest -= 1; q = mal(p); q.p = p; q.n = q.c.width * q.c.height; SPRITE.set(key, q); spritePunkte += q.n;
    while (spritePunkte > SPRITE_MAX && SPRITE.size > 80) { const [k, a] = SPRITE.entries().next().value; SPRITE.delete(k); spritePunkte -= a.n; }
    return q;
  }
  // Ein Ding aus dem Bogen der Teile, breit: so viele Einheiten; der Anker ist unten in der Mitte
  const ding = (name, breit, s) => sprite(name, s * view.dpr, (p) => { const [x, y, w, h] = DING[name], b = breit * p, hh = b * h / w; return { c: klein(BILD.get("teile"), x, y, w, h, b, hh), x: b / 2, y: hh }; });
  const natur = (name) => DING[name][2] / TEIL_PUNKTE;
  // Auflegen: der Anker bei X, Y (CSS-Punkte), s CSS-Punkte je Einheit
  function lege(q, X, Y, s, dir = 1, dreh = 0) {
    const r = s / q.p, w = q.c.width * r, h = q.c.height * r, d = view.dpr;
    if (dir > 0 && !dreh) { const x = X - q.x * r, y = Y - q.y * r; if (Math.abs(r * d - 1) < 0.004) g.drawImage(q.c, Math.round(x * d) / d, Math.round(y * d) / d, w, h); else g.drawImage(q.c, x, y, w, h); return; }
    g.save(); g.translate(X, Y); if (dreh) g.rotate(dreh); g.scale(dir, 1); g.drawImage(q.c, -q.x * r, -q.y * r, w, h); g.restore();
  }

  // ---------------------------------------------------------------------------
  // Farben und Licht
  // ---------------------------------------------------------------------------
  // Die Farbe eines Stocks tragen seine Wände und alle, die dorthin wollen. Sie
  // unterscheiden sich auch in der Helligkeit und im Muster, damit man sie
  // auch mit einer Farbenschwäche auseinanderhält (gerechnet für alle drei Arten).
  const FARBE = ["#f8c022", "#ee4b2b", "#3f8fe8", "#f0f6ec", "#5b2590", "#0b6446", "#f283b6", "#171a2b"];
  const MUSTER = ["uni", "karo", "nadel", "uni", "punkte", "quer", "tupfen", "glanz"];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const misch = (a, b, t) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; };
  const dunkler = (h, t) => misch(h, "#150f24", t), heller = (h, t) => misch(h, "#fff6e4", t);
  const klar = (h, a) => { const [r, v, b] = rgb(h); return `rgba(${r},${v},${b},${a})`; };
  // Der Tag: [Sekunde, Himmel oben, Himmel unten, Dunst der Stadt, Nacht 0 bis 1]
  const TAG = [
    [0, "#6fa3d8", "#ffd3a1", "#e8b99a", 0.16], [10, "#58a5e2", "#ffe9c8", "#c7cfdc", 0], [18, "#3f97e0", "#c9ecf6", "#a9cbe0", 0], [38, "#3b93de", "#d8f1f4", "#a8cde0", 0], [50, "#5a9cd6", "#ffe4b0", "#d9c4b0", 0],
    [58, "#5f70b8", "#ff9f5c", "#d98a72", 0.28], [68, "#2f3478", "#ee6f74", "#7d4a7c", 0.62], [77, "#131a45", "#5a4a8c", "#2f2f63", 0.95], [86, "#0b1030", "#2a3266", "#1f2650", 1], [kern.TAG_S, "#6fa3d8", "#ffd3a1", "#e8b99a", 0.16],
  ];
  const licht = { oben: "#58a5e2", unten: "#ffe9c8", dunst: "#c7cfdc", nacht: 0, tag: 0 };
  function lichtBei(sek) {
    const t = sek - kern.TAG_S * Math.floor(sek / kern.TAG_S); let i = 0; while (i + 2 < TAG.length && t >= TAG[i + 1][0]) i += 1;
    const a = TAG[i], b = TAG[i + 1], u = weich((t - a[0]) / (b[0] - a[0])); licht.oben = misch(a[1], b[1], u); licht.unten = misch(a[2], b[2], u); licht.dunst = misch(a[3], b[3], u); licht.nacht = lerp(a[4], b[4], u); licht.tag = t / kern.TAG_S;
  }

  // ---------------------------------------------------------------------------
  // Werkzeug zum Malen
  // ---------------------------------------------------------------------------
  const rund = (q, x, y, w, h, r) => { const e = Math.min(r, w / 2, h / 2); q.beginPath(); q.moveTo(x + e, y); q.arcTo(x + w, y, x + w, y + h, e); q.arcTo(x + w, y + h, x, y + h, e); q.arcTo(x, y + h, x, y, e); q.arcTo(x, y, x + w, y, e); q.closePath(); };
  const kasten = (q, f, x, y, w, h, r = 0) => { q.fillStyle = f; if (r) { rund(q, x, y, w, h, r); q.fill(); } else q.fillRect(x, y, w, h); };
  const kreis = (q, f, x, y, r, ry = r) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, r, ry, 0, 0, TAU); q.fill(); };
  const strich = (q, f, b, ...p) => { q.strokeStyle = f; q.lineWidth = b; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.stroke(); };
  const vieleck = (q, f, ...p) => { q.fillStyle = f; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]); q.closePath(); q.fill(); };
  const verlauf = (q, x0, y0, x1, y1, ...f) => { const v = q.createLinearGradient(x0, y0, x1, y1); f.forEach((c, i) => v.addColorStop(i / (f.length - 1), c)); return v; };
  // Ein Würfel nur fürs Bild, für jedes Ding gleich
  const mwuerfel = (n) => kern.wuerfel(n * 2654435 + 17);

  // Das Muster eines Stocks, auf die Fläche x, y, w, h; d: wie gross
  function muster(q, art, x, y, w, h, d, hell) {
    q.fillStyle = q.strokeStyle = hell;
    if (art === "karo") { q.lineWidth = d * 0.3; q.beginPath(); for (let i = x + d / 2; i < x + w; i += d) { q.moveTo(i, y); q.lineTo(i, y + h); } for (let j = y + d / 2; j < y + h; j += d) { q.moveTo(x, j); q.lineTo(x + w, j); } q.stroke(); }
    else if (art === "nadel") { q.lineWidth = d * 0.2; q.beginPath(); for (let i = x + d / 2; i < x + w; i += d * 0.72) { q.moveTo(i, y); q.lineTo(i, y + h); } q.stroke(); }
    else if (art === "quer") { q.lineWidth = d * 0.36; q.beginPath(); for (let j = y + d / 2; j < y + h; j += d) { q.moveTo(x, j); q.lineTo(x + w, j); } q.stroke(); }
    else if (art === "punkte" || art === "tupfen") { const r = d * (art === "punkte" ? 0.17 : 0.27); let k = 0; q.beginPath(); for (let j = y + d / 2; j < y + h; j += d * 0.8, k += 1) for (let i = x + (k % 2 ? d : d / 2); i < x + w; i += d) { q.moveTo(i + r, j); q.arc(i, j, r, 0, TAU); } q.fill(); }
    else if (art === "glanz") { let k = 0; q.beginPath(); for (let j = y + d / 2; j < y + h; j += d * 0.9, k += 1) for (let i = x + (k % 2 ? d * 1.1 : d * 0.4); i < x + w; i += d * 1.4) { const r = d * 0.2; q.moveTo(i, j - r); q.lineTo(i + r * 0.4, j); q.lineTo(i, j + r); q.lineTo(i - r * 0.4, j); } q.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Himmel und Stadt
  // ---------------------------------------------------------------------------
  let stadt = null, wolken = [], sterne = [], raster = null;
  // Die Stadt hinter dem Haus, einmal bei Tag und einmal mit Licht in den
  // Fenstern. Reicht sie nicht von Rand zu Rand, geht sie gespiegelt weiter.
  function stadtMalen() {
    const { cssW: W, cssH: H, dpr, oy } = view, B = view.boden, T = BILD.get("stadt-tag"), V = T ? T.naturalWidth / T.naturalHeight : 2.68, hoch = clamp(W / V, oy * 0.58, oy * 0.66), breit = hoch * V, mitte = view.quer ? 0.5 : 0.64, x0 = breit <= W ? (W - breit) / 2 : clamp(W / 2 - mitte * breit, W - breit, 0);
    const mal = (name, [weg, erde, rohr, stein]) => {
      const c = leinwand(W * dpr, H * dpr), q = c.getContext("2d"), b = BILD.get(name); q.scale(dpr, dpr); q.imageSmoothingQuality = "high";
      if (b) { const t = klein(b, 0, 0, b.naturalWidth, b.naturalHeight, breit * dpr, hoch * dpr), y = oy - hoch + 1, links = x0 > 0 ? -Math.ceil(x0 / breit) : 0, rechts = Math.ceil((W - x0) / breit); for (let i = links; i < rechts; i += 1) { const x = x0 + i * breit; if (i % 2) { q.save(); q.translate(2 * x + breit, 0); q.scale(-1, 1); q.drawImage(t, x - 0.3, y, breit + 0.6, hoch); q.restore(); } else q.drawImage(t, x - 0.3, y, breit + 0.6, hoch); } }
      // Trottoir, Erdreich und der Tunnel der U-Bahn
      const z = mwuerfel(7), d = Math.max(1.5, B * 0.05), tunnel = oy + B * 0.34; kasten(q, erde, 0, oy, W, H - oy); kasten(q, weg, 0, oy, W, B * 0.15); for (let x = 0; x < W; x += 9 + z() * 30) { const r = B * (0.02 + z() * 0.035); kreis(q, stein, x, oy + B * 0.245, r * 1.5, r); }
      kasten(q, rohr, 0, tunnel, W, H - tunnel); for (let x = 20; x < W; x += B * 2.6) { kasten(q, erde, x, tunnel, B * 0.22, B); strich(q, TUSCHE, d * 0.8, x, tunnel, x, H); strich(q, TUSCHE, d * 0.8, x + B * 0.22, tunnel, x + B * 0.22, H); }
      strich(q, TUSCHE, d, 0, oy, W, oy); strich(q, TUSCHE, d * 0.8, 0, oy + B * 0.15, W, oy + B * 0.15); strich(q, TUSCHE, d, 0, tunnel, W, tunnel); return c;
    };
    stadt = { tag: mal("stadt-tag", ["#c9c2b4", "#7a5c48", "#3a3348", "#a48468"]), nacht: mal("stadt-nacht", ["#5d5f80", "#41344a", "#1d1a2c", "#5c4a5e"]), ab: Math.max(0, Math.floor((oy - hoch) * dpr)) };
    // Rasterpunkte wie im gedruckten Heft: gegen den Horizont immer grösser
    raster = leinwand(W * dpr, oy * dpr); const q = raster.getContext("2d"), a = Math.max(5, clamp(Math.min(W, H) * 0.0125, 5, 13)) * dpr; q.fillStyle = "#fff"; q.beginPath(); for (let y = a, k = 0; y < raster.height; y += a * 0.866, k += 1) { const u = y / raster.height, r = a * 0.56 * clamp((u - 0.1) / 0.75, 0, 1); if (r < 0.4) continue; for (let x = k % 2 ? a / 2 : 0; x < raster.width + a; x += a) { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); } } q.fill();
  }
  // Himmel und Stadt im Licht dieser Minute: je ein fertiges Bild, das nur neu
  // entsteht, wenn sich das Licht merklich ändert.
  let hinten = null, himmelAlt = "", himmelT = 0, stadtN = -1, stadtT = 0;
  function hintergrund() {
    const w = stadt.tag.width, h = stadt.tag.height, t = state.zeit, N = licht.nacht, neu = !hinten || hinten.himmel.width !== w || hinten.himmel.height !== h; if (neu) hinten = { himmel: leinwand(w, h), stadt: leinwand(w, h) };
    const key = licht.oben + licht.unten; if (neu || (key !== himmelAlt && Math.abs(t - himmelT) > 0.3)) { himmelAlt = key; himmelT = t; const q = hinten.himmel.getContext("2d"), dunkel = (f) => misch(f, "#0e1236", 0.5 * N), oy = view.oy * view.dpr; q.globalAlpha = 1; q.fillStyle = verlauf(q, 0, 0, 0, oy, dunkel(licht.oben), dunkel(misch(licht.oben, licht.unten, 0.3)), dunkel(misch(licht.oben, licht.unten, 0.8))); q.fillRect(0, 0, w, oy); q.globalAlpha = 0.3 - 0.2 * N; q.drawImage(raster, 0, 0); q.globalAlpha = 1; }
    else if (Math.abs(N - stadtN) > 0.02 && Math.abs(t - stadtT) > 0.5) stadtN = -1; // nie beides im selben Bild, ausser es eilt
    if (Math.abs(N - stadtN) > 0.12) stadtN = -1;
    if (neu || stadtN < 0) { stadtN = N; stadtT = t; const m = hinten.stadt.getContext("2d"), y = stadt.ab, H = h - y, legen = (c) => m.drawImage(c, 0, y, w, H, 0, y, w, H); m.clearRect(0, y, w, H); legen(stadt.tag); if (N > 0.02) { m.globalAlpha = N; legen(stadt.nacht); m.globalAlpha = 1; } }
    return hinten;
  }
  // Nur die Teile auflegen, die nicht hinter dem Haus liegen, Bildpunkt auf Bildpunkt
  const auflegen = (c, teile, ab = 0) => { const d = view.dpr; for (const [x, y, w, h] of teile) { const o = Math.max(y, ab), u = y + h - o; if (w > 0 && u > 0) g.drawImage(c, x, o, w, u, x / d, o / d, w / d, u / d); } };
  function wolkenMalen() {
    const z = mwuerfel(3), e = clamp(Math.min(view.cssW / 7, view.cssH / 7.5), 50, 130) * 2.2; wolken = [0, 1, 2, 3].map((i) => ({ name: `wolke${i}`, w: e * (0.6 + z() * 0.45), x: z(), y: 0.03 + 0.3 * ((i * 0.37) % 1), v: 3 + z() * 4 }));
    sterne = Array.from({ length: 60 }, () => [z(), z() * 0.75, 0.5 + z() * 0.9, z() * 6]);
  }
  // teile: die Rechtecke (in Bildpunkten), in denen man nach draussen sieht
  function maleHimmel(S, bisY, teile) {
    const { cssW: W, cssH: H } = view, B = hintergrund(); auflegen(B.himmel, teile); const N = licht.nacht;
    if (N > 0.35) { g.fillStyle = "#fff"; for (const [x, y, r, p] of sterne) { if (y * view.oy > bisY) continue; g.globalAlpha = clamp((N - 0.35) * 1.5, 0, 1) * (0.55 + 0.35 * Math.sin(state.zeit * 1.3 + p)); g.fillRect(x * W, y * view.oy, r * 1.5, r * 1.5); } g.globalAlpha = 1; }
    // Sonne und Mond ziehen ihre Bahn
    const t = licht.tag, bahn = (u) => [W * (0.1 + 0.8 * u), view.oy * 0.72 - Math.sin(Math.PI * clamp(u, 0, 1)) * view.oy * 0.52], r = clamp(Math.min(W, H) * 0.085, 22, 70);
    if (t < 0.74) { const [x, y] = bahn(0.12 + t / 0.74 * 0.94); if (y - r < bisY) lege(ding("sonne", 1, 2 * r), x, y + r, 2 * r); }
    if (t > 0.7) { const [x, y] = bahn(0.1 + (t - 0.7) / 0.3 * 0.6); g.globalAlpha = clamp((t - 0.7) * 20, 0, 1) * clamp((1 - t) * 30, 0, 1); if (y - r < bisY) lege(ding("mond", 1, 1.5 * r), x, y + r * 0.8, 1.5 * r); g.globalAlpha = 1; }
    for (const w of wolken) { const x = ((w.x * (W + w.w) + state.zeit * w.v) % (W + w.w)) - w.w / 2, y = view.oben * 0.4 + w.y * view.oy, q = ding(w.name, 1, w.w); if (y >= bisY) continue; if (N < 0.98) lege(q, x, y + q.y / view.dpr, w.w); if (N > 0.02) { g.globalAlpha = Math.min(1, N * 1.02); lege(nachtWolke(w.name, w.w), x, y + q.y / view.dpr, w.w); g.globalAlpha = 1; } }
    auflegen(B.stadt, teile, stadt.ab);
  }
  const nachtWolke = (name, s) => sprite(`${name}n`, s * view.dpr, (p) => { const t = ding(name, 1, s), c = leinwand(t.c.width, t.c.height), q = c.getContext("2d"); q.drawImage(t.c, 0, 0); q.globalCompositeOperation = "source-atop"; q.globalAlpha = 0.8; q.fillStyle = "#39407e"; q.fillRect(0, 0, c.width, c.height); void p; return { c, x: t.x, y: t.y }; });
  const vormalen = () => { stadtMalen(); wolkenMalen(); hinten = null; STOCKBILD.length = 0; delete STOCKBILD.dach; SPRITE.clear(); spritePunkte = 0; };

  // ---------------------------------------------------------------------------
  // Das Haus: jeder Stock ein Bild, einmal in der richtigen Grösse
  // ---------------------------------------------------------------------------
  // In Einheiten: y = 0 ist der Boden des Stocks, −0,9 die Decke, bis +0,1
  // reicht die Platte darunter. Der Bogen zeigt das Haus von HAUS_X an.
  const HAUS_X = -4.68, HAUS_B = 2140 / 256, HAUS_H = 2345 / 256, MESSING = "#e2b65a";
  function stockMalen(q, i, kx, ky) {
    const b = BILD.get("haus"), dach = i === "dach", h = dach ? DACH_H : 1, oben = dach ? 0.1 - DACH_H : -RAND_O; if (!b) { kasten(q, dach ? "#8d7a6a" : FARBE[i], HAUS.links, dach ? 0 : oben, HAUS.rechts - HAUS.links, dach ? 0.1 : 1); return; }
    const p = b.naturalHeight / HAUS_H; q.drawImage(klein(b, 0, (dach ? K.STOECKE : i) * p, b.naturalWidth, h * p, HAUS_B * kx, h * ky), HAUS_X, oben, HAUS_B, h);
  }
  const STOCKBILD = [], RAND_O = 0.9, DACH_H = 1.16;
  // Ein Stockbild im gewünschten Massstab; ändert sich der, wird je Bild höchstens
  // eines neu gemalt. Oben und unten steht ein Rand von drei Bildpunkten über
  // (die äusserste Zeile noch einmal): So klafft zwischen zwei Stöcken nie ein Spalt.
  let neuGemalt = false, neuBeleuchtet = false;
  function stockBild(i, ziel) {
    let b = STOCKBILD[i]; if (b && (Math.abs(b.s - ziel) < 0.5 || neuGemalt)) return b; if (b) neuGemalt = true;
    const x0 = Math.max(HAUS.links - 0.12, view.x0 - 0.7), x1 = Math.min(HAUS.rechts + 0.22, view.x1 + 1.6), dach = i === "dach", hoch = dach ? DACH_H : 1, p = ziel * view.dpr, h = Math.max(1, Math.round(hoch * p)), c = leinwand((x1 - x0) * p, h + 6), w = c.width, q = c.getContext("2d");
    q.setTransform(w / (x1 - x0), 0, 0, h / hoch, (-x0 * w) / (x1 - x0), 3 + ((dach ? DACH_H - 0.1 : RAND_O) * h) / hoch); stockMalen(q, i, w / (x1 - x0), h / hoch); q.setTransform(1, 0, 0, 1, 0, 0);
    q.drawImage(c, 0, h + 1, w, 1, 0, h + 2, w, 4); if (!dach) q.drawImage(c, 0, 4, w, 1, 0, 0, w, 4);
    b = STOCKBILD[i] = { c, s: ziel, x0, x1, hoch, h, w, nacht: null, N: 0 }; return b;
  }
  // Nachts wird alles blau, nur die Zimmer bleiben warm, die Lampen leuchten, und
  // in der Fassade brennt Licht: aus dem Tagbild gerechnet, je Bild höchstens ein Stock.
  function beleuchtet(b, i, N) {
    if (b.nacht && (Math.abs(b.N - N) < 0.07 || neuBeleuchtet)) return b.nacht; if (b.nacht) neuBeleuchtet = true; const c = b.nacht || leinwand(b.w, b.h + 6), q = c.getContext("2d"), L = lampenschein(), kx = b.w / (b.x1 - b.x0), dach = i === "dach", F = BILD.get("fenster"); b.nacht = c; b.N = N;
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.drawImage(b.c, 0, 0); q.globalCompositeOperation = "multiply"; q.fillStyle = misch("#ffffff", "#6a70b6", N);
    if (dach) q.fillRect(0, 0, b.w, b.h + 6);
    else {
      q.setTransform(kx, 0, 0, b.h, -b.x0 * kx, 3 + RAND_O * b.h); q.fillRect(-6, -1, 6 + HAUS.gang, 1.2); q.fillRect(-HAUS.schacht, -1, 2 * HAUS.schacht, 1.2); q.fillRect(HAUS.rechts, -1, 2, 1.2); q.fillStyle = misch("#ffffff", "#c9add0", N); q.fillRect(HAUS.gang, -1, -HAUS.schacht - HAUS.gang, 1.2); q.fillRect(HAUS.schacht, -1, HAUS.rechts - HAUS.schacht, 1.2);
      q.save(); q.globalCompositeOperation = "lighter"; q.globalAlpha = 0.5 * N; q.beginPath(); q.rect(HAUS.gang, -RAND_O, -HAUS.schacht - HAUS.gang, 1); q.rect(HAUS.schacht, -RAND_O, HAUS.rechts - HAUS.schacht, 1); q.clip(); q.drawImage(L, -2.43, -0.97, 2.6, 0.95); q.drawImage(L, 0.4, -0.97, 3, 0.95); q.restore();
    }
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "destination-in"; q.drawImage(b.c, 0, 0); q.globalCompositeOperation = "source-over";
    if (F && !dach) { const p = F.naturalHeight / K.STOECKE, w = F.naturalWidth / 2; q.setTransform(kx, 0, 0, b.h, -b.x0 * kx, 3 + RAND_O * b.h); q.imageSmoothingQuality = "high"; q.globalAlpha = Math.min(1, N * 1.1); for (let k = 0; k < 2; k += 1) if ((i * 3 + 1 - k) % 4) q.drawImage(F, k * w, i * p, w, p, HAUS_X + (90 + k * 150) / 256, -RAND_O, 150 / 256, 1); q.globalAlpha = 1; q.setTransform(1, 0, 0, 1, 0, 0); }
    return c;
  }
  let schein = null; function lampenschein() { if (schein) return schein; schein = leinwand(128, 64); const q = schein.getContext("2d"); q.scale(1, 0.5); const v = q.createRadialGradient(64, 42, 2, 64, 42, 64); v.addColorStop(0, "rgba(255,214,140,.85)"); v.addColorStop(0.4, "rgba(255,180,90,.34)"); v.addColorStop(1, "rgba(255,160,70,0)"); q.fillStyle = v; q.fillRect(0, 0, 128, 128); return schein; }
  function legeStock(i, x, y, ziel, ruhig) {
    const b = stockBild(i, ziel), N = licht.nacht, c = N > 0.02 ? beleuchtet(b, i, N) : b.c, [px, py] = zuBild(b.x0 + x, y + (i === "dach" ? DACH_H - 0.1 : RAND_O)), d = view.dpr;
    // Steht das Bild still, liegt jeder Stock genau auf den Bildpunkten: scharf und schnell.
    if (ruhig && Math.abs(view.s - b.s) < 0.02) { g.drawImage(c, Math.round(px * d) / d, Math.round(py * d - 3) / d, b.w / d, (b.h + 6) / d); return; }
    const k = (b.hoch * view.s) / b.h; g.drawImage(c, px, py - 3 * k, (b.x1 - b.x0) * view.s, (b.h + 6) * k);
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Einheiten der Welt)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.rand = Boolean(o.rand); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }

  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }

    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 3.4);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const [x, y] = zuBild(p.x, p.y), r = Math.max(0.5, p.r * view.s * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillStyle = TUSCHE; const e = Math.max(0.7, r * 0.2); g.fillRect(-r - e, -r * 0.6 - e, 2 * (r + e), 1.2 * r + 2 * e); g.fillStyle = p.f; g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); }
      else if (p.rand) { const e = Math.max(0.8, view.s * 0.011); for (const [f, m] of [[TUSCHE, e], [p.f, 0]]) { kreis(g, f, x - r * 0.75, y + r * 0.2, r * 0.72 + m); kreis(g, f, x + r * 0.7, y + r * 0.15, r * 0.66 + m); kreis(g, f, x, y - r * 0.25, r * 0.9 + m); } } else kreis(g, p.f, x, y, r);
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  // Was dieser Halt schon eingebracht hat: eine Zahl an der Tür, die mit jedem wächst, der aussteigt
  function maleZahlen() {
    const q = fuhre; if (!q) return; const s = view.s, gr = Math.max(s * (0.25 + 0.032 * Math.min(7, q.nr)), 16 + 1.6 * q.nr), pop = 1 + 0.45 * Math.max(0, 1 - q.t / 0.13), [x, y] = zuBild(1.24, q.f + (q.nr >= 4 ? 1 : q.nr >= 2 ? 0.88 : 0.74) + 0.2 * weich((q.t - 0.45) / 0.8)), text = `+${q.summe}`, knall = q.nr >= 4 ? "knall" : q.nr >= 2 ? "zack" : "", b = gr * (1.6 + 0.52 * text.length);
    g.save(); g.globalAlpha = clamp((1.25 - q.t) * 3, 0, 1); g.translate(Math.min(x, view.cssW - b * 0.42), Math.max(y, view.oben + gr * 0.9)); g.rotate(-0.08); g.scale(pop, pop); if (knall) { const k = ding(knall, 1, Math.round(s * 1.5)); lege(k, 0, k.y / k.p * b / 2, b); }
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.font = `900 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = gr * (knall ? 0.17 : 0.24); g.strokeStyle = TUSCHE; g.strokeText(text, 0, 0); g.fillStyle = q.nr >= 4 ? "#ff4a2e" : q.nr >= 2 ? "#ffc928" : "#fff"; g.fillText(text, 0, 0); g.restore();
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Zwölf Erwachsene, die Chefin und zwei Schulkinder, und jeder trägt die Farbe
  // und das Muster seines Ziels. Gezeichnet sind sie in zwölf Haltungen: steht ·
  // schaut auf die Uhr (Chefin: telefoniert) · stemmt die Hände in die Hüften ·
  // wirft rot vor Wut die Arme hoch · hämmert mit der Faust · jubelt · vier
  // Schritte · schiebt (zwei Schritte).
  const GROSS = 0.71, GR = [1.02, 0.98, 1, 0.93, 1.03, 0.97, 1.05, 0.98, 0.97, 0.94, 1.06, 0.97, 1.07, 0.74, 0.72], LOOKS = GR.map((gross, nr) => ({ nr, frau: nr % 2 === 1 || nr === 12, gross })), ERWACHSEN = 12, CHEFIN = LOOKS[12];
  // Der Reihe nach sieht jeder anders aus als die Nächsten, die kommen.
  const lookVon = (p) => (p.art === "chefin" ? CHEFIN : p.art === "kind" ? LOOKS[13 + (p.nr % 2)] : LOOKS[(p.nr * 5 + p.wer % 2) % ERWACHSEN]);
  // Die Kleider: dieselben Farben wie die Wände, die dunklen etwas heller, damit Falten und Linien zu sehen sind
  const KLEID = ["#ffc726", "#f4482a", "#3d90f2", "#f4faf1", "#8747cf", "#17946a", "#ff8dc2", "#39426e"], KLEIDMUSTER = ["", "rgba(255,255,255,.36)", "rgba(255,255,255,.55)", "", "rgba(255,255,255,.6)", "rgba(255,255,255,.5)", "rgba(200,40,110,.6)", "#ffce5c"];
  let figurenS = 60; // so gross (CSS-Punkte je Einheit) werden die Figuren gerade gebraucht
  const figur = (L, farbe, pose) => sprite(`f${L.nr}|${farbe}|${pose}`, figurenS * view.dpr, (p) => {
    const i = pose * 6, F = FIGUR[L.nr], x = F[i], y = F[i + 1], w = F[i + 2], h = F[i + 3], k = p * GROSS * L.gross / LEUTE_PUNKTE, A = BILD.get("leute"), B = BILD.get("kleid"); if (!A || !B) return ersatz(farbe, k);
    const c = klein(A, x, y, w, h, w * k, h * k), q = c.getContext("2d"), e = B.naturalWidth / A.naturalWidth, m = klein(B, x * e, y * e, w * e, h * e, c.width, c.height), z = m.getContext("2d");
    z.globalCompositeOperation = "source-in"; z.fillStyle = KLEID[farbe]; z.fillRect(0, 0, c.width, c.height); if (KLEIDMUSTER[farbe]) { z.globalCompositeOperation = "source-atop"; muster(z, MUSTER[farbe], 0, 0, c.width, c.height, 21 * k, KLEIDMUSTER[farbe]); }
    q.globalCompositeOperation = "multiply"; q.drawImage(m, 0, 0); return { c, x: F[i + 4] * k, y: F[i + 5] * k };
  });
  // Fehlen die Bilder (kein Netz), steht da wenigstens jemand in der richtigen Farbe.
  function ersatz(farbe, k) { const c = leinwand(90 * k, 220 * k), q = c.getContext("2d"); q.scale(k, k); kasten(q, TUSCHE, 12, 66, 66, 150, 24); kasten(q, KLEID[farbe], 17, 71, 56, 140, 20); kreis(q, TUSCHE, 45, 38, 35); kreis(q, "#e8b48c", 45, 38, 30); return { c, x: 45 * k, y: 216 * k }; }

  // Ein Mensch: Füsse bei x, y (Einheiten), farbe sein Ziel; o: { dir, geh (Schrittlage oder −1), u (Ungeduld 0 bis 1), t, froh, kipp, zorn, ganz (ohne Schatten), handy, schiebt }
  function mensch(L, farbe, x, y, o) {
    const [bx, by] = zuBild(x, y), s = view.s, t = o.t, u = o.u || 0, geht = o.geh >= 0, eigen = L.nr * 1.3;
    // Haltung: ruhig – Blick auf die Uhr – wippt – wirft die Arme hoch – hämmert
    const stufe = o.zorn ? 4 : u < 0.36 ? 0 : u < 0.56 ? 1 : u < WUT ? 2 : u < 0.87 ? 3 : 4; let pose = 0, dx = 0, hoch = 0, dreh = o.kipp || 0;
    if (o.froh > 0.25) { pose = 5; hoch = Math.abs(Math.sin(t * 9)) * 0.07 * o.froh; }
    else if (stufe >= 3) { const w = Math.sin(t * (stufe === 3 ? 12 : 20)); pose = stufe === 3 || (t * 2.4 + eigen) % 1 > 0.74 ? 3 : 4; hoch = Math.abs(w) * (stufe === 3 ? 0.022 : 0.034); dx = Math.sin(t * 27) * 0.005 * (stufe - 2); dreh += w * (stufe === 3 ? 0.02 : 0.045); }
    else if (geht) { pose = o.schiebt ? 10 + (Math.floor(o.geh / 1.9) & 1) : 6 + (Math.floor(o.geh / 1.45) & 3); hoch = Math.abs(Math.sin(o.geh)) * 0.016; }
    else if (stufe === 2) { pose = 2; hoch = Math.max(0, Math.sin(t * 12)) * 0.012; }
    else if (o.handy) pose = Math.sin(t * 0.7 + eigen) > -0.7 ? 1 : 0;
    else if (stufe === 1) pose = Math.sin(t * 1.7 + eigen) > -0.3 ? 1 : 0;
    if (!o.ganz) { g.fillStyle = "rgba(20,10,34,.26)"; g.beginPath(); g.ellipse(bx, by + s * 0.004, s * 0.12 * L.gross, s * 0.02, 0, 0, TAU); g.fill(); }
    lege(figur(L, farbe, pose), bx + dx * s, by - hoch * s, s, o.dir || 1, dreh);
  }
  // Was sie dabeihaben. Das Klavier trägt ein Band in der Farbe des Ziels.
  const gepaeck = (name, breit, x, y, dir = 1, dreh = 0) => { const [bx, by] = zuBild(x, y); g.fillStyle = "rgba(20,10,34,.22)"; g.beginPath(); g.ellipse(bx, by + view.s * 0.004, view.s * breit * 0.46, view.s * 0.022, 0, 0, TAU); g.fill(); lege(ding(name, breit, figurenS), bx, by, view.s, dir, dreh); };
  // Das Klavier liegt unter einer Umzugsdecke in der Farbe des Ziels.
  function klavier(x, y, farbe, kipp) {
    const [bx, by] = zuBild(x, y), b = 0.53; lege(sprite(`klavier|${farbe}`, figurenS * view.dpr, (p) => {
      const [u, v, w, h] = DING.klavier, [du, dv, dw, dh] = DING.decke, k = b * p / w, o = 14 * k, c = leinwand(b * p, h * k + o), q = c.getContext("2d"), B = dw * 0.95 * k, H = dh * 0.95 * k; q.drawImage(klein(BILD.get("teile"), u, v, w, h, b * p, h * k), 0, o);
      const d = klein(BILD.get("teile"), du, dv, dw, dh, B, H), m = leinwand(d.width, d.height), z = m.getContext("2d"); z.fillStyle = KLEID[farbe]; z.fillRect(0, 0, m.width, m.height); if (KLEIDMUSTER[farbe]) muster(z, MUSTER[farbe], 0, 0, m.width, m.height, 30 * k, KLEIDMUSTER[farbe]);
      z.globalCompositeOperation = "multiply"; z.drawImage(d, 0, 0); z.globalCompositeOperation = "destination-in"; z.drawImage(d, 0, 0); q.drawImage(m, 12 * k, 0); return { c, x: b * p / 2, y: h * k + o };
    }), bx, by, view.s, 1, kipp);
  }

  // Wo jeder im Bild gerade ist. Der Kern sagt nur, auf welchem Stock und an
  // welcher Stelle; hier gehen sie dorthin.
  const LEUTE = new Map(); const ABSTAND = 0.235, SITZ = 0.2, TUERX = -2.12;
  const platzIn = (l, i) => { let w = 0; for (let k = 0; k < i; k += 1) w += l[k].platz; return w + l[i].platz / 2; };
  const jitter = (p) => ((p.wer >> 5) % 7 - 3) * 0.006;
  function leuteTakt(S, dt, gleich) {
    for (const v of LEUTE.values()) v.da = false;
    const hin = (v, ziel, v0) => { const d = ziel - v.x; if (gleich) v.x = ziel; else if (Math.abs(d) > 0.004) { const w = Math.min(Math.abs(d), v0 * dt); v.x += Math.sign(d) * w; v.geh = (v.geh < 0 ? 0 : v.geh) + w * 17; v.dir = Math.sign(d); v.an = 0; } else { v.geh = -1; v.an += dt; if (v.an > 0.05) v.dir = 1; } };
    const hole = (p, x) => { let v = LEUTE.get(p.nr); if (!v) { v = { p, x, f: 0, wo: "", geh: -1, dir: 1, an: 1, alter: gleich ? 9 : 0, froh: 0, kipp: 0, kippV: 0, t: (p.wer % 100) / 7, puff: 0 }; LEUTE.set(p.nr, v); } v.da = true; v.alter += dt; v.t += dt; return v; };
    for (let f = 0; f < S.n; f += 1) { const l = S.stock[f]; for (let i = 0; i < l.length; i += 1) { const p = l[i], v = hole(p, TUERX); v.wo = "stock"; v.f = f; v.reihe = i; hin(v, -0.87 - platzIn(l, i) * ABSTAND + jitter(p), 1.9); v.u = unmut(S, p); if (v.u > 0.86 && !gleich) { v.puff -= dt; if (v.puff < 0) { v.puff = 0.16; const s = Math.random() < 0.5 ? -1 : 1; teil(v.x + s * 0.09, f + 0.56, s * 0.4, 0.3, 0.5, 0.04, "#fff", { bremse: 2.5, rand: true }); } } } }
    for (let i = 0; i < S.kabine.length; i += 1) { const p = S.kabine[i], v = hole(p, -0.6); v.wo = "kabine"; v.u = 0; hin(v, 0.6 - platzIn(S.kabine, i) * SITZ, v.x < -0.6 ? 5 : 2.6); }
    for (const [nr, v] of LEUTE) {
      if (v.kipp || v.kippV) { v.kippV += -v.kipp * 90 * dt - v.kippV * 5 * dt; v.kipp += v.kippV * dt; if (Math.abs(v.kipp) + Math.abs(v.kippV) < 0.01) v.kipp = v.kippV = 0; }
      if (v.da || v.wo === "treppe") continue; if (v.wo !== "raus") { LEUTE.delete(nr); continue; }
      v.t += dt; v.raus += dt; v.froh = Math.max(0, v.froh - dt * 0.9); hin(v, v.ziel, v.x < 0.85 ? 3.2 : 1.7); if (v.geh < 0 || v.raus > 2.6) { v.weg += dt; if (v.weg > 0.35) LEUTE.delete(nr); }
    }
  }
  function maleLeute(v, x, y, o = {}) {
    const p = v.p, L = lookVon(p), e = { dir: v.dir, geh: v.geh, u: v.u || 0, t: v.t, froh: v.froh, kipp: v.kipp, zorn: v.zorn || 0, ...o }, a = Math.min(1, v.alter * 5) * (v.weg ? clamp(1 - v.weg / 0.35, 0, 1) : 1), ruht = e.u < WUT && !e.zorn && !(e.froh > 0.25); if (a < 1) g.globalAlpha = a;
    if (p.art === "velo") { mensch(L, p.nach, x - 0.1 * e.dir, y, { ...e, schiebt: true }); gepaeck("velo", 0.56, x + 0.05 * e.dir, y - 0.012, e.dir); }
    else if (p.art === "putz") { mensch(L, p.nach, x - 0.15 * e.dir, y, { ...e, schiebt: true }); gepaeck("putz", 0.38, x + 0.1 * e.dir, y - 0.01, e.dir); }
    else if (p.art === "klavier") { mensch(L, p.nach, x - 0.28 * e.dir, y, { ...e, schiebt: true }); klavier(x + 0.09 * e.dir, y - 0.01, p.nach, v.geh >= 0 ? Math.sin(v.geh) * 0.02 : 0); }
    else if (p.art === "paar") { const M = LOOKS[(L.nr + 7) % ERWACHSEN], nah = e.geh < 0 && ruht; mensch(L, p.nach, x - 0.105, y, { ...e, dir: nah ? 1 : e.dir, kipp: (e.kipp || 0) + (nah && e.u < 0.5 ? 0.05 : 0) }); mensch(M, p.nach, x + 0.105, y, { ...e, dir: nah ? -1 : e.dir, t: v.t + 1, geh: e.geh < 0 ? -1 : e.geh + 0.7 }); }
    else if (p.art === "pizza") { const hin = e.geh >= 0 && ruht; mensch(L, p.nach, x - 0.03 * e.dir, y, { ...e, schiebt: true }); gepaeckPizza(x + (hin ? 0.16 : 0.1) * e.dir, y + (ruht ? (hin ? 0.37 : 0.27) : 0), e.dir); if (ruht && Math.random() < 0.05) teil(x + 0.1 * e.dir, y + 0.5, 0.03, 0.14, 0.7, 0.025, "rgba(255,255,255,.7)", { bremse: 0.5 }); }
    else if (p.art === "chefin") mensch(L, p.nach, x, y, { ...e, handy: true });
    else mensch(L, p.nach, x, y, e);
    g.globalAlpha = 1;
  }
  const gepaeckPizza = (x, y, dir) => { const [bx, by] = zuBild(x, y); lege(ding("pizza", 0.25, figurenS), bx, by, view.s, dir); };

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  const TUER = Array.from({ length: K.STOECKE }, () => 0); // wie weit offen die Türen je Stock sind
  let fuhre = null, rad = 0, ubahn = -3;
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return;
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), d = view.dpr;
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0, wx = Math.sin(state.zeit * 71) * wackel, wy = Math.cos(state.zeit * 57) * wackel;
    // Am Schluss geht die Kamera zu dem, der die Treppe nimmt.
    const k = view.k > 0 && S.ende ? weich(view.k) : 0, z = 1 + 0.75 * k; let tx = wx, ty = wy; if (k) { const [px, py] = zuBild(view.x0 > -3.2 ? -2.08 : -1.8, S.ende.f + 0.45), zx = view.cssW * 0.5, zy = lerp(py, view.oben + (view.cssH - view.oben) * 0.5, 0.8); tx += lerp(px, zx, k) - px * z; ty += lerp(py, zy, k) - py * z; ty = Math.min(ty, 0); ty = Math.max(ty, view.cssH * (1 - z)); tx = Math.min(tx, 0.64 * view.s * z); }
    g.setTransform(d * z, 0, 0, d * z, tx * d, ty * d); if (k || wackel) { g.fillStyle = "#22304a"; g.fillRect(-60, -60, view.cssW + 120, view.cssH + 120); if (hinten) for (const x of [-view.cssW, view.cssW - 1]) g.drawImage(hinten.himmel, 0, 0, 2, hinten.himmel.height, x, 0, view.cssW + 1, view.cssH); g.fillStyle = "#7a5c48"; g.fillRect(-view.cssW, view.oy - 1, view.cssW * 3, view.cssH); g.fillStyle = "#3a3348"; g.fillRect(-view.cssW, view.oy + view.boden * 0.34, view.cssW * 3, view.cssH); }
    maleWelt(S, f, !k && !wackel); maleTeile(); maleZahlen();
  }
  // Wie weit das Dach angehoben ist und wo der neue Stock gerade hängt (t: Sekunden seit der Kran kommt)
  function bauen(S) {
    const t = S.kran && S.n < K.STOECKE && S.tick - S.kran <= K.KRAN ? (S.tick - S.kran) / kern.HZ : -1; if (t < 0) return { dach: 0, neu: null };
    return { dach: 1.2 * weich(t / 0.8) - 0.2 * weich((t - 2.8) / 0.4), neu: t > 0.5 ? { x: (view.x1 + 4.8) * (1 - weich((t - 0.5) / 2.1)), y: 0.07 * (1 - weich((t - 2.6) / 0.4)) } : null };
  }
  function maleWelt(S, f, ruhig) {
    const { cssH: H, s } = view, ziel = massstab(zielHoch(S)), y = lerp(S.py, S.y, f), B = bauen(S), t = state.zeit; neuGemalt = neuBeleuchtet = false; spriteRest = 5;
    // Geht die Kamera am Schluss nahe heran, braucht es alles grösser (so gross, wie die Bogen sind).
    const nah = view.k > 0 && S.ende ? Math.max(1, Math.min(1.75, 256 / (ziel * view.dpr))) : 1; figurenS = ziel * nah;
    // Was man vom Himmel und von der Stadt sieht: über dem Haus, links und rechts davon und der Boden.
    // Die Dachbar hat Scheiben: Auch hinter ihr muss der Abend stehen.
    const d = view.dpr, bw = canvas.width, bh = canvas.height, pz = (v) => Math.round(v * d), oben = clamp(pz(zuBild(0, Math.min(S.n, 7))[1]) + 2, 0, bh), links = clamp(pz(zuBild(HAUS.links + 0.06, 0)[0]), 0, bw), rechts = clamp(pz(zuBild(HAUS.rechts - 0.06, 0)[0]), 0, bw), unten = pz(view.oy - 2), deckt = links <= 0 && rechts >= bw;
    maleHimmel(S, deckt ? oben / d : H, ruhig ? [[0, 0, bw, oben], [0, oben, links, unten - oben], [rechts, oben, bw - rechts, unten - oben], [0, unten, bw, bh - unten]] : [[0, 0, bw, bh]]);
    if (!deckt) verkehr(t); maleKran(S, B);
    // Das Haus
    for (let i = 0; i < S.n; i += 1) legeStock(i, 0, i, ziel * nah, ruhig); if (B.neu) { legeStock(S.n, B.neu.x, S.n + B.neu.y, ziel * nah); seile(B.neu.x, S.n + B.neu.y + 0.9, [-2.2, 2.4]); } if (B.dach) seile(0, S.n + B.dach, [-4.3, -0.7, 0.7, 3.2]);
    // Maschinenraum: das Rad dreht mit dem Lift
    const [rx, ry] = zuBild(0, S.n + B.dach + 0.36); legeStock("dach", 0, S.n + B.dach, ziel * nah, ruhig); { const R = new Path2D(); for (let i = 0; i < 3; i += 1) { const w = S.y * 4.2 + i * Math.PI / 3; R.moveTo(rx - Math.cos(w) * s * 0.11, ry - Math.sin(w) * s * 0.11); R.lineTo(rx + Math.cos(w) * s * 0.11, ry + Math.sin(w) * s * 0.11); } doppelt(R, MESSING, s * 0.02); const K_ = new Path2D(); K_.arc(rx, ry, s * 0.125, 0, TAU); doppelt(K_, MESSING, s * 0.03); kreis(g, TUSCHE, rx, ry, s * 0.034); kreis(g, "#fbe3a0", rx, ry, s * 0.02); }
    bewohner(S, t); tuerenHinten(S); maleSchacht(S, y, f, B);
    // Wer wartet, und wer eben ausgestiegen ist
    const hinten = [], vorn = []; for (const v of LEUTE.values()) if (v.wo !== "kabine") (v.wo === "treppe" ? vorn : hinten).push(v);
    for (const v of hinten) if (v.wo === "raus") maleLeute(v, v.x, v.f); for (const v of hinten) if (v.wo === "stock" && v.reihe % 2) maleLeute(v, v.x, v.f); for (const v of hinten) if (v.wo === "stock" && !(v.reihe % 2)) maleLeute(v, v.x, v.f - 0.015);
    for (const v of vorn) { maleLeute(v, v.x, v.y); fluchen(v); } untergrund(t);
  }
  // Was er sagt, wenn er die Treppe nimmt, steht in der Sprechblase.
  function fluchen(v) { const t = state.schlussT - 0.12, b = 0.62; if (t < 0 || t > 1.75) return; const q = ding("fluch", b, figurenS), [x, y] = zuBild(v.x, v.y), s = view.s, k = weich(t / 0.16) * (1 + 0.06 * Math.sin(t * 24) * Math.max(0, 1 - t)); g.save(); g.globalAlpha = clamp((1.75 - t) * 5, 0, 1); g.translate(x + s * 0.13, y - s * 0.66); g.scale(k, k); lege(q, s * b * 0.42, 0, s); g.restore(); }
  function seile(x, y, an) { const p = new Path2D(); for (const a of an) { const [u, v] = zuBild(x + a, y); p.moveTo(u, v); p.lineTo(u + (zuBild(x, y)[0] - u) * 0.3, v - view.s * 1.2); } doppelt(p, "#8f8aa0", Math.max(1.2, view.s * 0.02)); }
  // Eine Linie mit Tusche aussen herum
  function doppelt(pfad, farbe, b, rand = Math.max(0.8, view.s * 0.014)) { g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = TUSCHE; g.lineWidth = b + 2 * rand; g.stroke(pfad); g.strokeStyle = farbe; g.lineWidth = b; g.stroke(pfad); }
  const tkasten = (f, x, y, w, h, r = 0, b = Math.max(0.8, view.s * 0.014)) => { kasten(g, TUSCHE, x - b, y - b, w + 2 * b, h + 2 * b, r ? r + b : 0); kasten(g, f, x, y, w, h, r); };
  // Der Kran steht hinter dem Haus, bis es fertig ist.
  let kranHoch = 1; function maleKran(S, B) {
    if (kranHoch < 0.02) return; g.save(); g.beginPath(); g.rect(-view.cssW, -view.cssH, view.cssW * 3, view.cssH + view.oy); g.clip(); const s = view.s, top = view.n + 1.72 - (1 - kranHoch) * (view.n + 3), [mx, my] = zuBild(4.35, 0), [, ty] = zuBild(0, top), lx = zuBild(-2.4, 0)[0], rx = zuBild(6.2, 0)[0], b = s * 0.13, gelb = "#ffb52e", dick = Math.max(1.4, s * 0.034), duenn = Math.max(1, s * 0.018), P = new Path2D(), V = new Path2D(), A = new Path2D();
    if (mx - b < view.cssW) { P.moveTo(mx - b, my); P.lineTo(mx - b, ty); P.moveTo(mx + b, my); P.lineTo(mx + b, ty); for (let y = ty, i = 0; y < my; y += b * 2, i += 1) { V.moveTo(mx + (i % 2 ? b : -b), y); V.lineTo(mx + (i % 2 ? -b : b), y + b * 2); } }
    for (let x = lx, i = 0; x < rx - b; x += b * 1.7, i += 1) { V.moveTo(x, ty); V.lineTo(x + b * 0.85, ty - b * 1.6); V.lineTo(x + b * 1.7, ty); } P.moveTo(lx, ty); P.lineTo(rx, ty); P.moveTo(lx + b, ty - b * 1.6); P.lineTo(rx, ty - b * 1.6); A.moveTo(mx, ty - b * 1.6); A.lineTo(mx, ty - s * 0.75); A.lineTo(lx + s, ty - b * 1.6); A.moveTo(mx, ty - s * 0.75); A.lineTo(rx, ty - b * 1.6); doppelt(A, "#8f8aa0", duenn); doppelt(V, gelb, duenn); doppelt(P, gelb, dick);
    if (rx < view.cssW + s * 2) tkasten("#8c91a8", rx - s * 0.6, ty, s * 0.5, s * 0.34); if (mx < view.cssW + s) { tkasten("#ffc928", mx - s * 0.32, ty + s * 0.05, s * 0.28, s * 0.3, 3); tkasten("#bfe8f6", mx - s * 0.28, ty + s * 0.1, s * 0.14, s * 0.13); }
    const kx = zuBild(B.neu ? B.neu.x : -0.4 + Math.sin(state.zeit * 0.25) * 0.9, 0)[0]; if (!B.neu && !B.dach) { const h = new Path2D(); h.moveTo(kx, ty); h.lineTo(kx, ty + s * 0.3); h.moveTo(kx + s * 0.035, ty + s * 0.3); h.arc(kx, ty + s * 0.345, s * 0.045, -1, 2.6); doppelt(h, "#c9c5d6", Math.max(1.2, s * 0.022)); } tkasten("#8c91a8", kx - s * 0.1, ty, s * 0.2, s * 0.07); g.restore();
  }
  // Autos und das Tram auf der Strasse hinter dem Haus
  function verkehr(t) {
    const s = massstab(K.STOECKE), B = view.cssW + s * 7; for (const [v, name, l, dx, tief] of [[30, "tram", 2.5, 0.62, 0.035], [-46, "auto1", 0.72, 0.33, 0.03], [38, "auto0", 0.66, 0, 0], [-34, "auto2", 0.76, 0.8, 0.02]]) {
      const u = ((dx * B + t * Math.abs(v)) % B + B) % B - s * 3.5, x = v > 0 ? u : view.cssW - u, r = Math.sign(v), y = view.oy - s * tief; if (x < -s * 1.6 || x > view.cssW + s * 1.6) continue;
      if (licht.nacht > 0.3 && name !== "tram") { g.fillStyle = `rgba(255,236,150,${0.5 * licht.nacht})`; g.beginPath(); g.moveTo(x + r * l * s * 0.47, y - s * 0.11); g.lineTo(x + r * (l / 2 + 0.75) * s, y - s * 0.02); g.lineTo(x + r * (l / 2 + 0.75) * s, y - s * 0.24); g.fill(); } lege(ding(name, l, s), x, y, s, r);
    }
  }
  // Unter dem Haus fährt ab und zu die U-Bahn
  function untergrund(t) {
    const h = view.boden * 0.6, w = h * DING.ubahn[2] / DING.ubahn[3], u = (t * 0.9) % 22 - 2, x = view.cssW + w * 0.5 - u * view.s * 2.8; if (x - w / 2 > view.cssW || x < -w * 3) return;
    for (let i = 0; i < 3; i += 1) lege(ding("ubahn", 1, w), x + i * w * 0.985, view.cssH - view.boden * 0.03, w);
  }
  // Wer hier arbeitet oder zu Besuch ist: Leben in den Zimmern
  const steht = (name, x, y, dir = 1, dreh = 0) => { const [bx, by] = zuBild(x, y); lege(ding(name, natur(name), figurenS), bx, by, view.s, dir, dreh); };
  // Hinter einer Theke, die h hoch ist: Zu sehen ist nur, was darüber hinausschaut.
  const hinter = (name, x, y, h) => { const q = ding(name, natur(name), figurenS), [bx, by] = zuBild(x, y), r = view.s / q.p, z = Math.max(1, Math.round(q.y - h * q.p)); g.drawImage(q.c, 0, 0, q.c.width, z, bx - q.x * r, by - q.y * r, q.c.width * r, z * r); };
  const folge = (l, t) => l[Math.floor(t) % l.length];
  const BEWOHNER = [
    (t, y) => hinter(Math.sin(t * 0.35) > 0 ? "a0" : "a1", 1.57, y, 0.352),
    (t, y) => { steht(folge(["a2", "a3"], t * 1.1), 1.86, y - 0.012); if (Math.random() < 0.1) teil(1.06 + Math.random() * 0.6, y + 0.52, 0, 0.16, 1, 0.04, "rgba(255,255,255,.4)", { bremse: 0.3 }); },
    (t, y) => steht(folge(["a6", "a7"], Math.sin(t * 0.8) > -0.5 ? t * 7 : 0), 1.84, y - 0.01),
    (t, y) => { const da = Math.sin(t * 0.6) > 0; steht(da ? "a5" : "a4", da ? 2.06 : 2.12, y - 0.012, da ? 1 : -1); },
    (t, y) => { steht(folge(["b0", "b1", "b1", "b2", "b2", "b1"], t * 0.55), 1.22, y); steht(folge(["b3", "b3", "b4", "b5", "b5", "b3"], t * 0.55), 1.9, y); },
    (t, y) => steht(Math.sin(t * 0.45) > -0.6 ? "a8" : "a9", 1.84, y - 0.01),
    (t, y) => steht(folge(["b6", "b7", "b6", "b8", "b6", "b7", "b9", "b9"], t * 1.7), 1.62 + Math.sin(t * 0.8) * 0.28, y, Math.cos(t * 0.8) > 0 ? 1 : -1),
    (t, y) => { hinter(Math.sin(t * 0.9) > 0.1 ? folge(["a10", "a11"], t * 9) : "a10", 1.3, y, 0.378); steht(Math.sin(t * 0.5) > -0.3 ? "b10" : "b11", 2.36, y - 0.012); },
  ];
  function bewohner(S, t) { for (let i = 0; i < S.n; i += 1) BEWOHNER[i](t + i * 3, i); }
  // Türen zum Gang: Sie gleiten nach oben weg
  function tuerenHinten(S) {
    const s = view.s; for (let i = 0; i < S.n; i += 1) { const o = TUER[i], [x0, y0] = zuBild(-HAUS.schacht - 0.045, i + 0.78), [x1] = zuBild(HAUS.schacht + 0.005, i), h = s * 0.78 * (1 - o); if (o > 0.05) { g.fillStyle = `rgba(255,232,160,${0.42 * o})`; const [lx, ly] = zuBild(-HAUS.schacht, i); g.beginPath(); g.moveTo(lx, ly - s * 0.72); g.lineTo(lx - s * 0.5, ly); g.lineTo(lx, ly); const [mx] = zuBild(HAUS.schacht, i); g.moveTo(mx, ly - s * 0.72); g.lineTo(mx + s * 0.5, ly); g.lineTo(mx, ly); g.fill(); } if (h > 1) for (const x of [x0, x1]) { tkasten(i === 3 ? "#bfe3da" : KLEID[i], x, y0, s * 0.04, h); kasten(g, "rgba(255,255,255,.35)", x + s * 0.006, y0, s * 0.01, h); } }
  }
  // Seile, Gegengewicht und die Kabine mit allen, die drin sind
  function maleSchacht(S, y, f, B) {
    const s = view.s, [x0, yb] = zuBild(-0.645, y), b = s * 1.29, h = s * 0.87, yt = yb - h, oben = zuBild(0, S.n + B.dach + 0.36)[1], gy = zuBild(0, S.n - 1 - y)[1], rand = Math.max(0.8, s * 0.014);
    const G = new Path2D(); G.moveTo(x0 + b * 0.88, zuBild(0, S.n)[1]); G.lineTo(x0 + b * 0.88, gy - s * 0.66); doppelt(G, "#9c98ae", Math.max(1, s * 0.016)); tkasten("#7d829a", x0 + b * 0.8, gy - s * 0.66, b * 0.16, s * 0.5, 2); for (let i = 1; i < 4; i += 1) kasten(g, TUSCHE, x0 + b * 0.8, gy - s * (0.66 - i * 0.125), b * 0.16, rand);
    const P = new Path2D(); for (const d of [-0.05, 0.05]) { const [cx] = zuBild(d, 0); P.moveTo(cx, oben + s * 0.13); P.lineTo(cx, yt - s * 0.03); } doppelt(P, "#c9c5d6", Math.max(1, s * 0.018));
    // Die Kabine: Holz, Messing, ein Spiegel, warmes Licht
    tkasten("#7d829a", x0 + b * 0.38, yt - s * 0.06, b * 0.24, s * 0.07); if (BILD.has("teile")) lege(ding("kabine", 1.29, figurenS), zuBild(0, 0)[0], yb, s); else kasten(g, "#d99a5b", x0, yt, b, h);
    // Sechs Haltegriffe: So viele haben Platz.
    for (let i = 0; i < K.PLAETZE; i += 1) { const voll = i < S.platz, hx = zuBild(0.6 - (i + 0.5) * SITZ, 0)[0], w = voll ? 0 : Math.sin(state.zeit * 2 + i) * 0.03 * s + (S.y - S.py) * s * 0.3, H = new Path2D(); H.moveTo(hx, yt + s * 0.075); H.lineTo(hx + w, yt + s * 0.13); H.moveTo(hx + w + s * 0.028, yt + s * 0.16); H.arc(hx + w, yt + s * 0.16, s * 0.028, 0, TAU); doppelt(H, "#ffd257", Math.max(1, s * 0.016), Math.max(0.7, s * 0.01)); }
    for (let i = S.kabine.length - 1; i >= 0; i -= 1) { const v = LEUTE.get(S.kabine[i].nr); if (v) maleLeute(v, v.x, y + 0.012, { ganz: true }); }
    tkasten("#e0a93c", x0 - s * 0.01, yb - s * 0.002, b + s * 0.02, s * 0.05); void f;
  }
  const zielHoch = (S) => (S.kran && S.n < K.STOECKE && S.tick - S.kran <= K.KRAN ? S.n + 1 : S.n);
  // Was sich nur im Bild bewegt: Kamera, Türen, Leute, Licht
  function bildTakt(S, dt, gleich) {
    const z = zielHoch(S); if (Math.abs(view.n - z) > 0.001 || gleich) { const vor = view.s; view.n = gleich ? z : Math.abs(z - view.n) < 0.004 ? z : view.n + (z - view.n) * (1 - Math.exp(-dt * 3.4)); const h0 = zuWelt(0, finger.y)[1]; planen(); if (finger.id !== null && vor !== view.s) finger.versatz += h0 - zuWelt(0, finger.y)[1]; }
    lichtBei(S.tick / kern.HZ); const auf = S.halt >= 0 && !S.aus ? clamp(S.tuer / K.TUER, 0, 1) : S.aus && S.halt >= 0 ? 1 : 0; for (let i = 0; i < K.STOECKE; i += 1) { const zi = i === S.halt ? auf : 0; TUER[i] = gleich ? zi : zi > TUER[i] ? zi : Math.max(zi, TUER[i] - dt * 9); }
    kranHoch = gleich ? (S.n < K.STOECKE ? 1 : 0) : clamp(kranHoch + (S.n < K.STOECKE ? dt : -dt * 0.8), 0, 1); leuteTakt(S, S.aus ? 0 : dt, gleich); if (S.aus && S.ende) endeTakt(S, dt);
    if (fuhre) { fuhre.t += dt; if (fuhre.t > 1.25) fuhre = null; }
  }

  // ---------------------------------------------------------------------------
  // Das Ende: Er nimmt die Treppe
  // ---------------------------------------------------------------------------
  // Er fährt aus der Haut, drängt sich an allen vorbei zum Treppenhaus und
  // stampft davon. Was er dabeihat, poltert mit.
  function endeTakt(S, dt) {
    const E = S.ende, v = LEUTE.get(E.p.nr); state.schlussT += dt; const t = state.schlussT; view.k = Math.min(1, view.k + dt / 0.7); if (!v) return;
    if (v.wo !== "treppe") { v.wo = "treppe"; v.y = E.f; v.zorn = 1; v.an = 0; v.geh = -1; v.u = 1; } v.t += dt; v.alter = 9; const schwer = E.p.art === "klavier" || E.p.art === "putz" || E.p.art === "velo";
    for (const w of LEUTE.values()) if (w !== v) { w.t += dt; if (w.kipp || w.kippV) { w.kippV += -w.kipp * 60 * dt - w.kippV * 3.4 * dt; w.kipp += w.kippV * dt; } }
    if (Math.random() < dt * 16) teil(v.x + zufallig(-0.1, 0.1), v.y + 0.6, zufallig(-0.5, 0.5), 0.5, 0.5, 0.05, "#fff", { bremse: 2, rand: true });
    const WEG_X = HAUS.gang - 0.02; if (t < 0.5) { v.dir = t < 0.34 ? 1 : -1; return; }
    if (v.x > WEG_X && !v.stufe) {
      const vor = v.x; v.x = Math.max(WEG_X, v.x - dt * 2.5); v.dir = -1; v.geh = Math.max(0, v.geh) + dt * 30;
      for (const w of LEUTE.values()) if (w !== v && w.wo === "stock" && w.f === E.f && w.x < vor + 0.05 && w.x >= v.x - 0.2 && !w.gestossen) { w.gestossen = true; w.kippV = -5 - Math.random() * 3; w.dir = -1; ton("stosszeit.rempler", { hoehe: zufallig(0.9, 1.15) }, 60); for (let i = 0; i < 5; i += 1) teil(w.x, E.f + 0.4, zufallig(-1, 0.4), zufallig(0.6, 1.5), 1, 0.05, "#fbf6ea", { fall: -2.4, bremse: 0.9, eckig: true, w: Math.random() * 6, wd: zufallig(-8, 8) }); }
      if (v.x <= WEG_X) { v.stufe = 0.001; ruck(0.55); ton("stosszeit.tuer"); funken(WEG_X, E.f + 0.3, 8, 0.8, "#efe8dc", { leben: 0.6, r: 0.055, rand: true }); } return;
    }
    // Auf der Treppe: Stufe um Stufe, hinauf oder hinunter
    const auf = E.p.nach > E.p.von ? 1 : -1, alt = Math.floor(v.stufe * 12); v.stufe = Math.min(1.9, v.stufe + dt * (schwer && auf < 0 ? 1.15 : 0.72)); const u = v.stufe % 1, G = HAUS.gang - 0.1, T = HAUS.treppe + 0.12, halb = u < 0.5 ? u * 2 : (u - 0.5) * 2; v.x = u < 0.5 ? lerp(G, T, halb) : lerp(T, G, halb); v.y = E.f + auf * (Math.floor(v.stufe) + (u < 0.5 ? halb * 0.5 : 0.5 + halb * 0.5)) + 0.02; v.dir = u < 0.5 ? -1 : 1; v.geh += dt * 26;
    if (Math.floor(v.stufe * 12) !== alt) { ton(schwer ? "stosszeit.poltern" : "stosszeit.stampfen", { hoehe: zufallig(0.85, 1.1) }, 70); if (schwer) { v.kippV = zufallig(-3, 3); ruck(0.3); } }
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Die Töne beim Aussteigen steigen: eine tiefe Leiter, je Kopf eine Stufe
  const LEITER = [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245];
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "ende") schluss(S, e);
      else if (e.art === "raus") {
        const v = LEUTE.get(e.p.nr); if (v) { v.wo = "raus"; v.f = e.f; v.x = Math.max(v.x, 0.45); v.ziel = 1.25 + ((e.p.wer >> 3) % 100) / 100 * 1.5; v.raus = 0; v.weg = 0; v.froh = e.reihe >= 3 ? 1 : 0; v.u = 0; }
        if (!state.stumm && !state.demo) { if (fuhre && fuhre.f === e.f && fuhre.nr < e.reihe && fuhre.t < 0.9) { fuhre.summe += e.gibt; fuhre.nr = e.reihe; fuhre.t = 0; } else fuhre = { f: e.f, summe: e.gibt, nr: e.reihe, t: 0 }; }
        ton("stosszeit.raus", { hoehe: LEITER[Math.min(6, e.reihe - 1)] }, 20); if (e.reihe >= 5) { funken(0.95, e.f + 0.5, 7, 0.9, heller(FARBE[e.f], 0.3), { leben: 0.7, r: 0.05, fall: -1.4, eckig: true }); } if (e.p.bonus) { funken(1, e.f + 0.5, 10, 1, MESSING, { leben: 0.8, r: 0.045, fall: -1.2, eckig: true }); ton("stosszeit.bonus"); }
      } else if (e.art === "rein") ton("stosszeit.rein", { hoehe: 0.92 + (e.p.wer % 5) * 0.04 }, 30);
      else if (e.art === "auf") ton("stosszeit.auf"); else if (e.art === "ab") { if (e.war > 6) ton("stosszeit.zu", {}, 120); }
      else if (e.art === "kran") ton("stosszeit.kran"); else if (e.art === "stock") { ton("stosszeit.stock"); ruck(0.5); for (let i = 0; i < 16; i += 1) teil(zufallig(Math.max(view.x0, HAUS.links), Math.min(view.x1, HAUS.rechts)), e.f + 0.02, zufallig(-0.5, 0.5), zufallig(0.05, 0.5), 0.9, 0.09, "#efe6d6", { bremse: 2, rand: true }); zittern(18); }
      else if (e.art === "kommt" && e.p.art !== "normal") ton({ velo: "stosszeit.velo", chefin: "stosszeit.chefin", kind: "stosszeit.kinder", putz: "stosszeit.putz", pizza: "stosszeit.pizza", klavier: "stosszeit.klavier", paar: "stosszeit.rein" }[e.p.art], {}, 1200);
    }
    S.ereignis.length = 0;
  }
  // Wem die Geduld ausgeht, der klopft auf den Knopf: Man hört ihn, bevor es zu spät ist.
  function klopfen(S) { let m = 0; for (let f = 0; f < S.n; f += 1) for (const p of S.stock[f]) m = Math.max(m, unmut(S, p)); const w = (m - WUT) / (1 - WUT); if (w >= 0) ton("stosszeit.klopfen", { hoehe: 0.9 + 0.35 * w, laut: 0.6 + 0.4 * w }, w > 0.5 ? 420 : 760); }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06 }, ENDE_SONST = 2.3;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    ton("stosszeit.ende");
    if (state.phase === "zuschauen") return;
    kids()?.vibrate?.([30, 40, 60]); clearStep(); stepTimer = window.setTimeout(finish, 1000 * endeDauer(e.grund));
  }
  function nachSchritt(S) { ereignisse(S); if (S === state.S && S.punkte !== state.punkte) { state.punkte = S.punkte; if (!state.stumm) shell.setCount(state.punkte); } }

  // ---------------------------------------------------------------------------
  // Finger, Maus und Tasten
  // ---------------------------------------------------------------------------
  // Der Lift ist auf der Höhe des Fingers, egal, wo er aufliegt. Lässt man los,
  // bleibt er beim nächsten Stock. Der erste Tipp beginnt nur das Spiel: Er
  // zieht den Lift erst, wenn er sich bewegt.
  const finger = { id: null, x: 0, y: 0, h: 0, versatz: 0, frei: true, x0: 0, y0: 0 };
  const MITTE = 0.45; // so hoch über dem Boden ist die Mitte der Kabine
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  const hoeheVon = (y) => zuWelt(0, y)[1] - MITTE;
  function fingerAn(id, x, y, start = false) { Object.assign(finger, { id, x, y, x0: x, y0: y, versatz: 0, frei: !start }); if (finger.frei) finger.h = hoeheVon(y); }
  function fingerZug(id, x, y) {
    if (finger.id !== id) return; if (!finger.frei) { if (Math.abs(y - finger.y0) < 10) return; finger.frei = true; }
    // Wächst das Haus, während der Finger aufliegt, bleibt der Lift, wo er ist, und findet beim Weiterziehen wieder unter den Finger.
    if (finger.versatz) finger.versatz *= clamp(1 - Math.abs(y - finger.y) / (view.s * 0.7), 0, 1); finger.x = x; finger.y = y; finger.h = hoeheVon(y) + finger.versatz;
  }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  const obenGrenze = () => (state.S ? state.S.n - 1 : K.START - 1);
  function stufe(d) { if (state.phase !== "spiel" || state.endet || finger.id !== null) return; finger.h = clamp(Math.round(clamp(finger.h, 0, obenGrenze())) + d, 0, obenGrenze()); }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) { losGehts(); fingerAn(event.pointerId, ...ortIm(event), true); } return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  // Am Computer auch das Mausrad: je Raste ein Stock
  let radWeg = 0, radZeit = 0; host.addEventListener("wheel", (event) => { if (state.phase !== "spiel") return; event.preventDefault(); const jetzt = performance.now(), d = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? 300 : 1); if (jetzt - radZeit > 220 || radWeg * d < 0) radWeg = 0; radZeit = jetzt; radWeg += d; while (Math.abs(radWeg) >= 50) { stufe(radWeg < 0 ? 1 : -1); radWeg -= Math.sign(radWeg) * 100; if (Math.abs(radWeg) < 50) break; } }, { passive: false });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    const d = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 }[event.code] || 0;
    if (state.phase === "spiel" && d) { event.preventDefault(); stufe(d); return; }
    if (event.repeat || (event.code !== "Space" && event.code !== "Enter" && !d)) return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); if (bereit) losGehts(); }
  });

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Hand, wie sie gerade ist, in ganzen Zahlen: Sie gilt für die nächsten
  // zwei Schritte und steht so in der Aufzeichnung.
  const hand = { a: 0, b: 0, c: 0 };
  function handLesen(H) { H.c = finger.id !== null ? 1 : 0; H.a = clamp(Math.round(finger.h * K.FEIN), 0, (K.STOECKE - 1) * K.FEIN); }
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
  const DEMO_SAATEN = [1, 38, 54], DEMO_S = 26, demoDa = (S) => S.tick * K.TAKT_MS > 52000 && S.n >= 7 && S.platz >= 4;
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
  function anfang(S = lauf()) { for (const p of TEILE) p.leben = 0; fuhre = null; view.k = 0; state.schlussT = 0; LEUTE.clear(); himmelT = stadtT = -9; if (S && view.cssW) { bildTakt(S, 0, true); if (S === state.S && state.phase !== "spiel") finger.h = S.y; } }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") { if (bereit) demoTakt(dt); }
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    // Nach dem Ende läuft die Uhr der Aufzeichnung weiter: So sieht man das
    // Unglück beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") { state.ms += dt * 1000; meldeHand(true); }
    const S = lauf(); if (S) bildTakt(S, dt); teileTakt(dt); if (!state.demo) { kulissenTakt(state.S); if (S && !S.aus && state.phase !== "bereit") klopfen(S); }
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
    if (!bereit) { erste.then(zuschauenStarten); return; } // zuerst die Bilder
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
    promptEl = shell.el("p", "cm-prompt stz-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    if (!bereit) { ladeEl = shell.el("div", "stz-laden"); ladeEl.append(shell.el("div", "stz-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  let ladeEl = null, ladeAnteil = 0, erste = Promise.resolve();
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  // Haus, Leute und Stadt sind da: Es kann losgehen. Das Licht der Nacht kommt nach.
  function geladen() {
    bereit = true; view.cssW = 0; messen(); ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false;
    ladeListe(["fenster", "stadt-nacht"], 2).then(() => { allesDa = true; vormalen(); });
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Zieh den Lift: Wer Rot trägt, will in den roten Stock. Steigen mehrere zusammen aus, zählt jeder mehr. Wartet jemand zu lange, ist es aus.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  // Der Grund heisst im Kern nach Art und Stock («normal-3»); bei gewöhnlichen Leuten sagt der Stock, wer es ist.
  const WER = [["Ein Besucher", "Eine Besucherin"], ["Ein Koch", "Eine Köchin"], ["Ein Buchhalter", "Eine Buchhalterin"], ["Ein Patient", "Eine Patientin"], ["Ein Yogaschüler", "Eine Yogaschülerin"], ["Ein Bücherwurm", "Eine Leseratte"], ["Ein Tänzer", "Eine Tänzerin"], ["Ein Bargast", "Ein Bargast"]];
  const WO = ["in der Halle", "in der Kantine", "im Büro", "beim Zahnarzt", "im Yogastudio", "in der Bibliothek", "im Tanzsaal", "in der Dachbar"];
  const BESONDERE = { velo: "Ein Velo", chefin: "Die Chefin", kind: "Die Schulklasse", paar: "Ein Liebespaar", putz: "Der Putzwagen", pizza: "Die Pizza", klavier: "Das Klavier" };
  function grundText(S) { const E = S.ende; if (!E) return ""; return E.p.art === "normal" ? `${WER[E.f][lookVon(E.p).frau ? 1 : 0]} nahm die Treppe` : `${BESONDERE[E.p.art]} nahm ${WO[E.f]} die Treppe`; }
  function rechnung(S) {
    const Z = S.zahl; if (!Z.leute) return null;
    return [{ was: "Ans Ziel gebracht", punkte: Z.leute }, Z.zusammen ? { was: "Zusammen ausgestiegen", punkte: Z.zusammen } : null, Z.bonus ? { was: "Chefinnen und Pizzas", punkte: Z.bonus } : null].filter(Boolean);
  }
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
      rechnung: rechnung(S),
      detail: [state.grund === "zeit" ? "" : grundText(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Stosszeit", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "liftRush", fassung: "h2", zufall, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) gegner = window.LernappGeist?.fuer?.({ spiel: "liftRush", host, art: "tempo", fassung: "h2", zufall, uhr: () => state.ms }) || null;
  startRun(); erste = ladeListe(["haus", "leute", "kleid", "teile", "stadt-tag"], 5, ladeStand).then(geladen);
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer in der ersten halben Minute kommt, woher und wohin – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), H = { a: 0, b: 0, c: 0 }, l = []; for (let i = 0; i < 1800 && !S.aus; i += 1) { kern.schritt(S, H); for (const e of S.ereignis) if (e.art === "kommt") l.push(`${e.p.von}>${e.p.nach}${e.p.art[0]}${e.p.wer % 24}`); S.ereignis.length = 0; } return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappStosszeit = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, grundText, LEUTE, FARBE, bogen: { BILD, DING, FIGUR, LOOKS, KLEID, SPRITE, STOCKBILD, figur, lookVon },
    bereit: () => Boolean(g && view.cssW > 0 && bereit && allesDa),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
