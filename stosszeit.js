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
 * Das Bild ist ganz von Hand gemalt: Himmel, Stadt (bei Tag und bei Nacht),
 * jeder Stock, Köpfe und Kleider werden je einmal gemalt und dann nur noch
 * aufgelegt. Jedes Ding hat seine eigene Funktion, damit später Bilder an ihre
 * Stelle treten können.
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
  let stadt = null, wolken = [], sterne = [];
  // Die Stadt hinter dem Haus, einmal bei Tag und einmal mit Licht in den Fenstern
  function stadtMalen() {
    const { cssW: W, cssH: H, dpr } = view, tag = leinwand(W * dpr, H * dpr), nacht = leinwand(W * dpr, H * dpr), q = tag.getContext("2d"), m = nacht.getContext("2d"), z = mwuerfel(7), boden = view.oy, e = massstab(K.STOECKE);
    q.scale(dpr, dpr); m.scale(dpr, dpr);
    // Was weiter vorn steht, deckt auch die erleuchteten Fenster dahinter zu.
    const weg = (mal) => { m.globalCompositeOperation = "destination-out"; mal(); m.globalCompositeOperation = "source-over"; };
    // Hügel, weit weg
    for (const [hoch, f] of [[0.46, "#9db7cf"], [0.34, "#86a6bd"]]) { q.fillStyle = f; q.beginPath(); q.moveTo(0, boden); for (let x = 0; x <= W; x += 8) q.lineTo(x, boden - H * hoch * (0.72 + 0.2 * Math.sin(x / (150 + hoch * 200) + hoch * 20) + 0.08 * Math.sin(x / 53 + hoch * 9))); q.lineTo(W, boden); q.fill(); }
    // Drei Reihen Häuser, nach vorn grösser und kräftiger
    const REIHEN = [[0.62, 0.34, "#8fa9c4", "#7e9ab8", 0.5], [0.5, 0.3, "#7a8fb2", "#6d80a6", 0.75], [0.36, 0.2, "", "", 1.15]], DACH = ["#b5533f", "#8c4a4a", "#6f5a72", "#a8663f"], PUTZ = ["#e9cfa6", "#d99f7e", "#c9d3c6", "#b9c8da", "#e6bfae", "#d8c58c"];
    REIHEN.forEach(([hoch, streut, f1, f2, k], r) => {
      for (let x = -20 - z() * 40; x < W + 20;) {
        const b = e * k * (1.3 + z() * 1.5), h = H * (hoch - streut * z()) * 0.92, y = boden - h, farbe = r < 2 ? (z() < 0.5 ? f1 : f2) : misch(PUTZ[Math.floor(z() * PUTZ.length)], "#8aa0c0", 0.16), spitz = r === 2 ? z() < 0.75 : z() < 0.25;
        kasten(q, farbe, x, y, b, h); q.fillStyle = "rgba(40,40,90,.13)"; q.fillRect(x + b * 0.72, y, b * 0.28, h); weg(() => kasten(m, "#000", x, y, b, h));
        if (spitz) { const d = r === 2 ? DACH[Math.floor(z() * DACH.length)] : f2, o = b * 0.07, first = y - b * (0.3 + z() * 0.2); for (const [c, f] of [[q, d], [m, "#000"]]) { const mal = () => vieleck(c, f, x - o, y + 1, x + b / 2, first, x + b + o, y + 1); if (c === m) weg(mal); else mal(); } if (r === 2) { kasten(q, dunkler(d, 0.3), x + b * 0.68, y - b * 0.3, b * 0.11, b * 0.24); vieleck(q, "rgba(30,20,60,.16)", x + b / 2, y - b * 0.3, x + b + o, y + 1, x + b * 0.5, y + 1); } }
        else { kasten(q, misch(farbe, "#3a3f66", 0.25), x - 1, y - e * 0.05, b + 2, e * 0.07); if (z() < 0.5) strich(q, misch(farbe, "#3a3f66", 0.4), 1.2, x + b * 0.3, y, x + b * 0.3, y - e * 0.5); if (r < 2 && z() < 0.35) { kasten(q, f2, x + b * 0.55, y - e * 0.28, b * 0.22, e * 0.2); } }
        const fw = e * 0.13 * (0.7 + k * 0.5), fh = fw * 1.35, dx = fw * 1.95, dy = fh * 1.85, n = Math.max(1, Math.floor((b - fw) / dx)), rand = (b - (n - 1) * dx - fw) / 2;
        for (let j = y + fh * 0.7; j < boden - fh; j += dy) for (let i = 0; i < n; i += 1) { const fx = x + rand + i * dx; kasten(q, r < 2 ? "rgba(50,70,110,.34)" : "rgba(52,66,104,.72)", fx, j, fw, fh); if (r === 2) { kasten(q, "rgba(255,255,255,.28)", fx, j, fw, fh * 0.16); if (z() < 0.3) kasten(q, "rgba(190,80,70,.8)", fx - fw * 0.1, j + fh, fw * 1.2, fh * 0.16); } if (z() < 0.46) kasten(m, ["#ffd98a", "#ffc46b", "#ffe8b5", "#ffb36b"][Math.floor(z() * 4)], fx, j, fw, fh); }
        x += b + (r === 2 ? (z() < 0.3 ? e * 0.7 * z() : 0) : z() * 6);
      }
    });
    // Die Strasse vor den Häusern: Bäume und Laternen
    for (let x = e * 0.4; x < W; x += e * (1.6 + z() * 1.3)) {
      if (z() < 0.62) { const h = e * (0.95 + z() * 0.5); strich(q, "#5d4636", e * 0.07, x, boden, x, boden - h * 0.6); for (const [dx, dy, r, f] of [[-0.16, 0.62, 0.3, "#3f7a4f"], [0.18, 0.68, 0.28, "#458656"], [0, 0.88, 0.32, "#5a9c62"], [-0.08, 0.95, 0.16, "#7cb877"]]) { kreis(q, f, x + dx * e, boden - h * dy, r * e); weg(() => kreis(m, "#000", x + dx * e, boden - h * dy, r * e)); } }
      else { strich(q, "#39405a", e * 0.035, x, boden, x, boden - e * 1.05, x + e * 0.16, boden - e * 1.1); kreis(q, "#f4ead0", x + e * 0.19, boden - e * 1.07, e * 0.055); const v = m.createRadialGradient(x + e * 0.19, boden - e * 1.05, 1, x + e * 0.19, boden - e * 1.05, e * 0.9); v.addColorStop(0, "rgba(255,226,150,.95)"); v.addColorStop(0.12, "rgba(255,206,120,.42)"); v.addColorStop(1, "rgba(255,190,90,0)"); m.fillStyle = v; m.fillRect(x - e, boden - e * 2, e * 2.4, e * 2); }
    }
    // Erdreich, Trottoir und der Tunnel der U-Bahn
    kasten(q, "#4b4f63", 0, boden, W, H - boden); kasten(q, "#8d90a0", 0, boden, W, Math.max(3, e * 0.07)); kasten(q, "#2a2d40", 0, boden + view.boden * 0.34, W, view.boden * 0.66); kasten(q, "#1d2031", 0, H - 3, W, 3); for (let x = 0; x < W; x += e * 0.8) kasten(q, "#3a3e55", x, boden + view.boden * 0.34, e * 0.06, view.boden);
    stadt = { tag, nacht, ab: Math.max(0, Math.floor((boden - H * 0.64 - e * 1.1) * dpr)) };
  }
  // Himmel und Stadt im Licht dieser Minute: je ein fertiges Bild, das nur neu
  // entsteht, wenn sich das Licht merklich ändert.
  let hinten = null, himmelAlt = "", himmelT = 0, stadtN = -1, stadtT = 0;
  function hintergrund() {
    const w = stadt.tag.width, h = stadt.tag.height, t = state.zeit, N = licht.nacht, neu = !hinten || hinten.himmel.width !== w || hinten.himmel.height !== h; if (neu) hinten = { himmel: leinwand(w, h), stadt: leinwand(w, h) };
    const key = licht.oben + licht.unten; if (neu || (key !== himmelAlt && Math.abs(t - himmelT) > 0.2)) { himmelAlt = key; himmelT = t; const q = hinten.himmel.getContext("2d"), dunkel = (f) => misch(f, "#0e1236", 0.5 * N); q.fillStyle = verlauf(q, 0, 0, 0, view.oy * view.dpr, dunkel(licht.oben), dunkel(misch(licht.oben, licht.unten, 0.42)), dunkel(licht.unten)); q.fillRect(0, 0, w, h); }
    else if (Math.abs(N - stadtN) > 0.02 && Math.abs(t - stadtT) > 0.5) stadtN = -1; // nie beides im selben Bild, ausser es eilt
    if (Math.abs(N - stadtN) > 0.12) stadtN = -1;
    if (neu || stadtN < 0) { stadtN = N; stadtT = t; const m = hinten.stadt.getContext("2d"), y = stadt.ab, H = h - y, legen = (c) => m.drawImage(c, 0, y, w, H, 0, y, w, H); m.clearRect(0, y, w, H); legen(stadt.tag); if (N > 0.02) { m.globalCompositeOperation = "source-atop"; m.globalAlpha = 0.5 * N; m.fillStyle = "#0e1236"; m.fillRect(0, y, w, H); m.globalCompositeOperation = "source-over"; m.globalAlpha = Math.min(1, N * 1.2); legen(stadt.nacht); m.globalAlpha = 1; } }
    return hinten;
  }
  // Nur die Teile auflegen, die nicht hinter dem Haus liegen, Bildpunkt auf Bildpunkt
  const auflegen = (c, teile, ab = 0) => { const d = view.dpr; for (const [x, y, w, h] of teile) { const o = Math.max(y, ab), u = y + h - o; if (w > 0 && u > 0) g.drawImage(c, x, o, w, u, x / d, o / d, w / d, u / d); } };
  function wolkenMalen() {
    const z = mwuerfel(3), e = clamp(view.cssW / 7, 50, 130); wolken = []; for (let i = 0; i < 4; i += 1) { const c = leinwand(e * 2.6 * view.dpr, e * view.dpr), q = c.getContext("2d"); q.scale(view.dpr * e, view.dpr * e); for (const [f, dy] of [["rgba(190,205,230,.75)", 0.05], ["rgba(255,255,255,.94)", 0]]) { const y = mwuerfel(40 + i); q.fillStyle = f; q.beginPath(); for (let k = 0; k < 7; k += 1) { const u = k / 6, r = 0.1 + 0.2 * Math.sin(Math.PI * u) * (0.6 + 0.6 * y()); q.moveTo(0.3 + u * 2 + r, 0.66 + dy - r * 0.6); q.arc(0.3 + u * 2, 0.66 + dy - r * 0.6, r, 0, TAU); } q.fill(); q.fillRect(0.3, 0.6 + dy, 2, 0.1); } wolken.push({ c, w: e * 2.6, h: e, x: z(), y: 0.04 + 0.34 * ((i * 0.37) % 1), v: 3 + z() * 4, k: 0.6 + z() * 0.5 }); }
    sterne = Array.from({ length: 60 }, () => [z(), z() * 0.75, 0.5 + z() * 0.9, z() * 6]);
  }
  // teile: die Rechtecke (in Bildpunkten), in denen man nach draussen sieht
  function maleHimmel(S, bisY, teile) {
    const { cssW: W, cssH: H } = view, B = hintergrund(); auflegen(B.himmel, teile); const N = licht.nacht;
    if (N > 0.35) { g.fillStyle = "#fff"; for (const [x, y, r, p] of sterne) { if (y * view.oy > bisY) continue; g.globalAlpha = clamp((N - 0.35) * 1.5, 0, 1) * (0.55 + 0.35 * Math.sin(state.zeit * 1.3 + p)); g.fillRect(x * W, y * view.oy, r * 1.5, r * 1.5); } g.globalAlpha = 1; }
    // Sonne und Mond ziehen ihre Bahn
    const t = licht.tag, bahn = (u) => [W * (0.1 + 0.8 * u), view.oy * 0.72 - Math.sin(Math.PI * clamp(u, 0, 1)) * view.oy * 0.52], r = clamp(Math.min(W, H) * 0.055, 15, 44);
    if (t < 0.74) { const [x, y] = bahn(0.12 + t / 0.74 * 0.94), tief = clamp(1 - Math.sin(Math.PI * clamp(0.12 + t / 0.74 * 0.94, 0, 1)) * 1.5, 0, 1); if (y - r * 3 < bisY) { const v = g.createRadialGradient(x, y, r * 0.4, x, y, r * 4); v.addColorStop(0, tief > 0.3 ? "rgba(255,210,130,.75)" : "rgba(255,246,210,.7)"); v.addColorStop(1, "rgba(255,220,150,0)"); g.fillStyle = v; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); kreis(g, misch("#fff7d8", "#ffb25e", tief), x, y, r); } }
    if (t > 0.7) { const [x, y] = bahn(0.1 + (t - 0.7) / 0.3 * 0.6); g.globalAlpha = clamp((t - 0.7) * 20, 0, 1) * clamp((1 - t) * 30, 0, 1); kreis(g, "rgba(200,215,255,.16)", x, y, r * 1.9); kreis(g, "#f4f0dc", x, y, r); kreis(g, "rgba(190,186,170,.55)", x - r * 0.3, y - r * 0.2, r * 0.24); kreis(g, "rgba(190,186,170,.45)", x + r * 0.28, y + r * 0.34, r * 0.16); kreis(g, "rgba(190,186,170,.4)", x + r * 0.3, y - r * 0.4, r * 0.11); g.globalAlpha = 1; }
    g.globalAlpha = 0.92 - 0.8 * N; for (const w of wolken) { const b = w.w * w.k, x = ((w.x * (W + b) + state.zeit * w.v) % (W + b)) - b, y = view.oben * 0.4 + w.y * view.oy; if (y < bisY) g.drawImage(w.c, x, y, b, w.h * w.k); } g.globalAlpha = 1;
    auflegen(B.stadt, teile, stadt.ab);
  }
  const vormalen = () => { stadtMalen(); wolkenMalen(); hinten = null; STOCKBILD.length = 0; figurenS = 0; };

  // ---------------------------------------------------------------------------
  // Das Haus: jeder Stock ein Bild, einmal gemalt
  // ---------------------------------------------------------------------------
  // Gemalt in Einheiten: y = 0 ist der Boden des Stocks, −0,9 die Decke, bis
  // +0,1 reicht die Platte darunter.
  const WAND = FARBE.map((f, i) => [heller(f, [0.1, 0.1, 0.12, 0, 0.16, 0.12, 0.08, 0.1][i]), dunkler(f, [0.1, 0.12, 0.14, 0.08, 0.06, 0.06, 0.12, 0][i])]);
  const HOLZ = "#9a6238", HOLZ2 = "#7a4a2a", MESSING = "#e2b65a";
  const schatten = (q, x, w, y = 0) => { q.fillStyle = "rgba(20,12,34,.2)"; q.beginPath(); q.ellipse(x + w / 2, y, w / 2, 0.025, 0, 0, TAU); q.fill(); };
  function topf(q, x, gr, f = "#c9653f", blatt = "#3f8a4f") {
    schatten(q, x - 0.09 * gr, 0.18 * gr); for (let i = 0; i < 7; i += 1) { const w = -1.25 + i * 0.42, l = (0.3 + 0.12 * ((i * 5) % 3) / 2) * gr; q.fillStyle = i % 2 ? blatt : dunkler(blatt, 0.18); q.beginPath(); const ex = x + Math.sin(w) * l, ey = -0.15 * gr - Math.cos(w) * l; q.moveTo(x, -0.14 * gr); q.quadraticCurveTo(x + Math.sin(w) * l * 0.3 - 0.05 * gr, -0.15 * gr - Math.cos(w) * l * 0.8, ex, ey); q.quadraticCurveTo(x + Math.sin(w) * l * 0.7 + 0.04 * gr, -0.13 * gr - Math.cos(w) * l * 0.4, x, -0.14 * gr); q.fill(); }
    vieleck(q, f, x - 0.08 * gr, -0.17 * gr, x + 0.08 * gr, -0.17 * gr, x + 0.06 * gr, 0, x - 0.06 * gr, 0); kasten(q, heller(f, 0.2), x - 0.09 * gr, -0.18 * gr, 0.18 * gr, 0.035 * gr);
  }
  const haengelampe = (q, x, h, f) => { strich(q, "rgba(20,14,30,.6)", 0.012, x, -0.9, x, -0.9 + h); vieleck(q, f, x - 0.04, -0.9 + h, x + 0.04, -0.9 + h, x + 0.1, -0.9 + h + 0.09, x - 0.1, -0.9 + h + 0.09); kreis(q, "#fff3c4", x, -0.9 + h + 0.092, 0.05, 0.022); };
  const bild = (q, x, y, w, h, f, innen) => { kasten(q, "rgba(20,12,34,.22)", x + 0.012, y + 0.018, w, h); kasten(q, f, x, y, w, h); kasten(q, "#fbf3df", x + 0.015, y + 0.015, w - 0.03, h - 0.03); innen(x + w / 2, y + h / 2); };
  const ZIMMER = [
    // Die Halle: Empfang, Schlüsselbrett, Kronleuchter, Drehtür
    (q) => {
      kasten(q, HOLZ2, 1.28, -0.66, 0.74, 0.24); for (let i = 0; i < 12; i += 1) { kasten(q, "#4f2e1a", 1.31 + (i % 6) * 0.118, -0.64 + Math.floor(i / 6) * 0.11, 0.1, 0.09); if (i % 5) kreis(q, MESSING, 1.36 + (i % 6) * 0.118, -0.6 + Math.floor(i / 6) * 0.11, 0.016); }
      schatten(q, 1.16, 1); kasten(q, verlauf(q, 0, -0.33, 0, 0, "#a8683a", "#7d4727"), 1.18, -0.33, 0.96, 0.33); for (let i = 0; i < 4; i += 1) kasten(q, "rgba(50,24,10,.28)", 1.24 + i * 0.22, -0.26, 0.17, 0.2, 0.01); kasten(q, "#f4e7cf", 1.14, -0.37, 1.04, 0.05, 0.015); kreis(q, MESSING, 1.95, -0.385, 0.035, 0.03); kasten(q, "#3c7d8f", 1.28, -0.43, 0.13, 0.06, 0.01);
      strich(q, MESSING, 0.014, 2.45, -0.9, 2.45, -0.76); for (let i = -2; i <= 2; i += 1) { strich(q, MESSING, 0.012, 2.45, -0.76, 2.45 + i * 0.07, -0.69 + Math.abs(i) * -0.012); kreis(q, "#fff4cf", 2.45 + i * 0.07, -0.72, 0.022, 0.03); }
      topf(q, 0.98, 1.05); kasten(q, "#8a5a2c", 2.72, -0.74, 0.56, 0.74, 0.02); kasten(q, "#a9d4e8", 2.75, -0.71, 0.5, 0.71); vieleck(q, "rgba(255,255,255,.35)", 2.78, 0, 2.95, -0.71, 3.03, -0.71, 2.86, 0); strich(q, "#8a5a2c", 0.03, 3, -0.71, 3, 0); strich(q, MESSING, 0.02, 2.95, -0.34, 2.95, -0.24);
    },
    // Die Kantine: Ausgabe mit dampfenden Töpfen, Tafel, gedeckter Tisch
    (q) => {
      kasten(q, "#2f4038", 1.14, -0.82, 0.72, 0.25, 0.012); for (let i = 0; i < 4; i += 1) strich(q, "rgba(240,244,230,.75)", 0.012, 1.19, -0.77 + i * 0.05, 1.19 + 0.34 + ((i * 7) % 3) * 0.06, -0.77 + i * 0.05); kreis(q, "#f4efe2", 1.74, -0.69, 0.06); kreis(q, "#d9b86e", 1.74, -0.69, 0.035);
      schatten(q, 0.94, 1.02); kasten(q, verlauf(q, 0, -0.34, 0, 0, "#dfe6ea", "#a9b5c0"), 0.98, -0.34, 0.98, 0.34); kasten(q, "#f7fafb", 0.95, -0.37, 1.04, 0.04, 0.01); for (let i = 0; i < 4; i += 1) kasten(q, "rgba(60,80,100,.2)", 1.02 + i * 0.24, -0.28, 0.2, 0.22, 0.01);
      for (const [x, w, f] of [[1.06, 0.2, "#8d9aa8"], [1.33, 0.16, "#c9782f"], [1.56, 0.24, "#8d9aa8"]]) { kasten(q, f, x, -0.48, w, 0.12, 0.015); kasten(q, heller(f, 0.4), x - 0.01, -0.495, w + 0.02, 0.025, 0.01); }
      haengelampe(q, 2.5, 0.2, "#f5efe0"); schatten(q, 2.2, 0.62); strich(q, "#5d4030", 0.04, 2.5, -0.28, 2.5, 0); kasten(q, "#fff", 2.2, -0.31, 0.6, 0.05, 0.01); vieleck(q, "#f6ead6", 2.2, -0.27, 2.8, -0.27, 2.74, -0.14, 2.66, -0.25, 2.5, -0.13, 2.36, -0.25, 2.27, -0.14); kreis(q, "#fdfdfb", 2.36, -0.325, 0.07, 0.016); kasten(q, "#7fb0c9", 2.56, -0.42, 0.045, 0.11, 0.01); kreis(q, "#ef9b34", 2.36, -0.345, 0.035, 0.022);
      for (const x of [2.1, 2.9]) { kasten(q, "#5d4030", x - 0.07, -0.19, 0.14, 0.03); strich(q, "#5d4030", 0.02, x - 0.05, -0.17, x - 0.06, 0); strich(q, "#5d4030", 0.02, x + 0.05, -0.17, x + 0.06, 0); }
    },
    // Das Büro: Schreibtische, Jalousie, Pinnwand, Drucker
    (q) => {
      kasten(q, "#dff0fa", 2.02, -0.78, 0.52, 0.42); for (let i = 0; i < 7; i += 1) kasten(q, "rgba(120,150,180,.55)", 2.02, -0.78 + i * 0.05, 0.52, 0.026); kasten(q, "#f5f8fb", 2, -0.8, 0.56, 0.03);
      kasten(q, "#c99a62", 1.02, -0.78, 0.36, 0.27); [["#fff", 0.03, 0.03], ["#ffe27a", 0.15, 0.05], ["#ff9d9d", 0.25, 0.03], ["#bfe6c4", 0.05, 0.15], ["#fff", 0.2, 0.16]].forEach(([f, x, y]) => kasten(q, f, 1.02 + x, -0.78 + y, 0.08, 0.08));
      const tisch = (x) => { schatten(q, x, 0.62); kasten(q, "#f2eee6", x, -0.32, 0.62, 0.035, 0.008); strich(q, "#8b97a6", 0.022, x + 0.05, -0.3, x + 0.05, 0); strich(q, "#8b97a6", 0.022, x + 0.57, -0.3, x + 0.57, 0); kasten(q, "#b9c3cf", x + 0.4, -0.285, 0.15, 0.2, 0.01); kasten(q, "#22283a", x + 0.2, -0.56, 0.27, 0.18, 0.012); kasten(q, "#9fe0f2", x + 0.215, -0.545, 0.24, 0.15); for (let i = 0; i < 3; i += 1) kasten(q, "rgba(20,70,110,.4)", x + 0.235, -0.525 + i * 0.04, 0.1 + ((i * 3) % 2) * 0.07, 0.016); strich(q, "#22283a", 0.03, x + 0.335, -0.38, x + 0.335, -0.33); kasten(q, "#fff", x + 0.07, -0.345, 0.09, 0.025); };
      tisch(1.06); tisch(2.58); schatten(q, 1.94, 0.34); kasten(q, "#dfe4ea", 1.95, -0.26, 0.32, 0.26, 0.015); kasten(q, "#aab4c0", 1.98, -0.19, 0.26, 0.05); kasten(q, "#eef2f5", 1.93, -0.3, 0.36, 0.05, 0.012); kasten(q, "#fff", 2.01, -0.35, 0.17, 0.06); topf(q, 2.42, 0.75, "#e9e4da");
    },
    // Der Zahnarzt: Plättli, der Stuhl, die Lampe, ein Zahn an der Wand
    (q) => {
      kasten(q, "#cfe7e4", 0.78, -0.42, 2.6, 0.42); q.strokeStyle = "rgba(255,255,255,.85)"; q.lineWidth = 0.008; q.beginPath(); for (let x = 0.78; x < 3.4; x += 0.1) { q.moveTo(x, -0.42); q.lineTo(x, 0); } for (let y = -0.42; y < 0; y += 0.1) { q.moveTo(0.78, y); q.lineTo(3.4, y); } q.stroke();
      bild(q, 0.96, -0.82, 0.28, 0.32, "#8bb8b5", (x, y) => { q.fillStyle = "#fff"; q.strokeStyle = "#9fc5c2"; q.lineWidth = 0.01; q.beginPath(); q.moveTo(x - 0.07, y - 0.07); q.quadraticCurveTo(x, y - 0.045, x + 0.07, y - 0.07); q.quadraticCurveTo(x + 0.1, y + 0.01, x + 0.045, y + 0.1); q.quadraticCurveTo(x + 0.02, y + 0.02, x, y + 0.02); q.quadraticCurveTo(x - 0.02, y + 0.02, x - 0.045, y + 0.1); q.quadraticCurveTo(x - 0.1, y + 0.01, x - 0.07, y - 0.07); q.fill(); q.stroke(); });
      schatten(q, 1.3, 0.6); kasten(q, "#8fa6ad", 1.52, -0.14, 0.12, 0.14); q.lineCap = "round"; strich(q, "#3aa7a0", 0.1, 1.28, -0.47, 1.45, -0.22, 1.72, -0.2, 1.9, -0.1); strich(q, "#54c2ba", 0.05, 1.28, -0.49, 1.45, -0.245, 1.72, -0.225, 1.88, -0.13); q.lineCap = "butt"; strich(q, "#8fa6ad", 0.022, 1.98, 0, 1.98, -0.62, 1.66, -0.72, 1.56, -0.62); kreis(q, "#e9f2f2", 1.54, -0.6, 0.08, 0.05); kreis(q, "#fff6cf", 1.52, -0.585, 0.055, 0.03);
      schatten(q, 2.2, 0.6); kasten(q, "#fbfdfd", 2.2, -0.36, 0.6, 0.36, 0.012); for (let i = 0; i < 3; i += 1) { kasten(q, "rgba(120,160,160,.3)", 2.24, -0.32 + i * 0.105, 0.52, 0.008); kreis(q, "#9cb4b6", 2.5, -0.27 + i * 0.105, 0.014); } kasten(q, "#b9cdd0", 2.18, -0.38, 0.64, 0.03); kasten(q, "#7fc4e8", 2.27, -0.47, 0.06, 0.09, 0.01); kasten(q, "#f2a7a0", 2.37, -0.45, 0.05, 0.07, 0.01); for (let i = 0; i < 4; i += 1) strich(q, "#8fa6ad", 0.01, 2.55 + i * 0.05, -0.38, 2.57 + i * 0.05, -0.47); topf(q, 3.08, 0.95, "#e2e8e4");
    },
    // Das Yogastudio: Matten, Papierlampe, Gong, ein rundes Fenster
    (q) => {
      kreis(q, "#3e1767", 2.02, -0.52, 0.27); kreis(q, "#f7c9a0", 2.02, -0.52, 0.245); kreis(q, "#fbe7c8", 2.08, -0.56, 0.1); q.save(); q.beginPath(); q.arc(2.02, -0.52, 0.245, 0, TAU); q.clip(); vieleck(q, "#a86aa8", 1.7, -0.25, 1.92, -0.5, 2.08, -0.36, 2.2, -0.46, 2.35, -0.25); q.restore();
      for (const [x, f] of [[0.92, "#ff9e6b"], [1.6, "#7fd1c0"], [2.34, "#ffd166"]]) { kasten(q, f, x, -0.022, 0.56, 0.022, 0.01); kreis(q, dunkler(f, 0.15), x + 0.56, -0.02, 0.02); }
      kreis(q, "rgba(255,240,205,.25)", 1.2, -0.72, 0.16); kreis(q, "#fff1d2", 1.2, -0.72, 0.095, 0.085); q.strokeStyle = "rgba(160,110,70,.4)"; q.lineWidth = 0.007; for (let i = 1; i < 4; i += 1) { q.beginPath(); q.ellipse(1.2, -0.72, 0.095 * i / 3.2, 0.085, 0, 0, TAU); q.stroke(); } strich(q, "#2c0f4a", 0.01, 1.2, -0.9, 1.2, -0.8);
      strich(q, HOLZ2, 0.03, 2.78, 0, 2.78, -0.62, 3.2, -0.62, 3.2, 0); kreis(q, "#a8772e", 2.99, -0.38, 0.16); kreis(q, MESSING, 2.985, -0.385, 0.14); kreis(q, "#f3d68c", 2.97, -0.4, 0.05); topf(q, 0.9, 0.9, "#f2e6d8", "#6fae5c");
    },
    // Die Bibliothek: Wände voller Bücher, Leiter, grüne Lampe
    (q) => {
      const z = mwuerfel(55), B = ["#b5442f", "#d99a3a", "#e9dcc0", "#3d6f9e", "#6d3b5f", "#2f8f7f", "#c9743f", "#8a2f3a"]; kasten(q, "#5a3a22", 0.84, -0.88, 2.5, 0.88);
      for (let r = 0; r < 4; r += 1) { kasten(q, "#3a2414", 0.88, -0.85 + r * 0.215, 2.42, 0.185); for (let x = 0.9; x < 3.26;) { const b = 0.025 + z() * 0.035, h = 0.11 + z() * 0.06; if (z() < 0.08) { x += 0.07; continue; } const f = B[Math.floor(z() * B.length)], y = -0.85 + r * 0.215 + 0.185 - h; kasten(q, f, x, y, b, h); kasten(q, "rgba(255,240,200,.4)", x, y + h * 0.2, b, 0.01); x += b + 0.004; } }
      for (const x of [1.66, 2.5]) kasten(q, "#6d482b", x, -0.88, 0.04, 0.88); strich(q, "#c79a5d", 0.022, 2.1, 0, 2.28, -0.84); strich(q, "#c79a5d", 0.022, 2.24, 0, 2.42, -0.84); for (let i = 1; i < 7; i += 1) strich(q, "#c79a5d", 0.016, 2.1 + i * 0.0257, -i * 0.12, 2.24 + i * 0.0257, -i * 0.12);
      schatten(q, 1, 0.62); kasten(q, HOLZ, 1, -0.31, 0.62, 0.04, 0.01); strich(q, HOLZ2, 0.035, 1.06, -0.27, 1.06, 0); strich(q, HOLZ2, 0.035, 1.56, -0.27, 1.56, 0); strich(q, MESSING, 0.014, 1.2, -0.31, 1.2, -0.42); rund(q, 1.11, -0.48, 0.18, 0.07, 0.03); q.fillStyle = "#2fa36b"; q.fill(); kasten(q, "#fff3bf", 1.13, -0.415, 0.14, 0.014); vieleck(q, "#fbf3df", 1.33, -0.33, 1.42, -0.345, 1.51, -0.33, 1.42, -0.315);
      schatten(q, 2.72, 0.3); strich(q, HOLZ2, 0.022, 2.78, 0, 2.87, -0.2, 2.96, 0); kreis(q, "#4b8fb5", 2.87, -0.32, 0.12); kreis(q, "#7fae6a", 2.83, -0.35, 0.05, 0.04); kreis(q, "#7fae6a", 2.91, -0.28, 0.035, 0.045);
    },
    // Der Tanzsaal: Spiegel mit Stange, Vorhänge, Grammofon, Parkett
    (q) => {
      for (const x of [0.98, 1.62, 2.26]) { kasten(q, "#f7dfe8", x, -0.76, 0.56, 0.62, 0.015); kasten(q, verlauf(q, x, -0.74, x + 0.5, -0.2, "#eef6fb", "#bcd3e6"), x + 0.02, -0.74, 0.52, 0.58); vieleck(q, "rgba(255,255,255,.55)", x + 0.08, -0.16, x + 0.3, -0.74, x + 0.4, -0.74, x + 0.18, -0.16); } strich(q, HOLZ, 0.026, 0.9, -0.34, 2.9, -0.34);
      for (const x of [0.78, 3.06]) { kasten(q, "#b8325f", x, -0.88, 0.3, 0.88); for (let i = 0; i < 4; i += 1) kasten(q, i % 2 ? "rgba(255,255,255,.14)" : "rgba(60,0,30,.22)", x + i * 0.075, -0.88, 0.04, 0.88); } kasten(q, "#8f1f47", 0.78, -0.9, 2.6, 0.08); for (let i = 0; i < 13; i += 1) kreis(q, "#8f1f47", 0.88 + i * 0.2, -0.82, 0.1, 0.035);
      schatten(q, 2.52, 0.4); kasten(q, HOLZ2, 2.56, -0.26, 0.32, 0.26, 0.01); kasten(q, HOLZ, 2.53, -0.29, 0.38, 0.04, 0.008); kreis(q, "#1c1c28", 2.72, -0.3, 0.12, 0.018); q.fillStyle = MESSING; q.beginPath(); q.moveTo(2.8, -0.32); q.quadraticCurveTo(2.86, -0.46, 2.74, -0.5); q.lineTo(2.62, -0.62); q.quadraticCurveTo(2.9, -0.68, 2.98, -0.42); q.quadraticCurveTo(2.94, -0.36, 2.8, -0.32); q.fill(); kreis(q, "#a8772e", 2.7, -0.555, 0.045, 0.1);
      for (let i = 0; i < 18; i += 1) kasten(q, i % 2 ? "rgba(120,60,30,.35)" : "rgba(255,220,170,.2)", 0.78 + i * 0.147, -0.03, 0.147, 0.03);
    },
    // Die Dachbar: Glas bis zur Decke (dahinter der echte Himmel), Theke, Flaschen, Lichterkette
    (q) => {
      q.clearRect(0.86, -0.84, 2.46, 0.74); kasten(q, "rgba(120,160,220,.12)", 0.86, -0.84, 2.46, 0.74); for (const x of [1.46, 2.08, 2.7]) kasten(q, "#2b3050", x, -0.84, 0.03, 0.74); vieleck(q, "rgba(255,255,255,.1)", 2.14, -0.1, 2.34, -0.84, 2.46, -0.84, 2.26, -0.1);
      kasten(q, "#3a2a48", 1.02, -0.66, 0.72, 0.02); kasten(q, "#3a2a48", 1.02, -0.5, 0.72, 0.02); const B = ["#58c08a", "#e8a33d", "#d9536b", "#8ed0ee", "#c9a7ff", "#f3e2a8"]; for (let i = 0; i < 14; i += 1) { const x = 1.05 + (i % 7) * 0.1, y = i < 7 ? -0.66 : -0.5, h = 0.085 + ((i * 7) % 4) * 0.012; kasten(q, B[(i * 5) % 6], x, y - h, 0.045, h, 0.01); kasten(q, B[(i * 5) % 6], x + 0.015, y - h - 0.03, 0.015, 0.035); }
      schatten(q, 0.96, 0.96); kasten(q, verlauf(q, 0, -0.34, 0, 0, "#a34a6b", "#5c2547"), 0.98, -0.34, 0.9, 0.34); for (let i = 0; i < 7; i += 1) strich(q, "rgba(255,200,160,.28)", 0.008, 1.04 + i * 0.13, -0.3, 1.04 + i * 0.13, -0.02); kasten(q, MESSING, 0.94, -0.375, 0.98, 0.04, 0.012); vieleck(q, "rgba(255,255,255,.75)", 1.62, -0.47, 1.72, -0.47, 1.67, -0.41); strich(q, "#fff", 0.008, 1.67, -0.41, 1.67, -0.38);
      for (const x of [2.1, 2.38]) { schatten(q, x - 0.08, 0.16); kreis(q, "#d9536b", x, -0.22, 0.08, 0.022); strich(q, MESSING, 0.018, x, -0.2, x, 0); } topf(q, 2.98, 1.45, "#3b4468", "#4f9c6b");
      q.strokeStyle = "rgba(255,240,210,.45)"; q.lineWidth = 0.008; for (let k = 0; k < 4; k += 1) { q.beginPath(); q.moveTo(0.86 + k * 0.62, -0.86); q.quadraticCurveTo(1.17 + k * 0.62, -0.7, 1.48 + k * 0.62, -0.86); q.stroke(); } for (let i = 0; i < 16; i += 1) { const u = (i % 4 + 0.5) / 4, x = 0.86 + Math.floor(i / 4) * 0.62 + u * 0.62; kreis(q, "#ffe3a0", x, -0.86 + 0.08 * 4 * u * (1 - u) + 0.015, 0.02); }
    },
  ];
  // Ein ganzer Stock: Fassade, Treppenhaus, Gang, Schacht, Zimmer
  const GANGBILD = [
    (q, x, y) => { for (let i = 0; i < 3; i += 1) kreis(q, ["#d9a441", "#c98a2a", "#efcf7a"][i], x - 0.05 + i * 0.05, y + 0.02 - (i % 2) * 0.05, 0.05); }, (q, x, y) => { kreis(q, "#e8552f", x, y, 0.07); kreis(q, "#f7a07f", x - 0.02, y - 0.02, 0.025); strich(q, "#3f8a4f", 0.016, x, y - 0.07, x + 0.03, y - 0.1); },
    (q, x, y) => { strich(q, "#2d6fcb", 0.018, x - 0.09, y + 0.05, x - 0.03, y, x + 0.02, y + 0.03, x + 0.09, y - 0.06); }, (q, x, y) => { q.strokeStyle = "#e0697a"; q.lineWidth = 0.025; q.beginPath(); q.arc(x, y - 0.03, 0.07, 0.3, Math.PI - 0.3); q.stroke(); },
    (q, x, y) => { kreis(q, "#f5b44a", x, y - 0.02, 0.055); strich(q, "#7a3fa0", 0.018, x - 0.09, y + 0.06, x + 0.09, y + 0.06); }, (q, x, y) => { vieleck(q, "#0b6446", x - 0.09, y + 0.05, x - 0.03, y - 0.06, x + 0.03, y + 0.05); vieleck(q, "#2f8f63", x - 0.02, y + 0.05, x + 0.04, y - 0.04, x + 0.09, y + 0.05); },
    (q, x, y) => { kreis(q, "#e05a94", x, y - 0.05, 0.025); vieleck(q, "#e05a94", x, y - 0.03, x + 0.06, y + 0.06, x - 0.06, y + 0.06); }, (q, x, y) => { vieleck(q, "#d9a441", x - 0.06, y - 0.06, x + 0.06, y - 0.06, x, y + 0.02); strich(q, "#d9a441", 0.014, x, y, x, y + 0.07, x - 0.03, y + 0.07, x + 0.03, y + 0.07); },
  ];
  function stockMalen(q, i) {
    const H = HAUS, f = FARBE[i], [w1, w2] = WAND[i], dunkelT = i === 7 || i === 4 || i === 5, putz = "#ecd9b8";
    // Rohbau, dann die Fassade links
    kasten(q, "#7d8299", H.treppe, -0.9, H.gang - H.treppe + 0.02, 1.01);
    kasten(q, verlauf(q, H.links, 0, H.treppe, 0, "#f3e3c6", putz, "#d9c19b"), H.links, -0.9, H.treppe - H.links, 1); kasten(q, f, H.links, -0.02, H.treppe - H.links, 0.07); kasten(q, "rgba(60,30,40,.18)", H.links, 0.05, H.treppe - H.links, 0.02); for (let y = -0.82; y < 0; y += 0.09) kasten(q, "rgba(120,80,40,.06)", H.links, y, H.treppe - H.links, 0.012);
    for (const x of [-4.22, -3.56]) { kasten(q, "#fff8ea", x - 0.05, -0.74, 0.44, 0.56); kasten(q, "#5f7ba4", x, -0.7, 0.34, 0.48); vieleck(q, "rgba(255,255,255,.28)", x, -0.3, x + 0.2, -0.7, x + 0.3, -0.7, x, -0.12 - 0.1); kasten(q, heller(f, 0.1), x, -0.7, 0.07, 0.48); kasten(q, heller(f, 0.1), x + 0.27, -0.7, 0.07, 0.48); strich(q, "#fff8ea", 0.02, x + 0.17, -0.7, x + 0.17, -0.22); strich(q, "#fff8ea", 0.02, x, -0.48, x + 0.34, -0.48); kasten(q, "#d9c19b", x - 0.07, -0.19, 0.48, 0.035); if ((i + (x < -4 ? 0 : 1)) % 2) { kasten(q, "#a8563a", x - 0.03, -0.25, 0.4, 0.07, 0.01); for (let k = 0; k < 6; k += 1) kreis(q, k % 2 ? "#e0607a" : "#4f9a58", x + 0.02 + k * 0.06, -0.27 - (k % 3) * 0.012, 0.032); } }
    // Treppenhaus
    kasten(q, verlauf(q, H.treppe, 0, H.gang, 0, "#8d93a8", "#a9aec0"), H.treppe, -0.9, H.gang - H.treppe, 0.9); kasten(q, "#b9e0ee", H.treppe + 0.2, -0.8, 0.12, 0.2);
    const stufen = (x0, y0, x1, y1, n, c) => { q.fillStyle = c; q.beginPath(); q.moveTo(x0, y0); for (let k = 1; k <= n; k += 1) { const u = k / n, v = (k - 1) / n; q.lineTo(lerp(x0, x1, v), lerp(y0, y1, u)); q.lineTo(lerp(x0, x1, u), lerp(y0, y1, u)); } q.lineTo(x1, y1 + 0.08); q.lineTo(x0, y0 + 0.06); q.closePath(); q.fill(); };
    stufen(H.treppe + 0.09, -0.5, H.gang - 0.08, -1, 6, "#6c7289"); stufen(H.gang - 0.07, 0, H.treppe + 0.09, -0.5, 6, "#dcdfe8"); kasten(q, "#c5c9d6", H.treppe, -0.5, 0.1, 0.05); strich(q, "#4b5068", 0.014, H.gang - 0.07, -0.2, H.treppe + 0.1, -0.69);
    // Gang: Wand mit Muster, Sockel, Lampe, Zimmertür, Bild
    const x0 = H.gang, b = -H.schacht - H.gang, hell = i === 3 ? "rgba(120,165,160,.2)" : i === 0 ? "rgba(190,120,0,.2)" : dunkelT ? "rgba(255,255,255,.13)" : "rgba(255,255,255,.2)";
    kasten(q, verlauf(q, 0, -0.9, 0, 0, w1, w2), x0, -0.9, b, 0.9); q.save(); q.beginPath(); q.rect(x0, -0.9, b, 0.62); q.clip(); muster(q, MUSTER[i], x0, -0.9, b, 0.62, 0.15, hell); q.restore();
    const sockel = i === 3 ? "#c9dbd6" : dunkelT ? heller(f, 0.2) : dunkler(f, 0.24); kasten(q, sockel, x0, -0.28, b, 0.28); kasten(q, i === 3 ? "#eef5f2" : heller(sockel, 0.35), x0, -0.3, b, 0.028); for (let x = x0 + 0.06; x < -0.9; x += 0.24) { q.strokeStyle = "rgba(0,0,0,.13)"; q.lineWidth = 0.012; rund(q, x, -0.235, 0.18, 0.17, 0.01); q.stroke(); }
    kasten(q, heller(f, 0.45), -2.3, -0.68, 0.36, 0.68, 0.01); kasten(q, i === 3 ? "#7fb3ac" : dunkler(f, dunkelT ? 0.35 : 0.42), -2.27, -0.65, 0.3, 0.65); kasten(q, "rgba(255,255,255,.1)", -2.23, -0.6, 0.22, 0.24); kasten(q, "rgba(0,0,0,.14)", -2.23, -0.31, 0.22, 0.24); kreis(q, MESSING, -2.01, -0.32, 0.018);
    bild(q, -1.74, -0.74, 0.27, 0.24, MESSING, (x, y) => GANGBILD[i](q, x, y)); kasten(q, MESSING, -1.16, -0.72, 0.05, 0.05); vieleck(q, "#fff1c4", -1.2, -0.68, -1.07, -0.68, -1.1, -0.79, -1.17, -0.79);
    // Zimmer
    const z0 = H.schacht, zb = H.rechts - H.schacht; kasten(q, verlauf(q, 0, -0.9, 0, 0, heller(w1, 0.08), w2), z0, -0.9, zb, 0.9); q.save(); q.beginPath(); q.rect(z0, -0.9, zb, 0.9); q.clip(); muster(q, MUSTER[i], z0, -0.9, zb, 0.9, 0.2, hell); kasten(q, i === 3 ? "#a9c6c0" : dunkler(f, dunkelT ? 0.1 : 0.34), z0, -0.05, zb, 0.05); q.lineCap = "butt"; ZIMMER[i](q); q.restore();
    // Decke wirft Schatten, Licht fällt von links oben
    kasten(q, verlauf(q, 0, -0.9, 0, -0.72, "rgba(20,10,40,.3)", "rgba(20,10,40,0)"), x0, -0.9, b, 0.18); kasten(q, verlauf(q, 0, -0.9, 0, -0.72, "rgba(20,10,40,.26)", "rgba(20,10,40,0)"), z0, -0.9, zb, 0.18); kasten(q, verlauf(q, H.rechts - 0.5, 0, H.rechts, 0, "rgba(20,10,40,0)", "rgba(20,10,40,.28)"), H.rechts - 0.5, -0.9, 0.5, 0.9);
    // Schacht
    kasten(q, verlauf(q, -H.schacht, 0, H.schacht, 0, "#15131f", "#2b2839", "#15131f"), -H.schacht, -0.9, 2 * H.schacht, 1); for (const x of [-0.69, 0.66]) kasten(q, "#4a475c", x, -0.9, 0.03, 1); for (let y = -0.8; y < 0.1; y += 0.22) kasten(q, "rgba(120,116,150,.16)", -0.66, y, 1.32, 0.012);
    // Platte, Aussenmauer
    const platte = (a, c) => { kasten(q, verlauf(q, 0, 0, 0, 0.1, "#efe4d3", "#a5968a"), a, 0, c - a, 0.1); kasten(q, f, a, 0, c - a, 0.026); kasten(q, "rgba(30,16,40,.28)", a, 0.088, c - a, 0.012); }; platte(H.gang, -H.schacht); platte(H.schacht, H.rechts + 0.1); kasten(q, "#8d93a8", H.treppe, 0, H.gang - H.treppe - 0.08, 0.05);
    kasten(q, verlauf(q, H.rechts, 0, H.rechts + 0.1, 0, "#f3e3c6", "#c2a67f"), H.rechts, -0.9, 0.1, 1); kasten(q, "#e6d4b4", H.treppe - 0.05, -0.9, 0.06, 1); kasten(q, "#d8cbb4", H.gang - 0.03, -0.9, 0.05, 0.14); kasten(q, "rgba(30,16,40,.25)", H.gang - 0.02, -0.76, 0.03, 0.76);
    // Kanten des Schachts
    kasten(q, "#cfc6bb", -H.schacht - 0.05, -0.9, 0.05, 0.14); kasten(q, "#cfc6bb", H.schacht, -0.9, 0.05, 0.14); kasten(q, "#dcd3c6", -H.schacht - 0.05, -0.36, 0.03, 0.08, 0.008);
  }
  // Das Dach: Brüstung, Maschinenraum mit dem Rad, Wassertank, Antenne
  function dachMalen(q) {
    const a = HAUS.links - 0.06, b = HAUS.rechts + 0.16; kasten(q, verlauf(q, 0, 0, 0, 0.1, "#d7c9b2", "#a08d78"), a, 0, b - a, 0.1); kasten(q, "#f3e6cd", a - 0.03, -0.17, 0.12, 0.17); kasten(q, "#f3e6cd", b - 0.09, -0.17, 0.12, 0.17); kasten(q, "#e6d4b4", a, -0.1, b - a, 0.1); kasten(q, "#fbf2de", a - 0.03, -0.13, b - a + 0.06, 0.04); for (let x = a + 0.2; x < b - 0.1; x += 0.3) kasten(q, "rgba(120,80,50,.16)", x, -0.08, 0.16, 0.06);
    // Maschinenraum
    kasten(q, verlauf(q, -0.66, 0, 0.66, 0, "#c65a3d", "#a8452f"), -0.64, -0.6, 1.28, 0.5); for (let r = 0; r < 6; r += 1) for (let k = 0; k < 7; k += 1) kasten(q, "rgba(255,220,190,.13)", -0.62 + k * 0.184 + (r % 2) * 0.09, -0.58 + r * 0.082, 0.15, 0.006); vieleck(q, "#4b5068", -0.74, -0.58, -0.6, -0.72, 0.6, -0.72, 0.74, -0.58); kasten(q, "#62688a", -0.74, -0.6, 1.48, 0.035); kreis(q, "#f3e6cd", 0, -0.36, 0.2); kreis(q, "#241f30", 0, -0.36, 0.175);
    // Wassertank, Lüftung, Antenne, Kamine
    for (const x of [-2.5, -2.1]) strich(q, "#5a5f78", 0.03, x, -0.1, x + 0.04, -0.34); strich(q, "#5a5f78", 0.02, -2.5, -0.12, -2.06, -0.32); kasten(q, verlauf(q, -2.6, 0, -1.98, 0, "#b98a5c", "#8a6240"), -2.58, -0.8, 0.6, 0.48, 0.02); for (let k = 0; k < 3; k += 1) kasten(q, "#5d4230", -2.59, -0.72 + k * 0.15, 0.62, 0.02); vieleck(q, "#7a4f3a", -2.64, -0.79, -2.28, -1.02, -1.92, -0.79);
    kasten(q, "#a9b0c2", 1.2, -0.36, 0.5, 0.26, 0.015); for (let k = 0; k < 4; k += 1) kasten(q, "#767d95", 1.25, -0.32 + k * 0.05, 0.4, 0.02); kasten(q, "#c65a3d", 2.1, -0.52, 0.2, 0.42); kasten(q, "#8c3a28", 2.07, -0.55, 0.26, 0.05); kasten(q, "#e0a070", 2.13, -0.62, 0.05, 0.08); kasten(q, "#e0a070", 2.22, -0.62, 0.05, 0.08);
    strich(q, "#4b5068", 0.018, 2.9, -0.1, 2.9, -0.9); for (const y of [-0.86, -0.78, -0.7]) strich(q, "#4b5068", 0.014, 2.9 - 0.13 + (y + 0.86), y, 2.9 + 0.13 - (y + 0.86), y); strich(q, "#4b5068", 0.02, -1.5, -0.1, -1.5, -0.3); kreis(q, "#e9ecf2", -1.44, -0.34, 0.1, 0.12); kreis(q, "#c5cad8", -1.42, -0.34, 0.07, 0.09); strich(q, "#4b5068", 0.012, -1.42, -0.34, -1.3, -0.38);
    strich(q, "#4b5068", 0.02, -4.2, -0.1, -4.2, -0.5); strich(q, "#4b5068", 0.02, -3.3, -0.1, -3.3, -0.5); q.strokeStyle = "#e9ecf2"; q.lineWidth = 0.008; q.beginPath(); q.moveTo(-4.2, -0.48); q.quadraticCurveTo(-3.75, -0.4, -3.3, -0.48); q.stroke(); [["#3f8fe8", -4.05], ["#fff", -3.83], ["#ee4b2b", -3.62], ["#f283b6", -3.43]].forEach(([f, x], k) => { kasten(q, f, x, -0.445 + (k === 1 || k === 2 ? 0.012 : 0), 0.13, 0.17, 0.01); });
  }
  const STOCKBILD = [], RAND_O = 0.9, DACH_H = 1.1;
  // Ein Stockbild im gewünschten Massstab; ändert sich der, wird je Bild höchstens
  // eines neu gemalt. Oben und unten steht ein Rand von drei Bildpunkten über
  // (die äusserste Zeile noch einmal): So klafft zwischen zwei Stöcken nie ein Spalt.
  let neuGemalt = false, neuBeleuchtet = false;
  function stockBild(i, ziel) {
    let b = STOCKBILD[i]; if (b && (Math.abs(b.s - ziel) < 0.5 || neuGemalt)) return b; if (b) neuGemalt = true;
    const x0 = Math.max(HAUS.links - 0.12, view.x0 - 0.7), x1 = Math.min(HAUS.rechts + 0.22, view.x1 + 1.6), dach = i === "dach", hoch = dach ? DACH_H : 1, p = ziel * view.dpr, h = Math.max(1, Math.round(hoch * p)), c = leinwand((x1 - x0) * p, h + 6), w = c.width, q = c.getContext("2d");
    q.setTransform(w / (x1 - x0), 0, 0, h / hoch, (-x0 * w) / (x1 - x0), 3 + ((dach ? DACH_H - 0.1 : RAND_O) * h) / hoch); if (dach) dachMalen(q); else stockMalen(q, i); q.setTransform(1, 0, 0, 1, 0, 0);
    q.drawImage(c, 0, h + 1, w, 1, 0, h + 2, w, 4); if (!dach) q.drawImage(c, 0, 4, w, 1, 0, 0, w, 4);
    b = STOCKBILD[i] = { c, s: ziel, x0, x1, hoch, h, w, nacht: null, N: 0 }; return b;
  }
  // Nachts wird das Zimmer dunkler, die Lampen leuchten, und in der Fassade brennt
  // Licht: aus dem Tagbild gerechnet, je Bild höchstens ein Stock.
  function beleuchtet(b, i, N) {
    if (b.nacht && (Math.abs(b.N - N) < 0.07 || neuBeleuchtet)) return b.nacht; if (b.nacht) neuBeleuchtet = true; const c = b.nacht || leinwand(b.w, b.h + 6), q = c.getContext("2d"), L = lampenschein(), kx = b.w / (b.x1 - b.x0); b.nacht = c; b.N = N;
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = "copy"; q.drawImage(b.c, 0, 0); q.globalCompositeOperation = "source-atop"; q.fillStyle = `rgba(16,14,58,${0.34 * N})`; q.fillRect(0, 0, b.w, b.h + 6);
    q.setTransform(kx, 0, 0, b.h, -b.x0 * kx, 3 + RAND_O * b.h); q.globalCompositeOperation = "source-over"; for (const x of [-4.22, -3.56]) { if ((i * 3 + (x < -4 ? 1 : 0)) % 4 === 0) continue; q.globalAlpha = N * 0.92; kasten(q, "#ffd27a", x + 0.07, -0.7, 0.2, 0.48); kasten(q, "rgba(120,70,30,.5)", x + 0.16, -0.7, 0.02, 0.48); kasten(q, "rgba(120,70,30,.5)", x + 0.07, -0.49, 0.2, 0.02); }
    q.globalCompositeOperation = "lighter"; q.globalAlpha = 0.62 * N; q.drawImage(L, -2.43, -0.97, 2.6, 0.95); q.drawImage(L, 0.4, -0.97, 3, 0.95); q.globalAlpha = 1; q.globalCompositeOperation = "source-over"; return c;
  }
  let schein = null; function lampenschein() { if (schein) return schein; schein = leinwand(128, 64); const q = schein.getContext("2d"); q.scale(1, 0.5); const v = q.createRadialGradient(64, 42, 2, 64, 42, 64); v.addColorStop(0, "rgba(255,214,140,.85)"); v.addColorStop(0.4, "rgba(255,180,90,.34)"); v.addColorStop(1, "rgba(255,160,70,0)"); q.fillStyle = v; q.fillRect(0, 0, 128, 128); return schein; }
  function legeStock(i, x, y, ziel, ruhig) {
    const b = stockBild(i, ziel), N = licht.nacht, c = N > 0.02 && i !== "dach" ? beleuchtet(b, i, N) : b.c, [px, py] = zuBild(b.x0 + x, y + (i === "dach" ? DACH_H - 0.1 : RAND_O)), d = view.dpr;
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
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }

  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }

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
  // Was dieser Halt schon eingebracht hat: eine Zahl an der Tür, die mit jedem wächst, der aussteigt
  function maleZahlen() {
    const q = fuhre; if (!q) return; const s = view.s, gr = Math.max(s * (0.26 + 0.035 * Math.min(7, q.nr)), 16 + 1.6 * q.nr) * (1 + 0.45 * Math.max(0, 1 - q.t / 0.13)), [x, y] = zuBild(1.18, q.f + 0.84 + 0.24 * weich((q.t - 0.45) / 0.8)), text = `+${q.summe}`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.globalAlpha = clamp((1.25 - q.t) * 3, 0, 1); g.font = `800 ${Math.round(gr)}px ${schriftArt()}`; g.lineWidth = gr * 0.2; g.strokeStyle = "rgba(24,12,38,.82)"; g.strokeText(text, Math.min(x, view.cssW - gr), y); g.fillStyle = q.nr >= 4 ? "#ffd769" : "#fff"; g.fillText(text, Math.min(x, view.cssW - gr), y); g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Jeder hat ein Aussehen (24 gibt es) und trägt die Farbe seines Ziels. Kopf
  // und Rumpf sind je einmal gemalt, Arme, Beine und Gesicht bewegen sich.
  const HAUT = ["#f6cfae", "#eab98f", "#c98a5e", "#8f5a3a", "#5e3a28"], HAAR = ["#2a1c18", "#5a3522", "#a8662e", "#e0b25a", "#8c8f9a", "#c4502e", "#3a2a3e"], HOSE = ["#3a4058", "#5c4c44", "#2b2a36", "#6c7084", "#4a5a5c"];
  // frisur: 0 kurz, 1 Scheitel, 2 Glatze, 3 Bob, 4 lang, 5 Dutt, 6 Rossschwanz, 7 Locken, 8 struppig, 9 Hut, 10 Mütze
  const LOOKS = [
    [0, 1, 0, 1, 1, 0], [1, 0, 2, 4, 2, 0], [0, 3, 0, 7, 0, 1], [1, 1, 3, 5, 2, 1], [0, 0, 4, 2, 1, 1], [1, 4, 0, 7, 2, 0], [0, 2, 0, 9, 1, 0], [1, 0, 5, 3, 0, 0], [0, 1, 2, 8, 3, 0], [1, 3, 0, 6, 3, 0], [0, 0, 3, 0, 1, 2], [1, 2, 6, 4, 2, 1],
    [0, 4, 0, 0, 3, 0], [1, 1, 4, 3, 1, 1], [0, 0, 1, 10, 3, 0], [1, 0, 1, 6, 0, 0], [0, 2, 4, 2, 1, 2], [1, 2, 0, 5, 2, 0], [0, 1, 5, 1, 0, 1], [1, 3, 6, 9, 2, 0], [0, 0, 2, 7, 0, 2], [1, 1, 2, 4, 3, 0], [0, 3, 0, 10, 0, 0], [1, 0, 0, 3, 2, 1],
  ].map(([frau, haut, haar, frisur, leib, extra], i) => ({ nr: i, frau: frau === 1, haut: HAUT[haut], haar: HAAR[haar], frisur, leib, brille: extra === 1, bart: extra === 2, hose: HOSE[(i * 7) % 5], gross: 0.93 + ((i * 5) % 8) * 0.02, tasche: i % 3 === 0 ? (i % 2 ? "mappe" : "sack") : "" }));
  const CHEFIN = { nr: 24, frau: true, haut: HAUT[1], haar: "#e9e6ea", frisur: 5, leib: 4, brille: true, hose: HOSE[2], gross: 1.09, tasche: "mappe", chef: true };
  const JUNG = LOOKS.filter((L) => !L.bart && L.frisur !== 2 && L.frisur !== 9 && L.haar !== HAAR[4] && L.leib !== 1).map((L) => L.nr);
  const lookVon = (p) => (p.art === "chefin" ? CHEFIN : p.art === "kind" ? LOOKS[JUNG[p.wer % JUNG.length]] : LOOKS[p.wer % 24]);
  // Der Kopf, nach rechts schauend, Radius 1 um den Nullpunkt
  function kopfMalen(q, L) {
    const h = L.haar, d = dunkler(h, 0.25), F = L.frisur; q.lineJoin = "round";
    const fleck = (f, ...p) => { q.fillStyle = f; q.beginPath(); q.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) q.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); q.fill(); };
    if (F === 4) fleck(d, 0.2, -1.05, -1.5, -1.1, -1.2, 0.6, -1.3, 1.5, -0.7, 1.45, 0, 1.4, 0.05, 0.2); if (F === 3) fleck(d, 0.2, -1.1, -1.5, -1, -1.15, 0.5, -1, 0.95, -0.3, 0.85, 0.1, 0.4, 0, -0.2);
    if (F === 5) { kreis(q, d, -0.75, -1.0, 0.5); kreis(q, h, -0.7, -1.05, 0.42); } if (F === 6) fleck(d, -0.6, -0.7, -1.9, -0.9, -1.75, 0.4, -1.5, 0.9, -1.3, 0.3, -1.35, -0.3, -0.6, -0.2);
    if (F === 7) for (let i = 0; i < 9; i += 1) { const w = -2.9 + i * 0.37; kreis(q, i % 2 ? h : d, Math.cos(w - 0.5) * 0.95 - 0.12, Math.sin(w - 0.5) * 0.95 - 0.1, 0.48); }
    kreis(q, "rgba(24,14,40,.5)", 0.04, 0.05, 1.0, 1.06); kreis(q, L.haut, 0.04, 0.05, 0.93, 1); q.save(); q.beginPath(); q.ellipse(0.04, 0.05, 0.93, 1, 0, 0, TAU); q.clip(); kreis(q, "rgba(90,30,40,.16)", -0.6, 0.5, 0.95, 1.1); kreis(q, "rgba(255,120,100,.22)", 0.52, 0.42, 0.24, 0.17); q.restore();
    kreis(q, L.haut, 1.0, 0.16, 0.17, 0.14); kreis(q, dunkler(L.haut, 0.16), -0.28, 0.16, 0.17, 0.22);
    if (L.bart) fleck(h, -0.5, 0.25, -0.5, 1.15, 0.2, 1.16, 1.0, 1.1, 0.95, 0.42, 0.7, 0.62, 0.45, 0.4, 0.1, 0.62, -0.25, 0.3, -0.4, 0.1, -0.5, 0.25);
    if (F === 0 || F === 8) { fleck(h, -0.95, 0.35, -1.3, -1.15, 0.1, -1.12, 1.05, -1.1, 0.92, -0.35, 0.5, -0.65, 0.05, -0.55, -0.35, -0.5, -0.45, 0.05, -0.6, 0.4, -0.95, 0.35); if (F === 8) for (let i = 0; i < 6; i += 1) vieleck(q, h, -0.8 + i * 0.3, -0.72, -0.66 + i * 0.32, -1.42 + Math.abs(i - 2.5) * 0.08, -0.45 + i * 0.3, -0.75); }
    if (F === 1) { fleck(h, -0.95, 0.35, -1.35, -1.25, 0.2, -1.2, 1.35, -1.15, 0.98, -0.3, 0.6, -0.8, -0.2, -0.7, -0.5, -0.5, -0.5, 0.1, -0.7, 0.4, -0.95, 0.35); strich(q, d, 0.06, -0.25, -0.72, 0.35, -1.08); }
    if (F === 2) fleck(h, -0.9, 0.5, -1.25, -0.2, -0.82, -0.45, -0.5, -0.35, -0.5, 0.15, -0.6, 0.5, -0.9, 0.5);
    if (F >= 3 && F <= 6) fleck(h, -0.95, 0.3, -1.25, -1.2, 0.15, -1.16, 1.1, -1.1, 0.95, -0.25, 0.75, -0.62, 0.3, -0.72, -0.25, -0.4, -0.45, 0.2, -0.7, 0.45, -0.95, 0.3); if (F === 7) fleck(h, -0.85, 0.1, -1.1, -1, 0.1, -1.1, 1, -1.05, 0.9, -0.4, 0.3, -0.7, -0.4, -0.35, -0.6, 0, -0.85, 0.1);
    if (F === 9) { kreis(q, "#4a3a34", 0, -0.55, 1.45, 0.2); kasten(q, "#5d4a42", -0.82, -1.32, 1.62, 0.78, 0.26); kasten(q, "#2d2230", -0.82, -0.8, 1.62, 0.2); fleck(h, -0.95, 0.35, -1.1, -0.3, -0.85, -0.45, -0.55, -0.45, -0.5, 0.1, -0.7, 0.4, -0.95, 0.35); }
    if (F === 10) { q.fillStyle = "#6b6f86"; q.beginPath(); q.ellipse(-0.02, -0.42, 1.03, 0.86, 0, Math.PI, 0); q.fill(); kasten(q, "#858aa4", -1.07, -0.56, 2.12, 0.28, 0.12); kreis(q, "#c9cddd", -0.05, -1.3, 0.24); }
    if (L.brille) { q.strokeStyle = L.chef ? "#1b1526" : "#2d2636"; q.lineWidth = 0.12; for (const x of [0.28, 0.8]) { q.beginPath(); q.ellipse(x, 0, 0.25, 0.23, 0, 0, TAU); q.fillStyle = L.chef ? "#1b1526" : "rgba(220,240,255,.45)"; q.fill(); q.stroke(); } strich(q, "#2d2636", 0.09, 0.05, -0.02, -0.3, 0.05); }
    if (L.chef) { kreis(q, MESSING, -0.28, 0.48, 0.13); }
  }
  // Der Rumpf in der Farbe eines Stocks: 0 Pulli, 1 Mantel (rund), 2 Kleid, 3 Jacke, 4 Blazer. In Körpergrössen, Füsse bei 0
  function rumpfMalen(q, farbe, leib, d) {
    const f = FARBE[farbe], dunkelT = farbe === 7 || farbe === 4 || farbe === 5, P = new Path2D(); const [o, m, u, b] = [[0.15, 0.15, 0.145, -0.29], [0.16, 0.215, 0.2, -0.24], [0.13, 0.11, 0.225, -0.22], [0.16, 0.155, 0.155, -0.3], [0.185, 0.14, 0.165, -0.3]][leib];
    P.moveTo(-o * 0.72, -0.685); P.quadraticCurveTo(-o * 1.08, -0.675, -o * 1.08, -0.6); P.quadraticCurveTo(-m, -0.45, -u, b); P.quadraticCurveTo(0, b + 0.03, u, b); P.quadraticCurveTo(m, -0.45, o * 1.08, -0.6); P.quadraticCurveTo(o * 1.08, -0.675, o * 0.72, -0.685); P.closePath();
    q.lineJoin = "round"; q.lineWidth = 0.034; q.strokeStyle = dunkelT ? "rgba(255,236,210,.5)" : "rgba(28,14,44,.62)"; q.stroke(P); q.fillStyle = f; q.fill(P); q.save(); q.clip(P);
    muster(q, MUSTER[farbe], -0.3, -0.72, 0.6, 0.56, 0.085, farbe === 7 ? "#f2c765" : farbe === 6 ? "rgba(190,40,100,.55)" : dunkelT ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.55)"); if (farbe === 3) { q.fillStyle = "#5fb5ab"; for (let i = 0; i < 4; i += 1) q.fillRect(0.02, -0.56 + i * 0.075, 0.022, 0.022); strich(q, "#5fb5ab", 0.014, 0.055, -0.68, 0.055, b + 0.02); }
    kasten(q, verlauf(q, -0.25, 0, 0.25, 0, "rgba(20,8,40,.34)", "rgba(20,8,40,.05)", "rgba(255,255,255,.16)"), -0.3, -0.72, 0.6, 0.56);
    if (leib === 1 || leib === 4) { strich(q, "rgba(20,8,40,.35)", 0.014, 0.05, -0.68, 0.06, b + 0.02); for (let i = 0; i < 3; i += 1) kreis(q, "rgba(20,8,40,.5)", 0.095, -0.53 + i * 0.09, 0.013); } if (leib === 2) kasten(q, "rgba(20,8,40,.28)", -0.2, -0.47, 0.4, 0.035); if (leib === 3) kasten(q, "rgba(20,8,40,.25)", -0.2, b - 0.03, 0.4, 0.04);
    q.restore(); if (leib === 4) { vieleck(q, "#fff", -0.02, -0.69, 0.1, -0.69, 0.05, -0.56); for (let i = 0; i < 4; i += 1) kreis(q, "#fff", -0.03 + i * 0.045, -0.67 + Math.sin(i) * 0.012, 0.017); } else vieleck(q, "rgba(255,255,255,.85)", -0.01, -0.69, 0.1, -0.69, 0.055, -0.62); void d;
  }
  let figurenS = 0; const KOEPFE = [], RUEMPFE = [], KOPF_R = 0.142, GROSS = 0.67;
  // Köpfe und Rümpfe in der Grösse, in der sie gerade gebraucht werden
  function figuren(ziel) {
    if (figurenS && Math.abs(figurenS - ziel) < 0.5) return; figurenS = ziel; const p = ziel * view.dpr * GROSS * 1.1; RUEMPFE.length = 0;
    [...LOOKS, CHEFIN].forEach((L, i) => { const r = Math.max(2, KOPF_R * p), c = leinwand(r * 4.4, r * 4.4), q = c.getContext("2d"); q.translate(c.width * 0.5, c.height * 0.5); q.scale(r, r); kopfMalen(q, L); KOEPFE[i] = { c, e: c.width / r }; });
  }
  function rumpf(farbe, leib) { const k = farbe * 5 + leib; if (RUEMPFE[k]) return RUEMPFE[k]; const p = figurenS * view.dpr * GROSS * 1.1, c = leinwand(0.62 * p, 0.6 * p), q = c.getContext("2d"); q.setTransform(p, 0, 0, p, 0.31 * p, 0.76 * p); rumpfMalen(q, farbe, leib, 1); return (RUEMPFE[k] = c); }

  // Ein Glied mit Gelenk: von a über das Knie oder den Ellbogen nach b
  function glied(f, b, ...p) { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.stroke(); }
  // Ein Mensch: Füsse bei x, y (Einheiten), farbe sein Ziel; o: { dir, geh (Schrittlage oder −1), u (Ungeduld 0 bis 1), t, froh, kipp, hoch, zorn, ganz, steht (hinter der Theke: ohne Beine) }
  function mensch(L, farbe, x, y, o) {
    const [bx, by] = zuBild(x, y), h = view.s * GROSS * L.gross * (o.hoch || 1), t = o.t, u = o.u || 0, geht = o.geh >= 0, dir = o.dir || 1, zorn = o.zorn || 0, dunkelT = farbe === 7 || farbe === 4 || farbe === 5, arm = dunkelT ? heller(FARBE[farbe], 0.16) : dunkler(FARBE[farbe], farbe === 3 ? 0.14 : 0.2);
    g.save(); g.translate(bx, by); if (o.kipp) g.rotate(o.kipp); g.scale(dir * h, h); g.lineCap = g.lineJoin = "round";
    // Haltung: ruhig – Blick auf die Uhr – wippt – wirft die Arme hoch – hämmert
    const stufe = zorn ? 4 : u < 0.36 ? 0 : u < 0.56 ? 1 : u < WUT ? 2 : u < 0.87 ? 3 : 4, atem = Math.sin(t * 2.2 + L.nr) * 0.006, wut = stufe >= 3 ? Math.sin(t * 26) * 0.008 * (stufe - 2) : 0; let huepf = 0;
    if (geht) huepf = Math.abs(Math.sin(o.geh)) * 0.025; if (o.froh) huepf = Math.abs(Math.sin(t * 9)) * 0.07 * o.froh; if (stufe === 4 && !geht) huepf = Math.abs(Math.sin(t * 11)) * 0.035; const k = -0.3, hx = wut, hy = -huepf;
    if (!o.ganz) kreis(g, "rgba(20,10,34,.24)", 0, 0.005, 0.17, 0.03);
    // Beine
    if (!o.steht) { const bein = L.leib === 2 ? L.haut : L.hose, schuh = L.chef ? "#a8283c" : "#241c2a"; for (const s of [-1, 1]) {
      let fx = s * 0.055, fy = -0.012, kn = 0.02; if (geht) { const w = o.geh + (s > 0 ? 0 : Math.PI); fx = Math.sin(w) * 0.15; fy = -0.012 - Math.max(0, Math.cos(w)) * 0.07; kn = 0.045; } else if (stufe === 2 && s > 0) fy -= Math.max(0, Math.sin(t * 12)) * 0.035;
      glied(s < 0 ? dunkler(bein, 0.25) : bein, 0.072, hx + s * 0.05, k + hy, hx + s * 0.05 * 0.5 + fx * 0.5 + kn, (k + fy) / 2, fx, fy - 0.01); kreis(g, schuh, fx + 0.028, fy, 0.055, 0.026);
    } }
    // Hinterer Arm, Tasche, Rumpf
    const sy = -0.6 + atem + hy, hand = (x1, y1) => kreis(g, L.haut, x1, y1, 0.033);
    const armen = (s) => {
      const sx = hx + s * 0.125; let ex = sx + s * 0.03, ey = sy + 0.15, ax = sx + 0.02, ay = sy + 0.28;
      if (geht) { const w = Math.sin(o.geh + (s > 0 ? Math.PI : 0)); ex = sx + w * 0.07 - 0.02; ax = sx + w * 0.15; ay = sy + 0.25; }
      if (o.froh > 0.3) { ex = sx + s * 0.1; ey = sy - 0.06; ax = sx + s * 0.12 + Math.sin(t * 9 + s) * 0.03; ay = sy - 0.24; }
      else if (!geht && stufe === 1 && s > 0) { const b = Math.sin(t * 1.7 + L.nr) > -0.3 ? 1 : 0.35; ex = sx + 0.06; ey = sy + 0.13; ax = lerp(ax, sx - 0.01, b); ay = lerp(ay, sy + 0.0, b); }
      else if (!geht && stufe === 2) { ex = sx + s * 0.11; ey = sy + 0.12; ax = sx - s * 0.01; ay = sy + 0.23; }
      else if (stufe === 3) { const w = Math.sin(t * 6.5 + L.nr + (s > 0 ? 0.5 : 0)); ex = sx + s * 0.12; ey = sy + 0.06 - w * 0.08; ax = sx + s * (0.16 + 0.02 * w); ay = sy - 0.06 - w * 0.14; }
      else if (stufe === 4) { const w = Math.sin(t * 19 + (s > 0 ? 0 : 1.8)); ex = sx + s * 0.05 + 0.06; ey = sy - 0.05 - w * 0.05; ax = sx + 0.16 + w * 0.05; ay = sy - 0.16 - w * 0.09; }
      return [sx, sy, ex, ey, ax, ay];
    };
    const A = armen(-1), B = armen(1); if (o.handy) { B[2] = B[0] + 0.07; B[3] = sy + 0.06; B[4] = hx + 0.1; B[5] = -0.79 + hy; } if (o.traegt) { A[4] = A[0] + 0.3; A[5] = sy + 0.14; B[4] = B[0] + 0.17; B[5] = sy + 0.14; B[2] = B[0] + 0.02; }
    glied(dunkler(arm, 0.18), 0.066, ...A); hand(A[4], A[5]);
    if (L.tasche === "sack" && !o.leer) { kasten(g, "#8a6a4c", hx - 0.25, sy + 0.06, 0.15, 0.24, 0.05); kasten(g, "#a5835f", hx - 0.25, sy + 0.16, 0.15, 0.03); }
    g.drawImage(rumpf(farbe, L.leib), hx - 0.31, -0.76 + hy + atem * 0.5, 0.62, 0.6);
    // Kopf und Gesicht
    const K_ = KOEPFE[L.nr], r = KOPF_R, kx = hx + 0.012 + (stufe === 1 && !geht ? 0.012 : 0), ky = -0.815 + atem + hy + (stufe === 1 && !geht ? 0.012 : 0), e = K_.e * r; g.drawImage(K_.c, kx - e / 2, ky - e / 2, e, e);
    const rot = zorn || (u < WUT ? 0 : clamp((u - WUT) * 40, 0, 0.72) + (u - WUT) / (1 - WUT) * 0.28); if (rot > 0.02) { g.fillStyle = `rgba(226,32,22,${0.62 * rot})`; g.beginPath(); g.ellipse(kx + r * 0.06, ky + r * 0.1, r * 0.95, r * 0.98, 0, 0, TAU); g.fill(); }
    if (!L.chef) { const zu = Math.sin(t * 0.9 + L.nr * 1.7) > 0.985 ? 0.2 : 1, blick = stufe === 1 && !geht ? 0.03 : 0; for (const ex of [0.3, 0.78]) { kreis(g, "#fff", kx + r * ex, ky + r * blick, r * 0.2, r * 0.2 * zu); kreis(g, "#1c1420", kx + r * (ex + 0.07), ky + r * (blick * 3 + 0.02), r * 0.115, r * 0.13 * zu); } }
    if (stufe >= 2) { const b = 0.1 + 0.09 * (stufe - 1); strich(g, "#2a1622", r * 0.13, kx + r * 0.08, ky - r * (0.3 + b * 0.6), kx + r * 0.44, ky - r * (0.3 - b)); strich(g, "#2a1622", r * 0.13, kx + r * 0.66, ky - r * (0.3 - b), kx + r * 1.0, ky - r * (0.3 + b * 0.6)); }
    g.lineWidth = r * 0.12; g.strokeStyle = "#5a2030"; if (stufe >= 3) kreis(g, "#4a1020", kx + r * 0.56, ky + r * 0.58, r * (0.24 + 0.05 * Math.sin(t * 15)), r * (0.16 + 0.1 * Math.abs(Math.sin(t * 8)))); else { g.beginPath(); if (o.froh || (stufe === 0 && !geht && L.nr % 2)) g.arc(kx + r * 0.55, ky + r * 0.42, r * 0.26, 0.25, Math.PI - 0.35); else if (stufe === 2) g.arc(kx + r * 0.56, ky + r * 0.72, r * 0.22, Math.PI + 0.35, -0.3); else { g.moveTo(kx + r * 0.38, ky + r * 0.54); g.lineTo(kx + r * 0.76, ky + r * 0.52); } g.stroke(); }
    if (L.tasche === "mappe" && !o.leer) { const [mx, my] = geht || stufe === 0 ? [A[4], A[5]] : [-0.17, -0.3]; kasten(g, "#5b3a26", mx - 0.1, my + 0.02, 0.2, 0.15, 0.02); kasten(g, MESSING, mx - 0.015, my + 0.06, 0.03, 0.03); }
    glied(arm, 0.066, ...B); hand(B[4], B[5]); if (o.handy) kasten(g, "#1b1526", B[4] - 0.02, B[5] - 0.05, 0.035, 0.085, 0.01);
    if (o.traegt === "pizza") { for (let i = 0; i < 3; i += 1) { kasten(g, i % 2 ? "#d9c3a0" : "#efe0c4", hx + 0.1, sy + 0.1 - i * 0.055, 0.34, 0.05, 0.006); kasten(g, "rgba(120,80,40,.35)", hx + 0.1, sy + 0.135 - i * 0.055, 0.34, 0.012); } }
    g.restore(); return h;
  }
  // Was sie dabeihaben: Velo, Putzwagen, Klavier. Neutral gefärbt, damit die Kleider das Ziel zeigen.
  function velo(x, y, roll) { const [bx, by] = zuBild(x, y), h = view.s * GROSS; g.save(); g.translate(bx, by); g.scale(h, h); g.lineCap = "round"; for (const r of [-0.22, 0.22]) { g.strokeStyle = "#1f1b28"; g.lineWidth = 0.035; g.beginPath(); g.arc(r, -0.17, 0.155, 0, TAU); g.stroke(); g.strokeStyle = "rgba(230,232,240,.8)"; g.lineWidth = 0.01; g.beginPath(); for (let i = 0; i < 4; i += 1) { const w = roll + i * Math.PI / 4; g.moveTo(r - Math.cos(w) * 0.14, -0.17 - Math.sin(w) * 0.14); g.lineTo(r + Math.cos(w) * 0.14, -0.17 + Math.sin(w) * 0.14); } g.stroke(); } strich(g, "#e9ebf2", 0.032, -0.22, -0.17, -0.1, -0.4, 0.14, -0.4, 0.22, -0.17); strich(g, "#e9ebf2", 0.03, -0.1, -0.4, 0.0, -0.17, 0.14, -0.4); strich(g, "#e9ebf2", 0.026, -0.22, -0.17, 0, -0.17); strich(g, "#1f1b28", 0.03, 0.14, -0.4, 0.13, -0.5, 0.21, -0.52); strich(g, "#1f1b28", 0.045, -0.16, -0.45, -0.05, -0.45); g.restore(); }
  function putzwagen(x, y, t) { const [bx, by] = zuBild(x, y), h = view.s * GROSS; g.save(); g.translate(bx, by); g.scale(h, h); for (const r of [-0.15, 0.15]) kreis(g, "#1f1b28", r, -0.035, 0.035); kasten(g, "#aeb6c4", -0.2, -0.36, 0.4, 0.29, 0.02); kasten(g, "#8b94a6", -0.2, -0.2, 0.4, 0.03); kasten(g, "#dfe3ea", -0.17, -0.48, 0.15, 0.12, 0.02); kasten(g, "#9ccbd6", 0.02, -0.44, 0.06, 0.08, 0.01); kasten(g, "#c9a7a0", 0.1, -0.46, 0.05, 0.1, 0.01); g.lineCap = "round"; strich(g, "#b98a5c", 0.022, 0.13, -0.3, 0.24, -0.88); for (let i = 0; i < 5; i += 1) strich(g, "#f1f1ee", 0.025, 0.24, -0.88, 0.17 + i * 0.035, -0.76 + Math.sin(t * 3 + i) * 0.012); g.restore(); }
  function klavier(x, y, farbe, kipp) { const [bx, by] = zuBild(x, y), h = view.s * GROSS; g.save(); g.translate(bx, by); g.rotate(kipp || 0); g.scale(h, h); for (const r of [-0.3, 0.3]) kreis(g, "#1f1b28", r, -0.03, 0.035); kasten(g, "#6d4a34", -0.38, -0.1, 0.76, 0.045); kasten(g, "#2b1a18", -0.35, -0.74, 0.7, 0.65, 0.02); kasten(g, "#472b24", -0.32, -0.71, 0.64, 0.24, 0.012); kasten(g, "#472b24", -0.32, -0.33, 0.64, 0.21, 0.012); kasten(g, "#1c1010", -0.38, -0.46, 0.76, 0.1, 0.01); kasten(g, "#fbf6ea", -0.33, -0.45, 0.66, 0.05); for (let i = 0; i < 10; i += 1) kasten(g, "#17101a", -0.295 + i * 0.064, -0.45, 0.026, 0.03); kasten(g, FARBE[farbe], -0.12, -0.75, 0.085, 0.67); g.save(); g.translate(-0.12, -0.75); muster(g, MUSTER[farbe], 0, 0, 0.085, 0.67, 0.07, farbe === 7 ? "#f2c765" : "rgba(255,255,255,.5)"); g.restore(); g.restore(); }

  // Wo jeder im Bild gerade ist. Der Kern sagt nur, auf welchem Stock und an
  // welcher Stelle; hier gehen sie dorthin.
  const LEUTE = new Map(); const ABSTAND = 0.235, SITZ = 0.2, TUERX = -2.12;
  const platzIn = (l, i) => { let w = 0; for (let k = 0; k < i; k += 1) w += l[k].platz; return w + l[i].platz / 2; };
  const jitter = (p) => ((p.wer >> 5) % 7 - 3) * 0.006;
  function leuteTakt(S, dt, gleich) {
    for (const v of LEUTE.values()) v.da = false;
    const hin = (v, ziel, v0) => { const d = ziel - v.x; if (gleich) v.x = ziel; else if (Math.abs(d) > 0.004) { const w = Math.min(Math.abs(d), v0 * dt); v.x += Math.sign(d) * w; v.geh = (v.geh < 0 ? 0 : v.geh) + w * 17; v.dir = Math.sign(d); v.an = 0; } else { v.geh = -1; v.an += dt; if (v.an > 0.05) v.dir = 1; } };
    const hole = (p, x) => { let v = LEUTE.get(p.nr); if (!v) { v = { p, x, f: 0, wo: "", geh: -1, dir: 1, an: 1, alter: gleich ? 9 : 0, froh: 0, kipp: 0, kippV: 0, t: (p.wer % 100) / 7, puff: 0 }; LEUTE.set(p.nr, v); } v.da = true; v.alter += dt; v.t += dt; return v; };
    for (let f = 0; f < S.n; f += 1) { const l = S.stock[f]; for (let i = 0; i < l.length; i += 1) { const p = l[i], v = hole(p, TUERX); v.wo = "stock"; v.f = f; v.reihe = i; hin(v, -0.87 - platzIn(l, i) * ABSTAND + jitter(p), 1.9); v.u = unmut(S, p); if (v.u > 0.86 && !gleich) { v.puff -= dt; if (v.puff < 0) { v.puff = 0.16; const s = Math.random() < 0.5 ? -1 : 1; teil(v.x + s * 0.07, f + 0.56, s * 0.35, 0.3, 0.45, 0.035, "rgba(255,255,255,.85)", { bremse: 2.5 }); } } } }
    for (let i = 0; i < S.kabine.length; i += 1) { const p = S.kabine[i], v = hole(p, -0.6); v.wo = "kabine"; v.u = 0; hin(v, 0.6 - platzIn(S.kabine, i) * SITZ, v.x < -0.6 ? 5 : 2.6); }
    for (const [nr, v] of LEUTE) {
      if (v.kipp || v.kippV) { v.kippV += -v.kipp * 90 * dt - v.kippV * 5 * dt; v.kipp += v.kippV * dt; if (Math.abs(v.kipp) + Math.abs(v.kippV) < 0.01) v.kipp = v.kippV = 0; }
      if (v.da || v.wo === "treppe") continue; if (v.wo !== "raus") { LEUTE.delete(nr); continue; }
      v.t += dt; v.raus += dt; v.froh = Math.max(0, v.froh - dt * 0.9); hin(v, v.ziel, 1.7); if (v.geh < 0 || v.raus > 2.6) { v.weg += dt; if (v.weg > 0.35) LEUTE.delete(nr); }
    }
  }
  function maleLeute(v, x, y, o = {}) {
    const p = v.p, L = lookVon(p), e = { dir: v.dir, geh: v.geh, u: v.u || 0, t: v.t, froh: v.froh, kipp: v.kipp, zorn: v.zorn || 0, ...o }, a = Math.min(1, v.alter * 5) * (v.weg ? clamp(1 - v.weg / 0.35, 0, 1) : 1); if (a < 1) g.globalAlpha = a;
    if (p.art === "velo") { mensch(L, p.nach, x - 0.06, y, { ...e, leer: true }); velo(x + 0.02, y, x * 9); }
    else if (p.art === "putz") { mensch(L, p.nach, x - 0.12, y, { ...e, leer: true, traegt: e.u > 0.7 ? "" : "wagen" }); putzwagen(x + 0.1, y, v.t); }
    else if (p.art === "klavier") { mensch(L, p.nach, x - 0.25, y, { ...e, leer: true, traegt: e.u > 0.7 ? "" : "klavier" }); klavier(x + 0.08, y, p.nach, v.geh >= 0 ? Math.sin(v.geh) * 0.02 : 0); }
    else if (p.art === "paar") { const M = LOOKS[(L.nr + 7) % 24]; mensch(L, p.nach, x - 0.095, y, { ...e, kipp: (e.kipp || 0) + (e.geh < 0 && e.u < 0.5 ? 0.06 : 0) }); mensch(M, p.nach, x + 0.095, y, { ...e, dir: e.geh < 0 && e.u < 0.5 ? -e.dir : e.dir, t: v.t + 1, geh: e.geh < 0 ? -1 : e.geh + 0.4, leer: true }); }
    else if (p.art === "pizza") { mensch(L, p.nach, x, y, { ...e, traegt: e.u > 0.75 ? "" : "pizza", leer: true }); if (Math.random() < 0.06) teil(x + 0.14, y + 0.47, 0.03, 0.14, 0.8, 0.03, "rgba(255,255,255,.5)", { bremse: 0.5 }); }
    else if (p.art === "kind") mensch(L, p.nach, x, y, { ...e, hoch: 0.72 });
    else if (p.art === "chefin") mensch(L, p.nach, x, y, { ...e, handy: e.u < 0.73 && !e.froh });
    else mensch(L, p.nach, x, y, e);
    g.globalAlpha = 1;
  }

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
    g.setTransform(d * z, 0, 0, d * z, tx * d, ty * d); if (k || wackel) { g.fillStyle = "#22304a"; g.fillRect(-60, -60, view.cssW + 120, view.cssH + 120); if (hinten) for (const x of [-view.cssW, view.cssW - 1]) g.drawImage(hinten.himmel, 0, 0, 2, hinten.himmel.height, x, 0, view.cssW + 1, view.cssH); g.fillStyle = "#3c4056"; g.fillRect(-view.cssW, view.oy - 1, view.cssW * 3, view.cssH); g.fillStyle = "#2a2d40"; g.fillRect(-view.cssW, view.oy + view.boden * 0.34, view.cssW * 3, view.cssH); }
    maleWelt(S, f, !k && !wackel); maleTeile(); maleZahlen();
  }
  // Wie weit das Dach angehoben ist und wo der neue Stock gerade hängt (t: Sekunden seit der Kran kommt)
  function bauen(S) {
    const t = S.kran && S.n < K.STOECKE && S.tick - S.kran <= K.KRAN ? (S.tick - S.kran) / kern.HZ : -1; if (t < 0) return { dach: 0, neu: null };
    return { dach: 1.2 * weich(t / 0.8) - 0.2 * weich((t - 2.8) / 0.4), neu: t > 0.5 ? { x: (view.x1 + 4.8) * (1 - weich((t - 0.5) / 2.1)), y: 0.07 * (1 - weich((t - 2.6) / 0.4)) } : null };
  }
  function maleWelt(S, f, ruhig) {
    const { cssH: H, s } = view, ziel = massstab(zielHoch(S)), y = lerp(S.py, S.y, f), B = bauen(S), t = state.zeit; neuGemalt = neuBeleuchtet = false; figuren(ziel);
    // Was man vom Himmel und von der Stadt sieht: über dem Haus, links und rechts davon und der Boden.
    // Die Dachbar hat Scheiben: Auch hinter ihr muss der Abend stehen.
    const d = view.dpr, bw = canvas.width, bh = canvas.height, pz = (v) => Math.round(v * d), oben = clamp(pz(zuBild(0, Math.min(S.n, 7))[1]) + 2, 0, bh), links = clamp(pz(zuBild(HAUS.links + 0.06, 0)[0]), 0, bw), rechts = clamp(pz(zuBild(HAUS.rechts - 0.06, 0)[0]), 0, bw), unten = pz(view.oy - 2), deckt = links <= 0 && rechts >= bw;
    maleHimmel(S, deckt ? oben / d : H, ruhig ? [[0, 0, bw, oben], [0, oben, links, unten - oben], [rechts, oben, bw - rechts, unten - oben], [0, unten, bw, bh - unten]] : [[0, 0, bw, bh]]);
    if (!deckt) verkehr(t); maleKran(S, B);
    // Das Haus
    for (let i = 0; i < S.n; i += 1) legeStock(i, 0, i, ziel, ruhig); if (B.neu) { legeStock(S.n, B.neu.x, S.n + B.neu.y, ziel); seile(B.neu.x, S.n + B.neu.y + 0.9, [-2.2, 2.4]); } if (B.dach) seile(0, S.n + B.dach, [-4.3, -0.7, 0.7, 3.2]);
    // Maschinenraum: das Rad dreht mit dem Lift
    const [rx, ry] = zuBild(0, S.n + B.dach + 0.36); legeStock("dach", 0, S.n + B.dach, ziel, ruhig); g.strokeStyle = MESSING; g.lineWidth = s * 0.03; g.beginPath(); g.arc(rx, ry, s * 0.13, 0, TAU); for (let i = 0; i < 3; i += 1) { const w = S.y * 4.2 + i * Math.PI / 3; g.moveTo(rx - Math.cos(w) * s * 0.13, ry - Math.sin(w) * s * 0.13); g.lineTo(rx + Math.cos(w) * s * 0.13, ry + Math.sin(w) * s * 0.13); } g.stroke();
    bewohner(S, t); tuerenHinten(S); maleSchacht(S, y, f, B);
    // Wer wartet, und wer eben ausgestiegen ist
    const hinten = [], vorn = []; for (const v of LEUTE.values()) if (v.wo !== "kabine") (v.wo === "treppe" ? vorn : hinten).push(v);
    for (const v of hinten) if (v.wo === "raus") maleLeute(v, v.x, v.f); for (const v of hinten) if (v.wo === "stock" && v.reihe % 2) maleLeute(v, v.x, v.f); for (const v of hinten) if (v.wo === "stock" && !(v.reihe % 2)) maleLeute(v, v.x, v.f - 0.015);
    for (const v of vorn) maleLeute(v, v.x, v.y); untergrund(t);
  }
  function seile(x, y, an) { g.strokeStyle = "#2b2e42"; g.lineWidth = Math.max(1, view.s * 0.018); g.beginPath(); for (const a of an) { const [p, q] = zuBild(x + a, y); g.moveTo(p, q); g.lineTo(p + (zuBild(x, y)[0] - p) * 0.3, q - view.s * 1.2); } g.stroke(); }
  // Der Kran steht hinter dem Haus, bis es fertig ist.
  let kranHoch = 1; function maleKran(S, B) {
    if (kranHoch < 0.02) return; g.save(); g.beginPath(); g.rect(-view.cssW, -view.cssH, view.cssW * 3, view.cssH + view.oy); g.clip(); const s = view.s, top = view.n + 1.72 - (1 - kranHoch) * (view.n + 3), [mx, my] = zuBild(4.35, 0), [, ty] = zuBild(0, top), lx = zuBild(-2.4, 0)[0], rx = zuBild(6.2, 0)[0], b = s * 0.13; g.strokeStyle = "#d98f1f"; g.lineWidth = Math.max(1.2, s * 0.035); g.lineJoin = "miter";
    g.beginPath(); if (mx - b < view.cssW) { g.moveTo(mx - b, my); g.lineTo(mx - b, ty); g.moveTo(mx + b, my); g.lineTo(mx + b, ty); for (let y = ty, i = 0; y < my; y += b * 2, i += 1) { g.moveTo(mx - b, y); g.lineTo(mx + b, y + b * 2); } } g.moveTo(lx, ty); g.lineTo(rx, ty); g.moveTo(lx + b, ty - b * 1.6); g.lineTo(rx, ty - b * 1.6); for (let x = lx, i = 0; x < rx - b; x += b * 1.7, i += 1) { g.moveTo(x, ty); g.lineTo(x + b * 0.85, ty - b * 1.6); g.lineTo(x + b * 1.7, ty); } g.stroke(); g.beginPath(); g.moveTo(mx, ty - b * 1.6); g.lineTo(mx, ty - s * 0.75); g.lineTo(lx + s, ty - b * 1.6); g.moveTo(mx, ty - s * 0.75); g.lineTo(rx, ty - b * 1.6); g.lineWidth = Math.max(1, s * 0.018); g.stroke();
    if (rx < view.cssW + s * 2) kasten(g, "#5a5f78", rx - s * 0.6, ty, s * 0.5, s * 0.34); if (mx < view.cssW + s) { kasten(g, "#f0b43c", mx - s * 0.32, ty + s * 0.03, s * 0.28, s * 0.3, 3); kasten(g, "#9fd4ea", mx - s * 0.29, ty + s * 0.07, s * 0.14, s * 0.14); }
    const kx = zuBild(B.neu ? B.neu.x : -0.4 + Math.sin(state.zeit * 0.25) * 0.9, 0)[0]; kasten(g, "#5a5f78", kx - s * 0.1, ty, s * 0.2, s * 0.07); if (!B.neu && !B.dach) { strich(g, "#2b2e42", Math.max(1, s * 0.015), kx, ty, kx, ty + s * 0.3); g.beginPath(); g.arc(kx, ty + s * 0.35, s * 0.04, -1.5, 2.4); g.stroke(); } g.restore();
  }
  // Autos und das Tram auf der Strasse hinter dem Haus
  function verkehr(t) {
    const s = massstab(K.STOECKE), y = view.oy, B = view.cssW + s * 6; for (const [v, l, f, dx, tram] of [[38, 0.62, "#c9503c", 0, 0], [-46, 0.58, "#3f6fae", 0.33, 0], [30, 2.3, "#e9ecf2", 0.62, 1], [-34, 0.66, "#d9a441", 0.8, 0]]) {
      const u = ((dx * B + t * Math.abs(v)) % B + B) % B - s * 3, x = v > 0 ? u : view.cssW - u, r = Math.sign(v); g.save(); g.translate(x, y); g.scale(r * s, s);
      if (tram) { kasten(g, "#2b6a58", -1.15, -0.52, 2.3, 0.42, 0.06); kasten(g, f, -1.15, -0.34, 2.3, 0.07); for (let i = 0; i < 7; i += 1) kasten(g, licht.nacht > 0.4 ? "#ffe3a0" : "#bfe0ee", -1.05 + i * 0.3, -0.48, 0.22, 0.13); strich(g, "#2b2e42", 0.02, 0, -0.52, 0.1, -0.66, -0.06, -0.72); } else { kasten(g, f, -l / 2, -0.19, l, 0.13, 0.04); vieleck(g, f, -l * 0.34, -0.18, -l * 0.2, -0.31, l * 0.16, -0.31, l * 0.3, -0.18); vieleck(g, licht.nacht > 0.4 ? "#ffe3a0" : "#cfe8f2", -l * 0.27, -0.19, -l * 0.17, -0.285, l * 0.13, -0.285, l * 0.23, -0.19); if (licht.nacht > 0.3) vieleck(g, `rgba(255,236,170,${0.4 * licht.nacht})`, l / 2, -0.15, l / 2 + 0.8, -0.02, l / 2 + 0.8, -0.26); }
      for (const w of tram ? [-0.85, -0.6, 0.6, 0.85] : [-l * 0.28, l * 0.28]) { kreis(g, "#17141f", w, -0.06, 0.065); kreis(g, "#8a8fa3", w, -0.06, 0.025); } g.restore();
    }
  }
  // Unter dem Haus fährt ab und zu die U-Bahn
  function untergrund(t) {
    const s = view.s, h = view.boden * 0.5, y = view.cssH - h - 2; const u = (t * 0.9) % 22 - 2, x = view.cssW + s - u * s * 2.6; if (x > view.cssW || x < -s * 7) return;
    for (let i = 0; i < 3; i += 1) { const a = x + i * s * 2.1; kasten(g, "#c9503c", a, y, s * 2, h * 0.9, h * 0.25); kasten(g, "#f4ead0", a, y + h * 0.52, s * 2, h * 0.1); for (let k = 0; k < 5; k += 1) kasten(g, "#ffe3a0", a + s * (0.15 + k * 0.36), y + h * 0.16, s * 0.25, h * 0.3); }
  }
  // Wer hier arbeitet oder zu Besuch ist: Leben in den Zimmern
  const BEW = [
    (t, y) => bew(4, 0, 1.64, y + 0.175, { t, steht: true, dir: Math.sin(t * 0.3) > 0 ? 1 : -1 }), (t, y) => { bew(5, 1, 1.48, y + 0.175, { t, dir: -1, steht: true }); const [x, k] = zuBild(1.462, y + 0.84), s = view.s; kasten(g, "#fff", x - s * 0.06, k - s * 0.1, s * 0.12, s * 0.12, s * 0.02); kreis(g, "#fff", x, k - s * 0.1, s * 0.085, s * 0.05); if (Math.random() < 0.1) teil(1.1 + Math.random() * 0.55, y + 0.5, 0, 0.16, 1, 0.045, "rgba(255,255,255,.35)", { bremse: 0.3 }); },
    (t, y) => bew(13, 2, 1.72, y + 0.02, { t, dir: -1, traegt: "tippt" }), (t, y) => { bew(18, 3, 2.1, y, { t, dir: -1, traegt: Math.sin(t * 0.7) > 0 ? "tippt" : "" }); },
    (t, y) => { yoga(1.2, y, t, 9); yoga(1.9, y, t, 1); yoga(2.62, y, t, 20); }, (t, y) => bew(3, 5, 1.82, y, { t, dir: Math.sin(t * 0.22) > 0 ? 1 : -1, geh: -1 }),
    (t, y) => { const u = Math.sin(t * 0.8) * 0.3; bew(21, 6, 1.5 + u, y, { t, dir: 1, geh: t * 5 }); bew(6, 6, 1.72 + u, y, { t, dir: -1, geh: t * 5 + 1 }); disco(y, t); }, (t, y) => { bew(16, 7, 1.36, y + 0.18, { t, steht: true, dir: Math.sin(t * 0.5) > 0 ? 1 : -1, traegt: Math.sin(t * 0.9) > 0.2 ? "mixt" : "" }); bew(17, 7, 2.1, y + 0.1, { t, dir: -1 }); },
  ];
  const bew = (nr, farbe, x, y, o) => mensch(LOOKS[nr], farbe, x, y, { geh: -1, u: 0, leer: true, ganz: true, ...o });
  function yoga(x, y, t, nr) { const L = LOOKS[nr], [bx, by] = zuBild(x, y), h = view.s * GROSS * 0.95, w = weich(0.5 + 0.9 * Math.sin(t * 0.6)); g.save(); g.translate(bx, by); g.scale(h, h); g.lineCap = g.lineJoin = "round"; const f = heller(FARBE[4], 0.22); glied(L.hose, 0.075, 0, -0.42, lerp(0.02, -0.16, w), -0.24, lerp(0.05, 0.02, w), lerp(-0.02, -0.2, w)); glied(L.hose, 0.075, 0, -0.42, 0, -0.22, 0, -0.02); strich(g, f, 0.17, 0, -0.44, 0, -0.62); glied(f, 0.06, -0.07, -0.66, lerp(-0.2, -0.15, w), lerp(-0.6, -0.82, w), lerp(-0.3, 0, w), lerp(-0.66, -1.02, w)); glied(f, 0.06, 0.07, -0.66, lerp(0.2, 0.15, w), lerp(-0.6, -0.82, w), lerp(0.3, 0, w), lerp(-0.66, -1.02, w)); const K_ = KOEPFE[nr], e = K_.e * KOPF_R; g.drawImage(K_.c, -e / 2, -0.83 - e / 2, e, e); strich(g, "#2a1622", 0.016, 0.03, -0.825, 0.065, -0.82); strich(g, "#2a1622", 0.016, 0.09, -0.82, 0.125, -0.825); g.restore(); }
  function disco(y, t) { const [x, k] = zuBild(1.9, y + 0.78), s = view.s; strich(g, "#3a2a48", 1, x, k - s * 0.12, x, k); kreis(g, "#aab6d6", x, k, s * 0.075); for (let i = 0; i < 9; i += 1) { const u = ((i * 0.37 + t * 0.25) % 1) * 2 - 1, v = ((i * 0.53) % 1) * 2 - 1; if (u * u + v * v < 0.8) kasten(g, i % 3 ? "#eef3ff" : "#ffd9ec", x + u * s * 0.06, k + v * s * 0.06, s * 0.02, s * 0.02); } }
  function bewohner(S, t) { for (let i = 0; i < S.n; i += 1) BEW[i](t + i * 3, i); }
  // Türen zum Gang: Sie gleiten nach oben weg
  function tuerenHinten(S) {
    const s = view.s; for (let i = 0; i < S.n; i += 1) { const o = TUER[i], [x0, y0] = zuBild(-HAUS.schacht - 0.045, i + 0.76), [x1] = zuBild(HAUS.schacht + 0.005, i), h = s * 0.76 * (1 - o), f = i === 7 ? "#4a4f74" : i === 3 ? "#9fc9c1" : heller(FARBE[i], 0.12); for (const x of [x0, x1]) { kasten(g, f, x, y0, s * 0.04, h); kasten(g, "rgba(20,10,40,.28)", x + s * 0.026, y0, s * 0.014, h); } if (o > 0.05) { g.fillStyle = `rgba(255,226,160,${0.34 * o})`; const [lx, ly] = zuBild(-HAUS.schacht, i); g.beginPath(); g.moveTo(lx, ly - s * 0.7); g.lineTo(lx - s * 0.55, ly); g.lineTo(lx, ly); const [mx] = zuBild(HAUS.schacht, i); g.moveTo(mx, ly - s * 0.7); g.lineTo(mx + s * 0.55, ly); g.lineTo(mx, ly); g.fill(); } }
  }
  // Seile, Gegengewicht und die Kabine mit allen, die drin sind
  function maleSchacht(S, y, f, B) {
    const s = view.s, [x0, yb] = zuBild(-0.645, y), b = s * 1.29, h = s * 0.87, yt = yb - h, oben = zuBild(0, S.n + B.dach + 0.36)[1]; const gy = zuBild(0, S.n - 1 - y)[1];
    strich(g, "#8b88a0", Math.max(1, s * 0.014), x0 + b * 0.88, zuBild(0, S.n)[1], x0 + b * 0.88, gy - s * 0.66); kasten(g, "#565a70", x0 + b * 0.8, gy - s * 0.66, b * 0.16, s * 0.5, 2); for (let i = 0; i < 3; i += 1) kasten(g, "#70758e", x0 + b * 0.815, gy - s * (0.61 - i * 0.15), b * 0.13, s * 0.11);
    g.strokeStyle = "#a5a2b8"; g.lineWidth = Math.max(1, s * 0.016); g.beginPath(); for (const d of [-0.05, 0.05]) { const [cx] = zuBild(d, 0); g.moveTo(cx, oben + s * 0.13); g.lineTo(cx, yt - s * 0.05); } g.stroke();
    // Kabine: Holz, Messing, ein Spiegel, warmes Licht
    kasten(g, "#4b4038", x0 + b * 0.38, yt - s * 0.06, b * 0.24, s * 0.07); kasten(g, verlauf(g, 0, yt, 0, yb, "#ffe9bd", "#f0c487", "#c98d54"), x0, yt, b, h); for (let i = 1; i < 5; i += 1) kasten(g, "rgba(140,80,30,.2)", x0 + b * i / 5, yt, Math.max(1, s * 0.01), h); kasten(g, "rgba(150,90,40,.28)", x0, yb - s * 0.33, b, s * 0.02); kasten(g, "#dcebf0", x0 + b * 0.3, yt + s * 0.14, b * 0.4, s * 0.34, 2); vieleck(g, "rgba(255,255,255,.7)", x0 + b * 0.36, yt + s * 0.48, x0 + b * 0.48, yt + s * 0.14, x0 + b * 0.54, yt + s * 0.14, x0 + b * 0.42, yt + s * 0.48);
    kasten(g, "#8a5a34", x0, yt, b, s * 0.05); kasten(g, "#fffbe6", x0 + b * 0.14, yt + s * 0.045, b * 0.72, s * 0.022);
    // Sechs Haltegriffe: So viele haben Platz.
    g.lineWidth = Math.max(1, s * 0.014); for (let i = 0; i < K.PLAETZE; i += 1) { const voll = i < S.platz, hx = zuBild(0.6 - (i + 0.5) * SITZ, 0)[0], w = voll ? 0 : Math.sin(state.zeit * 2 + i) * 0.03 * s + (S.y - S.py) * s * 0.3; strich(g, "#7a4a2a", g.lineWidth, hx, yt + s * 0.05, hx + w, yt + s * 0.13); g.beginPath(); g.arc(hx + w, yt + s * 0.155, s * 0.026, 0, TAU); g.stroke(); }
    for (let i = S.kabine.length - 1; i >= 0; i -= 1) { const v = LEUTE.get(S.kabine[i].nr); if (v) maleLeute(v, v.x, y, { ganz: true }); }
    kasten(g, verlauf(g, 0, yb, 0, yb + s * 0.07, "#d9a441", "#8a5a24"), x0 - s * 0.015, yb - s * 0.005, b + s * 0.03, s * 0.065); for (const x of [x0 - s * 0.02, x0 + b - s * 0.015]) kasten(g, verlauf(g, x, 0, x + s * 0.035, 0, "#f6d98a", "#a8772e"), x, yt - s * 0.01, s * 0.035, s * 0.16); void f;
  }
  const zielHoch = (S) => (S.kran && S.n < K.STOECKE && S.tick - S.kran <= K.KRAN ? S.n + 1 : S.n);
  // Was sich nur im Bild bewegt: Kamera, Türen, Leute, Licht
  function bildTakt(S, dt, gleich) {
    const z = zielHoch(S); if (Math.abs(view.n - z) > 0.001 || gleich) { const vor = view.s; view.n = gleich ? z : Math.abs(z - view.n) < 0.004 ? z : view.n + (z - view.n) * (1 - Math.exp(-dt * 3.4)); const h0 = zuWelt(0, finger.y)[1]; planen(); if (finger.id !== null && vor !== view.s) finger.versatz += h0 - zuWelt(0, finger.y)[1]; }
    lichtBei(S.tick / kern.HZ); const auf = S.halt >= 0 && !S.aus ? clamp(S.tuer / K.TUER, 0, 1) : S.aus && S.halt >= 0 ? 1 : 0; for (let i = 0; i < K.STOECKE; i += 1) { const zi = i === S.halt ? auf : 0; TUER[i] = gleich ? zi : zi > TUER[i] ? zi : Math.max(zi, TUER[i] - dt * 9); }
    kranHoch = gleich ? (S.n < K.STOECKE ? 1 : 0) : clamp(kranHoch + (S.n < K.STOECKE ? dt : -dt * 0.35), 0, 1); leuteTakt(S, S.aus ? 0 : dt, gleich); if (S.aus && S.ende) endeTakt(S, dt);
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
    if (Math.random() < dt * 16) teil(v.x + zufallig(-0.06, 0.06), v.y + 0.62, zufallig(-0.4, 0.4), 0.5, 0.5, 0.045, "rgba(255,255,255,.9)", { bremse: 2 });
    const WEG_X = HAUS.gang - 0.02; if (t < 0.5) { v.dir = t < 0.34 ? 1 : -1; return; }
    if (v.x > WEG_X && !v.stufe) {
      const vor = v.x; v.x = Math.max(WEG_X, v.x - dt * 2.5); v.dir = -1; v.geh = Math.max(0, v.geh) + dt * 30;
      for (const w of LEUTE.values()) if (w !== v && w.wo === "stock" && w.f === E.f && w.x < vor + 0.05 && w.x >= v.x - 0.2 && !w.gestossen) { w.gestossen = true; w.kippV = -5 - Math.random() * 3; w.dir = -1; ton("stosszeit.rempler", { hoehe: zufallig(0.9, 1.15) }, 60); for (let i = 0; i < 5; i += 1) teil(w.x, E.f + 0.4, zufallig(-1, 0.4), zufallig(0.6, 1.5), 1, 0.05, "#fbf6ea", { fall: -2.4, bremse: 0.9, eckig: true, w: Math.random() * 6, wd: zufallig(-8, 8) }); }
      if (v.x <= WEG_X) { v.stufe = 0.001; ruck(0.55); ton("stosszeit.tuer"); funken(WEG_X, E.f + 0.3, 8, 0.8, "rgba(230,225,215,.8)", { leben: 0.6, r: 0.05 }); } return;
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
        const v = LEUTE.get(e.p.nr); if (v) { v.wo = "raus"; v.f = e.f; v.x = Math.max(v.x, 0.3); v.ziel = 1.25 + ((e.p.wer >> 3) % 100) / 100 * 1.5; v.raus = 0; v.weg = 0; v.froh = e.reihe >= 3 ? 1 : 0; v.u = 0; }
        if (!state.stumm && !state.demo) { if (fuhre && fuhre.f === e.f && fuhre.nr < e.reihe && fuhre.t < 0.9) { fuhre.summe += e.gibt; fuhre.nr = e.reihe; fuhre.t = 0; } else fuhre = { f: e.f, summe: e.gibt, nr: e.reihe, t: 0 }; }
        ton("stosszeit.raus", { hoehe: LEITER[Math.min(6, e.reihe - 1)] }, 20); if (e.reihe >= 5) { funken(0.95, e.f + 0.5, 7, 0.9, heller(FARBE[e.f], 0.3), { leben: 0.7, r: 0.05, fall: -1.4, eckig: true }); } if (e.p.bonus) { funken(1, e.f + 0.5, 10, 1, MESSING, { leben: 0.8, r: 0.045, fall: -1.2, eckig: true }); ton("stosszeit.bonus"); }
      } else if (e.art === "rein") ton("stosszeit.rein", { hoehe: 0.92 + (e.p.wer % 5) * 0.04 }, 30);
      else if (e.art === "auf") ton("stosszeit.auf"); else if (e.art === "ab") { if (e.war > 6) ton("stosszeit.zu", {}, 120); }
      else if (e.art === "kran") ton("stosszeit.kran"); else if (e.art === "stock") { ton("stosszeit.stock"); ruck(0.5); for (let i = 0; i < 16; i += 1) teil(zufallig(Math.max(view.x0, HAUS.links), Math.min(view.x1, HAUS.rechts)), e.f + 0.02, zufallig(-0.5, 0.5), zufallig(0.05, 0.5), 0.9, 0.09, "rgba(236,226,208,.75)", { bremse: 2 }); zittern(18); }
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
    if (state.phase === "bereit") { if (!shell.live) { losGehts(); fingerAn(event.pointerId, ...ortIm(event), true); } return; }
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
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); }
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
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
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
    promptEl = shell.el("p", "cm-prompt stz-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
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
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer in der ersten halben Minute kommt, woher und wohin – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), H = { a: 0, b: 0, c: 0 }, l = []; for (let i = 0; i < 1800 && !S.aus; i += 1) { kern.schritt(S, H); for (const e of S.ereignis) if (e.art === "kommt") l.push(`${e.p.von}>${e.p.nach}${e.p.art[0]}${e.p.wer % 24}`); S.ereignis.length = 0; } return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappStosszeit = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, grundText, LEUTE, FARBE,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
