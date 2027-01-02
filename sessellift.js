/*
 * sessellift.js – Sessellift
 * ---------------------------------------------------------------------------
 * Samstagmorgen an der Talstation. Ein Tipp, und die vorderste Gruppe einer
 * Schlange rutscht auf die Linie. Wer zusammengehört, trägt denselben Anzug und
 * fährt zusammen. Ist der Sessel genau voll, fährt er im selben Augenblick und
 * zählt Plätze mal Serie, «4 × 3». Ist einer zu viel, baumelt er am Sessel, fällt
 * in den Schnee, und der Lift steht zwei Sekunden. Passt niemand mehr dazu, oder
 * dauert es zu lange, fährt er halb leer: fast keine Punkte, halbe Serie.
 *
 * Die Schlangen sind die Uhr. Wer oben war, steht gleich wieder an, und alle paar
 * Sekunden bringt das Postauto noch mehr. Steht jemand viereinhalb Sekunden auf
 * der Strasse, ist Schluss; und auch, wenn auf der Bank drei Gestürzte zugleich
 * sitzen. Es geht immer genau auf, sonst lässt jemand eine kleinere Gruppe vor.
 *
 * Welcher Sessel als Nächstes kommt, hört man, ohne hinzuschauen: Im Augenblick der
 * Abfahrt läutet seine Glocke, je grösser desto tiefer, und je zwei Plätze ein Schlag.
 *
 * Unterwegs gehen zwei weitere Schlangen auf, es kommen Sessel für sechs, zwei und
 * acht, ein Alphorn (braucht zwei Plätze), ein Rennfahrer (drängt vor, wartet nicht,
 * zählt doppelt) und die Skischule zu fünft; und aus dem Morgen werden Tag,
 * Schneetreiben, Alpenglühen und Nacht.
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
    const { min, max } = Math;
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
    //   TIPP   Schlange (0 bis 4): Ihre vorderste Gruppe rutscht auf die Linie
    const TU = { START: 0, TIPP: 1, SCHLUSS: 7 };
    //   BAHNEN   so viele Schlangen gibt es am Ende; PLATZ: so viele Gruppen fasst
    //            eine, die nächste steht auf der Strasse
    //   STRASSE  so lange geht das gut; GANG: bis der nächste Sessel da ist, nach
    //            einem vollen; LEER: nach einem, der nicht voll war; PANNE: nach
    //            einem Sturz
    //   BANK     so viele Gestürzte haben auf der Bank Platz; RUHE: so lange
    //            bleibt einer sitzen; EILE: so lange wartet der Rennfahrer
    const K = { TAKT_MS, BAHNEN: 5, PLATZ: 6, STRASSE: 4.5 * HZ, GANG: 13, LEER: 76, PANNE: 125, BANK: 3, RUHE: 45 * HZ, EILE: 5.5 * HZ, LAUF: 55, MAL_MAX: 6, VORAUS: 4, BUSFAHRT: 4 * HZ };

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    function neueWelt(zahl) { return { saat: Math.floor(zahl() * 4294967296) >>> 0 }; }

    // Was sich mit der Zeit ändert: [Sekunde, Wert], dazwischen gerade.
    const kurve = (l, sek) => { let i = 0; while (i < l.length - 2 && sek > l[i + 1][0]) i += 1; const [a, x] = l[i], [b, y] = l[i + 1]; return lerp(x, y, clamp((sek - a) / (b - a), 0, 1)); };
    //   DAZU   Schritte zwischen zwei Gruppen, die hinten anstehen
    //   ZEIT   Schritte, bis ein Vierersessel fährt, voll oder nicht
    const DAZU = [[0, 180], [10, 120], [32, 72], [62, 50], [105, 32], [150, 20], [200, 12], [260, 8]];
    //   MIND   mindestens so viele Gruppen je Schlange: Wer oben war, steht gleich wieder an
    const MIND = [[0, 2.3], [25, 2.4], [60, 3.2], [110, 3.7]];
    const ZEIT = [[0, 620], [18, 430], [42, 300], [75, 215], [115, 160], [170, 112], [260, 80]];
    const ZEIT_MAL = { 2: 0.72, 4: 1, 6: 1.3, 8: 1.55 };
    //   AUF    dann gehen die vierte und die fünfte Schlange auf
    //   BUS    dann kommt das Postauto, und so viele Gruppen steigen aus
    const AUF = [0, 0, 0, 24 * HZ, 72 * HZ], BUS = { erst: 14 * HZ, alle: [[0, 18 * HZ], [80, 15 * HZ], [160, 11 * HZ]], wie: [[0, 4], [30, 6], [60, 8], [120, 12], [200, 18]], takt: 20 };
    //   So gross sind die Gruppen (1, 2, 3, 4, Skischule zu fünft), je Abschnitt
    const GROESSE = [[0, [36, 46, 18, 0, 0]], [11, [34, 33, 24, 9, 0]], [40, [32, 29, 27, 12, 0]], [85, [32, 25, 27, 10, 6]]];
    //   und die Sessel (2, 4, 6, 8 Plätze)
    const SESSEL = [[0, [0, 1, 0, 0]], [27, [0, 66, 34, 0]], [50, [20, 48, 32, 0]], [88, [14, 36, 28, 22]]];
    const WEITE = [2, 4, 6, 8], HORN_AB = 42, RENN_AB = 60 * HZ;
    const stufe = (l, sek) => { let w = l[0][1]; for (const [ab, was] of l) if (sek >= ab) w = was; return w; };
    const ziehe = (z, gewicht) => { let s = 0; for (const g of gewicht) s += g; let w = z() * s; for (let i = 0; i < gewicht.length; i += 1) { w -= gewicht[i]; if (w < 0) return i; } return 0; };

    // ------------------------------------------------------------------
    // Geht es auf? Je Schlange kann man nur von vorn nehmen.
    // ------------------------------------------------------------------
    // Welche Summen gehen, als Bits: Bit k steht für k Plätze.
    function summen(spur, offen, hoechstens) {
      let m = 1; for (let i = 0; i < offen; i += 1) { let p = 0, neu = m; for (const q of spur[i]) { p += q.n; if (p > hoechstens) break; neu |= m << p; } m = neu; } return m;
    }
    const gehtAuf = (S, rest) => Boolean(summen(S.spur, S.offen, rest) >> rest & 1);

    function gruppe(S, n, art = "gruppe") { S.nr += 1; return { nr: S.nr, n, art, seit: S.tick, bis: 0 }; }
    function neueGruppe(S) {
      const sek = S.tick * DT, n = ziehe(S.z, stufe(GROESSE, sek)) + 1;
      // Das Alphorn braucht zwei Plätze
      if (n === 2 && sek >= HORN_AB && S.z() < 0.3) return gruppe(S, 2, "horn");
      return gruppe(S, n, n === 5 ? "schule" : "gruppe");
    }
    // Wer kommt, stellt sich an der kürzesten Schlange an.
    function anstehen(S, q) {
      let b = 0; const ab = Math.floor(S.z() * S.offen); for (let k = 0; k < S.offen; k += 1) { const i = (ab + k) % S.offen; if (k === 0 || S.spur[i].length < S.spur[b].length) b = i; }
      S.spur[b].push(q); S.ereignis.push({ art: "kommt", nr: q.nr, e: b });
    }
    const wartende = (S) => { let n = 0; for (const l of S.spur) n += l.length; return n; };
    function neuerSessel(S) {
      const sek = S.tick * DT + S.sessel.length * 1.6, l = stufe(SESSEL, sek); let N = WEITE[ziehe(S.zS, l)];
      // Was es noch nie gab, kommt als Nächstes; und nie zweimal ein kleiner.
      for (let i = 0; i < 4; i += 1) if (l[i] && !S.schon[i]) { N = WEITE[i]; break; }
      if (N === 2 && S.sessel[S.sessel.length - 1] === 2) N = 4; S.schon[WEITE.indexOf(N)] = true; S.sessel.push(N);
    }
    const zeitZu = (S, N) => Math.round(kurve(ZEIT, S.tick * DT) * ZEIT_MAL[N] * (1 - 0.02 * min(S.serie, 10)));

    // Der nächste Sessel rückt nach.
    function naechster(S, pause) {
      S.c += 1; S.sessel.shift(); while (S.sessel.length < K.VORAUS) neuerSessel(S);
      S.linie = []; S.n = 0; S.bereit = S.tick + pause; S.zeit = S.rest = zeitZu(S, S.sessel[0]); vorlassen(S);
    }
    // Es geht immer auf: Sonst lässt jemand eine kleinere Gruppe vor.
    function vorlassen(S) {
      const N = S.sessel[0]; if (gehtAuf(S, N)) return;
      for (let j = 1; j < 7; j += 1) for (let i = 0; i < S.offen; i += 1) { const l = S.spur[i]; if (j >= l.length) continue; const [q] = l.splice(j, 1); l.unshift(q); if (gehtAuf(S, N)) { S.ereignis.push({ art: "vor", nr: q.nr, e: i }); return; } l.shift(); l.splice(j, 0, q); }
      let k = 0; for (let i = 1; i < S.offen; i += 1) if (S.spur[i].length < S.spur[k].length) k = i;
      for (let n = 1; n <= 4; n += 1) { const q = gruppe(S, n); S.spur[k].unshift(q); if (gehtAuf(S, N)) { S.ereignis.push({ art: "vor", nr: q.nr, e: k }); return; } S.spur[k].shift(); }
    }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), zS: wuerfel(W.saat + 77), zR: wuerfel(W.saat + 191), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        nr: 0, spur: [[], [], [], [], []], offen: 3, linie: [], n: 0, c: 0, sessel: [4], schon: [false, true, false, false],
        bereit: 0, rest: 0, zeit: 0, serie: 0, strasse: 0, dazu: 200, bus: BUS.erst, busNoch: 0, busTakt: 0,
        renn: RENN_AB, eilig: null, bank: [], voll: 0, halb: 0, weg: 0, sturz: 0, teile: { voll: 0, halb: 0 },
      };
      // Der Anfang ist gesetzt: zuerst zwei Paare, dann drei und einer
      const an = [[2, 1, 2], [2, 3, 1], [1, 2, 2]], dreh3 = Math.floor(S.z() * 3), um = S.z() < 0.5;
      for (let i = 0; i < 3; i += 1) for (const n of an[(um ? 2 - i : i) % 3]) S.spur[(i + dreh3) % 3].push(gruppe(S, n));
      while (S.sessel.length < K.VORAUS) neuerSessel(S); S.zeit = S.rest = zeitZu(S, 4); S.ereignis.length = 0; return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Was der nächste volle Sessel zählt: Plätze mal Serie, mit dem Rennfahrer doppelt
    const malZu = (S) => min(K.MAL_MAX, S.serie + 1);

    // Der Sessel fährt, mit allen auf der Linie.
    function abfahrt(S) {
      const N = S.sessel[0], n = S.n, voll = n >= N, renn = S.linie.some((q) => q.art === "renn"), mal = voll ? malZu(S) : 0, punkte = voll ? N * mal * (renn ? 2 : 1) : Math.floor(n * n / N), reihe = voll ? S.serie : 0;
      S.punkte += punkte; S.weg += n; if (voll) { S.serie += 1; S.voll += 1; S.teile.voll += punkte; } else { S.serie = Math.floor(min(S.serie, K.MAL_MAX) / 2); S.halb += 1; S.teile.halb += punkte; }
      S.ereignis.push({ art: "ab", c: S.c, N, n, voll, mal, reihe, renn, punkte, linie: S.linie, zuviel: 0 }); naechster(S, voll ? K.GANG : K.LEER);
    }
    // Einer zu viel: Er hängt am Sessel, fällt herunter, und der Lift steht.
    function sturz(S, e, q) {
      const N = S.sessel[0], zuviel = S.n + q.n - N; S.linie.push(q); S.serie = 0; S.sturz += 1; S.weg += N; S.bank.push(S.tick + K.RUHE);
      // Wer sonst noch übrig ist, steht wieder zuvorderst.
      if (zuviel > 1) S.spur[e].unshift({ ...gruppe(S, zuviel - 1), von: q.nr });
      S.ereignis.push({ art: "ab", c: S.c, N, n: N, voll: false, mal: 0, renn: false, punkte: 0, linie: S.linie, zuviel, e }); naechster(S, K.PANNE);
      if (S.bank.length >= K.BANK) ende(S, "bank");
    }

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art !== TU.TIPP || !(p >= 0 && p < S.offen) || !S.spur[p].length) return false;
      // Steht die Linie schon voll da, weil der Lift gerade steht, kommt niemand mehr dazu.
      if (S.n >= S.sessel[0]) { S.ereignis.push({ art: "besetzt", e: p }); return false; }
      const q = S.spur[p].shift(); S.ereignis.push({ art: "tipp", e: p, nr: q.nr, n: q.n, platz: S.n });
      if (S.n + q.n > S.sessel[0]) { sturz(S, p, q); return true; }
      S.linie.push(q); S.n += q.n; losWenn(S); return true;
    }
    // Voll fährt er sofort; und auch, wenn niemand mehr dazu passt.
    function losWenn(S) { if (S.n > 0 && S.tick >= S.bereit && (S.n >= S.sessel[0] || !gehtAuf(S, S.sessel[0] - S.n))) abfahrt(S); }

    function schritt(S) {
      if (S.aus) return; S.tick += 1; const sek = S.tick * DT;
      if (S.tick === S.bereit) losWenn(S);
      if (S.tick > S.bereit) { S.rest -= 1; if (S.rest <= 0) abfahrt(S); }
      while (S.bank.length && S.bank[0] <= S.tick) { S.bank.shift(); S.ereignis.push({ art: "erholt" }); }
      // Eine neue Schlange: Wer hinten steht, rennt hinüber.
      if (S.offen < K.BAHNEN && S.tick >= AUF[S.offen]) {
        const e = S.offen; S.offen += 1; for (;;) { let l = 0; for (let i = 1; i < e; i += 1) if (S.spur[i].length > S.spur[l].length) l = i; if (S.spur[l].length - S.spur[e].length < 2 || S.spur[l].length < 2) break; S.spur[e].push(S.spur[l].pop()); } S.ereignis.push({ art: "offen", e });
      }
      // Nachschub: einzeln, mit dem Postauto, und wer oben war, kommt wieder herunter.
      S.dazu -= 1; if (S.dazu <= 0) { anstehen(S, neueGruppe(S)); S.dazu = Math.round(kurve(DAZU, sek) * (0.75 + S.z() * 0.5)); }
      if (wartende(S) < S.offen * kurve(MIND, sek) && S.tick % 8 === 0) anstehen(S, neueGruppe(S));
      S.bus -= 1; if (S.bus <= 0) { S.busNoch = Math.round(kurve(BUS.wie, sek)); S.busTakt = BUS.takt; S.bus = Math.round(kurve(BUS.alle, sek) * (0.8 + S.z() * 0.4)); S.ereignis.push({ art: "bus", n: S.busNoch }); }
      if (S.busNoch > 0) { S.busTakt -= 1; if (S.busTakt <= 0) { S.busNoch -= 1; S.busTakt = BUS.takt; anstehen(S, neueGruppe(S)); } }
      // Der Rennfahrer drängt sich vor und hat keine Geduld.
      S.renn -= 1; if (S.renn <= 0 && !S.eilig) { const e = Math.floor(S.zR() * S.offen); S.eilig = { e, in: K.LAUF }; S.renn = Math.round((11 + S.zR() * 8) * HZ); S.ereignis.push({ art: "eilig", e }); }
      if (S.eilig) { S.eilig.in -= 1; if (S.eilig.in <= 0) { const q = { ...gruppe(S, 1, "renn"), bis: S.tick + K.EILE }, l = S.spur[S.eilig.e]; l.unshift(q); if (S.n >= S.sessel[0] || gehtAuf(S, S.sessel[0] - S.n)) { S.ereignis.push({ art: "renn", e: S.eilig.e, nr: q.nr }); S.eilig = null; } else { l.shift(); S.eilig.in = 10; } } }
      for (let i = 0; i < S.offen; i += 1) { const q = S.spur[i][0]; if (q && q.art === "renn" && q.bis <= S.tick) { S.spur[i].shift(); S.ereignis.push({ art: "rennweg", e: i, nr: q.nr }); if (S.n === 0) vorlassen(S); else losWenn(S); } }
      // Die Strasse: Steht dort jemand, hupt das Postauto.
      let drauf = false; for (let i = 0; i < S.offen; i += 1) if (S.spur[i].length > K.PLATZ) drauf = true;
      if (drauf) { S.strasse += 1; if (S.strasse === 1) S.ereignis.push({ art: "strasse" }); if (S.strasse >= K.STRASSE) ende(S, "strasse"); } else S.strasse = max(0, S.strasse - 2);
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) {
      let h = 7; for (const l of S.spur) { for (const q of l) h = (h * 31 + q.nr * 8 + q.n) % 1000003; h = (h * 31 + 5) % 1000003; } for (const q of S.linie) h = (h * 31 + q.nr) % 1000003; for (const N of S.sessel) h = (h * 31 + N) % 1000003; for (const b of S.bank) h = (h * 31 + b) % 1000003;
      return [S.tick, S.punkte, S.c, S.n, S.serie, S.rest, S.bereit, S.strasse, S.dazu, S.bus, S.renn, S.nr, h];
    }

    // ------------------------------------------------------------------
    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Lesezeit,
    // Zählfehlern und wenig Voraussicht als nachgebildeter Mensch.
    // ------------------------------------------------------------------
    //   denk    Schritte, bis er weiss, wer fährt; je: dazu je Gruppe; streu: wie stark das schwankt
    //   finger  Schritte zwischen zwei Tipps
    //   irr     so oft verzählt er sich (je länger es dauert, desto öfter)
    //   daneben so oft trifft er die Schlange nebenan
    //   weit    wie weit er vorausschaut: 0 nimmt das Erstbeste, 1 auch den nächsten Sessel, 2 alles
    const GUETE = {
      neuling: { denk: 92, je: 26, streu: 0.5, finger: 26, irr: 0.42, daneben: 0.07, weit: 0 }, geuebt: { denk: 52, je: 15, streu: 0.4, finger: 17, irr: 0.17, daneben: 0.03, weit: 0.5 },
      koenner: { denk: 30, je: 9, streu: 0.35, finger: 12, irr: 0.05, daneben: 0.012, weit: 1 }, perfekt: { denk: 12, je: 5, streu: 0.2, finger: 8, irr: 0, daneben: 0, weit: 2 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 0, plan: null, c: -1 }; }
    // Alle Wege, die Linie genau zu füllen: je Schlange, wie viele Gruppen von vorn
    function wege(S, rest, groesse) {
      const l = [], nimm = [0, 0, 0, 0, 0];
      const tief = (i, r) => { if (r === 0) { l.push([...nimm]); return; } if (i >= S.offen || l.length > 400) return; let p = 0; for (let k = 0; ; k += 1) { nimm[i] = k; tief(i + 1, r - p); const q = S.spur[i][k]; if (!q) break; p += groesse(q); if (p > r) break; } nimm[i] = 0; };
      tief(0, rest); return l;
    }
    function planen(S, P) {
      const N = S.sessel[0], rest = N - S.n, falsch = P.z() < P.irr * (0.6 + S.tick * DT / 50) ? Math.floor(P.z() * S.offen) : -1, auf = P.z() < 0.5 ? 1 : -1;
      const groesse = (q) => (falsch >= 0 && q === S.spur[falsch][0] ? max(1, q.n + auf) : q.n), alle = wege(S, rest, groesse); let best = null, guete = -1e9;
      for (const w of alle) {
        let anzahl = 0, tief = 0, g = 0, lang = 0; for (let i = 0; i < S.offen; i += 1) { anzahl += w[i]; if (w[i] > 1) tief += w[i] - 1; for (let k = 0; k < w[i]; k += 1) { if (S.spur[i][k].art === "renn") g += P.weit >= 1 ? 60 : 8; if (S.spur[i].length - k >= 5) lang += 1; } }
        g += P.z() * 6 - (P.weit < 1 ? anzahl * 3 + tief * 2 : 0);
        if (P.weit >= 0.5) { g += anzahl * (P.weit >= 1 ? 2.5 : 0) + lang * 2 * P.weit; const nach = S.spur.map((l, i) => l.slice(w[i])), m = summen(nach, S.offen, 8); if (m >> S.sessel[1] & 1) g += 14 * P.weit; if (P.weit > 1) for (const n of [1, 2, 3, 4]) if (m >> n & 1) g += 1.5; }
        if (g > guete) { guete = g; best = w; }
      }
      if (!best) return null; const plan = []; for (let i = 0; i < S.offen; i += 1) for (let k = 0; k < best[i]; k += 1) plan.push({ e: i, nr: S.spur[i][k].nr }); return plan;
    }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const zeit = (n) => max(1, Math.round(n * (1 + (P.z() - 0.5) * 2 * P.streu)));
      if (P.c !== S.c) { P.c = S.c; P.plan = null; P.warte = 0; }
      if (!P.plan) {
        if (S.n >= S.sessel[0]) return []; if (P.warte === 0) { P.warte = zeit(P.denk + P.je * (S.sessel[0] / 2)); return []; }
        P.warte -= 1; if (P.warte > 0) return []; P.plan = planen(S, P); if (!P.plan || !P.plan.length) { P.plan = null; P.warte = zeit(P.denk); return []; }
      }
      if (P.warte > 0) { P.warte -= 1; return []; }
      const q = P.plan.shift(); if (!q) { P.plan = null; return []; }
      // Hat sich die Schlange inzwischen verändert, denkt er neu.
      if (!S.spur[q.e][0] || S.spur[q.e][0].nr !== q.nr) { P.plan = null; P.warte = zeit(P.denk * 0.6); return []; }
      P.warte = zeit(P.finger);
      if (P.z() < P.daneben) { const e = q.e + (P.z() < 0.5 && q.e > 0 ? -1 : q.e < S.offen - 1 ? 1 : -1); P.plan = null; P.warte = zeit(P.denk); return S.spur[e].length ? [{ art: TU.TIPP, p: e }] : []; }
      return [{ art: TU.TIPP, p: q.e }];
    }

    return { K, DT, HZ, TU, GUETE, WEITE, AUF, BUS, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, pilotNeu, pilot, gehtAuf, summen, wege, malZu, gruppe, vorlassen, naechster, wartende, zeitZu };
  })();
  // KERN-ENDE

  const host = document.getElementById("sel-stage");
  if (document.body.dataset.page !== "sessellift" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("chairLift");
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
    ? cloudApi.register({ key: "lernapp.sessellift", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  // Das Rad rollt, je nach Tempo; der Wind, und hinten murmeln sie, je mehr desto lauter.
  let klaenge = {};
  function kulissenAn() { kulissenAus(); for (const [n, platz] of [["rad", "sessellift.rad"], ["wind", "sessellift.wind"], ["leute", "sessellift.leute"]]) { const k = klang()?.kulisse?.(platz, { laut: 0 }); if (k) { klaenge[n] = { k, l: 0, s: -1 }; kulissen.push(k); } } }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; klaenge = {}; }
  function stell(n, laut, setz) { const q = klaenge[n]; if (!q) return; if (Math.abs(q.l - laut) > 0.02) { q.l = laut; q.k.laut?.(laut); } if (Math.abs(q.s - setz) > 0.04) { q.s = setz; q.k.setze?.(setz); } }
  function kulissenTakt(S) {
    if (!S || !kulissen.length) return; const voll = clamp(kern.wartende(S) / (S.offen * K.PLATZ), 0, 1), steht = S.aus || B.sturz ? 1 : 0;
    stell("rad", steht ? 0 : 0.42, steht ? 0 : clamp(0.12 + 0.05 * Math.min(S.serie, 10) + 0.4 * (B.tempo || 0), 0, 1)); stell("wind", 0.1 + 0.3 * Math.min(1, B.flocken || 0), 0.12 + 0.3 * Math.min(1, B.flocken || 0)); stell("leute", 0.08 + 0.42 * voll * voll, 0.15 + 0.5 * voll);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Einheit der Welt; ox, oy: wo ihr Nullpunkt liegt.
  // oben: wie viel die Leiste verdeckt.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 30, ox: 0, oy: 0, oben: 56, quer: false };
  function buildPlatz() {
    const platz = shell.el("div", "sel-platz"); feld = shell.el("div", "sel-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "sel-canvas"; g = canvas.getContext("2d", { alpha: false }); }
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
  // Die Masse der Szene, in Einheiten (1 ist ein Platz auf dem Sessel): überall
  // gleich viele Schlangen und Plätze. Hochkant stehen die Gruppen wie Augen auf
  // dem Würfel, quer nebeneinander; dafür sind die Schlangen dort kürzer.
  const L = {};
  function planen() {
    const quer = view.cssW > view.cssH; view.quer = L.quer = quer; view.s = quer ? Math.min(view.cssH / 15, view.cssW / 24) : Math.min(view.cssW / 11.2, view.cssH / 18.6);
    view.ox = view.cssW / 2; view.oy = 0; const w = L.w = view.cssW / view.s, h = L.h = view.cssH / view.s, mehr = Math.max(0, h - (quer ? 15 : 19)); L.oben = view.oben / view.s;
    // Die Vordersten stehen für sich, nach hinten wird es eng.
    const eng = quer ? [1.55, 1.3, 1.16, 1.05, 1, 1] : [1.95, 1.58, 1.34, 1.14, 1.02, 1.02]; L.slot = [0]; for (const x of eng) L.slot.push(L.slot[L.slot.length - 1] + x + mehr * 0.07); L.strasse = h - (quer ? 0.95 : 1.02); L.yF = h - 0.3 - L.slot[6]; L.yL = L.yF - (quer ? 2.05 : 2.5) - mehr * 0.08;
    L.yB = L.yL - (quer ? 1.7 : 2.3); L.yH = L.yL - (quer ? 1.5 : 2.3); L.vy = Math.max(L.oben + (quer ? 0.1 : 0.55), L.yL - (quer ? 4.9 : 6.6) - mehr * 0.3); L.R = quer ? 6.4 : 5; L.ab = quer ? 9 : 6.7; L.rad = quer ? 2.9 : 2; L.hubL = 0.7; L.hubR = quer ? 0.9 : 1.3;
    L.tafel = L.yL - (quer ? 3.15 : 4.02); L.tx = quer ? -7.4 : 0; L.nk = quer ? 1 : 0.8; L.kx = quer ? -7.4 : -w / 2 + 0.95; L.ky = L.yL - (quer ? 0.5 : 1.35); L.bx = quer ? 6.7 : w / 2 - 1.15; L.by = L.yL - (quer ? 0.35 : 0.42); L.kafi = Math.min(w / 2 - 2, 12);
    L.bahn = (n) => (quer ? Math.min((w - 0.8) / n, 5.4) : Math.min((w - 0.1) / n, 3.7));
  }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  let GRUND_B = [];
  function vormalen() { GRUND_B = []; SP.clear(); grundZu(B.zeit); const S = lauf(); if (S) anfang(S, true); }
  function grundZu(nr) { if (!GRUND_B[nr]) { const c = leinwand(canvas.width, canvas.height), q = c.getContext("2d"), m = view.s * view.dpr; q.setTransform(m, 0, 0, m, c.width / 2, 0); maleGrund(q, ZEITEN[nr]); if (ZEITEN[nr].nacht) scheinwerfer(q); GRUND_B[nr] = c; } return GRUND_B[nr]; }
  // Die nächste Tageszeit liegt bereit, bevor sie kommt; was vorbei ist, wird vergessen (Speicher).
  function vorrat() { const nr = B.zeit, neu = state.phase === "bereit" ? 0 : nr + 1; if (state.zeit > 0.5 && B.misch >= 1) { for (let i = 0; i < GRUND_B.length; i += 1) if (i !== nr && i !== neu) GRUND_B[i] = undefined; if (ZEITEN[neu]) grundZu(neu); } }
  // In der Nacht ist es dunkel, ausser wo die Scheinwerfer hinleuchten: auf die Linie und die Vordersten.
  function scheinwerfer(q) {
    const k = 4, m = view.s / k, c = leinwand(view.cssW / k, view.cssH / k), d = c.getContext("2d"); d.setTransform(m, 0, 0, m, c.width / 2, 0); d.fillStyle = "rgba(8,14,52,.6)"; d.fillRect(-L.w, 0, 2 * L.w, L.h);
    d.globalCompositeOperation = "destination-out"; for (const [x, y, rx, ry, a] of [[0, L.yL + (L.quer ? 1.3 : 1.9), L.quer ? 16 : 7.6, L.quer ? 5.6 : 6.6, 1], [0, L.yL - 1.2, L.quer ? 9 : 5.5, 4, 0.9], [0, L.h, L.w * 0.7, 3.5, 0.4]]) { d.save(); d.translate(x, y); d.scale(rx, ry); const v = d.createRadialGradient(0, 0, 0.1, 0, 0, 1); v.addColorStop(0, `rgba(0,0,0,${a})`); v.addColorStop(0.55, `rgba(0,0,0,${a * 0.75})`); v.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = v; d.fillRect(-1, -1, 2, 2); d.restore(); }
    q.save(); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(c, 0, 0, canvas.width, canvas.height); q.restore();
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
  function zahl(text, x, y, farbe = "#fff", gr = 0.7, zug = 0) { if (!state.stumm && !state.demo) { for (const q of ZAHLEN) if (q.zug && zug) q.t = Math.max(q.t, 0.72); ZAHLEN.push({ text, x, y, farbe, gr, zug, t: 0 }); if (ZAHLEN.length > 14) ZAHLEN.shift(); } }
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
    for (const q of ZAHLEN) { const [x, y] = zuBild(q.x + q.zug * weich((q.t - 0.1) / 0.55), q.y - weich(q.t * 1.6) * 0.9), k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * view.s * k)}px ${schriftArt()}`; g.lineWidth = Math.max(2, q.gr * view.s * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Malzeug. Gemalt wird in Einheiten: 1 ist ein Platz auf dem Sessel.
  // ---------------------------------------------------------------------------
  const misch = (a, b, t) => { const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `#${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, "0")).join("")}`; };
  const hell = (f, t) => misch(f, "#fff6e6", t), dunkel = (f, t) => misch(f, "#141a3a", t);
  const eck = (q, x, y, w, h, r, farbe) => { q.beginPath(); q.roundRect(x, y, w, h, r); if (farbe) { q.fillStyle = farbe; q.fill(); } };
  const fleck = (q, x, y, rx, ry, farbe, w = 0) => { q.fillStyle = farbe; q.beginPath(); q.ellipse(x, y, Math.abs(rx), Math.abs(ry), w, 0, TAU); q.fill(); };
  const linie = (q, farbe, lw, ...p) => { q.strokeStyle = farbe; q.lineWidth = lw; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke(); };
  const flaeche = (q, farbe, ...p) => { q.fillStyle = farbe; q.beginPath(); p.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.fill(); };
  // Ein Würfel nur fürs Bild, aus einer Nummer: Dieselbe Gruppe sieht immer gleich aus.
  const streu = (a, b = 0) => { let t = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // Wer zusammengehört, trägt dasselbe: j Jacke, h Hose, m Mütze, mu Muster in
  // der Farbe f, hut die Form der Mütze.
  const ROT = "#d5382b", CREME = "#f6ead2", GELB = "#f2b430", NACHT = "#25304e";
  const KLEIDER = [
    { j: ROT, h: NACHT, m: CREME, mu: "zacken", f: CREME, hut: "bommel" },
    { j: GELB, h: "#3a3947", m: "#2c6a86", mu: "uni", f: "#2c6a86", hut: "zipfel" },
    { j: "#14808a", h: "#e6d8b8", m: "#ee7b32", mu: "ringel", f: CREME, hut: "bommel" },
    { j: CREME, h: "#8b2b38", m: "#8b2b38", mu: "karo", f: ROT, hut: "schirm" },
    { j: "#2d55a0", h: "#1f2742", m: GELB, mu: "norweger", f: CREME, hut: "band" },
    { j: "#ee7b32", h: "#47342a", m: "#2f6a4a", mu: "laengs", f: "#8d3318", hut: "ohren" },
    { j: "#2f7f4b", h: "#dccb9f", m: CREME, mu: "raute", f: GELB, hut: "bommel" },
    { j: "#e2688c", h: "#39406b", m: "#39406b", mu: "punkte", f: "#fff0e4", hut: "tuch" },
    { j: "#6d4a96", h: "#282541", m: "#e8c456", mu: "schraeg", f: "#e8c456", hut: "zipfel" },
    { j: "#49a8dd", h: "#f2e9d8", m: "#ffffff", mu: "halb", f: "#ffffff", hut: "pudel" },
    { j: "#31323f", h: ROT, m: ROT, mu: "ringel", f: ROT, hut: "bommel" },
    { j: "#8f5c34", h: "#2f4239", m: "#dfc08e", mu: "karo", f: "#ebd3a2", hut: "pudel" },
    { j: "#a9d4b3", h: "#7b2b47", m: "#7b2b47", mu: "zacken", f: "#7b2b47", hut: "band" },
  ];
  const SONDER = {
    horn: { j: "#f4efe2", h: "#4a3428", m: "#3a2c28", mu: "weste", f: "#2f2b3d", hut: "kaeppi" },
    renn: { j: "#e4322b", h: "#e4322b", m: "#f3f5f8", mu: "nummer", f: "#ffffff", hut: "helm" },
    lehrer: { j: "#cf2f28", h: "#1f2742", m: "#1f2742", mu: "kreuz", f: "#ffffff", hut: "band" },
    kind: { j: "#ffcf3f", h: "#2f6fb0", m: "#2f9b6a", mu: "latz", f: "#ff7c3a", hut: "helm" },
    wart: { j: "#2b3f6b", h: "#22293f", m: "#c93a2c", mu: "wart", f: "#f2b430", hut: "schirm" },
  };
  const HAUT = ["#f3c6a0", "#e9b184", "#c98a5c", "#f6d2b2", "#8d5a3b"], HAAR = ["#5a3a24", "#2b2026", "#c98b3c", "#8c8f9a", "#a4502a"];

  // Muster in die gerade gesetzte Form (clip)
  function muster(q, kl, vorn) {
    const f = kl.f; q.strokeStyle = f; q.fillStyle = f; q.lineWidth = 0.07;
    if (kl.mu === "ringel") for (let y = -0.96; y < -0.4; y += 0.19) q.fillRect(-0.5, y, 1, 0.085);
    else if (kl.mu === "laengs") for (let x = -0.26; x < 0.4; x += 0.17) q.fillRect(x, -1.1, 0.06, 0.8);
    else if (kl.mu === "schraeg") for (let i = -4; i < 5; i += 1) linie(q, f, 0.075, [i * 0.2 - 0.4, -0.3], [i * 0.2 + 0.4, -1.1]);
    else if (kl.mu === "zacken") { for (const y of [-0.78, -0.62]) linie(q, f, 0.06, ...Array.from({ length: 9 }, (_, i) => [-0.4 + i * 0.1, y + (i % 2 ? 0.07 : -0.05)])); }
    else if (kl.mu === "karo") { q.globalAlpha = 0.75; for (let x = -0.3; x < 0.4; x += 0.2) q.fillRect(x, -1.1, 0.08, 0.8); for (let y = -1; y < -0.4; y += 0.2) q.fillRect(-0.5, y, 1, 0.08); q.globalAlpha = 1; }
    else if (kl.mu === "punkte") for (let i = 0; i < 12; i += 1) fleck(q, -0.24 + (i % 3) * 0.24 + (Math.floor(i / 3) % 2 ? 0.11 : 0), -0.95 + Math.floor(i / 3) * 0.16, 0.045, 0.045, f);
    else if (kl.mu === "raute") for (let i = -1; i < 2; i += 1) flaeche(q, f, [i * 0.23, -0.86], [i * 0.23 + 0.1, -0.7], [i * 0.23, -0.54], [i * 0.23 - 0.1, -0.7]);
    else if (kl.mu === "norweger") { q.fillRect(-0.5, -0.98, 1, 0.05); q.fillRect(-0.5, -0.74, 1, 0.05); for (let i = -2; i < 3; i += 1) flaeche(q, f, [i * 0.13, -0.91], [i * 0.13 + 0.05, -0.84], [i * 0.13, -0.77], [i * 0.13 - 0.05, -0.84]); }
    else if (kl.mu === "halb") q.fillRect(-0.5, -1.1, 1, 0.3);
    else if (kl.mu === "weste") { if (vorn) { q.fillRect(-0.5, -1.1, 0.36, 0.8); q.fillRect(0.14, -1.1, 0.36, 0.8); fleck(q, 0, -0.9, 0.03, 0.03, "#c9a44a"); } else q.fillRect(-0.5, -1.1, 1, 0.8); q.fillStyle = "#c9a44a"; q.fillRect(-0.5, -0.5, 1, 0.05); }
    else if (kl.mu === "nummer") { q.fillRect(-0.21, -0.95, 0.42, 0.4); q.fillStyle = "#1f2742"; q.font = "800 0.34px system-ui, sans-serif"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("7", 0, -0.735); }
    else if (kl.mu === "kreuz") { q.fillRect(-0.06, -0.9, 0.12, 0.34); q.fillRect(-0.17, -0.79, 0.34, 0.12); }
    else if (kl.mu === "latz") { q.fillRect(-0.24, -1, 0.48, 0.44); }
    else if (kl.mu === "wart") { q.fillRect(-0.5, -0.66, 1, 0.08); if (vorn) q.fillRect(-0.02, -1.1, 0.04, 0.7); }
  }
  // Die Mütze sitzt auf dem Kopf bei (0, 0) mit Radius 0.23. w: Blick (-1 links, 0 hinten, 1 rechts, 2 vorn)
  function muetze(q, kl, w) {
    const m = kl.m, r = 0.235, sch = dunkel(m, 0.28), rand = kl.hut === "bommel" || kl.hut === "zipfel" ? hell(kl.f === m ? kl.j : kl.f, 0.05) : sch, v = w === 2 ? 0.02 : w * -0.035;
    const kappe = (h = 0.02) => { q.beginPath(); q.arc(v, -0.015, r + 0.02, Math.PI, 0); q.lineTo(v + r + 0.02, h); q.lineTo(v - r - 0.02, h); q.closePath(); };
    if (kl.hut === "helm") { q.fillStyle = m; q.beginPath(); q.arc(0, -0.02, r + 0.05, Math.PI * 0.94, Math.PI * 2.06); q.fill(); q.save(); q.clip(); q.fillStyle = "rgba(20,26,58,.2)"; q.fillRect(0.06, -0.4, 0.4, 0.6); q.restore(); q.fillStyle = kl.mu === "nummer" ? ROT : hell(m, 0.5); q.fillRect(-0.05, -0.31, 0.1, 0.29); if (w === 2) { eck(q, -0.21, -0.075, 0.42, 0.13, 0.06, "#1d2338"); eck(q, -0.17, -0.055, 0.15, 0.05, 0.02, "#e8a33a"); } else if (w) eck(q, w > 0 ? 0.02 : -0.24, -0.07, 0.22, 0.12, 0.05, "#1d2338"); else q.fillStyle = "#1d2338", q.fillRect(-0.28, -0.05, 0.56, 0.06); return; }
    if (kl.hut === "band") { q.fillStyle = m; eck(q, -r - 0.015, -0.13, 2 * r + 0.03, 0.13, 0.05, m); q.fillStyle = hell(kl.f, 0); q.fillRect(-r, -0.085, 2 * r, 0.03); return; }
    if (kl.hut === "tuch") { q.fillStyle = m; q.beginPath(); q.arc(0, 0, r + 0.03, 0, TAU); q.fill(); if (w === 2) { fleck(q, 0, 0.03, 0.17, 0.18, HAUT[3]); } else if (w) fleck(q, w * 0.1, 0.03, 0.14, 0.17, HAUT[3]); else { flaeche(q, sch, [-0.16, 0.1], [0.16, 0.1], [0, 0.32]); } for (let i = 0; i < 5; i += 1) fleck(q, -0.16 + i * 0.08, -0.17 + (i % 2) * 0.05, 0.02, 0.02, kl.f); return; }
    if (kl.hut === "pudel") { for (let i = 0; i < 9; i += 1) { const a = Math.PI + i * Math.PI / 8; fleck(q, v + Math.cos(a) * 0.2, -0.05 + Math.sin(a) * 0.19, 0.1, 0.1, i > 5 ? sch : m); } eck(q, -0.28, -0.14, 0.56, 0.17, 0.08, m); eck(q, 0.06, -0.14, 0.22, 0.17, 0.08, misch(m, sch, 0.6)); return; }
    q.fillStyle = m; kappe(kl.hut === "kaeppi" ? -0.05 : 0.02); q.fill(); q.save(); q.clip(); q.fillStyle = "rgba(20,26,58,.18)"; q.fillRect(0.06, -0.4, 0.4, 0.6); q.restore();
    if (kl.hut === "kaeppi") { q.fillStyle = "#c9a44a"; q.fillRect(-0.24, -0.09, 0.48, 0.035); return; }
    if (kl.hut === "schirm") { if (w === 2) { q.fillStyle = sch; q.beginPath(); q.ellipse(0, 0, 0.25, 0.085, 0, 0, TAU); q.fill(); } else if (w) { q.fillStyle = sch; q.beginPath(); q.ellipse(w * 0.27, -0.01, 0.13, 0.045, 0, 0, TAU); q.fill(); } else { q.fillStyle = sch; q.fillRect(-0.25, -0.04, 0.5, 0.06); } return; }
    if (kl.hut === "ohren") { for (const s of [-1, 1]) if (w === 2 || w === 0 || s !== w) eck(q, s * 0.22 - 0.06, -0.05, 0.12, 0.26, 0.05, s > 0 ? sch : m); q.fillStyle = CREME; q.fillRect(-0.25, -0.05, 0.5, 0.07); fleck(q, 0, -0.27, 0.05, 0.05, CREME); return; }
    eck(q, v - r - 0.035, -0.075, 2 * r + 0.07, 0.1, 0.04, rand);
    if (kl.hut === "zipfel") { q.fillStyle = m; q.beginPath(); q.moveTo(v - 0.12, -0.2); q.quadraticCurveTo(v + 0.1, -0.5, v + 0.36, -0.2); q.quadraticCurveTo(v + 0.2, -0.26, v + 0.16, -0.1); q.closePath(); q.fill(); fleck(q, v + 0.36, -0.15, 0.075, 0.075, rand); } else fleck(q, v, -0.3, 0.095, 0.095, rand);
  }
  // Ein Kopf: w wie oben, gesicht ruhig | froh | schreck | boese
  function kopf(q, o, x, y, w) {
    const kl = o.kl, haut = HAUT[o.haut ?? 0], haar = HAAR[o.haar ?? 0]; q.save(); q.translate(x, y);
    if (w === 0) { fleck(q, 0, 0, 0.225, 0.225, haut); q.fillStyle = haar; q.beginPath(); q.arc(0, 0, 0.23, -0.15, Math.PI + 0.15); q.quadraticCurveTo(0, -0.1, 0.22, -0.02); q.fill(); if (kl.hut === "band") fleck(q, 0, -0.04, 0.235, 0.23, haar); if (o.haar === 2 && kl.hut !== "helm") eck(q, -0.06, 0.1, 0.12, 0.34, 0.06, haar); }
    else if (w === 2) {
      if (kl.hut === "band") fleck(q, 0, -0.03, 0.245, 0.24, haar); fleck(q, 0, 0, 0.225, 0.225, haut); q.save(); q.beginPath(); q.arc(0, 0, 0.225, 0, TAU); q.clip(); q.fillStyle = "rgba(120,60,50,.16)"; q.fillRect(0.08, -0.3, 0.3, 0.6); q.restore();
      const t = "#2a2030", g2 = o.gesicht; fleck(q, -0.13, 0.07, 0.045, 0.035, "rgba(226,88,72,.5)"); fleck(q, 0.13, 0.07, 0.045, 0.035, "rgba(206,68,62,.5)");
      if (g2 === "cool") { eck(q, -0.19, -0.045, 0.17, 0.1, 0.04, "#191d2c"); eck(q, 0.02, -0.045, 0.17, 0.1, 0.04, "#191d2c"); q.fillStyle = "#191d2c"; q.fillRect(-0.05, -0.03, 0.1, 0.03); linie(q, "rgba(255,255,255,.7)", 0.02, [-0.16, 0.03], [-0.1, -0.03]); linie(q, t, 0.03, [-0.05, 0.13], [0.07, 0.115]); }
      else if (g2 === "schreck") { for (const s of [-1, 1]) { fleck(q, s * 0.085, 0.005, 0.06, 0.07, "#fff"); fleck(q, s * 0.085, 0.01, 0.025, 0.028, t); } fleck(q, 0, 0.145, 0.055, 0.065, "#5a1d22"); }
      else if (g2 === "froh") { q.strokeStyle = t; q.lineWidth = 0.03; for (const s of [-1, 1]) { q.beginPath(); q.arc(s * 0.085, 0.03, 0.04, Math.PI * 1.1, Math.PI * 1.9); q.stroke(); } q.fillStyle = "#6a1f26"; q.beginPath(); q.arc(0, 0.085, 0.085, 0, Math.PI); q.closePath(); q.fill(); q.fillStyle = "#fff"; q.fillRect(-0.065, 0.085, 0.13, 0.025); }
      else if (g2 === "aua") { q.lineCap = "round"; for (const s of [-1, 1]) { linie(q, t, 0.028, [s * 0.085 - 0.04, -0.03], [s * 0.085 + 0.04, 0.03]); linie(q, t, 0.028, [s * 0.085 + 0.04, -0.03], [s * 0.085 - 0.04, 0.03]); } q.strokeStyle = t; q.lineWidth = 0.03; q.beginPath(); q.arc(0, 0.17, 0.06, Math.PI * 1.15, Math.PI * 1.85); q.stroke(); }
      else { fleck(q, -0.085, 0.01, 0.026, 0.032, t); fleck(q, 0.085, 0.01, 0.026, 0.032, t); q.strokeStyle = t; q.lineWidth = 0.028; q.beginPath(); q.arc(0, 0.07, 0.06, Math.PI * 0.2, Math.PI * 0.8); q.stroke(); }
      fleck(q, 0, 0.06, 0.032, 0.026, misch(haut, "#c9543f", 0.45));
    } else {
      fleck(q, 0, 0, 0.225, 0.225, haut); q.fillStyle = haar; q.beginPath(); q.arc(0, 0, 0.23, w > 0 ? Math.PI * 0.55 : -Math.PI * 0.45, w > 0 ? Math.PI * 1.45 : Math.PI * 0.45); q.fill(); if (kl.hut === "band") { q.beginPath(); q.arc(0, -0.02, 0.24, Math.PI, 0); q.fill(); }
      fleck(q, w * 0.235, 0.045, 0.05, 0.036, haut); fleck(q, w * 0.13, 0.01, 0.024, 0.032, "#2a2030"); fleck(q, w * 0.1, 0.085, 0.04, 0.03, "rgba(226,88,72,.5)"); linie(q, "#5a2a2a", 0.026, [w * 0.2, 0.12], [w * 0.12, 0.125]);
    }
    muetze(q, kl, w); q.restore();
  }
  // Ein Mensch, die Füsse bei (0, 0). sicht: hinten | links | rechts (Kopf gedreht) | vorn; pose: steh | sitz | jubel | haengt | kopf | bank
  function figur(q, o) {
    const { kl, pose = "steh" } = o, vorn = o.sicht === "vorn", sitzt = pose === "sitz" || pose === "jubel" || pose === "bank", w = vorn ? 2 : o.sicht === "links" ? -1 : o.sicht === "rechts" ? 1 : 0;
    const j = kl.j, js = dunkel(j, 0.3), h = kl.h, hs = dunkel(h, 0.3), sch = "#2b2430", ski = o.ski || "#c98a4a"; q.lineCap = "round"; q.lineJoin = "round";
    if (pose === "kopf") {
      // Kopfüber im Schnee: nur Beine und Ski
      for (const s of [-1, 1]) { q.save(); q.translate(s * 0.1, 0); q.rotate(s * 0.28); eck(q, -0.1, -0.55, 0.2, 0.6, 0.08, s > 0 ? hs : h); eck(q, -0.11, -0.68, 0.24, 0.16, 0.05, sch); q.rotate(s * 0.5); eck(q, -0.62, -0.74, 1.24, 0.075, 0.035, ski); q.restore(); }
      fleck(q, 0, 0.02, 0.48, 0.17, "#eaf2fb"); fleck(q, 0.12, 0.05, 0.3, 0.1, "#c4d8ef"); return;
    }
    const hoch = sitzt ? -0.3 : 0;
    if (!sitzt && pose !== "haengt") for (const s of [-1, 1]) { eck(q, s * 0.14 - 0.045, -0.34, 0.09, 0.6, 0.045, s > 0 ? dunkel(ski, 0.2) : ski); if (!vorn) flaeche(q, ski, [s * 0.14 - 0.045, -0.3], [s * 0.14 + 0.045, -0.3], [s * 0.14, -0.42]); }
    // Beine
    if (sitzt) {
      for (const s of [-1, 1]) {
        q.save(); q.translate(s * 0.15, -0.56); q.rotate(s * -0.05 + (o.bein || 0) * s * 0.16); eck(q, -0.1, -0.02, 0.2, 0.44, 0.07, s > 0 ? hs : h); eck(q, -0.11, 0.33, 0.22, 0.14, 0.05, pose === "bank" && s > 0 ? "#fff" : sch); if (pose !== "bank") eck(q, -0.048, 0.42, 0.096, 0.4, 0.045, s > 0 ? dunkel(ski, 0.2) : ski); else if (s > 0) eck(q, -0.13, -0.05, 0.26, 0.5, 0.07, "#f7f7f2"); q.restore();
        eck(q, s * 0.15 - 0.125, -0.8, 0.25, 0.32, 0.1, s > 0 ? h : hell(h, 0.16));
      }
    } else if (pose === "haengt") {
      for (const s of [-1, 1]) { q.save(); q.translate(s * 0.1, -0.56); q.rotate(s * 0.34 + (o.bein || 0) * 0.3); eck(q, -0.1, 0, 0.2, 0.44, 0.07, s > 0 ? hs : h); eck(q, -0.11, 0.38, 0.23, 0.14, 0.05, sch); q.rotate(s * -0.9); eck(q, -0.5 + s * 0.1, 0.46, 1, 0.075, 0.035, ski); q.restore(); }
    } else for (const s of [-1, 1]) { eck(q, s * 0.135 - 0.11, -0.54, 0.22, 0.5, 0.06, s > 0 ? hs : h); eck(q, s * 0.135 - 0.115, -0.13, 0.23, 0.15, 0.05, sch); }
    q.save(); q.translate(0, hoch);
    // Der Arm hinten, dann der Rumpf mit seinem Muster
    const arm = (s, hx, hy) => { const f = s > 0 ? js : j; linie(q, f, 0.17, [s * 0.235, -0.9], [(s * 0.235 + hx) / 2 + s * 0.05, (-0.9 + hy) / 2], [hx, hy]); fleck(q, hx, hy, 0.085, 0.085, s > 0 ? dunkel(kl.m, 0.2) : kl.m); };
    if (pose === "jubel") { arm(-1, -0.42, -1.5); arm(1, 0.42, -1.5); } else if (pose === "haengt") { arm(-1, -0.2, -1.72); arm(1, 0.2, -1.72); }
    q.beginPath(); q.roundRect(-0.29, -1.03, 0.58, 0.6, [0.17, 0.17, 0.09, 0.09]); q.fillStyle = j; q.fill(); q.save(); q.clip(); muster(q, kl, vorn); q.fillStyle = "rgba(18,24,60,.24)"; q.beginPath(); q.moveTo(0.1, -1.1); q.lineTo(0.5, -1.1); q.lineTo(0.5, -0.3); q.lineTo(0.02, -0.3); q.closePath(); q.fill(); q.fillStyle = "rgba(255,246,224,.22)"; q.fillRect(-0.3, -1.1, 0.07, 0.8); q.restore();
    if (o.sack && !vorn) { eck(q, -0.19, -0.98, 0.38, 0.44, 0.1, o.sack); eck(q, -0.13, -0.76, 0.26, 0.18, 0.05, dunkel(o.sack, 0.25)); }
    if (pose === "steh") { if (o.zeigt) { arm(o.zeigt > 0 ? -1 : 1, o.zeigt > 0 ? -0.4 : 0.4, -0.52); } else { const e = vorn ? 0.36 : 0.37; arm(-1, -e, -0.53); arm(1, e, -0.53); } } else if (pose === "sitz") { arm(-1, -0.24, -0.5); arm(1, 0.24, -0.5); } else if (pose === "bank") { arm(-1, -0.33, -0.48); arm(1, 0.22, -1.2); }
    // Schal, dann der Kopf
    eck(q, -0.18, -1.1, 0.36, 0.13, 0.06, kl.hut === "helm" ? js : dunkel(kl.f === j ? kl.m : kl.f, 0.06)); kopf(q, o, 0, pose === "haengt" ? -1.2 : -1.27, w);
    if (pose === "bank") { q.fillStyle = "#fbfbf6"; q.save(); q.translate(0, -1.27); q.rotate(-0.25); q.fillRect(-0.24, -0.13, 0.48, 0.09); q.restore(); }
    if (o.art === "horn") alphorn(q, vorn);
    q.restore();
  }
  // Das Alphorn liegt quer: Es braucht den Platz daneben.
  function alphorn(q, vorn) {
    const a = vorn ? [[0.02, -1.12], [0.5, -0.82], [1.05, -0.62]] : [[-0.1, -0.7], [0.45, -0.62], [1.05, -0.5]]; q.lineCap = "round";
    for (const [f, b0, b1] of [["#6e4322", 0.1, 0.24], ["#c98d4b", 0.06, 0.17]]) { for (let i = 0; i <= 12; i += 1) { const t = i / 12, u = 1 - t, x = u * u * a[0][0] + 2 * u * t * a[1][0] + t * t * a[2][0], y = u * u * a[0][1] + 2 * u * t * a[1][1] + t * t * a[2][1] - t * t * t * 0.08; fleck(q, x, y, lerp(b0, b1, t * t) * 0.62, lerp(b0, b1, t * t) * 0.62, f); } }
    fleck(q, 1.13, -0.74 + (vorn ? 0 : 0.12), 0.13, 0.19, "#6e4322", 0.5); fleck(q, 1.15, -0.755 + (vorn ? 0 : 0.12), 0.09, 0.14, "#3a2416", 0.5); for (const t of [0.35, 0.62]) { const x = lerp(a[0][0], a[2][0], t), y = lerp(a[0][1], a[2][1], t) - 0.02; fleck(q, x, y, 0.045, 0.085, "#efe0bd", 0.3); }
  }

  // ---------------------------------------------------------------------------
  // Die Landschaft: je Tageszeit einmal gemalt, dann nur noch aufgelegt
  // ---------------------------------------------------------------------------
  // ab: Sekunde; dunkel: wie stark das Nachtlicht darüberliegt; flocken: wie dicht es schneit
  const ZEITEN = [
    { n: "morgen", ab: 0, h: ["#42589c", "#d98792", "#ffd7a1"], bergL: "#ffd0b4", bergM: "#d9a0ae", bergS: "#7c78b6", fern: ["#c69bb6", "#9d8fc0"], sO: "#fdeae2", sU: "#e9e4f4", sch: "#b3aedb", wald: "#2b4566", waldH: "#4b6285", kappe: "#ffe4d6", holz: "#8a4b34", sonne: [-4.1, 2.5, "#fff0c9"], flocken: 0 },
    { n: "tag", ab: 20, h: ["#0e4da6", "#2a80d2", "#9fd8f4"], bergL: "#ffffff", bergM: "#bcd7f2", bergS: "#6c9fdb", fern: ["#9cc6ec", "#6ba1da"], sO: "#ffffff", sU: "#ecf4fd", sch: "#a5c9f0", wald: "#15484a", waldH: "#2c6a62", kappe: "#ffffff", holz: "#9c4f31", sonne: [-3.6, 1.7, "#fff6d8"], flocken: 0 },
    { n: "schnee", ab: 54, h: ["#7f95ad", "#a9bbcd", "#d5e0ea"], bergL: "#e6edf4", bergM: "#c3d0de", bergS: "#9fb2c7", fern: ["#c6d3df", "#b2c2d2"], sO: "#f4f7fa", sU: "#e0e9f2", sch: "#b6c8dc", wald: "#3f5a6b", waldH: "#5c7787", kappe: "#f2f6fa", holz: "#7d4a3a", sonne: null, flocken: 1 },
    { n: "glut", ab: 84, h: ["#2b2c6c", "#b04f88", "#ffae74"], bergL: "#ff9a68", bergM: "#d76a7e", bergS: "#664a90", fern: ["#c56b94", "#7d5599"], sO: "#f8d2d2", sU: "#d3c6ea", sch: "#9a8ccb", wald: "#272b52", waldH: "#463f70", kappe: "#ffc9b0", holz: "#6e3540", sonne: null, flocken: 0 },
    { n: "nacht", ab: 114, h: ["#060b26", "#122050", "#2c4684"], bergL: "#93abdf", bergM: "#566fab", bergS: "#293b70", fern: ["#3c5390", "#2b3f78"], sO: "#dfe8fb", sU: "#a9bbe6", sch: "#7189c4", wald: "#0c1a34", waldH: "#1c315a", kappe: "#9db3e2", holz: "#4b2c33", sonne: null, flocken: 0.25, nacht: true },
  ];
  const zeitNr = (sek) => { let i = 0; while (i < ZEITEN.length - 1 && sek >= ZEITEN[i + 1].ab) i += 1; return i; };

  function tanne(q, x, y, h, z, schmal = 0.36) {
    const b = h * schmal; flaeche(q, z.holz, [x - h * 0.035, y - h * 0.12], [x + h * 0.035, y - h * 0.12], [x + h * 0.035, y], [x - h * 0.035, y]);
    for (let i = 0; i < 4; i += 1) { const u = y - h * (0.08 + i * 0.2), o = u - h * 0.34, w = b * (1 - i * 0.2); flaeche(q, z.waldH, [x - w, u], [x, o], [x + w, u], [x, u + h * 0.03]); flaeche(q, z.wald, [x + w * 0.05, o], [x + w, u], [x - w * 0.15, u + h * 0.03], [x + w * 0.1, u - h * 0.1]); flaeche(q, z.kappe, [x - w * 0.62, u - h * 0.125], [x, o], [x + w * 0.3, u - h * 0.235], [x + w * 0.02, u - h * 0.19], [x - w * 0.2, u - h * 0.11]); }
  }
  function berg(q, z, x, oben, w, unten, art) {
    const h = unten - oben, P = (l) => l.map(([u, v]) => [x + u * w, oben + v * h]);
    const umriss = art ? [[-1, 1], [-0.72, 0.62], [-0.6, 0.66], [-0.28, 0.2], [-0.2, 0.24], [0, 0], [0.13, 0.2], [0.25, 0.16], [0.46, 0.5], [0.58, 0.46], [1, 1]] : [[-1, 1], [-0.66, 0.5], [-0.55, 0.53], [-0.17, 0.09], [-0.1, 0.12], [0, 0], [0.09, 0.15], [0.2, 0.2], [0.42, 0.52], [0.55, 0.5], [1, 1]];
    flaeche(q, z.bergL, ...P(umriss)); flaeche(q, z.bergS, ...P([[0, 0], ...umriss.slice(6), [0.3, 1], [0.34, 0.86], [0.16, 0.8], [0.22, 0.66], [0.06, 0.58], [0.13, 0.44], [0.01, 0.34], [0.06, 0.2]]));
    flaeche(q, z.bergM, ...P([[0.13, 0.44], [0.3, 0.5], [0.22, 0.56], [0.42, 0.72], [0.3, 0.74], [0.5, 0.92], [0.3, 1], [0.34, 0.86], [0.16, 0.8], [0.22, 0.66], [0.06, 0.58]]));
    for (const l of [[[-0.17, 0.09], [-0.12, 0.3], [-0.2, 0.42], [-0.13, 0.56], [-0.27, 0.74], [-0.24, 0.5], [-0.3, 0.36]], [[-0.66, 0.5], [-0.58, 0.68], [-0.66, 0.84], [-0.5, 1], [-0.84, 1]], [[-0.34, 0.5], [-0.3, 0.7], [-0.42, 0.9], [-0.44, 0.66]]]) flaeche(q, z.bergM, ...P(l));
    for (const l of [[[-0.17, 0.09], [-0.13, 0.22], [-0.19, 0.33], [-0.23, 0.24]], [[-0.57, 0.56], [-0.52, 0.7], [-0.58, 0.8], [-0.63, 0.66]]]) flaeche(q, z.bergS, ...P(l));
    for (const l of [[[0.2, 0.2], [0.33, 0.4], [0.26, 0.4], [0.17, 0.27]], [[0.55, 0.5], [0.72, 0.74], [0.6, 0.72], [0.5, 0.58]]]) flaeche(q, z.bergM, ...P(l));
  }
  // Die Hütte mit dem Fenster (links die Liftkabine, rechts das Kafi)
  function haus(q, x, y, b, h, z, art) {
    const licht = z.nacht || z.n === "glut" || z.n === "schnee"; flaeche(q, z.sch, [x - b / 2, y], [x + b / 2, y], [x + b * 0.9, y + h * 0.28], [x - b * 0.1, y + h * 0.28]);
    eck(q, x - b / 2, y - h * 0.28, b, h * 0.28, 0.02, misch("#8e8a94", z.sch, 0.3)); eck(q, x - b / 2, y - h, b, h * 0.74, 0.03, z.holz); q.fillStyle = "rgba(20,20,50,.25)"; q.fillRect(x + b * 0.18, y - h, b * 0.32, h); for (let i = 1; i < 6; i += 1) { q.fillStyle = "rgba(20,12,30,.16)"; q.fillRect(x - b / 2, y - h + i * h * 0.125, b, 0.025); }
    const fx = art === "kabine" ? [[-0.3, 0.42]] : [[-0.34, 0.24], [0.08, 0.24]]; for (const [u, w] of fx) { eck(q, x + u * b - 0.05, y - h * 0.83, w * b + 0.1, h * 0.38 + 0.1, 0.03, "#f4ead2"); eck(q, x + u * b, y - h * 0.8, w * b, h * 0.38, 0.02, licht ? "#ffd06a" : "#2b4a6e"); if (!licht) flaeche(q, "rgba(255,255,255,.35)", [x + u * b, y - h * 0.5], [x + u * b + w * b * 0.5, y - h * 0.8], [x + u * b + w * b * 0.75, y - h * 0.8], [x + u * b + w * b * 0.2, y - h * 0.42]); q.fillStyle = "#f4ead2"; q.fillRect(x + (u + w / 2) * b - 0.02, y - h * 0.8, 0.04, h * 0.38); }
    // Dach mit dickem Schnee, die Sonnenseite links
    flaeche(q, dunkel(z.holz, 0.45), [x - b * 0.66, y - h * 0.93], [x - b * 0.06, y - h * 1.4], [x + b * 0.66, y - h * 0.93], [x + b * 0.62, y - h * 0.86], [x - b * 0.06, y - h * 1.28], [x - b * 0.62, y - h * 0.86]);
    flaeche(q, z.sO, [x - b * 0.68, y - h * 0.94], [x - b * 0.62, y - h * 1.06], [x - b * 0.12, y - h * 1.5], [x + b * 0.02, y - h * 1.52], [x + b * 0.1, y - h * 1.34], [x - b * 0.06, y - h * 1.4]); flaeche(q, z.sch, [x - b * 0.06, y - h * 1.4], [x + b * 0.02, y - h * 1.52], [x + b * 0.64, y - h * 1.05], [x + b * 0.68, y - h * 0.94]);
  }
  function maleGrund(q, z) {
    const { w, h, yL, yB, vy } = L, l = -w / 2, r = w / 2, v = q.createLinearGradient(0, 0, 0, yB); v.addColorStop(0, z.h[0]); v.addColorStop(0.55, z.h[1]); v.addColorStop(1, z.h[2]); q.fillStyle = v; q.fillRect(l, 0, w, yB + 1);
    if (z.nacht) for (let i = 0; i < 90; i += 1) { q.globalAlpha = 0.35 + 0.65 * streu(i, 3); const g2 = 0.02 + 0.035 * streu(i, 4); fleck(q, l + streu(i, 1) * w, streu(i, 2) * yB * 0.8, g2, g2, "#eaf1ff"); } q.globalAlpha = 1;
    if (z.nacht) { fleck(q, L.quer ? -w * 0.3 : -3.4, L.oben + 0.9, 0.55, 0.55, "#f4efd9"); fleck(q, (L.quer ? -w * 0.3 : -3.4) + 0.22, L.oben + 0.78, 0.47, 0.47, misch(z.h[0], z.h[1], 0.45)); }
    if (z.sonne) { const sx = L.quer ? -w * 0.33 : z.sonne[0], sy = L.quer ? yB * (z.n === "tag" ? 0.34 : 0.62) : L.oben + z.sonne[1] - 0.7; for (const [k, a] of [[3.2, 0.1], [2.1, 0.14], [1.35, 0.22]]) { q.globalAlpha = a; fleck(q, sx, sy, k, k, z.sonne[2]); } q.globalAlpha = 1; fleck(q, sx, sy, 0.72, 0.72, z.sonne[2]); }
    // Flache Plakatwolken
    if (!z.nacht) for (const [x, y, b] of L.quer ? [[-0.1, 0.5, 2.6], [0.33, 0.34, 3.4], [-0.43, 0.72, 2.4]] : [[0.3, 0.3, 2], [-0.36, 0.62, 1.5]]) { q.globalAlpha = z.n === "schnee" ? 0.5 : 0.75; const cx = x * w, cy = L.oben * 0.4 + y * yB, f = misch(z.h[2], "#ffffff", 0.45); for (const [u, s2] of [[-0.5, 0.55], [0, 1], [0.55, 0.7]]) fleck(q, cx + u * b, cy - s2 * 0.1 * b, b * 0.42 * s2, b * 0.2 * s2, f); eck(q, cx - b * 0.95, cy - b * 0.08, b * 1.9, b * 0.11, b * 0.05, f); } q.globalAlpha = 1;
    // Ferne Kette, dann der Hauptberg mit der Bergstation im Fluchtpunkt der Seile
    const kette = (f, y0, n, hoehe, s) => { const p = [[l - 1, yB + 0.5]]; for (let i = 0; i <= n; i += 1) p.push([l + (i / n) * w, y0 - (i % 2 ? 1 : 0.35) * hoehe * (0.6 + 0.7 * streu(i, s))]); p.push([r + 1, yB + 0.5]); flaeche(q, f, ...p); };
    kette(z.fern[0], yB - 1.2, Math.round(w * 0.9), 2.6, 11); kette(z.fern[1], yB - 0.5, Math.round(w * 1.1), 1.7, 23);
    if (L.quer) { berg(q, z, -w * 0.36, vy + 1.6, 6.4, yB + 0.4, true); berg(q, z, w * 0.37, vy + 1.2, 7, yB + 0.4, true); } const bw = L.quer ? 9.5 : 7.2; berg(q, z, 0.35, vy - (L.quer ? 0.9 : 1.1), bw, yB + 0.5, false);
    // Die Hänge davor, mit Wald; in der Mitte die Schneise für den Lift
    const hang = (f, pu) => { q.fillStyle = f; q.beginPath(); q.moveTo(l - 1, yB + 1.2); q.lineTo(l - 1, pu[0][1]); for (let i = 1; i < pu.length; i += 1) q.quadraticCurveTo(pu[i - 1][0], pu[i - 1][1], (pu[i - 1][0] + pu[i][0]) / 2, (pu[i - 1][1] + pu[i][1]) / 2); q.lineTo(r + 1, pu[pu.length - 1][1]); q.lineTo(r + 1, yB + 1.2); q.fill(); };
    const hg = q.createLinearGradient(0, yB - 2.4, 0, yB + 0.6); hg.addColorStop(0, misch(z.sO, z.sch, 0.35)); hg.addColorStop(1, z.sO); hang(hg, [[l - 1, yB - 1.6], [l + w * 0.16, yB - 2], [-2.6, yB - 1.1], [0, yB - 1.5], [2.6, yB - 1.05], [r - w * 0.16, yB - 2.1], [r + 1, yB - 1.5]]);
    q.globalAlpha = 0.5; flaeche(q, z.sch, [0.5, yB - 1.35], [2.6, yB - 1], [r + 1, yB - 0.9], [r + 1, yB - 0.3], [2.2, yB - 0.55]); q.globalAlpha = 1;
    const wald = []; for (let i = 0; i < Math.round(w * 4.5); i += 1) { const u = streu(i, 31), s = i % 2 ? 1 : -1, x = s * (1.75 + u * u * (w / 2 - 1.2)), t = streu(i, 32); wald.push([x, yB - 1.5 + t * 1.35 - Math.min(0.5, Math.abs(x) * 0.05), 0.55 + t * 0.75]); } wald.sort((a, b) => a[1] - b[1]); for (const [x, y, g2] of wald) tanne(q, x, y, g2, z, 0.3);
    // Der Platz: blendender Schnee mit blauen Schatten
    const sg = q.createLinearGradient(0, yB, 0, h); sg.addColorStop(0, z.sO); sg.addColorStop(0.45, z.sO); sg.addColorStop(1, z.sU); q.fillStyle = sg; q.beginPath(); q.moveTo(l, yB + 0.05); q.quadraticCurveTo(l * 0.4, yB - 0.28, 0, yB); q.quadraticCurveTo(r * 0.5, yB + 0.22, r, yB - 0.12); q.lineTo(r, h); q.lineTo(l, h); q.fill();
    q.save(); q.beginPath(); q.rect(l, yB + 0.1, w, h); q.clip();
    for (let i = 0; i < 9; i += 1) { const y = yB + 0.5 + (h - yB) * (i / 9) + streu(i, 41) * 0.6, x = l + streu(i, 42) * w, b = 2 + streu(i, 43) * 4; q.globalAlpha = 0.16 + 0.12 * streu(i, 44); fleck(q, x, y, b, 0.16 + 0.1 * streu(i, 45), z.sch); }
    // Lange Schatten der Tannen links, und Skispuren
    q.globalAlpha = z.n === "schnee" ? 0.22 : 0.6; for (const [x, y, g2] of L.quer ? [[l + 0.9, yL + 0.3, 4.2], [l + 2.5, yB + 0.9, 3], [l + 0.2, yL + 5.2, 4.6]] : [[l + 0.05, yB + 0.75, 2.5], [l - 0.7, yL + 5, 3.6]]) { const dx = 1.5 * g2, dy = 0.42 * g2, nx = 0.14 * g2, ny = -0.2 * g2, p = [[x, y]]; for (let i = 0; i < 4; i += 1) { const a = 0.12 + i * 0.21, b = a + 0.12, w1 = 1 - i * 0.2; p.push([x + dx * a - nx * w1, y + dy * a - ny * w1], [x + dx * b - nx * w1 * 0.5, y + dy * b - ny * w1 * 0.5]); } p.push([x + dx, y + dy]); for (let i = 3; i >= 0; i -= 1) { const a = 0.12 + i * 0.21, b = a + 0.12, w1 = 1 - i * 0.2; p.push([x + dx * b + nx * w1 * 0.5, y + dy * b + ny * w1 * 0.5], [x + dx * a + nx * w1, y + dy * a + ny * w1]); } flaeche(q, z.sch, ...p); } q.globalAlpha = 1;
    // Zwei, drei Schwünge im Neuschnee, neben den Schlangen
    q.lineCap = "round"; for (const [x0, s] of L.quer ? [[l + w * 0.12, 1], [r - w * 0.1, -1], [r - w * 0.2, 1]] : [[l + 0.5, 0.35], [r - 0.45, -0.35]]) { q.globalAlpha = 0.4; q.strokeStyle = z.sch; q.lineWidth = 0.055; for (const d of [0, 0.14]) { q.beginPath(); for (let i = 0; i <= 40; i += 1) { const t = i / 40, x = x0 + d + Math.sin(t * 15) * 0.55 * s * (0.5 + t), y = yB + 0.3 + t * (L.strasse - yB - 0.6); if (i) q.lineTo(x, y); else q.moveTo(x, y); } q.stroke(); } } q.globalAlpha = 1;
    // Glitzern
    for (let i = 0; i < w * 5; i += 1) { q.globalAlpha = 0.5 + 0.5 * streu(i, 63); const x = l + streu(i, 61) * w, y = yB + 0.6 + streu(i, 62) * (h - yB - 0.6), g2 = 0.02 + 0.03 * streu(i, 64); flaeche(q, "#ffffff", [x - g2 * 2, y], [x, y - g2 * 0.5], [x + g2 * 2, y], [x, y + g2 * 0.5]); flaeche(q, "#ffffff", [x, y - g2 * 2], [x + g2 * 0.5, y], [x, y + g2 * 2], [x - g2 * 0.5, y]); } q.globalAlpha = 1; q.restore();
    // Die Seile hinauf, mit den Stützen
    for (const s of [13, 7.5, 4.2, 2.2]) { const a = seilOrt(-s), b = seilOrt(s), y = (a.y + b.y) / 2, k = a.k, so = y - 4.25 * k; eck(q, -0.13 * k, so, 0.26 * k, y - so + 0.1, 0.05 * k, z.nacht ? "#1a2747" : "#3c4d74"); eck(q, a.x - 0.35 * k, so - 0.04 * k, b.x - a.x + 0.7 * k, 0.16 * k, 0.04, "#c5382c"); for (const o of [a, b]) for (let i = -1; i < 2; i += 1) fleck(q, o.x + i * 0.18 * k, so - 0.06 * k, 0.085 * k, 0.085 * k, "#20294a"); }
    q.strokeStyle = z.nacht ? "#0b1330" : "#26335a"; for (const d of [-1, 1]) for (let s = 0.86; s < 24; s += 0.4) { const a = seilOrt(d * s), b = seilOrt(d * (s + 0.42)); q.lineWidth = Math.max(0.018, 0.055 * a.k); q.beginPath(); q.moveTo(a.x, a.y - a.hoch); q.lineTo(b.x, b.y - b.hoch); q.stroke(); }
    const o = seilOrt(24), oy = o.y - o.hoch; eck(q, -0.3, oy - 0.1, 0.6, 0.24, 0.03, dunkel(z.holz, 0.1)); flaeche(q, z.sO, [-0.38, oy - 0.08], [0, oy - 0.3], [0.38, oy - 0.08]);
    // Nebenan: die Kabine, das Kafi, die Bank, ein paar grosse Tannen
    haus(q, L.kx, L.ky, 1.7 * L.nk, 1.35 * L.nk, z, "kabine"); if (L.quer) { haus(q, L.kafi, yL + 0.1, 2.9, 1.8, z, "kafi"); }
    const bx = L.bx, by = L.by, bk = L.nk; flaeche(q, z.sch, [bx - 1.25 * bk, by + 0.02], [bx + 1.25 * bk, by + 0.02], [bx + 1.6 * bk, by + 0.26 * bk], [bx - 0.8 * bk, by + 0.26 * bk]); for (const s of [-1, 1]) eck(q, bx + s * 0.95 * bk - 0.06, by - 0.4 * bk, 0.12, 0.42 * bk, 0.02, "#3a2c2c"); eck(q, bx - 1.3 * bk, by - 0.98 * bk, 2.6 * bk, 0.16 * bk, 0.03, "#b9743c"); eck(q, bx - 1.3 * bk, by - 0.74 * bk, 2.6 * bk, 0.14 * bk, 0.03, "#a8652f"); eck(q, bx - 1.35 * bk, by - 0.45 * bk, 2.7 * bk, 0.16 * bk, 0.04, "#d08a48");
    if (L.quer) for (const [x, y, g2] of [[l + 0.9, yL + 0.3, 4.2], [l + 2.5, yB + 0.9, 3], [r - 0.9, yL + 0.9, 4], [r - 2.4, yB + 0.8, 2.6]]) tanne(q, x, y, g2, z); else { tanne(q, l + 0.05, yB + 0.75, 2.5, z); tanne(q, r - 0.02, yB + 0.55, 2.3, z); }
    // Unten die Strasse, mit dem Schneewall davor
    const sy = L.strasse; eck(q, l, sy, w, h - sy + 1, 0, z.nacht ? "#1d2438" : misch("#4a5068", z.sch, 0.12)); q.fillStyle = "rgba(255,255,255,.55)"; for (let x = l + 0.3; x < r; x += 1.5) q.fillRect(x, sy + 0.66, 0.8, 0.07);
    q.fillStyle = z.sO; q.beginPath(); q.moveTo(l, sy - 0.12); for (let i = 0; i <= 24; i += 1) q.lineTo(l + (i / 24) * w, sy + 0.02 + 0.1 * streu(i, 71)); q.lineTo(r, sy - 0.2); q.fill(); q.fillStyle = z.sch; for (let i = 0; i < 24; i += 1) fleck(q, l + (i + 0.5) / 24 * w, sy + 0.1 + 0.07 * streu(i, 71), w / 50, 0.05, z.sch);
  }

  // ---------------------------------------------------------------------------
  // Das Bild: Was der Kern sagt, bekommt hier Ort und Bewegung
  // ---------------------------------------------------------------------------
  // B.gr: die Gruppen nach ihrer Nummer, jede mit ihren Leuten; B.sessel: die
  // Sessel nach ihrer Nummer; spur: wohin das Seil bis wann gelaufen ist.
  const B = { gr: new Map(), sessel: new Map(), bahn: [], breite: 3, uhr: 0, spur: [], phi: 0, phiV: 0, schwung: 0, schwungV: 0, rad: 0, bank: [], weg: [], wart: { e: 0, t: 9 }, bus: 9, busSoll: 9, von: "seite", zeit: 0, misch: 1, tafel: { wert: 1, alt: 1, t: 9 }, sturz: null, schluss: null, ansage: null, hupe: 0, abfahrer: [] };
  const WARTE = 0.4, NAH = 0.05;
  const platzX = (i, N) => i - (N - 1) / 2;
  const slotY = (j) => L.yF + (L.slot[j] ?? L.slot[6] + (j - 6) * 0.8);
  // Wie eine Gruppe dasteht: hochkant wie die Augen auf einem Würfel, quer nebeneinander
  const STAND = { 1: [[0, 0]], 2: [[-0.5, 0], [0.5, 0]], 3: [[0, -0.52], [-0.5, 0], [0.5, 0]], 4: [[-0.5, -0.52], [0.5, -0.52], [-0.5, 0], [0.5, 0]], 5: [[0, -0.98], [-0.48, -0.48], [0.48, -0.48], [-0.5, 0], [0.5, 0]] };
  const standort = (n, i) => (L.quer ? [(i - (n - 1) / 2) * 0.96, i % 2 ? -0.1 : 0] : STAND[n][i]);

  function kleid(nr, art, i) { return art === "horn" ? SONDER.horn : art === "renn" ? SONDER.renn : art === "schule" ? (i ? SONDER.kind : SONDER.lehrer) : KLEIDER[nr % KLEIDER.length]; }
  // Wer nebeneinander oder hintereinander steht, trägt deutlich andere Farben.
  const FAMILIE = [0, 1, 2, 0, 3, 1, 4, 5, 5, 3, 6, 7, 2], nahe = (e, j) => { const l = []; for (const G of B.gr.values()) if (G.wo === "schlange" && ((G.e === e && Math.abs(G.j - j) < 2) || (G.j === j && Math.abs(G.e - e) === 1))) l.push(FAMILIE[G.kl % FAMILIE.length]); return l; };
  const passend = (nr, e, j) => { const l = nahe(e, j); for (let i = 0; i < FAMILIE.length; i += 1) if (!l.includes(FAMILIE[(nr * 5 + i * 3) % FAMILIE.length])) return (nr * 5 + i * 3) % FAMILIE.length; return nr; };
  function neuG(q, e = -9, j = -9) {
    const nr = e < 0 ? q.nr : passend(q.nr, e, j), G = { nr: q.nr, n: q.n, art: q.art, kl: nr, e: -1, j: -1, wo: "schlange", leute: [] }, koepfe = q.art === "horn" ? 1 : q.n;
    for (let i = 0; i < koepfe; i += 1) G.leute.push({ kl: kleid(nr, q.art, i), klein: q.art === "schule" && i > 0, art: q.art, haut: Math.floor(streu(nr, i) * 5), haar: Math.floor(streu(nr, i + 9) * 5), sack: streu(nr, i + 20) < 0.22 ? ["#7c5a38", "#3d5f58", "#8f3a33"][i % 3] : null, i, ox: 0, oy: 0, t: 1, d: 1, hub: 0, x: 0, y: 0, platz: 0 });
    return G;
  }
  // Wer nach einem Sturz zurück muss, trägt denselben Anzug wie vorher.
  function erbe(q) { const a = B.gr.get(q.von), G = neuG(q); G.kl = a.kl; G.leute.forEach((p, i) => { const b = a.leute[a.leute.length - 1 - i]; if (b) Object.assign(p, { kl: b.kl, haut: b.haut, haar: b.haar, sack: b.sack }); }); return G; }
  // Wohin jemand gehört, jetzt
  function soll(G, p) {
    if (G.wo === "linie") return [platzX(p.platz + (G.art === "horn" ? 0 : 0), B.N), L.yL + (p.platz >= B.N ? 0.42 : 0)];
    if (G.wo === "fort") return [G.fx, G.fy]; const [dx, dy] = G.art === "horn" ? [-0.42, 0] : standort(G.n, p.i); return [(B.bahn[G.e] ?? 0) + dx, slotY(G.j) + dy];
  }
  // Losgehen: von da, wo er gerade ist, zum neuen Ziel
  function los(G, d, warte = 0, hub = 0) { for (const p of G.leute) { const [x, y] = soll(G, p); p.ox = p.x - x; p.oy = p.y - y; p.t = -warte - p.i * 0.012; p.d = d; p.hub = hub; } }
  const auslauf = (t) => { const u = 1 - clamp(t, 0, 1); return 1 - u * u * u; };
  function legeHin(G) { for (const p of G.leute) { const [x, y] = soll(G, p); p.ox = p.oy = 0; p.t = p.d = 1; p.x = x; p.y = y; } }

  // Alle Gruppen dahin stellen, wo der Kern sie sieht
  function stelle(S, sofort = false) {
    for (let e = 0; e < S.spur.length; e += 1) for (let j = 0; j < S.spur[e].length; j += 1) {
      const q = S.spur[e][j]; let G = B.gr.get(q.nr);
      if (!G) { G = B.gr.get(q.von) && q.von ? erbe(q) : neuG(q, e, j); B.gr.set(q.nr, G); G.e = e; G.j = j; if (sofort) { legeHin(G); continue; } herkunft(G, e, j); continue; }
      if (G.e !== e || G.j !== j) { const quer = G.e !== e; G.e = e; G.j = j; if (sofort) legeHin(G); else los(G, quer ? 0.55 : 0.26, quer ? 0.06 : 0.035 * j, quer ? 0.12 : 0.05); }
    }
  }
  // Woher jemand kommt: aus dem Postauto, von der Seite (frisch von der Piste) oder zurück von der Linie
  function herkunft(G, e, j) {
    const [x, y] = [B.bahn[e] ?? 0, slotY(j)], links = x < 0; for (const p of G.leute) { const [zx, zy] = soll(G, p); if (B.von === "bus") { p.x = L.w / 2 - 0.9; p.y = L.h - 0.35; } else if (B.von === "linie") { p.x = platzX(B.N - 1, B.N) + 0.3; p.y = L.yL + 0.4; } else { p.x = (links ? -1 : 1) * (L.w / 2 + 0.7 + p.i * 0.4); p.y = y - 1.2; } p.ox = p.x - zx; p.oy = p.y - zy; p.t = -p.i * 0.05; p.d = B.von === "linie" ? 0.3 : clamp(Math.hypot(p.ox, p.oy) * 0.14, 0.35, 0.95); p.hub = 0.08; }
  }

  // ---------------------------------------------------------------------------
  // Das Seil und die Sessel
  // ---------------------------------------------------------------------------
  // s: 0 an der Linie, minus kommt von links herunter, plus fährt rechts hinauf;
  // 1 ist der Abstand zweier Sessel. Der Blick ist ein wenig geschummelt.
  function seilOrt(s) {
    const a = Math.abs(s), vz = s < 0 ? -1 : 1, bogen = a * L.ab, viertel = L.R * Math.PI / 2; let X, Z;
    if (bogen < viertel) { const t = bogen / L.R; X = L.R * Math.sin(t); Z = L.R * (1 - Math.cos(t)); } else { X = L.R; Z = L.R + bogen - viertel; }
    const k = 10 / (10 + Z), auf = weich(a / 0.62) * (s < 0 ? L.hubL : L.hubR); return { x: vz * X * k, y: L.yH + (L.yL - L.yH) * k - (L.yH - L.vy) * (1 - k) * weich((Z - 1) / 6), k, auf, hoch: (2.95 + auf) * k };
  }
  // Wo das Seil steht: Nach jeder Abfahrt läuft es ein Stück, dann kriecht es.
  function seilStand(S) {
    const ruhe = S.c - lerp(NAH, WARTE, S.tick >= S.bereit ? clamp(S.rest / Math.max(1, S.zeit), 0, 1) : 1), l = B.spur; while (l.length > 1 && l[1].t <= B.uhr) l.shift(); if (!l.length) return ruhe;
    if (l.length === 1) { if (S.aus || l[0].fest) return l[0].p; const t = clamp((B.uhr - l[0].t) / 0.25, 0, 1); return lerp(l[0].p, ruhe, weich(t)); }
    const [a, b] = l, t = clamp((B.uhr - a.t) / (b.t - a.t), 0, 1); return lerp(a.p, b.p, b.art === "aus" ? 1 - (1 - t) * (1 - t) : b.art === "ein" ? t * t : t);
  }
  function seilLos(c, art, S) {
    const u = B.uhr, p = Math.min(B.phi, c - 0.01), z = c + 1 - WARTE;
    B.spur = art === "sturz" ? [{ t: u, p }, { t: u + 0.15, p: c, art: "ein" }, { t: u + 0.34, p: c + 0.36, art: "aus" }, ...(S.aus ? [] : [{ t: u + 1.5, p: c + 0.36 }, { t: u + 2.08, p: z, art: "aus" }])]
      : art === "voll" ? [{ t: u, p }, { t: u + 0.13, p: c, art: "ein" }, { t: u + 0.5, p: z, art: "aus" }] : [{ t: u, p }, { t: u + 0.2, p: c, art: "ein" }, { t: u + 1.2, p: z, art: "aus" }];
  }
  const sesselZu = (S, c, leer = false) => { let q = B.sessel.get(c); if (!q) { const i = c - S.c; q = { c, N: i >= 0 ? S.sessel[i] ?? 4 : [4, 4, 6, 4, 2][((c % 5) + 5) % 5], leute: [], da: false, buegel: 0, wipp: 0, wippV: 0, haengt: null }; if (i < 0 && !leer) fuelle(q, c); B.sessel.set(c, q); } return q; };
  // Wer schon oben ist, wenn das Bild beginnt
  function fuelle(q, c) { q.da = true; q.buegel = 1; let i = 0, nr = 40 + Math.abs(c) * 7; while (i < q.N) { const n = Math.min(q.N - i, 1 + Math.floor(streu(nr, 5) * 3)), G = neuG({ nr, n, art: "gruppe" }); for (const p of G.leute) { p.platz = i; i += 1; q.leute.push(p); } nr += 1; } }

  // ---------------------------------------------------------------------------
  // Der Takt fürs Bild
  // ---------------------------------------------------------------------------
  function bildTakt(S, dt) {
    B.uhr += dt; const offen = S.offen, sek = S.tick / HZ;
    // Geht eine Schlange mehr auf, rücken die andern zusammen.
    B.breite += (offen - B.breite) * Math.min(1, dt * 5); const a = L.bahn(B.breite); for (let i = 0; i < K.BAHNEN; i += 1) B.bahn[i] = (i - (B.breite - 1) / 2) * a; B.a = a;
    B.N = S.sessel[0]; stelle(S);
    const zieh = (G) => { for (const p of G.leute) { p.t += dt; const [x, y] = soll(G, p), k = 1 - auslauf(p.t / p.d); p.x = x + p.ox * k; p.y = y + p.oy * k; } };
    for (const [nr, G] of B.gr) { zieh(G); if (G.wo === "fort" && G.leute[0].t > G.leute[0].d) B.gr.delete(nr); }
    // Das Seil; die Sessel schwingen, wenn es ruckt
    const alt = B.phi; B.phi = seilStand(S); const v = dt > 0 ? (B.phi - alt) / dt : 0; B.schwungV += (v - B.phiV) * 0.11 - B.schwung * 90 * dt - B.schwungV * 4 * dt; B.phiV = v; B.schwung = clamp(B.schwung + B.schwungV * dt, -0.5, 0.5); B.rad += v * dt * L.ab / L.R; B.tempo = lerp(B.tempo || 0, Math.min(1, v / 2.4), Math.min(1, dt * 8));
    for (let c = S.c - 1; c >= S.c - 2; c -= 1) { const q = B.sessel.get(c); if (q && !q.da && B.phi >= c - 0.02) einsteigen(S, q); }
    for (const [c, q] of B.sessel) { if (c < S.c - 16) { B.sessel.delete(c); continue; } if (q.da) { q.buegel = Math.min(1, q.buegel + dt * 7); q.wippV += (-q.wipp * 260 - q.wippV * 9) * dt; q.wipp += q.wippV * dt; } }
    ansageTakt(S, dt); if (B.sturz) sturzTakt(S, dt);
    B.Nalt = lerp(B.Nalt || 4, S.sessel[0], Math.min(1, dt * 9)); B.wart.t += dt; B.tafel.t += dt; const mal = kern.malZu(S); if (mal !== B.tafel.wert) { B.tafel.alt = B.tafel.wert; B.tafel.wert = mal; B.tafel.t = 0; }
    // Das Postauto: fährt vor, lässt alle heraus, fährt weiter. Steht jemand auf der Strasse, hupt es.
    B.busSoll = S.bus <= K.BUSFAHRT * 0.5 || S.busNoch > 0 || S.strasse > 0 ? 0 : 9; B.bus += clamp(B.busSoll - B.bus, -dt * 5.5, dt * 4); if (S.strasse > 0) { B.hupe -= dt; if (B.hupe <= 0) { B.hupe = 1.1; ton("sessellift.hupe", {}, 300); B.hupt = 0.35; } } else B.hupe = 0.5; B.hupt = Math.max(0, (B.hupt || 0) - dt);
    // Wer bis auf die Strasse ansteht, packt das Fondue aus.
    { const soll = S.strasse > 24 ? 1 : 0; if (soll && !(B.fondue > 0.01)) { let e = 0; for (let i = 1; i < S.offen; i += 1) if (S.spur[i].length > S.spur[e].length) e = i; B.fondueX = B.bahn[e] + (e < S.offen - 1 ? 0.5 : -0.5) * B.a; } B.fondue = clamp((B.fondue || 0) + (soll ? dt * 3.5 : -dt * 2), 0, 1); }
    for (const p of B.bank) { p.t += dt; } for (let i = B.weg.length - 1; i >= 0; i -= 1) { B.weg[i].t += dt; if (B.weg[i].t > 1) B.weg.splice(i, 1); }
    // Tageszeit
    const nr = zeitNr(sek); if (nr !== B.zeit) { B.altZeit = B.zeit; B.zeit = nr; B.misch = 0; } B.misch = Math.min(1, B.misch + dt / 3.2); const f = ZEITEN[B.zeit].flocken; B.flocken = lerp(B.flocken || 0, f, Math.min(1, dt * 0.7));
    if (B.schluss) B.schluss.t += dt;
  }
  // Der Sessel nimmt alle mit: rums in die Kniekehlen, Bügel zu
  function einsteigen(S, q) {
    q.da = true; q.wippV = 2.6 + q.leute.length * 0.25; const e = q.e; B.linieWeg?.(q); for (const nr of q.nrn || []) B.gr.delete(nr);
    if (!e || state.stumm) return; const n = q.leute.length; if (!n) return;
    for (let i = 0; i < n * 3; i += 1) teil(platzX(i / 3, q.N) + zufallig(-0.2, 0.2), L.yL + 0.05, zufallig(-1.6, 1.6), zufallig(-2.4, -0.6), 0.45, 0.09, i % 3 ? "#ffffff" : "#c7dcf3", { fall: 7, bremse: 1 });
    ton("sessellift.rums", { laut: 0.55 + 0.45 * n / q.N, hoehe: 1.12 - q.N * 0.03 }); ton("sessellift.buegel", { verzoegerung: 0.09 }); ruck(e.voll ? 0.16 + 0.03 * q.N : 0.12); if (e.voll) zittern(12);
    if (e.voll) ton("sessellift.voll", { hoehe: HALB[Math.min(HALB.length - 1, e.reihe)] }); for (const p of q.leute) if (p.art === "horn") ton("sessellift.alphorn", { verzoegerung: 0.25 }, 300);
    if (e.punkte) zahl(e.voll ? `${q.N} × ${e.mal}${e.renn ? " × 2" : ""}` : `${e.punkte}`, 0.3, L.yL - (L.quer ? 0.7 : 1.05), e.voll ? "#ffffff" : "#d7e3f2", e.voll ? 1 + 0.05 * e.mal : 0.72, L.quer ? 3.4 : 2.1);
  }
  const HALB = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16].map((n) => 2 ** (n / 12));
  // Einer zu viel: baumelt, fällt, steckt kopfüber im Schnee, hinkt zur Bank
  function sturzTakt(S, dt) {
    const s = B.sturz; s.t += dt; if (s.t > 0.16 && !s.schrei) { s.schrei = true; ton("sessellift.schreck"); if (!S.aus) ton("sessellift.steht", { laut: 0.7, verzoegerung: 0.12 }); } if (s.t > 1.12 && !s.unten) { s.unten = true; ton("sessellift.plumps"); ruck(0.55); zittern(40); for (let i = 0; i < 22; i += 1) teil(s.x + zufallig(-0.3, 0.3), L.yL - 0.35, zufallig(-2.6, 2.6), zufallig(-3.6, -0.8), 0.7, 0.13, i % 3 ? "#ffffff" : "#c7dcf3", { fall: 7, bremse: 1.2 }); }
    if (s.t > (S.aus ? 1.65 : 2.1)) { B.bank.push({ kl: s.p.kl, haut: s.p.haut, haar: s.p.haar, von: s.x, t: 0, platz: [0, 1, 2].find((i) => !B.bank.some((b) => b.platz === i)) ?? 2 }); B.sturz = null; if (S.aus) ton("sessellift.besetzt"); }
  }

  // ---------------------------------------------------------------------------
  // Sprites: jede Figur und jeder Sessel wird einmal gemalt
  // ---------------------------------------------------------------------------
  const SP = new Map();
  // Wie weit ein Sprite um die Füsse herum reicht: links, oben, breit, hoch (knapp, denn jedes Bildpünktchen kostet)
  const RAND = { steh: [0.58, 1.76, 1.16, 2.06], sitz: [0.58, 2.06, 1.16, 2.5], jubel: [0.62, 2.06, 1.24, 2.5], bank: [0.58, 2.06, 1.16, 2.2], haengt: [1.05, 1.86, 2.1, 2.5], kopf: [1.1, 1.3, 2.2, 1.6], horn: [0.58, 2.06, 1.94, 2.5] };
  function sprite(key, w, h, x0, y0, male) { let c = SP.get(key); if (!c) { const m = view.s * view.dpr; c = leinwand(w * m, h * m); const q = c.getContext("2d"); q.scale(m, m); q.translate(x0, y0); male(q); SP.set(key, c); } return c; }
  function maleFigur(p, x, y, o = {}) {
    const key = `${o.kl ? "w" : ""}${KLEIDER.indexOf(p.kl)}|${p.kl.mu}|${p.haut}|${p.haar}|${p.sack || ""}|${o.sicht || "hinten"}|${o.pose || "steh"}|${o.gesicht || ""}|${o.bein || 0}|${p.art === "horn"}|${o.zeigt || 0}${o.nacht ? "n" : ""}`, [FX, FY, FW, FH] = RAND[p.art === "horn" && (o.pose || "steh") !== "haengt" ? "horn" : o.pose || "steh"], c = sprite(key, FW, FH, FX, FY, (q) => { figur(q, { ...p, ...o, kl: p.kl, art: p.art === "horn" ? "horn" : "" }); if (o.nacht) { q.globalCompositeOperation = "source-atop"; q.fillStyle = "rgba(10,18,64,.4)"; q.fillRect(-FX, -FY, FW, FH); } }), k = (o.k || 1) * (p.klein ? 0.8 : 1);
    if (o.dreh || o.sx) { g.save(); g.translate(x, y); if (o.dreh) g.rotate(o.dreh); g.scale(o.sx || 1, 1); g.drawImage(c, -FX * k, -FY * k, FW * k, FH * k); g.restore(); } else g.drawImage(c, x - FX * k, y - FY * k, FW * k, FH * k);
  }
  const STAHL = "#24305a", LATTE = "#d23a2c", LATTE_S = "#a52a26";
  function sesselVorn(q, N) {
    const b = N / 2 + 0.08; q.lineCap = "round"; linie(q, STAHL, 0.1, [0, -2.95], [0, -2.1]); q.strokeStyle = STAHL; q.lineWidth = 0.09; q.beginPath(); q.moveTo(0, -2.2); q.quadraticCurveTo(0, -1.72, -b * 0.55, -1.62); q.lineTo(-b, -1.5); q.lineTo(-b, -0.66); q.moveTo(0, -2.2); q.quadraticCurveTo(0, -1.72, b * 0.55, -1.62); q.lineTo(b, -1.5); q.lineTo(b, -0.66); q.stroke(); eck(q, -0.16, -3.05, 0.32, 0.2, 0.05, "#e9b23c");
    for (let i = 0; i < N; i += 1) { const x = platzX(i, N); eck(q, x - 0.44, -1.5, 0.88, 0.7, 0.1, LATTE); q.fillStyle = LATTE_S; q.fillRect(x + 0.18, -1.47, 0.24, 0.64); q.fillStyle = "rgba(255,240,220,.9)"; for (const y of [-1.36, -1.16, -0.96]) eck(q, x - 0.36, y, 0.72, 0.1, 0.03); eck(q, x - 0.45, -0.8, 0.9, 0.2, 0.06, "#f4e6c6"); q.fillStyle = "rgba(60,40,40,.28)"; q.fillRect(x - 0.45, -0.67, 0.9, 0.07); }
    eck(q, -b, -0.63, 2 * b, 0.08, 0.03, STAHL);
  }
  function sesselHinten(q, N) {
    const b = N / 2 + 0.08; q.lineCap = "round"; linie(q, STAHL, 0.1, [0, -2.95], [0, -1.7]); eck(q, -0.16, -3.05, 0.32, 0.2, 0.05, "#e9b23c"); linie(q, STAHL, 0.09, [-b * 0.6, -1.5], [0, -1.9], [b * 0.6, -1.5]);
    for (let i = 0; i < N; i += 1) { const x = platzX(i, N); eck(q, x - 0.45, -1.42, 0.9, 0.82, 0.1, LATTE); q.fillStyle = LATTE_S; q.fillRect(x + 0.14, -1.4, 0.29, 0.78); q.fillStyle = "rgba(255,240,220,.9)"; for (const y of [-1.3, -1.06, -0.82]) eck(q, x - 0.37, y, 0.74, 0.11, 0.03); } eck(q, -b, -0.66, 2 * b, 0.1, 0.03, STAHL);
  }
  function buegel(q, N) { const b = N / 2 + 0.05; q.lineCap = "round"; q.strokeStyle = "#e9b23c"; q.lineWidth = 0.085; q.beginPath(); q.moveTo(-b, -1.42); q.lineTo(-b - 0.02, -0.98); q.lineTo(b + 0.02, -0.98); q.lineTo(b, -1.42); q.stroke(); for (let i = 0; i < N; i += 2) { const x = platzX(i, N) + (N > 1 ? 0.5 : 0); linie(q, "#c98f28", 0.06, [x, -0.98], [x, -0.34]); linie(q, "#e9b23c", 0.085, [x - 0.36, -0.34], [x + 0.36, -0.34]); } }
  function maleSessel(S, q, s) {
    const o = seilOrt(s), k = o.k, N = q.N, hinten = s > 0.5, drehung = clamp(Math.abs(s - 0.5) / 0.13, 0.18, 1), winkel = (B.schwung * (s < 0.5 ? 1 : 0.6) + Math.sin(B.uhr * 1.7 + q.c * 1.3) * 0.012) * clamp((1.9 - Math.abs(s)) / 0.5, 0, 1), x = o.x, y = o.y - o.auf * k, hk = y - 2.95 * k;
    if (Math.abs(s) < 0.9) { g.globalAlpha = 0.34 * (1 - Math.abs(s) * 0.9); fleck(g, x + 0.25, o.y + 0.05, N * 0.5 * k, 0.16 * k, ZEITEN[B.zeit].sch); g.globalAlpha = 1; }
    const fern = clamp((3.5 - Math.abs(s)) / 0.7, 0, 1); g.save(); if (fern < 1) g.globalAlpha = fern; g.translate(x, hk); if (winkel) g.rotate(winkel); g.scale(k * (hinten || s > 0.37 ? drehung : 1), k); g.translate(0, 2.95 - q.wipp * 0.12);
    // Knapp zugeschnitten: Bügel oben, Bank, Haltestange – dazwischen ist nur Luft.
    const male = (key, f, oben, hoch) => { const w = N + 0.5, c = sprite(`${key}${N}`, w, hoch, w / 2, oben, (c2) => f(c2, N)); g.drawImage(c, -w / 2, -oben, w, hoch); };
    g.drawImage(sprite("stiel", 0.36, 0.9, 0.18, 3.1, (c2) => sesselVorn(c2, 1)), -0.18, -3.1, 0.36, 0.9);
    const froh = s > 0.06 && s < 1.5;
    if (hinten) {
      // Von hinten bewegt sich auf dem Sessel nichts mehr: alle zusammen ein einziges Bild
      if (!q.bild && q.leute.length) { const alt = g, m = view.s * view.dpr, w = N + 0.5; q.bild = leinwand(w * m, 2.85 * m); g = q.bild.getContext("2d"); g.scale(m, m); g.translate(w / 2, 2.3); for (const p of q.leute) maleFigur(p, platzX(p.platz, N), -0.46, { sicht: "hinten" }); male("sh", sesselHinten, 2.21, 1.7); g = alt; }
      if (q.bild) g.drawImage(q.bild, -(N + 0.5) / 2, -2.3, N + 0.5, 2.85); else male("sh", sesselHinten, 2.21, 1.7);
    }
    else { male("sv", sesselVorn, 2.21, 1.7); for (const p of q.leute) maleFigur(p, platzX(p.platz, N), 0.12 + q.wipp * (p.platz % 2 ? 0.1 : 0.16), { sicht: "vorn", pose: q.e?.voll && froh && (p.platz + q.c) % 3 !== 0 && p.art !== "horn" ? "jubel" : "sitz", gesicht: q.haengt ? "schreck" : q.e && !q.e.voll ? "ruhig" : "froh" }); if (q.buegel > 0 && q.leute.length) { g.save(); g.translate(0, -1.42); g.scale(1, lerp(-0.9, 1, weich(q.buegel))); g.translate(0, 1.42); male("bu", buegel, 1.48, 1.22); g.restore(); } }
    g.restore();
    // Der eine zu viel: an den Händen unter dem Sitz
    if (B.sturz && B.sturz.c === q.c && !B.sturz.unten) { const z = B.sturz, fall = Math.max(0, z.t - 0.95); z.x = x + (q.N > 2 ? 0.5 : 0); const yy = y - 0.5 * k + 1.3 * k + fall * fall * 20; maleFigur(z.p, z.x, Math.min(yy, L.yL - 0.2) + 0.34, { sicht: "vorn", pose: "haengt", gesicht: "schreck", bein: Math.floor(z.t * 9) % 2 ? 1 : -1, dreh: Math.sin(z.t * 11) * 0.16 + fall * 4 }); }
  }

  // ---------------------------------------------------------------------------
  // Malen
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return; const d = view.dpr, E = view.s;
    const wackel = state.ruck > 0 ? state.ruck * state.ruck * 9 : 0, wx = Math.sin(state.zeit * 71) * wackel * d, wy = Math.cos(state.zeit * 57) * wackel * d;
    g.setTransform(1, 0, 0, 1, 0, 0); const voll = (c) => g.drawImage(c, wx - 8 * (wackel > 0), wy - 8 * (wackel > 0), canvas.width + 16 * (wackel > 0), canvas.height + 16 * (wackel > 0));
    if (B.misch < 1) { voll(grundZu(B.altZeit)); g.globalAlpha = B.misch; voll(grundZu(B.zeit)); g.globalAlpha = 1; } else voll(grundZu(B.zeit));
    g.setTransform(d * E, 0, 0, d * E, view.ox * d + wx, wy); maleWelt(S);
    g.setTransform(d, 0, 0, d, 0, 0); maleFlocken(); maleTeile(); maleZahlen();
  }
  function maleWelt(S) {
    const z = ZEITEN[B.zeit], N = S.sessel[0]; maleHang(S);
    // Die Sessel, die fernsten zuerst; vor den nahen das Rad
    const l = []; for (let c = S.c - 4; c <= S.c + 4; c += 1) { const s = B.phi - c; if (s > -3.6 && s < 3.6) l.push([Math.abs(s), c, s]); } l.sort((a, b) => b[0] - a[0]); let rad = false;
    for (const [a, c, s] of l) { if (!rad && a < 0.95) { maleRad(S); rad = true; } maleSessel(S, sesselZu(S, c), s); } if (!rad) maleRad(S);
    // Die Einstiegslinie: je Platz eine Spur im Schnee, an der Haltelatte
    const lin = sprite(`linie${N}${z.n}`, N + 0.5, 0.8, N / 2 + 0.25, 0.4, (q) => {
      const frei = z.nacht ? "#8ea4d8" : misch(z.sch, "#5f93cf", 0.25), breit = N / 2 + 0.12; eck(q, -breit, 0.2, 2 * breit, 0.1, 0.04, "#c5382c"); eck(q, -breit, 0.27, 2 * breit, 0.05, 0.02, "#8d2520");
      for (let i = 0; i < N; i += 1) { const x = platzX(i, N); eck(q, x - 0.42, -0.34, 0.84, 0.52, 0.14, frei); for (const s of [-0.17, 0.17]) eck(q, x + s - 0.06, -0.28, 0.12, 0.4, 0.05, "rgba(255,255,255,.72)"); }
    }); g.drawImage(lin, -N / 2 - 0.25, L.yL - 0.4, N + 0.5, 0.8); maleAnsage(N);
    // Seile zwischen den Schlangen
    const seil = sprite(`seil${z.nacht ? "n" : ""}`, 0.4, L.h - L.yF + 2, 0.2, 1.5 - L.yF, (q) => {
      q.strokeStyle = z.nacht ? "#8d2f33" : "#c5382c"; q.lineWidth = 0.05; for (let j = 0; j < 4; j += 1) { const y = L.yF - 0.75 + j * 1.75, y2 = y + 1.75; if (y2 > L.strasse) break; q.beginPath(); q.moveTo(0, y - 0.5); q.lineTo(0, y2 - 0.5); q.stroke(); }
      for (let j = 0; j < 5; j += 1) { const y = L.yF - 0.75 + j * 1.75; if (y > L.strasse - 0.2) break; eck(q, -0.05, y - 0.6, 0.1, 0.62, 0.04, STAHL); fleck(q, 0, y - 0.62, 0.075, 0.075, "#e9b23c"); }
    });
    for (let i = 1; i < B.breite + 0.01 && i < S.offen; i += 1) g.drawImage(seil, ((B.bahn[i - 1] ?? 0) + (B.bahn[i] ?? 0)) / 2 - 0.2, L.yF - 1.5, 0.4, L.h - L.yF + 2);
    // Alle, die stehen, von hinten nach vorn
    const figuren = []; for (const G of B.gr.values()) for (const p of G.leute) figuren.push([p.y, G, p]); figuren.sort((a, b) => a[0] - b[0]);
    g.fillStyle = z.sch; g.globalAlpha = z.nacht ? 0.5 : 0.62; g.beginPath(); for (const [, , p] of figuren) { const k = p.klein ? 0.75 : 1; g.moveTo(p.x - 0.28 * k, p.y); g.lineTo(p.x + 0.28 * k, p.y - 0.03); g.lineTo(p.x + 1.02 * k, p.y + 0.34 * k); g.quadraticCurveTo(p.x + 1.2 * k, p.y + 0.52 * k, p.x + 0.86 * k, p.y + 0.5 * k); g.closePath(); } g.fill(); g.globalAlpha = 1;
    maleBank(S); maleWart(S); let strasse = false;
    for (const [y, G, p] of figuren) { if (!strasse && y > L.strasse) { strasse = true; } maleMensch(S, G, p); } maleFondue(S); maleEilig(S); maleBus(S); maleGefallen(S);
  }
  // Zu jedem Glockenschlag leuchten zwei Plätze auf und verblassen wieder.
  function maleAnsage(N) {
    const a = B.ansage; if (!a || a.N !== N || a.t < 0) return;
    const paar = sprite("ansage", 2.3, 1.1, 1.15, 0.58, (q) => { for (const x of [-0.5, 0.5]) { eck(q, x - 0.5, -0.44, 1, 0.72, 0.2, "rgba(255,190,40,.35)"); eck(q, x - 0.43, -0.36, 0.86, 0.56, 0.15, "#ffc22e"); eck(q, x - 0.3, -0.29, 0.6, 0.13, 0.06, "rgba(255,250,225,.85)"); } });
    for (let i = 0; i < N / 2; i += 1) { const t = a.t - i * SCHLAG_S; if (t < 0 || t > LEUCHT_S) continue; const k = 1 + 0.14 * Math.max(0, 1 - t / 0.12), x = platzX(2 * i, N) + 0.5; g.globalAlpha = Math.min(1, 1.5 * (1 - t / LEUCHT_S)); g.drawImage(paar, x - 1.15 * k, L.yL - 0.58 * k, 2.3 * k, 1.1 * k); }
    g.globalAlpha = 1;
  }
  // Jemand in der Schlange oder auf der Linie: dreht den Kopf, stampft, freut sich
  function maleMensch(S, G, p) {
    const u = clamp(p.t / p.d, 0, 1), geht = p.t < p.d && p.t > 0, nr = G.nr, linie0 = G.wo === "linie"; let y = p.y - (geht ? Math.sin(u * Math.PI) * p.hub : 0), sicht = "hinten", sx = 1, dreh = 0, gesicht = "";
    if (linie0) { const w = clamp((p.t / p.d - 0.45) / 0.55, 0, 1); if (w > 0.5) { sicht = "vorn"; gesicht = "ruhig"; } sx = Math.max(0.25, Math.abs(1 - 2 * w)); if (w >= 1) { const f = p.t - p.d; y -= f < 0.16 ? Math.sin(f / 0.16 * Math.PI) * 0.1 : 0; gesicht = "froh"; } }
    else if (G.art === "renn") { y -= Math.abs(Math.sin(B.uhr * 9)) * 0.14; sicht = Math.floor(B.uhr * 2.2) % 2 ? "links" : "rechts"; }
    else { const takt = Math.floor(B.uhr / (1.7 + streu(nr, p.i) * 1.8) + streu(nr, p.i + 3) * 9), w = streu(nr * 13 + p.i, takt); sicht = w < 0.42 ? "hinten" : (G.n > 1 && !L.quer ? p.i % 2 === (G.n === 3 ? 1 : 0) : w < 0.72) ? "rechts" : "links"; const eile = S.strasse > 0 ? 1 : clamp((kern.wartende(S) / S.offen - 3) / 4, 0, 1); y -= Math.max(0, Math.sin(B.uhr * (3 + eile * 6) + nr * 1.7 + (G.art === "schule" ? 0 : p.i))) * (0.02 + 0.05 * eile); }
    const E = B.schluss; if (E && !linie0) { const t = E.t - E.ab(G, p); if (t > 0) { if (E.art === "strasse") { dreh = (p.i % 2 ? -1 : 1) * 1.45 * weich(t / 0.24) + (t < 0.5 ? Math.sin(t * 22) * 0.06 : 0); y += weich(t / 0.24) * 0.1; sicht = t > 0.05 ? "vorn" : sicht; gesicht = "schreck"; if (!p.um) { p.um = true; if (!state.stumm) { teil(p.x, p.y, zufallig(-1.5, 1.5), -1.8, 0.5, 0.12, "#ffffff", { fall: 6 }); ton("sessellift.fall", { laut: 0.5 }, 70); } } } else { sicht = "vorn"; gesicht = "schreck"; y -= t < 0.2 ? Math.sin(t / 0.2 * Math.PI) * 0.16 : 0; } } }
    maleFigur(p, p.x, y, { sicht, gesicht, sx, dreh, nacht: ZEITEN[B.zeit].nacht && p.y > slotY(2) + 0.2 });
  }
  function maleRad(S) {
    const y0 = L.yL - 2.95, o = seilOrt(0.55), oben = o.y - o.auf * o.k - 2.95 * o.k, cy = (y0 * 0.45 + oben * 0.55), rx = L.rad, ry = L.rad * 0.2, z = ZEITEN[B.zeit];
    // Der Mast, das Rad und die Schiene, auf der die Sessel herumfahren
    const fuss = L.yB + 0.55; eck(g, -0.26, cy - 0.1, 0.52, fuss - cy + 0.1, 0.08, z.nacht ? "#39446b" : "#8993b4"); g.fillStyle = "rgba(20,26,70,.28)"; g.fillRect(0.05, cy, 0.21, fuss - cy); flaeche(g, z.nacht ? "#2d3758" : "#6d7799", [-0.55, fuss + 0.05], [-0.26, fuss - 0.5], [0.26, fuss - 0.5], [0.55, fuss + 0.05]);
    g.lineCap = "round"; for (const [f, b, d] of [[STAHL, 0.17, 0.05], [z.nacht ? "#5f6f9f" : "#a9b6d4", 0.07, 0]]) { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); for (let i = -10; i <= 10; i += 1) { const q = seilOrt(i * 0.088), y = q.y - q.auf * q.k - 2.95 * q.k + d; if (i === -10) g.moveTo(q.x, y); else g.lineTo(q.x, y); } g.stroke(); }
    for (const s of [-0.62, 0.62]) { const q = seilOrt(s), y = q.y - q.auf * q.k - 2.95 * q.k; linie(g, STAHL, 0.12, [0, cy], [q.x, y]); }
    g.lineCap = "butt"; g.strokeStyle = STAHL; g.lineWidth = 0.2; g.beginPath(); g.ellipse(0, cy + 0.07, rx, ry, 0, 0, TAU); g.stroke(); g.strokeStyle = "#e0402f"; g.lineWidth = 0.13; g.beginPath(); g.ellipse(0, cy, rx, ry, 0, 0, TAU); g.stroke();
    g.strokeStyle = "#f4e6c6"; g.lineWidth = 0.085; g.beginPath(); for (let i = 0; i < 4; i += 1) { const a = -B.rad + i * TAU / 8; g.moveTo(Math.cos(a) * rx, cy + Math.sin(a) * ry); g.lineTo(-Math.cos(a) * rx, cy - Math.sin(a) * ry); } g.stroke(); fleck(g, 0, cy, 0.3, 0.2, "#e9b23c");
    const t = B.tafel, k = t.t < 0.3 ? Math.abs(1 - t.t / 0.15) : 1, wert = t.t < 0.15 ? t.alt : t.wert, ty = L.tafel; if (!L.tx) eck(g, -0.1, ty, 0.2, cy - ty, 0.03, STAHL); g.save(); g.translate(L.tx, ty); const gr = 1 + (t.t < 0.5 ? Math.sin(Math.min(1, t.t / 0.5) * Math.PI) * 0.12 : 0); g.scale(gr, gr); eck(g, -0.86, -0.56, 1.72, 1.12, 0.16, STAHL); eck(g, -0.78, -0.48, 1.56, 0.96, 0.11, wert >= K.MAL_MAX ? "#f2b430" : CREME); g.fillStyle = "rgba(20,26,58,.12)"; g.fillRect(-0.78, -0.02, 1.56, 0.5); g.scale(1, k); g.fillStyle = wert >= K.MAL_MAX ? "#7a1f1a" : STAHL; g.font = `800 0.8px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`×${wert}`, 0, 0.05); g.restore(); g.fillStyle = "rgba(20,26,58,.5)"; g.fillRect(L.tx - 0.78, ty - 0.012, 1.56, 0.024);
  }
  // Wer oben war, fährt wieder herunter; ein paar Dohlen kreisen.
  function maleHang(S) {
    const z = ZEITEN[B.zeit]; B.nachtAb = z.nacht ? B.nachtAb || B.uhr : 0; if (z.nacht) maleRatrak(); for (let i = 0; i < 4; i += 1) { const t = (B.uhr * (0.085 + i * 0.011) + i * 0.27) % 1, seite = i % 2 ? 1 : -1, u = t * t, x = seite * (0.5 + u * (L.w / 2 - 0.3) + Math.sin(t * 34) * 0.34 * (0.25 + u)), y = lerp(L.vy + 1.3, L.yB + 0.5, Math.pow(t, 0.8)), k = 0.1 + 0.22 * u; if (S.c < 2 && state.phase === "spiel") break; const kl = KLEIDER[(Math.floor(B.uhr * (0.085 + i * 0.011) + i * 0.27) * 3 + i * 5) % KLEIDER.length]; eck(g, x - k * 0.5, y - k * 1.5, k, k * 1.3, k * 0.4, kl.j); fleck(g, x, y - k * 1.75, k * 0.42, k * 0.42, kl.m); linie(g, "#7a5634", k * 0.22, [x - k * 1.2, y - Math.cos(t * 34) * k * 0.4], [x + k * 1.2, y + Math.cos(t * 34) * k * 0.4]); }
    if (!z.nacht && z.flocken < 1) { g.strokeStyle = z.n === "glut" ? "#2b1d3c" : "#1a2340"; g.lineWidth = 0.05; for (let i = 0; i < 3; i += 1) { const a = B.uhr * (0.35 + i * 0.07) + i * 2.1, x = (L.quer ? 5 : 2.9) + Math.cos(a) * (1.1 + i * 0.35), y = L.oben + 1.1 + i * 0.3 + Math.sin(a) * 0.35, f = Math.sin(B.uhr * 7 + i * 2) * 0.1; g.beginPath(); g.moveTo(x - 0.2, y - f); g.quadraticCurveTo(x - 0.06, y - 0.08, x, y); g.quadraticCurveTo(x + 0.06, y - 0.08, x + 0.2, y - f); g.stroke(); } }
  }
  const WART = { kl: SONDER.wart, haut: 1, haar: 0, sack: null, art: "" };
  function maleWart(S) { const X = Math.max(-L.w / 2 + 0.42, -(B.Nalt / 2 + (L.quer ? 1.1 : 0.78))), y = L.yL + 0.22, zeigt = B.wart.t < 0.45, ziel = (B.bahn[B.wart.e] ?? 0) > X ? 1 : -1; g.save(); linie(g, "#8a5a33", 0.08, [X - 0.42, y + 0.05], [X - 0.34, y - 1.15]); eck(g, X - 0.62, y - 0.16, 0.42, 0.34, 0.06, "#9fb0c8"); g.restore(); maleFigur(WART, X, y, { kl: 1, sicht: "vorn", gesicht: "cool", zeigt: zeigt ? ziel : 0 }); if (zeigt) { const w = weich(B.wart.t / 0.07), zx = B.bahn[B.wart.e] ?? 0, zy = L.yF - 1, a = Math.atan2(zy - (y - 0.9), zx - X), r = 0.68 * w; g.lineCap = "round"; linie(g, SONDER.wart.j, 0.17, [X + ziel * 0.235, y - 0.9], [X + ziel * 0.235 + Math.cos(a) * r, y - 0.9 + Math.sin(a) * r]); fleck(g, X + ziel * 0.235 + Math.cos(a) * r, y - 0.9 + Math.sin(a) * r, 0.09, 0.09, "#f2b430"); } }
  function maleBank() {
    const k = L.nk * 0.92; for (const p of B.bank) { const t = clamp(p.t / 0.6, 0, 1), zx = L.bx + (1 - p.platz) * 0.82 * L.nk, x = lerp(p.von, zx, weich(t)), y = lerp(L.yL, L.by + 0.02, weich(t)) - Math.abs(Math.sin(t * 9)) * 0.25 * (t < 1); maleFigur({ kl: p.kl, haut: p.haut, haar: p.haar, sack: null, art: "" }, x, y, { sicht: "vorn", pose: "bank", gesicht: "aua", k }); }
    for (const p of B.weg) maleFigur({ kl: p.kl, haut: p.haut, haar: p.haar, sack: null, art: "" }, p.x + p.t * 4, L.by + 0.1, { sicht: "rechts", k: k * (1 - p.t * 0.2) });
  }
  function maleGefallen() { const s = B.sturz; if (!s || !s.unten) return; const t = s.t - 1.12; maleFigur({ ...s.p, art: "" }, s.x, L.yL - 0.15 - (t < 0.14 ? Math.sin(t / 0.14 * Math.PI) * 0.1 : 0), { pose: "kopf", dreh: Math.sin(t * 15) * 0.1 * Math.max(0, 1 - t) }); }
  // Der Rennfahrer kommt am Rand der Schlange nach vorn gerannt
  const RENN = { kl: SONDER.renn, haut: 0, haar: 0, sack: null, art: "" };
  function maleEilig(S) { if (!S.eilig || S.aus) return; const u = clamp(1 - S.eilig.in / K.LAUF, 0, 1), x = (B.bahn[S.eilig.e] ?? 0) + B.a * 0.42 - weich((u - 0.7) / 0.3) * B.a * 0.42, y = lerp(L.h + 1.2, L.yF, u); maleFigur(RENN, x, y - Math.abs(Math.sin(u * 16)) * 0.2, { sicht: Math.floor(u * 8) % 2 ? "links" : "hinten" }); }
  // Wer bis auf die Strasse ansteht, hat Zeit: Klapptisch, Rechaud, Caquelon.
  function fondueBild(q) {
    flaeche(q, "rgba(20,26,70,.2)", [-0.5, 0], [0.5, -0.04], [0.95, 0.24], [0, 0.26]); linie(q, "#8a5a33", 0.07, [-0.38, 0.02], [0.3, -0.5]); linie(q, "#6f4526", 0.07, [0.38, 0.02], [-0.3, -0.5]); eck(q, -0.52, -0.58, 1.04, 0.11, 0.04, "#b97a45"); eck(q, -0.52, -0.5, 1.04, 0.04, 0.02, "#7d4f2b");
    linie(q, "#2a2f45", 0.05, [-0.2, -0.6], [-0.15, -0.74]); linie(q, "#2a2f45", 0.05, [0.2, -0.6], [0.15, -0.74]); fleck(q, 0, -0.63, 0.06, 0.05, "#5fa0e0"); eck(q, -0.27, -0.98, 0.54, 0.27, [0.05, 0.05, 0.14, 0.14], "#c5382c"); eck(q, -0.27, -0.98, 0.16, 0.25, [0.05, 0.02, 0.02, 0.12], "#e35a49"); linie(q, "#a52a26", 0.08, [0.27, -0.88], [0.45, -0.92]); fleck(q, 0, -0.98, 0.26, 0.06, "#f6d27a");
    for (const [a, b] of [[-0.12, -0.34], [0.1, 0.3]]) { linie(q, "#8a5a33", 0.04, [a, -0.98], [b, -1.36]); fleck(q, b, -1.38, 0.035, 0.035, b < 0 ? "#2f78c8" : "#e9b23c"); } eck(q, -0.49, -0.7, 0.17, 0.12, 0.05, "#e2b272");
  }
  function maleFondue(S) {
    if (!(B.fondue > 0.02)) return; const k = weich(B.fondue), y = slotY(4) + 0.55, c = sprite("fondue", 1.7, 1.9, 0.7, 1.5, fondueBild); g.drawImage(c, B.fondueX - 0.7, y - 1.5 * k, 1.7, 1.9 * k);
    for (let i = 0; i < 3; i += 1) { const u = (B.uhr * 0.7 + i / 3) % 1; g.globalAlpha = 0.5 * (1 - u) * k; fleck(g, B.fondueX + Math.sin(u * 5 + i) * 0.1, y - 1.1 - u * 0.8, 0.09 + 0.12 * u, 0.09 + 0.12 * u, "#ffffff"); } g.globalAlpha = 1;
  }
  // In der Nacht walzt einer die Piste.
  function ratrakBild(q) {
    eck(q, -1.05, -0.36, 2.1, 0.4, 0.19, "#1a2036"); for (let i = 0; i < 5; i += 1) fleck(q, -0.8 + i * 0.4, -0.16, 0.13, 0.13, "#4a5577"); eck(q, -0.95, -0.66, 1.75, 0.34, 0.07, "#c5382c"); flaeche(q, "#d9503f", [-0.1, -0.64], [0.02, -1.22], [0.6, -1.22], [0.84, -0.64]); flaeche(q, "#ffe7a0", [0.14, -0.72], [0.22, -1.12], [0.55, -1.12], [0.7, -0.72]); linie(q, "#1a2036", 0.07, [0.75, -0.4], [1.3, -0.32]); flaeche(q, "#8e9cc4", [1.24, -0.7], [1.38, -0.7], [1.3, 0.03], [1.16, 0.03]); linie(q, "#1a2036", 0.05, [-0.5, -0.66], [-0.5, -1.05]);
  }
  function maleRatrak() {
    const u = (B.uhr % 26) / 17; if (u > 1 || !B.nachtAb) return; const k = L.quer ? 0.62 : 0.5, x = lerp(-L.w / 2 - 1.5, L.w / 2 + 3, u), y = L.yB - (L.quer ? 0.1 : 0.15) - Math.sin(u * 3) * 0.3; if (B.uhr - B.nachtAb < u * 17) return; g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = 0.34; flaeche(g, "#fff3c4", [0.8, -0.95], [6, -1.5], [6.4, 0.5], [0.8, -0.8]); g.globalAlpha = 1; g.drawImage(sprite("ratrak", 2.8, 1.5, 1.2, 1.35, ratrakBild), -1.2, -1.35, 2.8, 1.5); if (Math.sin(B.uhr * 7) > 0) fleck(g, -0.5, -1.1, 0.13, 0.1, "#ffb43a"); g.restore();
  }
  function busBild(q) {
    flaeche(q, "rgba(20,26,58,.25)", [-0.1, 0.05], [7.4, 0.05], [7.6, 0.3], [0.2, 0.3]); eck(q, 0, -2.25, 7.4, 2.05, [0.5, 0.15, 0.1, 0.16], "#f4b81e"); q.fillStyle = "#d8930f"; q.fillRect(0.02, -0.72, 7.38, 0.5); q.fillStyle = "#c5382c"; q.fillRect(0, -0.86, 7.4, 0.12); eck(q, 0.06, -1.98, 0.5, 0.95, [0.24, 0.05, 0.05, 0.12], "#284a72"); flaeche(q, "rgba(255,255,255,.4)", [0.14, -1.2], [0.4, -1.95], [0.52, -1.95], [0.3, -1.1]); eck(q, 0.72, -1.95, 0.72, 1.62, 0.05, "#39577c"); q.fillStyle = "#f4b81e"; q.fillRect(1.06, -1.95, 0.05, 1.62); for (let i = 0; i < 5; i += 1) { eck(q, 1.66 + i * 1.12, -1.92, 0.98, 0.82, 0.07, "#284a72"); flaeche(q, "rgba(255,255,255,.3)", [1.74 + i * 1.12, -1.18], [2.05 + i * 1.12, -1.9], [2.28 + i * 1.12, -1.9], [1.98 + i * 1.12, -1.18]); } q.fillStyle = "#fff8e6"; q.fillRect(0.5, -2.35, 6.4, 0.16); for (const x of [1.95, 5.6]) { fleck(q, x, -0.2, 0.42, 0.42, "#1b2033"); fleck(q, x, -0.2, 0.2, 0.2, "#b9c2d4"); } fleck(q, 0.1, -0.52, 0.12, 0.15, "#fff6cf"); eck(q, -0.05, -0.3, 0.3, 0.14, 0.04, "#2a3148");
  }
  function maleBus(S) { if (B.bus > 7) return; const E = B.schluss?.art === "strasse" ? weich(B.schluss.t / 0.35) * 1.5 : 0, x = L.w / 2 - 2.1 + B.bus - E, y = L.h + (L.quer ? 0.5 : 0.62) - (B.hupt > 0 ? Math.abs(Math.sin(B.hupt * 30)) * 0.05 : 0), c = sprite("bus", 8, 3, 0.3, 2.5, busBild); g.drawImage(c, x - 0.3, y - 2.5, 8, 3); const z = ZEITEN[B.zeit]; if (B.hupt > 0 || z.nacht || z.n === "schnee" || z.n === "glut") { g.globalAlpha = B.hupt > 0 ? 0.6 : 0.3; flaeche(g, "#fff3c4", [x + 0.08, y - 0.6], [x - 2.6, y - 0.95], [x - 2.6, y + 0.1], [x + 0.08, y - 0.42]); g.globalAlpha = 1; } }
  // Schneetreiben: Flocken als reine Rechnung aus der Zeit
  function maleFlocken() { const d = B.flocken || 0; if (d < 0.02) return; const flocke = sprite("flocke", 0.3, 0.3, 0.15, 0.15, (q) => fleck(q, 0, 0, 0.14, 0.14, "#ffffff")), n = Math.round(110 * d), W = view.cssW, H = view.cssH, E = view.s; g.fillStyle = "#ffffff"; for (let i = 0; i < n; i += 1) { const t = B.uhr * (0.16 + 0.2 * streu(i, 81)), nah = 0.05 + 0.07 * streu(i, 82), x = ((streu(i, 83) + t * 0.55 + Math.sin(B.uhr * 1.3 + i) * 0.01) % 1) * (W + 40) - 20, y = ((streu(i, 84) + t * (1.1 + nah * 6)) % 1) * (H + 20) - 10; const r = Math.min(4.5, nah * E); g.globalAlpha = 0.5 + nah * 4; g.drawImage(flocke, x - r, y - r, 2 * r, 2 * r); } g.globalAlpha = 1; }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Die Glocke des nächsten Sessels: je zwei Plätze ein Schlag, und zu jedem leuchten zwei Plätze
  // auf der Linie auf. Sie läutet sofort, noch bevor der volle Sessel da ist; nach einem Sturz erst,
  // wenn der Schrei vorbei ist und der Lift gleich wieder anfährt.
  const GLOCKE = { 2: "sessellift.zwei", 4: "sessellift.vier", 6: "sessellift.sechs", 8: "sessellift.acht" }, SCHLAG_S = 0.09, LEUCHT_S = 0.55, NACH_STURZ_S = 1.35;
  function ansagen(S, warte = 0) { B.ansage = { N: S.sessel[0], t: -warte, da: false }; ansageTakt(S, 0); }
  function ansageTakt(S, dt) { const a = B.ansage; if (!a) return; a.t += dt; if (a.t >= 0 && !a.da) { a.da = true; if (!S.aus) ton(GLOCKE[a.N]); } if (a.t > LEUCHT_S + SCHLAG_S * 4) B.ansage = null; }
  function ereignisse(S) {
    if (!S.ereignis.length) return;
    for (const e of S.ereignis) {
      if (e.art === "tipp") {
        const G = B.gr.get(e.nr); B.wart.e = e.e; B.wart.t = 0; if (!G) continue; G.wo = "linie"; B.N = B.NL = Math.max(1, S.ereignis.some((x) => x.art === "ab") ? S.ereignis.find((x) => x.art === "ab").N : S.sessel[0]); G.leute.forEach((p, i) => { p.platz = e.platz + i; }); los(G, 0.17, 0, 0.3);
        ton("sessellift.rutsch", { hoehe: 1.08 - e.n * 0.05, laut: 0.55 + e.n * 0.1 }, 20); if (!state.stumm && !state.demo) for (const p of G.leute) for (let i = 0; i < 3; i += 1) teil(p.x + zufallig(-0.3, 0.3), p.y, zufallig(-0.9, 0.9), zufallig(-0.9, 0.3), 0.35, 0.09, "#ffffff", { bremse: 2 });
      } else if (e.art === "ab") abfahrtBild(S, e);
      else if (e.art === "bus") { B.von = "bus"; B.busBis = S.tick + 400; ton("sessellift.bremse"); }
      else if (e.art === "kommt") { B.von = S.busNoch > 0 || (B.busBis && S.tick < B.busBis && S.bus > 0 && B.bus < 1 && S.busTakt === K0_BUS) ? "bus" : "seite"; stelle(S); B.von = "seite"; }
      else if (e.art === "rennweg") { const G = B.gr.get(e.nr); if (G) { G.wo = "fort"; G.fx = (B.bahn[e.e] < 0 ? -1 : 1) * (L.w / 2 + 1); G.fy = L.yF + 1.5; los(G, 0.8, 0, 0.2); } }
      else if (e.art === "renn") { const G = neuG(S.spur[e.e][0]); B.gr.set(e.nr, G); G.e = e.e; G.j = 0; legeHin(G); ton("sessellift.renn"); }
      else if (e.art === "besetzt") { const q = S.spur[e.e][0], G = q && B.gr.get(q.nr); if (G) los(G, 0.18, 0, 0.16); ton("sessellift.besetzt"); }
      else if (e.art === "erholt") { const p = B.bank.shift(); if (p) B.weg.push({ ...p, x: L.bx + (1 - p.platz) * 0.82 * L.nk, t: 0 }); }
      else if (e.art === "offen") ton("sessellift.offen");
      else if (e.art === "ende") schluss(S, e);
    }
    S.ereignis.length = 0;
  }
  const K0_BUS = kern.BUS.takt;
  // Alle auf der Linie gehören jetzt zu diesem Sessel; einsteigen() setzt sie hinein, sobald er da ist.
  function abfahrtBild(S, e) {
    const q = sesselZu(S, e.c, true); q.N = e.N; q.e = e; q.nrn = []; for (const r of e.linie) { const G = B.gr.get(r.nr); if (!G) continue; G.wo = "linie"; q.nrn.push(r.nr); for (const p of G.leute) if (p.platz < e.N) q.leute.push(p); else if (e.zuviel && !B.sturzP) B.sturzP = p; }
    if (e.zuviel) { q.haengt = true; const p = B.sturzP || q.leute[q.leute.length - 1]; B.sturz = { c: e.c, p, t: 0, x: 0 }; B.sturzP = null; B.von = "linie"; stelle(S); B.von = "seite"; }
    seilLos(e.c, e.zuviel ? "sturz" : e.voll ? "voll" : "leer", S); if (!S.aus) ansagen(S, e.zuviel ? NACH_STURZ_S : 0);
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, strasse: 2.3, bank: 2.5 }, ENDE_SONST = 2;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    B.schluss = { art: e.grund, t: 0, ab: e.grund === "strasse" ? (G, p) => 0.34 + (L.h - p.y) * (1.15 / (L.h - L.yF)) + p.i * 0.03 : (G, p) => 0.9 + (p.y - L.yF) * 0.04 + streu(G.nr, p.i) * 0.25 }; if (e.grund === "strasse") { B.hupt = 0.5; ton("sessellift.hupe"); ruck(0.4); } else ton("sessellift.steht", { verzoegerung: 0.35 });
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
  const finger = { id: null, x: 0, y: 0 }; let wahl = -1;
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Welche Schlange unter dem Finger liegt: die ganze Spalte zählt, von den
  // Mützen der Vordersten bis hinunter zur Strasse. Darüber: -1
  function bahnUnter(x, y) { const S = lauf(), [u, v] = zuWelt(x, y); if (!S || v < L.yL + 0.12) return -1; let b = 0; for (let i = 1; i < S.offen; i += 1) if (Math.abs(u - B.bahn[i]) < Math.abs(u - B.bahn[b])) b = i; return b; }
  function fingerAn(id, x, y) { finger.id = id; finger.x = x; finger.y = y; const e = bahnUnter(x, y); if (e >= 0) handle(TU.TIPP, e); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live) losGehts(); return; }
    if (state.phase !== "spiel" || state.endet) return; fingerAn(event.pointerId, ...ortIm(event));
  });
  window.addEventListener("pointermove", (event) => fingerZug(event.pointerId, ...ortIm(event)));
  window.addEventListener("pointerup", (event) => fingerAus(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerAus(event.pointerId));
  window.addEventListener("blur", () => allesLos());
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });
  const imFeld = () => { const tag = document.activeElement?.tagName; return tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "A"; };
  document.addEventListener("keydown", (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || imFeld()) return;
    const nr = /^(?:Digit|Numpad)([1-5])$/.exec(event.code), pfeil = event.code === "ArrowLeft" ? -1 : event.code === "ArrowRight" ? 1 : 0, los1 = event.code === "Space" || event.code === "Enter" || event.code === "ArrowUp"; if (!nr && !pfeil && !los1) return;
    if (state.phase === "bereit") { if (!shell.live && !pfeil) { event.preventDefault(); losGehts(); } return; }
    if (state.phase !== "spiel" || state.endet) return; event.preventDefault();
    if (nr) handle(TU.TIPP, Number(nr[1]) - 1); else if (pfeil) { wahl = clamp((wahl < 0 ? Math.floor(state.S.offen / 2) - (pfeil > 0 ? 1 : 0) : wahl) + pfeil, 0, state.S.offen - 1); B.wart.e = wahl; B.wart.t = 0; } else if (wahl >= 0) handle(TU.TIPP, wahl);
  });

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
  const DEMO_SAATEN = [3, 5, 8], DEMO_S = 24, demoDa = (S) => S.tick * K.TAKT_MS > 26000 && S.offen === 4;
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
  function anfang(S, behalte = false) {
    if (!behalte) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; } if (!S) return; wahl = -1;
    B.gr.clear(); B.sessel.clear(); B.fondue = 0; B.nachtAb = 0; B.spur = []; B.bank = []; B.weg = []; B.sturz = null; B.schluss = null; B.ansage = null; B.schwung = B.schwungV = 0; B.breite = S.offen; B.bus = 9; B.hupt = 0; B.wart.t = 9; B.tafel = { wert: kern.malZu(S), alt: 1, t: 9 }; B.Nalt = B.N = S.sessel[0];
    const a = L.bahn(B.breite); B.a = a; for (let i = 0; i < K.BAHNEN; i += 1) B.bahn[i] = (i - (B.breite - 1) / 2) * a; stelle(S, true); B.zeit = zeitNr(S.tick / HZ); B.misch = 1; B.flocken = ZEITEN[B.zeit].flocken; B.phi = seilStand(S);
    let p0 = 0; for (const q of S.linie) { const G = neuG(q); G.wo = "linie"; for (const p of G.leute) { p.platz = p0 + p.i; } p0 += q.n; legeHin(G); B.gr.set(q.nr, G); } S.bank.forEach((_, i) => { const kl = KLEIDER[(i * 4 + 2) % KLEIDER.length]; B.bank.push({ kl, haut: i, haar: i, von: L.bx, t: 9, platz: i }); });
  }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    const S = lauf(); if (S && view.cssW) bildTakt(S, dt); teileTakt(dt); if (!state.demo) kulissenTakt(state.S);
  }
  function loop(now) { frame = window.requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, 0.1); last = now; messen(); takt(dt); zeichnen(); vorrat(); }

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
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); ansagen(state.S, 0.12); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); ansagen(state.S, 0.12); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, zugNr: 0, zugVor: null, stumm: false });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt sel-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tipp die Gruppen an, die zusammen den Sessel genau füllen, bevor die Schlange auf der Strasse steht. Die Glocke verrät den nächsten: je zwei Plätze ein Schlag.";
  // Woran es lag: derselbe Grund, den man im Bild sieht.
  const GRUND = { zeit: "", strasse: "Die Schlange stand auf der Strasse", bank: "Die Bank war voll mit Gestürzten" };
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
      rechnung: [S.teile.voll ? { was: S.voll === 1 ? "1 voller Sessel" : `${S.voll} volle Sessel`, punkte: S.teile.voll } : null, S.teile.halb ? { was: `${S.halb} halb leere`, punkte: S.teile.halb } : null].filter(Boolean),
      detail: [GRUND[state.grund], `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Sessellift", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "chairLift", fassung: "z1", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "chairLift", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z1", zufall }) || null; }
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: Schlangen und Sessel, die ersten 40 Gruppen – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = [`Sessel ${S.sessel.join(" ")}`]; for (let i = 0; i < 5 * HZ * 60 && S.nr < n && !S.aus; i += 1) { kern.schritt(S); S.ereignis.length = 0; } S.spur.forEach((s, i) => l.push(`${i + 1}: ${s.map((q) => q.n + (q.art === "gruppe" ? "" : q.art)).join(" ")}`)); l.push(`Sessel ${S.sessel.join(" ")}`); return l.join("\n"); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappSessellift = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, zuBild, zuWelt, anfang, schluss, B, L, slotY, bahnUnter, seilOrt,
    bereit: () => Boolean(g && view.cssW > 0),
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
