/*
 * doppelschloss-logik.js – Schloss mit zwei Stockwerken: das Spiel ohne Bild.
 * ---------------------------------------------------------------------------
 * Ein Schloss, zwei Stockwerke mit demselben Grundriss: Tablet a zeigt oben
 * (Platz 0 und 1), Tablet b unten (Platz 2 und 3). Platten und Kurbeln oben
 * öffnen Tore unten und umgekehrt. Am Schluss müssen alle vier ans Ziel.
 *
 * Wer bestimmt was: Wo ein Tier steht, sagt sein eigenes Tablet (setze:
 * [x, y, kurbel, sprung, lichtX, lichtY]). Alles andere – Tore, Schlüssel,
 * Geister, Wasser – rechnet Tablet a. Schickt Tablet a ein Tier irgendwohin
 * zurück («Huch!»), zählt es w.hin[platz][0] hoch; was danach noch mit der
 * alten Nummer kommt, gilt nicht.
 *
 * Die Pläne sind Buchstabenbilder, 15 × 9, oben und unten gleich gross:
 *   #  Wand                 .  Boden            &  Möbel (kein Durchgang)
 *   0–3 Start von Platz 0–3                      Z  Ziel (alle vier)
 *   a–h Platte oder Kurbel  A–H ihr Tor          *  Kristall
 *   5–8 Tor nur für das Tier, das auf Platz 0–3 angefangen hat
 *   k n Schlüssel           K N ihr Schloss      o  Schacht (beide Stockwerke)
 *   l  Lift (beide)         x  Pupskissen, zu sehen nur im anderen Stockwerk
 *   s  Laterne              S  Schreckgespenst: weicht nur dem Licht von drüben
 *   m  Spieldose            M  Drachenfeuer, solange er wach ist
 *   v  Ventil               y  Leck (das Ventil dazu ist im anderen Stockwerk)
 *   t  Bildplatte           W  Tor, das erst nach dem Ereignis aufgeht
 *   %  hier liegt der Drache
 *
 * Jede Etappe hat zwei Säle; stehen alle vier am Ziel, geht es in den
 * nächsten. Ein Saal kann noch sagen: kurbel (diese Buchstaben sind Kurbeln
 * statt Platten), beide (diese Tore brauchen alle ihre Geräte zugleich),
 * bleibt (einmal offen, immer offen), dunkel, geister, flieht (der Schlüssel
 * flattert davon), drache, ereignis ("wasser" oder "tanz").
 *
 * Kein Plan darf eine Sackgasse haben: loeser() geht jeden Stand durch, den
 * es geben kann, und scripts/check-doppelschloss.mjs prüft, dass von überall
 * ein Weg ans Ziel und zu jedem Kristall führt. Denselben Löser fragt Robi,
 * was als Nächstes dran ist – und der Hinweis, wenn sich nichts mehr tut.
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;
  const { klemm, misch, zufall, wuerfel, mischen, effekt } = K;

  const BR = 15;
  const HO = 9;
  const RAND = 0.27;            // so dick ist ein Tier
  const TEMPO = 4.4;            // Felder je Sekunde
  const AUF = 0.5;              // so weit muss ein Tor offen sein
  const KURBEL_WEIT = 1.7;      // so weit weg darf der Finger beim Kurbeln sein

  const etappen = [
    { name: "Eingangshalle", symbol: "\u{1F6AA}", satz: "e1", zeit: 75, saele: [
      {
        oben: [
          "###############",
          "#*...#..*.#...#",
          "#0..aC..e.G..Z#",
          "#....#....#..*#",
          "###########...#",
          "#....#....#...#",
          "#1...B..d.F..Z#",
          "#*...#*...#h..#",
          "###############"],
        unten: [
          "###############",
          "#....#*...#g..#",
          "#2...A..c.E..Z#",
          "#*...#....#...#",
          "###########..*#",
          "#*...#..*.#...#",
          "#3..bD..f.H..Z#",
          "#....#....#...#",
          "###############"] },
      { beide: "ABCD",
        oben: [
          "###############",
          "#a..#..*.c#..*#",
          "#0..#..#..#...#",
          "#...B..&..D..Z#",
          "#.*.B..&..D..*#",
          "#...B..&..D..Z#",
          "#1..#..#..#...#",
          "#a..#c..*.#...#",
          "###############"],
        unten: [
          "###############",
          "#*..#b....#..d#",
          "#2..#..&..#...#",
          "#...A..#..C..Z#",
          "#.&.A..#..C...#",
          "#...A..#..C..Z#",
          "#3..#..&..#...#",
          "#..*#b.*..#*.d#",
          "###############"] }] },
    { name: "Kurbelkeller", symbol: "\u2699\uFE0F", satz: "e2", zeit: 80, saele: [
      { kurbel: "abcdef", beide: "EF",
        oben: [
          "###############",
          "#..*#....E..*.#",
          "#0.a#.e..#....#",
          "#...C....#..Z.#",
          "#####..d.##..&#",
          "#...B....#..Z.#",
          "#1..#....#f...#",
          "#*..#*...F....#",
          "###############"],
        unten: [
          "###############",
          "#*..#*...F....#",
          "#2..#....#f...#",
          "#...A....#..Z.#",
          "#####..c.##..&#",
          "#...D....#..Z.#",
          "#3.b#.e..#....#",
          "#..*#....E..*.#",
          "###############"] },
      { kurbel: "abcd", beide: "ABCD",
        oben: [
          "###############",
          "#*..#..*..#..*#",
          "#0..A..&..C...#",
          "#...#.....#..Z#",
          "#a.&#..c.&#&.d#",
          "#...#.....#..Z#",
          "#1..B..&..D...#",
          "#*..#b....#*..#",
          "###############"],
        unten: [
          "###############",
          "#..a#.b..*#...#",
          "#2..A.....C..Z#",
          "#..*#..&..#..*#",
          "#&..###.###..&#",
          "#...#..&..#*..#",
          "#3..B.....D..Z#",
          "#*..#*...c#d..#",
          "###############"] }] },
    { name: "Der freche Schlüssel", symbol: "\u{1F5DD}\uFE0F", satz: "e3", zeit: 90, saele: [
      { kurbel: "abc",
        oben: [
          "###############",
          "#...#....#....#",
          "#0..A..k.B..n.#",
          "#*..#....#*...#",
          "#.c.##o#####N##",
          "#...#.*.......#",
          "#1..#..e...Z..#",
          "#..*#&......Z.#",
          "###############"],
        unten: [
          "###############",
          "#...#..a.#...*#",
          "#2..C....K..b.#",
          "#...#....#....#",
          "#.a.##o#####E##",
          "#...#....*....#",
          "#3..#......Z..#",
          "#*..#*.....&Z.#",
          "###############"] },
      { flieht: 1,
        oben: [
          "###############",
          "#*..#.k.....*.#",
          "#0..#..&..&...#",
          "#.............#",
          "#1..&..o..&...#",
          "#.............#",
          "#.#####N#####.#",
          "#*#*..Z.Z..*#*#",
          "###############"],
        unten: [
          "###############",
          "#*#*..Z.Z..*#*#",
          "#.#####K#####.#",
          "#.............#",
          "#2..&..o..&...#",
          "#.............#",
          "#3..&..#..&.n.#",
          "#*.....#.....*#",
          "###############"] }] },
    { name: "Pst, Geister!", symbol: "\u{1F47B}", satz: "e4", zeit: 90, saele: [
      { durch: 1,
      geister: [
          { s: 0, weg: [[3, 3], [11, 3]], tempo: 2.1 }, { s: 0, weg: [[11, 6], [4, 6]], tempo: 1.8 },
          { s: 1, weg: [[11, 2], [3, 2]], tempo: 1.9 }, { s: 1, weg: [[4, 5], [11, 5]], tempo: 2.1 }],
        oben: [
          "###############",
          "#..#*#.#*#.#..#",
          "#0.#.#.#.#.#..#",
          "#.............#",
          "#..#.#.#.#.#.Z#",
          "#..#####*###.Z#",
          "#1............#",
          "#.*##.##.##.*.#",
          "###############"],
        unten: [
          "###############",
          "#.*##.##.##.*.#",
          "#2............#",
          "#..###*#####.Z#",
          "#..#.#.#.#.#.Z#",
          "#3............#",
          "#..#.#.#.#.#..#",
          "#..#*#.#*#.#..#",
          "###############"] },
      { durch: 1, geister: [
          { s: 0, weg: [[5, 1], [9, 1], [9, 3], [5, 3], [5, 1]], tempo: 2.3, kreis: 1 }, { s: 0, weg: [[9, 7], [5, 7], [5, 5], [9, 5], [9, 7]], tempo: 2.3, kreis: 1 },
          { s: 1, weg: [[5, 1], [5, 7]], tempo: 2.2 }, { s: 1, weg: [[9, 7], [9, 1]], tempo: 2.2 }],
        oben: [
          "###############",
          "#0.*#.....#..*#",
          "#...A.&*&.B...#",
          "#...#.....#..Z#",
          "#.c.#..d..#.d.#",
          "#...#.....#..Z#",
          "#1..A.&*&.B...#",
          "#*..#.....#*..#",
          "###############"],
        unten: [
          "###############",
          "#*..#..a..#*..#",
          "#2..C..&..D..Z#",
          "#...#.#*#.#...#",
          "#.*.#.....#.b.#",
          "#...#.#*#.#...#",
          "#3..C..&..D..Z#",
          "#..*#..a..#..*#",
          "###############"] }] },
    { name: "Im Dunkeln", symbol: "\u{1F526}", satz: "e5", zeit: 110, saele: [
      { dunkel: 1, durch: 1,
        oben: [
          "###############",
          "#..*#.*.#..*..#",
          "#0..#...#.###.#",
          "#.s.S...S...Z.#",
          "#...#...#.###.#",
          "#1..#.s.#...Z.#",
          "#...#...#.###.#",
          "#*..#*..#..*..#",
          "###############"],
        unten: [
          "###############",
          "#*..#..*#.*...#",
          "#...#...#.##..#",
          "#2..#.s.#...Z.#",
          "#...#...#.##.s#",
          "#3..S...S...Z.#",
          "#...#...#.##..#",
          "#..*#*..#.*...#",
          "###############"] },
      { dunkel: 1, durch: 1,
        oben: [
          "###############",
          "#0..S..*..S..*#",
          "#.#.#####.#...#",
          "#.#.#*..#.#.Z.#",
          "#.s.S.s.S.#####",
          "#.#.#..*#.#.Z.#",
          "#.#.#####.#...#",
          "#1..S..*..S..*#",
          "###############"],
        unten: [
          "###############",
          "#..*#..*..#..*#",
          "#.2.S..s..S.Z.#",
          "#.###.###.###.#",
          "#.s.#.*.*.#.s.#",
          "#.###.###.###.#",
          "#.3.S.....S.Z.#",
          "#..*#..*..#..*#",
          "###############"] }] },
    { name: "Der Zauberlift", symbol: "\u{1F6D7}", satz: "e6", zeit: 110, saele: [
      {
        oben: [
          "###############",
          "#*.a#.....#..*#",
          "#...7..0..C...#",
          "#.*.#.....#.Z.#",
          "#####..l..#...#",
          "#.*.#.....#.Z.#",
          "#...8..1..#..a#",
          "#*..#..*..#...#",
          "###############"],
        unten: [
          "###############",
          "#...#..*..#...#",
          "#*..6..2..#..c#",
          "#.*.#.....#.Z.#",
          "#####..l..#...#",
          "#.*.#.....#.Z.#",
          "#...5..3..A...#",
          "#*.c#.....#..*#",
          "###############"] },
      {
        oben: [
          "###############",
          "#*..#..0..#..*#",
          "#.Z.7.....8.Z.#",
          "#...#.....#...#",
          "#####..l..#####",
          "#.*.#.....#.*.#",
          "#.a.......B...#",
          "#...#*.1.*#..*#",
          "###############"],
        unten: [
          "###############",
          "#...#*.2.*#..*#",
          "#.b.......A...#",
          "#.*.#.....#.*.#",
          "#####..l..#####",
          "#...#.....#...#",
          "#.Z.5.....6.Z.#",
          "#*..#..3..#..*#",
          "###############"] }] },
    { name: "Pupskissen", symbol: "\u{1F4A8}", satz: "e7", zeit: 85, saele: [
      { durch: 1, kurbel: "ab",
        oben: [
          "###############",
          "#*....#....x.*#",
          "#0...x#..x..x.#",
          "#...x.B.x..xZ.#",
          "#a.&..#x.&..x.#",
          "#.x...#....xZ.#",
          "#1.x..#..xx...#",
          "#*....#*......#",
          "###############"],
        unten: [
          "###############",
          "#.....#..x...*#",
          "#2...x#...x.Z.#",
          "#.x.x.A.x..x..#",
          "#..&..#x.&..x.#",
          "#..x..#....xZ.#",
          "#3.x..#..xx...#",
          "#*....#b*.....#",
          "###############"] },
      { durch: 1,
        oben: [
          "###############",
          "#0..x...*....*#",
          "#..x..x.xxx.*.#",
          "#.x..xkx......#",
          "#..&.x....##N##",
          "#..x..xo..#...#",
          "#...x..x..#.Z.#",
          "#1..*...x*#.Z.#",
          "###############"],
        unten: [
          "###############",
          "#2..*x...*#.Z.#",
          "#.x.x..x..#.Z.#",
          "#x..x.xo..#...#",
          "#..&...x..##K##",
          "#..x..x..x....#",
          "#.x..xn.x...*.#",
          "#3..x...*....*#",
          "###############"] }] },
    { name: "Der schlafende Drache", symbol: "\u{1F409}", satz: "e8", zeit: 100, saele: [
      { kurbel: "abc", drache: { s: 1, saal: [5, 2], ort: [7, 4], b: 3, h: 2 },
        oben: [
          "###############",
          "#..*#....#....#",
          "#0..A..*.B..Z.#",
          "#...#....#....#",
          "#.m.#.m..##c###",
          "#...#....#....#",
          "#1..A....B..Z.#",
          "#*..#..*.#*...#",
          "###############"],
        unten: [
          "###############",
          "#*..#.*..#....#",
          "#2..M....M..Z.#",
          "#...#....#.b..#",
          "#...#.%%%#C####",
          "#.a.#.%%%#....#",
          "#3..M....M..Z.#",
          "#..*#..*.#*.b.#",
          "###############"] },
      { kurbel: "abc", beide: "M", drache: { s: 0, saal: [5, 2], ort: [7, 4], b: 3, h: 2 },
        oben: [
          "###############",
          "#*..#.*..*#..*#",
          "#0..M.....C...#",
          "#...#.%%%.#..Z#",
          "#.a.#.%%%.#.b.#",
          "#...#.%%%.#..Z#",
          "#1..M.....C...#",
          "#..*#*..*.#*..#",
          "###############"],
        unten: [
          "###############",
          "#..*#..m..#..*#",
          "#2..A.....B..Z#",
          "#...#..*..#...#",
          "#.&.###.###.&.#",
          "#...#..*..#...#",
          "#3..A.....B..Z#",
          "#*..#.cm..#*..#",
          "###############"] }] },
    { name: "Die Badewanne", symbol: "\u{1F6C1}", satz: "e9", zeit: 110, saele: [
      { kurbel: "cd",
        oben: [
          "###############",
          "#*..#..*.g#..*#",
          "#0..A..&..E...#",
          "#..b#.....#..Z#",
          "#&###########.#",
          "#..d#.....#..Z#",
          "#1..C..&..F...#",
          "#*..#.h..*#*..#",
          "###############"],
        unten: [
          "###############",
          "#..a#a.*..#..*#",
          "#2..B..&..G..Z#",
          "#*..#.....#..e#",
          "#&###########.#",
          "#*..#.....#..f#",
          "#3..D..&..H..Z#",
          "#..c#..*.c#*..#",
          "###############"] },
      { ereignis: "wasser",
        oben: [
          "###############",
          "#.v...y.y..v..#",
          "#...#..*..#...#",
          "#0..#.....#..*#",
          "#y..W.Z.Z.W..y#",
          "#1..#.....#...#",
          "#*..#.....#...#",
          "#..v...*....v.#",
          "###############"],
        unten: [
          "###############",
          "#y....v..v...y#",
          "#...#.....#..*#",
          "#2..#.....#...#",
          "#v..W.Z.Z.W..v#",
          "#3..#.....#...#",
          "#...#..*..#...#",
          "#*.y.......y..#",
          "###############"] }] },
    { name: "Der Zaubersaal", symbol: "\u{1F451}", satz: "e10", zeit: 115, saele: [
      { kurbel: "a",
        oben: [
          "###############",
          "#*..#..0..#..*#",
          "#.k.7..&..K.Z.#",
          "#...#.....#..b#",
          "####...l...####",
          "#...#.....#..b#",
          "#.*.8..&..A.Z.#",
          "#*..#*.1.*#..*#",
          "###############"],
        unten: [
          "###############",
          "#*..#*.2.*#..*#",
          "#...6..&..#.Z.#",
          "#.*.#.....#...#",
          "####...l...##.#",
          "#..*#.....#...#",
          "#.a.5..&..B.Z.#",
          "#...#..3..#..*#",
          "###############"] },
      { ereignis: "tanz", kurbel: "ab",
        oben: [
          "###############",
          "#0.a#.t...t.#.#",
          "#...B....*..#Z#",
          "#...#.t...t.W.#",
          "#*..#.......#.#",
          "#...#.t...t.W.#",
          "#1..B..*....#Z#",
          "#...#.t...t.#.#",
          "###############"],
        unten: [
          "###############",
          "#...#.t...t.#.#",
          "#2..A....*..#Z#",
          "#...#.t...t.W.#",
          "#*..#b......#.#",
          "#...#.t...t.W.#",
          "#3..A..*....#Z#",
          "#.a.#.t...t.#.#",
          "###############"] }] },
  ];

  const saetze = {
    "e1": "Steh auf eine Platte, dann geht im anderen Stockwerk ein Tor auf!",
    "e2": "Dreht die Kurbeln mit dem Finger im Kreis!",
    "e3": "Werft den Schlüssel durch den Schacht!",
    "e4": "Pst, Geister! Ihr seht nur die Geister vom anderen Stockwerk. Warnt euch!",
    "e5": "Leuchtet den anderen den Weg, dann verschwindet das Gespenst!",
    "e6": "Stellt euch beide auf den Lift, oben und unten. Hui!",
    "e7": "Vorsicht, Pupskissen! Nur das andere Stockwerk sieht sie.",
    "e8": "Der Drache schläft nur, solange die Spieldose spielt.",
    "e9": "Hilfe, überall Wasser! Ruft, welches Ventil die anderen zudrehen müssen!",
    "e10": "Der letzte Saal! Ruft den anderen zu, auf welche Bilder sie stehen müssen!",
    "ziel": "Jetzt alle vier zum goldenen Tor!",
    "drache": "Hatschi! Der Drache ist aufgewacht.",
    "wasser": "Achtung, das Wasser schwappt über!",
    "schatz": "Der Schatz! Und jetzt fliegen wir!",
  };

  // ---------------------------------------------------------------------------
  // Aus dem Buchstabenbild eine Karte
  // ---------------------------------------------------------------------------
  const karten = new Map();
  const nr = (x, y) => y * BR + x;
  function karte(etappe, saal = 0) {
    const name = etappe * 10 + saal;
    if (karten.has(name)) return karten.get(name);
    const E = etappen[etappe].saele[saal];
    const k = {
      name, etappe, saal, E, wand: [[], []], start: [], ziel: [[], []], tore: [], geraete: [], kristalle: [], schaechte: [], schluessel: [], schloesser: [],
      farbtore: [], lift: null, fallen: [], laternen: [], ventile: [[], []], lecks: [[], []], bilder: [[], []], moebel: [], flach: [new Set(), new Set()], drache: E.drache || null,
      tor: [new Int8Array(BR * HO).fill(-1), new Int8Array(BR * HO).fill(-1)], region: [new Int8Array(BR * HO).fill(-1), new Int8Array(BR * HO).fill(-1)],
      ereignis: E.ereignis || "", geister: E.geister || [],
    };
    // tore: { art: platte|kurbel|gespenst|feuer|ereignis|schloss|farbe, felder, geraete, beide, z }
    const torVon = new Map();
    const torFuer = (schluessel, art, z) => {
      if (!torVon.has(schluessel)) { torVon.set(schluessel, k.tore.length); k.tore.push({ schluessel, art, felder: [], geraete: [], beide: Boolean(E.beide?.includes(schluessel)), bleibt: Boolean(E.bleibt?.includes(schluessel)), z }); }
      return k.tore[torVon.get(schluessel)];
    };
    const PAARE = "abcdefgh";
    [E.oben, E.unten].forEach((zeilen, s) => zeilen.forEach((zeile, y) => {
      for (let x = 0; x < BR; x += 1) {
        const c = zeile[x] || "#";
        const i = nr(x, y);
        k.wand[s][i] = c === "#" || c === "&" || c === "%" ? 1 : 0;
        if (c === "&") k.moebel.push({ s, x, y });
        if (c === "&" || c === "%") k.flach[s].add(i);
        const p = PAARE.indexOf(c);
        const t = PAARE.indexOf(c.toLowerCase());
        if (p >= 0) k.geraete.push({ s, x, y, art: E.kurbel?.includes(c) ? "kurbel" : "platte", tor: c.toUpperCase(), z: p });
        else if (t >= 0) torFuer(c, "tor", t).felder.push({ s, x, y });
        else if (c >= "0" && c <= "3") k.start[Number(c)] = [x, y];
        else if (c >= "5" && c <= "8") torFuer(`${c}${s}${x}${y}`, "farbe", Number(c) - 5).felder.push({ s, x, y });
        else if (c === "Z") k.ziel[s].push([x, y]);
        else if (c === "*") k.kristalle.push({ s, x, y });
        else if (c === "k" || c === "n") k.schluessel[c === "k" ? 0 : 1] = { s, x, y };
        else if (c === "K" || c === "N") torFuer(c, "schloss", c === "K" ? 0 : 1).felder.push({ s, x, y });
        else if (c === "o") { if (s === 0) k.schaechte.push([x, y]); } else if (c === "l") k.lift = [x, y];
        else if (c === "x") k.fallen.push({ s, x, y });
        else if (c === "s") { k.laternen.push(k.geraete.length); k.geraete.push({ s, x, y, art: "laterne", tor: "", z: 0 }); } else if (c === "S") torFuer(`S${s}${x}${y}`, "gespenst", 0).felder.push({ s, x, y });
        else if (c === "m") k.geraete.push({ s, x, y, art: "spieldose", tor: "M", z: 0 });
        else if (c === "M") torFuer("M", "feuer", 0).felder.push({ s, x, y });
        else if (c === "v") k.ventile[s].push([x, y]);
        else if (c === "y") k.lecks[s].push([x, y]);
        else if (c === "t") k.bilder[s].push([x, y]);
        else if (c === "W") torFuer("W", "ereignis", 0).felder.push({ s, x, y });
      }
    }));
    k.geraete.forEach((g, i) => { if (g.tor && torVon.has(g.tor)) k.tore[torVon.get(g.tor)].geraete.push(i); });
    k.tore.forEach((t, i) => t.felder.forEach((f) => { k.tor[f.s][nr(f.x, f.y)] = i; }));
    // Räume: was ohne Tor zusammenhängt.
    k.raeume = [0, 0];
    for (let s = 0; s < 2; s += 1) for (let i = 0; i < BR * HO; i += 1) {
      if (k.wand[s][i] || k.tor[s][i] >= 0 || k.region[s][i] >= 0) continue;
      const r = k.raeume[s];
      k.raeume[s] += 1;
      const rand = [i];
      k.region[s][i] = r;
      while (rand.length) { const j = rand.pop(); for (const d of [1, -1, BR, -BR]) { const n = j + d; if (!k.wand[s][n] && k.tor[s][n] < 0 && k.region[s][n] < 0) { k.region[s][n] = r; rand.push(n); } } }
    }
    k.tore.forEach((t) => t.felder.forEach((f) => { f.r = [...new Set([1, -1, BR, -BR].map((d) => k.region[f.s][nr(f.x, f.y) + d]).filter((r) => r >= 0))]; }));
    karten.set(name, k);
    return k;
  }
  const kVon = (p, w) => karte(p.etappe, w.saal || 0);
  const stockVon = (platz) => (platz < 2 ? 0 : 1);
  const feld = (p) => nr(klemm(Math.round(p[0]), 0, BR - 1), klemm(Math.round(p[1]), 0, HO - 1));
  const weit = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const weite = (weg) => ({ l: weg.slice(1).reduce((s, q, i) => s + weit(q, weg[i]), 0) });

  // ---------------------------------------------------------------------------
  // Gehen: dem Finger nach, um die Ecken herum
  // ---------------------------------------------------------------------------
  function torOffen(k, w, platz, t) {
    const T = k.tore[t];
    if (T.art === "farbe") return w.wer[platz] === T.z;
    return w.tur[t] >= AUF;
  }
  // Darf dieses Tier auf dieses Feld? Wo es schon steht, darf es immer sein.
  function frei(k, w, platz, i, hier) {
    const s = stockVon(platz);
    if (i < 0 || i >= BR * HO || k.wand[s][i]) return false;
    const t = k.tor[s][i];
    return t < 0 || i === hier || torOffen(k, w, platz, t);
  }
  function geradeaus(k, w, platz, a, b, hier) {
    const l = weit(a, b);
    if (l < 0.02) return true;
    // Ein Haar schmaler als beim Ziel (rein): Der Wand entlang ist erlaubt.
    const nx = (-(b[1] - a[1]) / l) * (RAND - 0.03);
    const ny = ((b[0] - a[0]) / l) * (RAND - 0.03);
    const n = Math.ceil(l / 0.18);
    for (let i = 1; i <= n; i += 1) {
      const x = misch(a[0], b[0], i / n);
      const y = misch(a[1], b[1], i / n);
      if (!frei(k, w, platz, feld([x + nx, y + ny]), hier) || !frei(k, w, platz, feld([x - nx, y - ny]), hier) || !frei(k, w, platz, feld([x, y]), hier)) return false;
    }
    return true;
  }
  // Der Weg über die Felder; meiden: Felder, die Robi nicht betritt.
  function wege(k, w, platz, von, meiden = null) {
    const weg = new Int16Array(BR * HO).fill(-1);
    const her = new Int16Array(BR * HO).fill(-1);
    const rand = [von];
    weg[von] = 0;
    for (let q = 0; q < rand.length; q += 1) {
      const i = rand[q];
      for (const d of [1, -1, BR, -BR]) {
        const n = i + d;
        if (weg[n] >= 0 || !frei(k, w, platz, n, von) || meiden?.has(n)) continue;
        weg[n] = weg[i] + 1;
        her[n] = i;
        rand.push(n);
      }
    }
    return { weg, her, rand };
  }
  // Das Ziel so rücken, dass das Tier nicht in der Wand steckt.
  function rein(k, w, platz, z, hier) {
    const x = Math.round(z[0]);
    const y = Math.round(z[1]);
    const i = nr(x, y);
    let [zx, zy] = z;
    const m = 0.5 - RAND;
    if (!frei(k, w, platz, i - 1, hier)) zx = Math.max(zx, x - m);
    if (!frei(k, w, platz, i + 1, hier)) zx = Math.min(zx, x + m);
    if (!frei(k, w, platz, i - BR, hier)) zy = Math.max(zy, y - m);
    if (!frei(k, w, platz, i + BR, hier)) zy = Math.min(zy, y + m);
    return [zx, zy];
  }
  /*
   * Ein Schritt auf das Ziel zu. Liegt es hinter einer Wand, geht das Tier so
   * nahe wie möglich heran – aber es läuft keinen riesigen Umweg, nur weil der
   * Finger über eine Mauer rutscht.
   */
  function gehe(k, w, platz, pos, ziel, dt, { tempo = TEMPO, meiden = null, weitWeg = false } = {}) {
    const hier = feld(pos);
    const z = [klemm(ziel[0], 0.6, BR - 1.6), klemm(ziel[1], 0.6, HO - 1.6)];
    const luft = weit(pos, z);
    if (luft < 0.03) return pos;
    let nach = null;
    const zf = feld(z);
    if (frei(k, w, platz, zf, hier) && !meiden) { const g = rein(k, w, platz, z, hier); if (geradeaus(k, w, platz, pos, g, hier)) nach = g; }
    if (!nach) {
      const { weg, her, rand } = wege(k, w, platz, hier, meiden);
      const grenze = weitWeg ? 999 : 3 + luft * 2.2;
      let best = hier;
      let note = weit([hier % BR, Math.floor(hier / BR)], z);
      if (weg[zf] >= 0 && weg[zf] <= grenze) best = zf;
      else for (const i of rand) {
        if (weg[i] > grenze) continue;
        const d = weit([i % BR, Math.floor(i / BR)], z) + weg[i] * 0.02;
        if (d < note - 0.05) { note = d; best = i; }
      }
      const kette = [];
      for (let i = best; i !== hier && i >= 0; i = her[i]) kette.push(i);
      const ende = rein(k, w, platz, best === zf ? z : [klemm(z[0], (best % BR) - 0.5, (best % BR) + 0.5), klemm(z[1], Math.floor(best / BR) - 0.5, Math.floor(best / BR) + 0.5)], hier);
      const punkte = [ende, ...kette.slice(1).map((i) => [i % BR, Math.floor(i / BR)])];
      if (!kette.length) punkte.splice(0, 9, ende);
      nach = punkte.find((q) => geradeaus(k, w, platz, pos, q, hier) && !(meiden && streift(pos, q, meiden)));
      if (!nach) nach = kette.length ? [kette[kette.length - 1] % BR, Math.floor(kette[kette.length - 1] / BR)] : [hier % BR, Math.floor(hier / BR)];
      // Quer aus einer Ecke heraus: zuerst in die Mitte des eigenen Feldes.
      if (!geradeaus(k, w, platz, pos, nach, hier) && weit(pos, [hier % BR, Math.floor(hier / BR)]) > 0.05) nach = [hier % BR, Math.floor(hier / BR)];
    }
    const l = weit(pos, nach);
    const f = l < 0.001 ? 1 : Math.min(1, (tempo * dt) / l);
    return [misch(pos[0], nach[0], f), misch(pos[1], nach[1], f)];
  }
  function streift(a, b, meiden) {
    const n = Math.ceil(weit(a, b) / 0.2);
    for (let i = 0; i <= n; i += 1) { const x = misch(a[0], b[0], i / n); const y = misch(a[1], b[1], i / n); for (const [ex, ey] of [[0, 0], [RAND, RAND], [-RAND, RAND], [RAND, -RAND], [-RAND, -RAND]]) if (meiden.has(feld([x + ex, y + ey]))) return true; }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Die Runde
  // ---------------------------------------------------------------------------
  const alleKristalle = (etappe) => etappen[etappe].saele.reduce((n, _, i) => n + karte(etappe, i).kristalle.length, 0);
  function plan({ etappe, saat, leute }) {
    const rnd = zufall(saat);
    return { etappe, saat, leute, zeit: etappen[etappe].zeit, saele: etappen[etappe].saele.length, kristalle: alleKristalle(etappe), bilder: [0, 1].map(() => mischen([0, 1, 2, 3, 4, 5, 6, 7], rnd)), zeichen: mischen([0, 1, 2, 3, 4, 5, 6, 7], rnd) };
  }
  // Eine Etappe hat einen bis drei Säle; jeder beginnt frisch.
  function saalNeu(p, saal, alt = null) {
    const k = karte(p.etappe, saal);
    const w = {
      z: alt?.z ?? p.saat, saal, pos: k.start.map((s) => [...s]), wer: [0, 1, 2, 3], hin: k.start.map((s, i) => [(alt?.hin[i][0] ?? 0) + (alt ? 1 : 0), ...s]),
      reg: k.start.map((s, i) => k.region[stockVon(i)][nr(...s)]), ent: k.start.map((s) => [...s]),
      g: k.geraete.map(() => 0), tur: k.tore.map(() => 0), kr: 0, kz: alt?.kz || 0, k: alt?.k || [0, 0, 0, 0], klopf: [-1, -1, -1, -1], still: 0, tip: 0, da: 0,
    };
    if (k.schluessel.length) w.ding = k.schluessel.map((d) => [0, d.s, d.x, d.y, 0, k.E.flieht ? 1 : 0]);
    if (k.laternen.length) w.licht = [0, 0, 0, 0];
    if (k.lift) { w.lift = 0; w.oben = 0; }
    if (k.drache) w.vor = k.start.map((s) => [...s]);
    if (k.fallen.length) w.fall = 0;
    if (k.ereignis === "wasser") { w.leck = Array(8).fill(0); w.dreh = Array(8).fill(0); w.rest = [8, 8]; w.neues = [0.2, 0.9]; w.hoch = 0.1; w.ev = 1; }
    if (k.ereignis === "tanz") { w.tanz = null; w.tn = 0; w.halt = 0; w.ev = 0; }
    if (alt) { w.fn = alt.fn; w.fx = alt.fx; w.t = alt.t; }
    return w;
  }
  const neu = (p) => saalNeu(p, 0);
  const ziehtHoch = (p, w, platz) => (p.leute[w.wer[platz]]?.stufe ? 0.34 : 0.48);

  // Ein Geist geht seinen Weg hin und her (oder im Kreis) – nur aus der Zeit.
  function geistOrt(g, t) {
    if (!g.w) g.w = weite(g.weg);
    let l = ((t / 1000) * g.tempo + (g.ab || 0)) % (g.kreis ? g.w.l : 2 * g.w.l);
    let zurueck = false;
    if (l > g.w.l) { l = 2 * g.w.l - l; zurueck = true; }
    for (let i = 1; i < g.weg.length; i += 1) {
      const d = weit(g.weg[i - 1], g.weg[i]);
      if (l <= d) return [misch(g.weg[i - 1][0], g.weg[i][0], l / d), misch(g.weg[i - 1][1], g.weg[i][1], l / d), (g.weg[i][0] - g.weg[i - 1][0]) * (zurueck ? -1 : 1)];
      l -= d;
    }
    return [...g.weg[g.weg.length - 1], 0];
  }
  // Zurück an den Eingang des Raums, in dem das Tier gerade ist.
  function zurueck(w, platz) {
    w.hin[platz] = [w.hin[platz][0] + 1, ...w.ent[platz]];
    w.pos[platz] = [...w.ent[platz]];
  }

  function schritt(p, w, ein, dt) {
    const k = kVon(p, w);
    const jetzt = [0, 0, 0, 0];      // wie viel jede gerade gekurbelt hat
    let bewegt = false;
    for (let i = 0; i < 4; i += 1) {
      const e = ein[i];
      if (!Array.isArray(e) || (e[3] || 0) !== w.hin[i][0]) continue;
      if (weit(w.pos[i], e) > 0.02) bewegt = true;
      w.pos[i] = [e[0], e[1]];
      jetzt[i] = klemm(e[2] - w.k[i], 0, 1);
      w.k[i] = e[2];
      if (w.licht) w.licht[i] = e[4] === undefined ? 0 : [e[4], e[5]];
    }
    if (w.ende) return;
    // Alle vier waren am Tor: Gleich beginnt der nächste Saal.
    if (w.weiter > 0) {
      w.weiter -= dt;
      if (w.weiter <= 0) { const n = saalNeu(p, w.saal + 1, w); Object.keys(w).forEach((x) => { delete w[x]; }); Object.assign(w, n); effekt(w, "saal", w.saal); }
      return;
    }
    const s = [0, 0, 1, 1];
    for (let i = 0; i < 4; i += 1) {
      const r = k.region[s[i]][feld(w.pos[i])];
      const hier = [Math.round(w.pos[i][0]), Math.round(w.pos[i][1])];
      if (r >= 0 && r !== w.reg[i]) {
        w.reg[i] = r;
        // Aus dem Saal des Drachen geht es zurück vor das Tor.
        w.ent[i] = k.drache?.s === s[i] && r === k.region[s[i]][nr(...k.drache.saal)] ? w.vor[i] : hier;
        regt(w);
      } else if (r >= 0 && k.drache) w.vor[i] = hier;
    }
    // Kristalle
    k.kristalle.forEach((q, n) => {
      if (w.kr & (1 << n)) return;
      const i = w.pos.findIndex((o, j) => s[j] === q.s && weit(o, [q.x, q.y]) < 0.62);
      if (i >= 0) { w.kr |= 1 << n; w.kz += 1; effekt(w, "kristall", q.s, q.x, q.y, i); regt(w); }
    });
    // Platten, Kurbeln, Spieldose
    k.geraete.forEach((g, n) => {
      const auf = w.pos.findIndex((o, j) => s[j] === g.s && weit(o, [g.x, g.y]) < 0.5);
      if (g.art === "platte") {
        if (auf >= 0 && w.g[n] === 0) { effekt(w, "platte", n); regt(w); }
        w.g[n] = klemm(w.g[n] + (auf >= 0 ? 5 : -2.2) * dt, 0, 1);
      } else if (g.art !== "laterne") {
        const dreht = w.pos.reduce((sum, o, j) => sum + (s[j] === g.s && weit(o, [g.x, g.y]) < 0.5 ? jetzt[j] * ziehtHoch(p, w, j) : 0), 0);
        const vorher = w.g[n];
        w.g[n] = klemm(w.g[n] + dreht - (dreht > 0 ? 0 : 0.17 * dt), 0, 1);
        if (vorher < AUF && w.g[n] >= AUF) { effekt(w, "platte", n); regt(w); }
      }
    });
    // Tore
    k.tore.forEach((t, n) => {
      if (t.art === "farbe") {
        const nah = t.felder.some((f) => w.pos.some((o, j) => s[j] === f.s && w.wer[j] === t.z && weit(o, [f.x, f.y]) < 1.25));
        w.tur[n] = klemm(w.tur[n] + (nah ? 5 : -2.5) * dt, 0, 1);
        return;
      }
      let soll = w.tur[n];
      if (t.art === "tor" || t.art === "feuer") {
        const g = t.geraete.map((i) => w.g[i]);
        soll = g.length ? (t.beide ? Math.min(...g) : Math.max(...g)) : 0;
      } else if (t.art === "gespenst") {
        const f = t.felder[0];
        const hell = w.pos.some((o, j) => s[j] !== f.s && w.licht[j] && weit(w.licht[j], [f.x, f.y]) < 1.2);
        soll = klemm(w.tur[n] + (hell ? 1.6 : -0.3) * dt, 0, 1);
      } else if (t.art === "schloss") soll = w.ding[t.z][0] === 3 ? Math.min(1, w.tur[n] + 2 * dt) : 0;
      else if (t.art === "ereignis") soll = w.ev === 2 ? Math.min(1, w.tur[n] + 1.2 * dt) : 0;
      if (t.bleibt && w.tur[n] >= AUF) soll = Math.min(1, w.tur[n] + 1.5 * dt);
      // Ein Tor klemmt niemanden ein.
      if (soll < 0.7 && w.tur[n] > 0.2 && t.felder.some((f) => w.pos.some((o, j) => s[j] === f.s && weit(o, [f.x, f.y]) < 0.8))) soll = Math.max(soll, Math.min(0.7, w.tur[n] + 3 * dt));
      if (w.tur[n] < AUF && soll >= AUF) effekt(w, "auf", n); else if (w.tur[n] >= AUF && soll < AUF) effekt(w, "zu", n);
      w.tur[n] = soll;
    });
    // Schlüssel: nehmen, werfen, aufschliessen
    (w.ding || []).forEach((d, n) => {
      if (d[0] === 0) {
        if (d[5]) flattern(k, w, d, dt);
        const i = w.pos.findIndex((o, j) => s[j] === d[1] && weit(o, [d[2], d[3]]) < 0.6 && !w.ding.some((q) => q[0] === 1 && q[1] === j));
        if (i >= 0 && !(d[4] > 0)) { w.ding[n] = [1, i, k.schaechte.some((q) => weit(q, w.pos[i]) < 0.9) ? 1 : 0, 0]; effekt(w, "nimm", n, i, d[5] ? 1 : 0); regt(w); } else if (d[4] > 0) d[4] = Math.max(0, d[4] - dt);
      } else if (d[0] === 1) {
        const o = w.pos[d[1]];
        const st = s[d[1]];
        // Wer ihn eben hier gefangen hat, muss zuerst vom Schacht weg.
        if (d[2] && !k.schaechte.some((q) => weit(q, o) < 0.9)) d[2] = 0;
        const loch = d[2] ? null : k.schaechte.find((q) => weit(q, o) < 0.45);
        const tor = k.tore.find((t) => t.art === "schloss" && t.z === n);
        if (loch) { w.ding[n] = [2, 1 - st, loch[0], loch[1], 0.75]; effekt(w, "wurf", n, st, loch[0], loch[1]); regt(w); } else if (tor?.felder.some((f) => f.s === st && weit(o, [f.x, f.y]) < 1.2)) { w.ding[n] = [3, st, tor.felder[0].x, tor.felder[0].y]; effekt(w, "schloss", n, st, tor.felder[0].x, tor.felder[0].y); regt(w); }
      } else if (d[0] === 2) { d[4] -= dt; if (d[4] <= 0) { w.ding[n] = [0, d[1], d[2], d[3]]; effekt(w, "landet", n, d[1], d[2], d[3]); } }
    });
    // Der Lift: Steht oben und unten jemand darauf, tauschen die zwei. Wer
    // gefahren ist (w.oben), muss zuerst wieder herunter.
    if (k.lift) {
      const drauf = w.pos.map((q, i) => weit(q, k.lift) < 0.5);
      drauf.forEach((q, i) => { if (!q) w.oben &= ~(1 << i); });
      const o = [0, 1].find((i) => drauf[i] && !(w.oben & (1 << i)));
      const u = [2, 3].find((i) => drauf[i] && !(w.oben & (1 << i)));
      if (o === undefined || u === undefined) w.lift = 0;
      else {
        w.lift += dt;
        if (w.lift > 1.1) {
          [w.wer[o], w.wer[u]] = [w.wer[u], w.wer[o]];
          (w.ding || []).forEach((d) => { if (d[0] === 1) d[1] = d[1] === o ? u : d[1] === u ? o : d[1]; });
          w.lift = 0;
          w.oben |= (1 << o) | (1 << u);
          effekt(w, "lift", o, u);
          regt(w);
        }
      }
    }
    // Pupskissen: einmal darauf, dann ist die Luft draussen.
    k.fallen.forEach((f, n) => {
      if (w.fall & (1 << n)) return;
      const i = w.pos.findIndex((o, j) => s[j] === f.s && weit(o, [f.x, f.y]) < 0.42);
      if (i >= 0) { w.fall |= 1 << n; effekt(w, "pups", f.s, f.x, f.y, i); zurueck(w, i); }
    });
    // Geister auf Rundgang. Am Eingang, wohin man zurückrennt, ist man sicher.
    k.geister.forEach((g, n) => {
      const o = geistOrt(g, w.t + dt * 1000);
      w.pos.forEach((q, i) => { if (s[i] === g.s && weit(o, q) < 0.62 && weit(q, w.ent[i]) > 0.5) { effekt(w, "buh", g.s, q[0], q[1], i, n); zurueck(w, i); } });
    });
    // Der Drache: wacht er auf, während jemand in seinem Saal ist, niest er.
    if (k.drache) {
      const t = k.tore.findIndex((q) => q.art === "feuer");
      const r = k.region[k.drache.s][nr(...k.drache.saal)];
      const drin = w.pos.map((o, i) => i).filter((i) => s[i] === k.drache.s && k.region[k.drache.s][feld(w.pos[i])] === r);
      w.wach = w.tur[t] < 0.3 ? Math.min(3, (w.wach || 0) + dt) : 0;
      if (drin.length && w.wach > 0.7) { effekt(w, "nies", ...drin); drin.forEach((i) => zurueck(w, i)); w.wach = -2; }
    }
    if (k.ereignis === "wasser") wasser(p, k, w, jetzt, dt);
    if (k.ereignis === "tanz") tanz(p, k, w, dt);
    // Anklopfen: Wer vor einem zu Tor steht, meldet sich beim Gerät dazu.
    for (let i = 0; i < 4; i += 1) {
      const amGeraet = k.geraete.some((g) => g.s === s[i] && weit(w.pos[i], [g.x, g.y]) < 0.6);
      const t = amGeraet ? -1 : k.tore.findIndex((q, n) => (q.art === "tor" || q.art === "feuer" || q.art === "gespenst") && w.tur[n] < AUF && q.felder.some((f) => f.s === s[i] && weit(w.pos[i], [f.x, f.y]) < 1.15));
      w.klopf[i] = t;
    }
    // Alle vier am Ziel?
    const am = w.pos.map((o, i) => k.ziel[s[i]].some((z) => weit(o, z) < 0.7));
    const vorher = w.da;
    w.da = am.reduce((sum, x, i) => sum | (x ? 1 << i : 0), 0);
    if (w.da & ~vorher) { effekt(w, "da", w.da & ~vorher); regt(w); }
    w.voll = w.da === 15 ? (w.voll || 0) + dt : 0;
    if (w.voll > 0.7) {
      if (w.saal + 1 < p.saele) { w.weiter = 1.3; effekt(w, "weiter"); return; }
      const alle = w.kz >= p.kristalle;
      const flink = w.t <= p.zeit * 1000;
      w.ende = { sterne: 1 + (alle ? 1 : 0) + (flink ? 1 : 0), punkte: Math.round(w.t / 1000), warte: p.etappe === etappen.length - 1 ? 9500 : 4200 };
      effekt(w, "schatz");
      return;
    }
    // Tut sich lange nichts, zeigt eine Spur den nächsten Schritt.
    w.still += dt * (bewegt ? 0.6 : 1);
    if (w.still > 11 && !w.tip) { const n = naechstes(p, w); w.tip = n ? [n.platz, n.x, n.y] : 0; if (!n) w.still = 0; }
  }
  // Es ist etwas geschehen: Der Hinweis hat seine Schuldigkeit getan.
  function regt(w) { w.still = 0; w.tip = 0; }

  // Der Schlüssel mit den Flügeln: Er flattert vor den Tieren davon, wird aber
  // müde. Zu zweit hat man ihn schnell in einer Ecke.
  function flattern(k, w, d, dt) {
    const s = d[1];
    const nah = w.pos.map((o, i) => [weit(o, [d[2], d[3]]), o, i]).filter((q) => stockVon(q[2]) === s).sort((a, b) => a[0] - b[0]);
    if (nah[0][0] > 2.7) { d[6] = Math.max(0, (d[6] || 0) - dt * 0.35); return; }
    d[6] = Math.min(4, (d[6] || 0) + dt);
    const hier = feld([d[2], d[3]]);
    let best = [d[2], d[3]];
    let note = -99;
    for (const q of [0, 1, -1, BR, -BR, BR + 1, BR - 1, -BR + 1, -BR - 1]) {
      const n = hier + q;
      const zu = (i) => k.wand[s][i] || k.tor[s][i] >= 0;
      if (zu(n) || (Math.abs(q) > 1 && Math.abs(q) !== BR && (zu(hier + (q > 0 ? BR : -BR)) || zu(n - (q > 0 ? BR : -BR))))) continue;
      const o = [n % BR, Math.floor(n / BR)];
      const frei = [1, -1, BR, -BR].filter((e) => !zu(n + e)).length;
      const wert = Math.min(weit(o, nah[0][1]), weit(o, nah[1][1]) + 0.4) + frei * 0.22 - weit(o, [d[2], d[3]]) * 0.05;
      if (wert > note) { note = wert; best = o; }
    }
    const l = weit([d[2], d[3]], best);
    const f = l < 0.01 ? 0 : Math.min(1, (dt * (4.6 - d[6] * 0.95)) / l);
    d[2] = misch(d[2], best[0], f);
    d[3] = misch(d[3], best[1], f);
  }

  // Die Badewanne läuft über: Das Ventil zum Leck ist immer im anderen Stock.
  // Leck 0–3 oben (Ventile unten), 4–7 unten (Ventile oben).
  function wasser(p, k, w, jetzt, dt) {
    if (w.ev !== 1) { w.hoch = Math.max(0, w.hoch - 0.35 * dt); return; }
    for (let s = 0; s < 2; s += 1) {
      const meine = [0, 1, 2, 3].map((i) => i + s * 4);
      const offen = meine.filter((i) => w.leck[i]);
      w.neues[s] -= dt;
      if (offen.length < 2 && w.rest[s] > 0 && w.neues[s] <= 0) {
        const zu = meine.filter((i) => !w.leck[i] && i !== w.zuletzt?.[s]);
        const i = zu[Math.floor(wuerfel(w) * zu.length)];
        w.leck[i] = 1;
        w.dreh[i] = 0;
        w.rest[s] -= 1;
        w.neues[s] = 0.7;
        effekt(w, "leck", i);
      }
    }
    const auf = w.leck.reduce((x, y) => x + y, 0);
    for (let i = 0; i < 8; i += 1) {
      const s = i < 4 ? 1 : 0;
      const [x, y] = k.ventile[s][i % 4];
      for (let j = 0; j < 4; j += 1) {
        if (stockVon(j) !== s || !jetzt[j] || weit(w.pos[j], [x, y]) > 0.5) continue;
        if (!w.leck[i]) { w.leer = [i, Math.round(w.t)]; continue; }
        w.dreh[i] = Math.min(1, w.dreh[i] + jetzt[j] * ziehtHoch(p, w, j) * 1.05);
        if (w.dreh[i] >= 1) { w.leck[i] = 0; w.zuletzt = w.zuletzt || [-1, -1]; w.zuletzt[i < 4 ? 0 : 1] = i; w.hoch = Math.max(0.05, w.hoch - 0.05); effekt(w, "dicht", i); regt(w); }
      }
    }
    w.hoch += auf * 0.0085 * dt;
    if (w.hoch >= 1) {
      w.hoch = 0.45;
      effekt(w, "schwapp");
      for (let i = 0; i < 4; i += 1) { w.ent[i] = [...k.start[i]]; zurueck(w, i); }
    }
    if (!auf && !w.rest[0] && !w.rest[1]) { w.ev = 2; effekt(w, "stoepsel"); regt(w); }
  }
  // Der Zaubersaal: Zwei Bilder je Stockwerk leuchten – aber welche, steht
  // nur im anderen Stockwerk an der Wand.
  const TANZ_RUNDEN = 6;
  function tanz(p, k, w, dt) {
    if (w.ev === 2) return;
    if (w.ev === 0) {
      const saal = [0, 1].map((s) => k.region[s][nr(...k.bilder[s][0])]);
      if (w.pos.every((o, i) => k.region[stockVon(i)][feld(o)] === saal[stockVon(i)])) { w.ev = 1; wuerfeln(k, w); effekt(w, "licht"); regt(w); }
      return;
    }
    const steht = w.tanz.map((b, i) => { const s = i < 2 ? 0 : 1; return w.pos.some((o, j) => stockVon(j) === s && weit(o, k.bilder[s][b]) < 0.52); });
    w.gut = steht.reduce((x, y, i) => x | (y ? 1 << i : 0), 0);
    w.halt = w.gut === 15 ? w.halt + dt : 0;
    if (w.halt < 0.45) return;
    w.halt = 0;
    w.tn += 1;
    regt(w);
    if (w.tn >= TANZ_RUNDEN) { w.ev = 2; w.tanz = null; effekt(w, "tanzende"); } else { wuerfeln(k, w); effekt(w, "tanz", w.tn); }
  }
  function wuerfeln(k, w) {
    const alt = w.tanz || [];
    w.tanz = [0, 1].flatMap((s) => {
      const frei = k.bilder[s].map((_, i) => i).filter((i) => !alt.slice(s * 2, s * 2 + 2).includes(i));
      const a = frei.splice(Math.floor(wuerfel(w) * frei.length), 1)[0];
      return [a, frei[Math.floor(wuerfel(w) * frei.length)]];
    });
    w.gut = 0;
  }

  // Zwischen zwei Ständen: Tiere, Tore und Uhr gleiten, der Rest springt.
  function mische(p, a, b, f) {
    const w = { ...(f >= 0.5 ? b : a) };
    if (a.saal !== b.saal) return w;
    w.t = misch(a.t, b.t, f);
    w.pos = b.pos.map((o, i) => (a.hin[i][0] === b.hin[i][0] && weit(a.pos[i], o) < 2 ? [misch(a.pos[i][0], o[0], f), misch(a.pos[i][1], o[1], f)] : w.pos[i]));
    w.tur = b.tur.map((x, i) => misch(a.tur[i], x, f));
    w.g = b.g.map((x, i) => misch(a.g[i], x, f));
    if (b.licht && a.licht) w.licht = b.licht.map((l, i) => (l && a.licht[i] ? [misch(a.licht[i][0], l[0], f), misch(a.licht[i][1], l[1], f)] : w.licht[i]));
    if (b.hoch !== undefined) w.hoch = misch(a.hoch, b.hoch, f);
    return w;
  }

  // ---------------------------------------------------------------------------
  // Der Löser: Was kann als Nächstes geschehen, und wie weit ist es ans Ziel?
  // ---------------------------------------------------------------------------
  /*
   * Ein Stand ist grob: In welchem Raum ist jede, steht sie auf einem Gerät,
   * auf dem Lift, im Ziel; wer trägt welchen Schlüssel; wer hat mit wem
   * getauscht. Ein Zug: Eine geht irgendwohin, wo sie gerade hinkommt.
   * Die Knoten eines Stockwerks: zuerst die Räume, dann die Geräte, dann
   * Lift und Ziel.
   */
  const loeserVon = new Map();
  function loeser(etappe, saal = 0) {
    const k = karte(etappe, saal);
    if (loeserVon.has(k.name)) return loeserVon.get(k.name);
    const knoten = [0, 1].map((s) => {
      const l = Array.from({ length: k.raeume[s] }, (_, r) => ({ art: "raum", r }));
      k.geraete.forEach((g, i) => { if (g.s === s) l.push({ art: "geraet", g: i, r: k.region[s][nr(g.x, g.y)], x: g.x, y: g.y }); });
      if (k.lift) l.push({ art: "lift", r: k.region[s][nr(...k.lift)], x: k.lift[0], y: k.lift[1] });
      // Je Raum ein Knoten «Ziel», auch wenn dort mehrere Sterne liegen.
      k.ziel[s].forEach((o) => { const r = k.region[s][nr(...o)]; if (!l.some((q) => q.art === "ziel" && q.r === r)) l.push({ art: "ziel", r, x: o[0], y: o[1] }); });
      return l;
    });
    const evRaum = k.ereignis ? [0, 1].map((s) => k.region[s][nr(...(k.bilder[s][0] || k.ventile[s][0]))]) : null;
    // Der Stand als Zahl. Wer von zwei Nachbarinnen wo steht, ist einerlei –
    // ausser es gibt Tore, durch die nur ein bestimmtes Tier passt.
    const bunt = k.tore.some((t) => t.art === "farbe");
    function schluessel(z) {
      const c = z.n.map((n, i) => n + 16 * (bunt ? z.wer[i] : 0) + 64 * (z.ding.findIndex((d) => d[0] === 1 && d[1] === i) + 1));
      const paar = (a, b) => (a < b ? a * 256 + b : b * 256 + a);
      let x = paar(c[0], c[1]) * 65536 + paar(c[2], c[3]);
      for (const d of z.ding) x = x * 32 + (d[0] === 0 ? d[1] * 8 + d[2] : d[0] === 1 ? 30 : 31);
      return (x * 16 + (z.fest || 0)) * 2 + (z.ev ? 1 : 0);
    }
    // Tore, die offen bleiben, wenn sie einmal aufgegangen sind.
    const bleibend = k.tore.map((t, i) => (t.bleibt ? i : -1)).filter((i) => i >= 0);
    const offenFuer = (z, i, t) => {
      const T = k.tore[t];
      if (T.art === "farbe") return z.wer[i] === T.z;
      if (T.art === "schloss") return z.ding[T.z][0] === 3;
      if (T.art === "ereignis") return z.ev === 1;
      if (T.bleibt && z.fest & (1 << bleibend.indexOf(t))) return true;
      const steht = (g) => z.n.some((n, j) => j !== i && knoten[stockVon(j)][n].g === g);
      if (T.art === "gespenst") return k.laternen.some((g) => k.geraete[g].s !== T.felder[0].s && steht(g));
      return T.beide ? T.geraete.every(steht) : T.geraete.some(steht);
    };
    function raeumeFuer(z, i) {
      const s = stockVon(i);
      const da = new Set([knoten[s][z.n[i]].r]);
      let neues = true;
      while (neues) {
        neues = false;
        k.tore.forEach((T, t) => T.felder.forEach((f) => { if (f.s !== s || f.r.length < 2 || !offenFuer(z, i, t)) return; if (f.r.some((r) => da.has(r)) && f.r.some((r) => !da.has(r))) { f.r.forEach((r) => da.add(r)); neues = true; } }));
      }
      return da;
    }
    const fertig = (z) => {
      if (z.ev === 0 && evRaum && z.n.every((n, i) => knoten[stockVon(i)][n].r === evRaum[stockVon(i)])) z.ev = 1;
      bleibend.forEach((t, i) => { if (!(z.fest & (1 << i)) && offenFuer(z, -1, t)) z.fest |= 1 << i; });
      return z;
    };
    // Alle Züge aus einem Stand: { platz, nach (Stand), x, y, was }
    function zuege(z) {
      const raus = [];
      for (let i = 0; i < 4; i += 1) {
        const s = stockVon(i);
        const da = raeumeFuer(z, i);
        const traegt = z.ding.findIndex((d) => d[0] === 1 && d[1] === i);
        const dazu = (n, mehr = {}, wo = {}) => {
          const neu = fertig({ n: mehr.n || z.n.map((m, j) => (j === i ? n : m)), wer: mehr.wer || z.wer, ding: mehr.ding || z.ding, ev: z.ev, fest: z.fest });
          raus.push({ platz: i, nach: neu, r: knoten[s][n]?.r, x: knoten[s][n]?.x, y: knoten[s][n]?.y, was: knoten[s][n]?.art, ...wo });
        };
        knoten[s].forEach((q, n) => {
          if (!da.has(q.r) || n === z.n[i]) return;
          if (q.art === "lift") {
            const j = z.n.findIndex((m, jj) => stockVon(jj) !== s && knoten[1 - s][m].art === "lift");
            if (j >= 0) {
              const wer = [...z.wer];
              [wer[i], wer[j]] = [wer[j], wer[i]];
              const frei = (p) => knoten[stockVon(p)].findIndex((o) => o.art === "raum" && o.r === knoten[stockVon(p)][z.n[p]].r);
              dazu(-1, { wer, n: z.n.map((m, q) => (q === i ? knoten[s].findIndex((o) => o.art === "raum" && o.r === knoten[s][n].r) : q === j ? frei(j) : m)), ding: z.ding.map((d) => (d[0] === 1 ? [1, d[1] === i ? j : d[1] === j ? i : d[1]] : d)) }, { was: "lift", r: q.r, x: q.x, y: q.y });
              return;
            }
          }
          dazu(n);
        });
        z.ding.forEach((d, n) => {
          if (d[0] === 0 && d[1] === s && da.has(d[2]) && traegt < 0) dazu(knoten[s].findIndex((q) => q.art === "raum" && q.r === d[2]), { ding: z.ding.map((e, m) => (m === n ? [1, i] : e)) }, { was: "ding", ding: n });
        });
        if (traegt >= 0) {
          k.schaechte.forEach(([x, y]) => {
            const r = k.region[s][nr(x, y)];
            if (da.has(r)) dazu(knoten[s].findIndex((q) => q.art === "raum" && q.r === r), { ding: z.ding.map((e, m) => (m === traegt ? [0, 1 - s, k.region[1 - s][nr(x, y)]] : e)) }, { was: "schacht", x, y });
          });
          k.tore.forEach((T) => { if (T.art !== "schloss" || T.z !== traegt) return; T.felder.forEach((f) => { if (f.s !== s) return; const r = f.r.find((q) => da.has(q)); if (r !== undefined) dazu(knoten[s].findIndex((q) => q.art === "raum" && q.r === r), { ding: z.ding.map((e, m) => (m === traegt ? [3] : e)) }, { was: "schloss", x: f.x, y: f.y }); }); });
        }
      }
      return raus;
    }
    const alle = new Map();      // Schlüssel → { z, nach: [Schlüssel …], her: [] }
    function erkunde(z) {
      const s0 = schluessel(z);
      if (alle.has(s0)) return s0;
      const rand = [s0];
      alle.set(s0, { z, her: [], weit: {} });
      for (let q = 0; q < rand.length; q += 1) {
        const hier = alle.get(rand[q]);
        for (const zug of zuege(hier.z)) {
          const s = schluessel(zug.nach);
          let e = alle.get(s);
          if (!e) { e = { z: zug.nach, her: [], weit: {} }; alle.set(s, e); rand.push(s); }
          e.her.push(rand[q]);
        }
      }
      masse.clear();
      return s0;
    }
    // Abstand jedes Standes zu einem Wunsch: "ziel" oder "r<Stock>.<Raum>".
    const masse = new Map();
    function abstand(wunsch) {
      if (masse.has(wunsch)) return masse.get(wunsch);
      const m = new Map();
      const rand = [];
      const [ws, wr] = wunsch === "ziel" ? [] : wunsch.slice(1).split(".").map(Number);
      alle.forEach((e, s) => {
        const da = wunsch === "ziel" ? e.z.n.every((n, i) => knoten[stockVon(i)][n].art === "ziel") : e.z.n.some((n, i) => stockVon(i) === ws && knoten[ws][n].r === wr);
        if (da) { m.set(s, 0); rand.push(s); }
      });
      for (let q = 0; q < rand.length; q += 1) { const d = m.get(rand[q]); for (const h of alle.get(rand[q]).her) if (!m.has(h)) { m.set(h, d + 1); rand.push(h); } }
      masse.set(wunsch, m);
      return m;
    }
    const start = () => fertig({ n: k.start.map((o, i) => k.region[stockVon(i)][nr(...o)]), wer: [0, 1, 2, 3], ding: k.schluessel.map((d) => [0, d.s, k.region[d.s][nr(d.x, d.y)]]), ev: 0, fest: 0 });
    // Aus der laufenden Runde der grobe Stand.
    function stand(w) {
      const n = w.pos.map((o, i) => {
        const s = stockVon(i);
        const j = knoten[s].findIndex((q) => q.x !== undefined && weit(o, [q.x, q.y]) < 0.5);
        if (j >= 0 && !(knoten[s][j].art === "lift" && w.oben & (1 << i))) return j;
        const am = k.ziel[s].find((z) => weit(o, z) < 0.7);
        if (am) return knoten[s].findIndex((q) => q.art === "ziel" && q.r === k.region[s][nr(...am)]);
        return w.reg[i];
      });
      return { n, wer: [...w.wer], ding: (w.ding || []).map((d) => (d[0] === 1 ? [1, d[1]] : d[0] === 3 ? [3] : [0, d[1], k.region[d[1]][nr(Math.round(d[2]), Math.round(d[3]))]])), ev: w.ev === 2 ? 1 : 0, fest: bleibend.reduce((x, t, i) => x | (w.tur[t] >= AUF ? 1 << i : 0), 0) };
    }
    const L = { k, knoten, alle, erkunde, abstand, zuege, schluessel, start, stand, offenFuer };
    erkunde(start());
    loeserVon.set(k.name, L);
    return L;
  }
  // Welche Wünsche sind noch offen? Zuerst die Kristalle, dann das Ziel.
  function wuensche(k, w) {
    const raus = new Set();
    k.kristalle.forEach((q, n) => { if (!(w.kr & (1 << n))) raus.add(`r${q.s}.${k.region[q.s][nr(q.x, q.y)]}`); });
    return [...raus];
  }
  // Der nächste sinnvolle Schritt, für den Hinweis.
  function naechstes(p, w) {
    const k = kVon(p, w);
    if (k.ereignis === "wasser" && w.ev === 1) { const i = w.leck.findIndex(Boolean); if (i < 0) return null; const s = i < 4 ? 1 : 0; const [x, y] = k.ventile[s][i % 4]; const platz = [s * 2, s * 2 + 1].sort((a, b) => weit(w.pos[a], [x, y]) - weit(w.pos[b], [x, y]))[0]; return { platz, x, y }; }
    if (k.ereignis === "tanz" && w.ev === 1) { const i = [0, 1, 2, 3].find((j) => !(w.gut & (1 << j))); const s = i < 2 ? 0 : 1; const [x, y] = k.bilder[s][w.tanz[i]]; const frei = [s * 2, s * 2 + 1].filter((j) => !w.tanz.slice(s * 2, s * 2 + 2).some((b) => weit(w.pos[j], k.bilder[s][b]) < 0.52)); return { platz: frei[0] ?? s * 2, x, y }; }
    const L = loeser(p.etappe, w.saal || 0);
    const z = L.stand(w);
    const s = L.erkunde(z);
    // Fehlt ein Kristall ganz in der Nähe, zuerst der.
    for (const wunsch of wuensche(k, w)) if (L.abstand(wunsch).get(s) === 0) {
      const n = k.kristalle.findIndex((q, j) => !(w.kr & (1 << j)) && `r${q.s}.${k.region[q.s][nr(q.x, q.y)]}` === wunsch);
      const q = k.kristalle[n];
      const platz = [q.s * 2, q.s * 2 + 1].find((j) => k.region[q.s][feld(w.pos[j])] === k.region[q.s][nr(q.x, q.y)]);
      if (platz !== undefined) return { platz, x: q.x, y: q.y };
    }
    const m = L.abstand("ziel");
    const d = m.get(s);
    if (!d) return null;
    const zug = L.zuege(z).find((q) => m.get(L.schluessel(q.nach)) === d - 1);
    if (!zug) return null;
    const o = ortVon(L, z, w, zug);
    return { platz: zug.platz, x: o[0], y: o[1] };
  }
  // Wohin muss man für diesen Zug wirklich gehen? Ist das Tor noch zu, das
  // gleich aufgeht: davor.
  function ortVon(L, z, w, zug) {
    const { k } = L;
    const i = zug.platz;
    const s = stockVon(i);
    let ziel = null;
    if (zug.was === "ding") ziel = nr(Math.round(w.ding[zug.ding][2]), Math.round(w.ding[zug.ding][3]));
    else if (zug.was === "schloss") ziel = [1, -1, BR, -BR].map((d) => nr(zug.x, zug.y) + d).find((q) => k.region[s][q] === zug.r);
    else if (zug.x !== undefined) ziel = nr(zug.x, zug.y);
    const von = feld(w.pos[i]);
    const her = new Map([[von, -1]]);
    const rand = [von];
    let ende = -1;
    for (let q = 0; q < rand.length; q += 1) {
      const c = rand[q];
      if (ziel === null ? k.region[s][c] === zug.r && k.region[s][von] !== zug.r : c === ziel) { ende = c; break; }
      for (const d of [1, -1, BR, -BR]) {
        const n = c + d;
        if (her.has(n) || k.wand[s][n]) continue;
        const t = k.tor[s][n];
        if (t >= 0 && !torOffen(k, w, i, t) && !L.offenFuer(z, i, t)) continue;
        her.set(n, c);
        rand.push(n);
      }
    }
    if (ende < 0) return [...w.pos[i]];
    const kette = [];
    for (let c = ende; c >= 0; c = her.get(c)) kette.unshift(c);
    const zu = kette.findIndex((c, n) => n > 0 && k.tor[s][c] >= 0 && !torOffen(k, w, i, k.tor[s][c]));
    const c = zu > 0 ? kette[zu - 1] : ende;
    if (zu < 0 && zug.was === "ding") return [w.ding[zug.ding][2], w.ding[zug.ding][3]];
    return [c % BR, Math.floor(c / BR)];
  }

  // ---------------------------------------------------------------------------
  // Robi
  // ---------------------------------------------------------------------------
  function computer(p, w, platz, merk, dt) {
    const k = kVon(p, w);
    const s = stockVon(platz);
    const flink = p.leute[w.wer[platz]].stufe;
    if (merk.n !== w.hin[platz][0]) { merk.n = w.hin[platz][0]; merk.pos = [...w.pos[platz]]; merk.denk = 0.6; merk.k = merk.k || w.k[platz] || 0; }
    if (!merk.z) merk.z = p.saat + platz * 7919;
    const wert = () => { const r = [Math.round(merk.pos[0] * 100) / 100, Math.round(merk.pos[1] * 100) / 100, Math.round(merk.k * 100) / 100, merk.n]; if (merk.licht) r.push(Math.round(merk.licht[0] * 100) / 100, Math.round(merk.licht[1] * 100) / 100); return r; };
    if (w.ende) return { s: wert() };
    merk.licht = null;
    const tempo = flink ? 3.9 : 3.1;
    merk.denk = Math.max(0, (merk.denk || 0) - dt);
    const wart = (von, bis) => { merk.denk = von + wuerfel(merk) * (bis - von); };
    merk.uhr = (merk.uhr || 0) - dt;
    const wo = merk.pos;
    // Gefährliches meiden: Kissen, die eine Freundin im anderen Stock sieht.
    let meiden = null;
    if (k.fallen.length) meiden = new Set(k.fallen.filter((f, n) => f.s === s && !(w.fall & (1 << n))).map((f) => nr(f.x, f.y)));
    const hin = (z) => {
      const nach = k.geister.some((g) => g.s === s) ? mitGeistern(k, w, platz, merk, z, tempo) : z;
      if (nach) merk.pos = gehe(k, w, platz, wo, nach, dt, { tempo, meiden, weitWeg: true });
      return weit(merk.pos, z) < 0.12;
    };
    const kurbeln = () => { merk.k += dt * (flink ? 1.5 : 1.15); };

    if (k.ereignis === "wasser" && w.ev === 1) {
      const von = s === 0 ? 4 : 0;
      const offen = [0, 1, 2, 3].filter((i) => w.leck[von + i]);
      const andere = platz ^ 1;
      if (merk.ventil === undefined || !offen.includes(merk.ventil)) {
        if (merk.denk <= 0 && offen.length) {
          const frei = offen.filter((i) => offen.length < 2 || weit(w.pos[andere], k.ventile[s][i]) > 0.7);
          merk.ventil = frei.sort((a, b) => weit(wo, k.ventile[s][a]) - weit(wo, k.ventile[s][b]))[platz % 2 && frei.length > 1 ? 1 : 0];
        } else if (!offen.length) { merk.ventil = undefined; if (merk.denk <= 0) wart(0.5, flink ? 1.1 : 1.8); }
      }
      if (merk.ventil !== undefined && offen.includes(merk.ventil)) { if (hin(k.ventile[s][merk.ventil])) kurbeln(); } else sammle();
      return { s: wert() };
    }
    if (k.ereignis === "tanz" && w.ev === 1 && w.tanz) {
      if (merk.tn !== w.tn) { merk.tn = w.tn; wart(flink ? 0.7 : 1.1, flink ? 1.6 : 2.6); }
      if (merk.denk <= 0) {
        const [a, b] = w.tanz.slice(s * 2, s * 2 + 2).map((i) => k.bilder[s][i]);
        const [l, r] = [w.pos[s * 2], w.pos[s * 2 + 1]];
        const gerade = weit(l, a) + weit(r, b) <= weit(l, b) + weit(r, a);
        if (merk.wahl === undefined || merk.wahlN !== w.tn) { merk.wahl = gerade === (platz % 2 === 0) ? a : b; merk.wahlN = w.tn; }
        hin(merk.wahl);
      }
      return { s: wert() };
    }

    // Sonst sagt der Löser, was dran ist.
    const L = loeser(p.etappe, w.saal || 0);
    const z = L.stand(w);
    const jetzt = L.schluessel(z);
    // Mit dem eigenen Platz: Tauschen zwei Nachbarinnen die Rollen, ist der
    // Stand derselbe – aber was ich tun soll, nicht.
    const meiner = `${jetzt}/${z.n[platz]}`;
    if (meiner !== merk.stand || w.kr !== merk.kr) {
      L.erkunde(z);
      merk.stand = meiner;
      merk.kr = w.kr;
      const alt = merk.tat;
      merk.tat = null;
      const fern = (q) => L.abstand(q).get(jetzt) ?? 99;
      const ws = wuensche(k, w).filter((q) => fern(q) > 0).sort((a, b) => fern(a) - fern(b) || (a < b ? -1 : 1));
      ws.push("ziel");
      const haupt = L.abstand(ws[0]);
      const meine = L.zuege(z).filter((q) => q.platz === platz).map((q) => ({ ...q, s: L.schluessel(q.nach) }));
      for (const wunsch of ws) {
        const m = L.abstand(wunsch);
        const d = m.get(jetzt);
        if (!d) continue;
        const gut = meine.filter((q) => m.get(q.s) === d - 1 && (haupt.get(q.s) ?? 99) <= (haupt.get(jetzt) ?? 99));
        if (gut.length) { merk.tat = gut.find((q) => alt && q.was === alt.was && q.x === alt.x && q.y === alt.y) || gut[0]; break; }
      }
      // Nützt es, dass ich hier stehe? Dann bleibe ich.
      const hier = L.knoten[s][z.n[platz]];
      // Stehen beide auf demselben, bleibt die Linke – sonst gingen beide.
      const doppelt = platz % 2 === 0 && z.n[platz ^ 1] === z.n[platz];
      const mit = L.schluessel({ ...z, n: z.n.map((n, i) => (doppelt && i === (platz ^ 1) ? hier.r : n)) });
      const ohne = L.schluessel({ ...z, n: z.n.map((n, i) => (i === platz || (doppelt && i === (platz ^ 1)) ? hier.r : n)) });
      merk.wichtig = hier.art !== "raum" && (haupt.get(ohne) ?? 99) > (haupt.get(mit) ?? 99) && hier;
      merk.dreht = merk.dreht || geraet0(k, s, merk.pos);
      if (!alt || !merk.tat || alt.was !== merk.tat.was || alt.x !== merk.tat.x) wart(flink ? 0.15 : 0.35, flink ? 0.5 : 1);
    }
    // Liegen zwei nebeneinander, zählt das, das man sich vorgenommen hat.
    const geraet = k.geraete[merk.wichtig?.g] || k.geraete.filter((g) => g.s === s && weit(wo, [g.x, g.y]) < 0.52).sort((a, b) => weit(wo, [a.x, a.y]) - weit(wo, [b.x, b.y]))[0];
    const bedienen = () => {
      if (!geraet) return;
      if (weit(wo, [geraet.x, geraet.y]) > 0.1 && (merk.wichtig || !merk.tat)) hin([geraet.x, geraet.y]);
      if (geraet.art === "platte") return;
      if (geraet.art === "laterne") {
        // Leuchten, wo drüben jemand vor einem Gespenst steht.
        const t = w.klopf.map((q, i) => (stockVon(i) !== s && q >= 0 && k.tore[q].art === "gespenst" ? k.tore[q].felder[0] : null)).find(Boolean);
        const soll = t ? [t.x, t.y] : w.pos[s === 0 ? 2 : 0];
        merk.hell = merk.hell || [...wo];
        const f = Math.min(1, (dt * 5) / Math.max(0.01, weit(merk.hell, soll)));
        merk.hell = [misch(merk.hell[0], soll[0], f), misch(merk.hell[1], soll[1], f)];
        merk.licht = merk.hell;
      } else {
        const n = k.geraete.indexOf(geraet);
        if (w.g[n] < 0.72) merk.dreht = true; else if (w.g[n] > 0.97) merk.dreht = false;
        if (merk.dreht) kurbeln();
      }
    };
    // Eben mit dem Lift gefahren: zuerst herunter, sonst fährt er nie wieder.
    if (k.lift && w.oben & (1 << platz) && (!merk.tat || merk.tat.was === "lift")) { hin([k.lift[0] + (platz % 2 ? 1 : -1), k.lift[1]]); return { s: wert() }; }
    const amZiel = merk.wichtig?.art === "ziel";
    if (geraet && merk.wichtig && !amZiel) { bedienen(); return { s: wert() }; }
    if (merk.wichtig?.art === "lift" || (w.lift > 0 && weit(wo, k.lift) < 0.5 && !(w.oben & (1 << platz)))) { hin(k.lift); return { s: wert() }; }
    if (sammle()) return { s: wert() };
    // Am Ziel bleibt man – auch wenn gleich daneben eine Platte lockt.
    if (amZiel && !merk.tat) { hin([merk.wichtig.x, merk.wichtig.y]); return { s: wert() }; }
    if (merk.denk > 0) { bedienen(); return { s: wert() }; }
    if (merk.tat) {
      const o = ortVon(L, z, { ...w, pos: w.pos.map((q, i) => (i === platz ? wo : q)) }, merk.tat);
      hin(o);
    } else bedienen();
    return { s: wert() };

    // Kristalle im eigenen Raum nimmt Robi mit – die Nachbarin andere.
    function sammle() {
      // Unter einem Tor ist man noch im Raum, aus dem man kam.
      const r = k.region[s][feld(wo)] >= 0 ? k.region[s][feld(wo)] : w.reg[platz];
      const { weg } = wege(k, w, platz, feld(wo), meiden);
      const nachbar = w.pos[platz ^ 1];
      const da = k.region[s][feld(nachbar)] === r && !geraet0(k, s, nachbar);
      const wahl = k.kristalle.map((q, n) => ({ q, n, l: weg[nr(q.x, q.y)] })).filter(({ q, n, l }) => q.s === s && !(w.kr & (1 << n)) && k.region[s][nr(q.x, q.y)] === r && l >= 0);
      if (!wahl.length) { merk.holt = -1; return false; }
      let best = wahl.find((x) => x.n === merk.holt);
      if (!best) {
        const naeher = (x) => da && weit(nachbar, [x.q.x, x.q.y]) < weit(wo, [x.q.x, x.q.y]) - 0.2;
        best = wahl.filter((x) => !naeher(x)).sort((a, b) => a.l - b.l)[0];
        if (!best && wahl.length < 2) return false;
        best = best || wahl.sort((a, b) => b.l - a.l)[0];
        merk.holt = best.n;
      }
      if (merk.denk <= 0) hin([best.q.x, best.q.y]);
      return true;
    }
  }
  const geraet0 = (k, s, o) => k.geraete.some((g) => g.s === s && weit(o, [g.x, g.y]) < 0.5);
  // Durch die Geister hindurch: der Weg über Felder und Zeit. Zurück kommt
  // das nächste Feld – oder null: lieber warten.
  function mitGeistern(k, w, platz, merk, ziel, tempo) {
    const s = stockVon(platz);
    const von = feld(merk.pos);
    if (merk.uhr > 0 && merk.weiter && merk.fuer === feld(ziel) && von !== feld(merk.weiter)) return merk.weiter;
    const takt = 1 / tempo;
    const geister = k.geister.filter((g) => g.s === s);
    const gefahr = (i, n) => geister.some((g) => [0, 0.5, 1].some((h) => weit(geistOrt(g, w.t + (n + h) * takt * 1000), [i % BR, Math.floor(i / BR)]) < 1.05));
    const N = 46;
    const her = new Map([[von, null]]);
    let rand = [[von, 0, null]];
    let fund = null;
    const zf = feld(ziel);
    for (let n = 0; n < N && !fund && rand.length; n += 1) {
      const naechste = new Map();
      for (const e of rand) for (const d of [0, 1, -1, BR, -BR]) {
        const i = e[0] + d;
        if (naechste.has(i) || !frei(k, w, platz, i, von) || (gefahr(i, n) && !(d === 0 && n === 0))) continue;
        const q = [i, n + 1, e];
        naechste.set(i, q);
        if (i === zf) { fund = q; break; }
      }
      rand = [...naechste.values()];
    }
    her.clear();
    if (!fund) { if (!gefahr(von, 0)) return null; const raus = [1, -1, BR, -BR].map((d) => von + d).find((i) => frei(k, w, platz, i, von) && !gefahr(i, 0)); return raus === undefined ? null : [raus % BR, Math.floor(raus / BR)]; }
    let q = fund;
    while (q[2] && q[2][2]) q = q[2];
    merk.weiter = q[0] === zf ? ziel : [q[0] % BR, Math.floor(q[0] / BR)];
    merk.fuer = zf;
    merk.uhr = takt * 0.9;
    return q[0] === von && von !== zf ? null : merk.weiter;
  }

  window.LernappVierLogik = {
    id: "doppelschloss", titel: "Schloss mit zwei Stockwerken", seite: "doppelschloss", etappen, saetze, plan, neu, schritt, computer, mische,
    BR, HO, AUF, KURBEL_WEIT, TANZ_RUNDEN, karte, kVon, stockVon, gehe, frei, feld, geistOrt, loeser, naechstes, torOffen, weit,
  };
})();
