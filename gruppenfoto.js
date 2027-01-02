/*
 * gruppenfoto.js – Gruppenfoto
 * ---------------------------------------------------------------------------
 * Du fotografierst eine Hochzeit. Wer abgelenkt ist, bleibt es, bis du ihn
 * antippst; dann schaut er eine Weile in die Kamera – die Braut lange, das
 * Baby zwei Sekunden, der Hund noch kürzer –, beginnt zu lachen, hat bald
 * genug und ist wieder weg. Ein paar schauen von Anfang an; wer so einen
 * trotzdem antippt, beleidigt ihn, und er dreht sich weg. Schauen alle, drückst
 * du ab: Jeder Kopf zählt einen Punkt, und lachen im selben Augenblick alle,
 * zählt jeder drei. Darum tippt man die Zappeligen zuletzt an. Aus ist es, wenn auf dem Bild einer
 * nicht schaut, oder wenn der Regen kommt: Er rückt ständig näher, und jedes
 * Foto verschafft etwas Vorsprung. Neue Leute und neue Orte kommen dazu, und
 * alle halten immer kürzer still.
 *
 * Der Kern (KERN-ANFANG bis KERN-ENDE) rechnet das Spiel in festen Schritten
 * und weiss nichts vom Bild. Er rechnet nur mit + − × ÷ und Wurzel: Die geben
 * auf jedem Gerät dieselbe Zahl, sin und exp nicht unbedingt – und aus Saat
 * und Eingaben muss beim Zuschauen überall derselbe Lauf entstehen.
 *
 * Gemalt wird mit fertigen Bildern (bilder/gruppenfoto): jeder Mensch ein
 * Streifen mit seinen Haltungen, dazu Orte, Podeste, Wolke und Kamera.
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

    // Die Handlungen (0 bis 7). START und SCHLUSS gehören dem Gerüst. TIPP: die
    // Person p antippen, STOER: was durchs Bild will, KLICK: der Auslöser.
    const TU = { START: 0, TIPP: 1, KLICK: 2, STOER: 3, SCHLUSS: 7 };
    // Mass der Welt: ein Kopf ist ungefähr 1 hoch. AB, REIHE: Abstand der Köpfe
    // nebeneinander und hintereinander. SPANNEN: So lange zieht die Kamera den
    // Film weiter (Schritte). GNADE: So lange gilt noch, wer eben erst wegschaut.
    // DOPPELT: So lange zählt ein zweiter Tipp auf denselben nicht.
    const K = { TAKT_MS, AB: 1.42, REIHE: 1.3, SPANNEN: 40, GNADE: 7, DOPPELT: 21, HIMMEL: 24 * 60, LACHT: 3 };

    // Wie lange jemand in die Kamera schaut, wenn man ihn antippt (Sekunden), und
    // womit er sich sonst beschäftigt. Wer gleich aussieht, verhält sich gleich.
    const TYP = {
      paar: { halt: 9, tut: ["verliebt", "verliebt", "umher"] },
      gast: { halt: 7, tut: ["umher", "schwatzt", "schwatzt", "gaehnt"] },
      musik: { halt: 6.4, tut: ["spielt"] },
      alt: { halt: 6, tut: ["schlaeft"] },
      hut: { halt: 6, tut: ["hut"] },
      blinz: { halt: 6, tut: ["umher", "schwatzt"] },
      handy: { halt: 4.6, tut: ["handy"] },
      nies: { halt: 4.6, tut: ["umher", "gaehnt"] },
      zwilling: { halt: 4.4, tut: ["zankt"] },
      kind: { halt: 3.8, tut: ["umher", "grimasse", "nase"] },
      baby: { halt: 2, tut: ["quengelt"] },
      hund: { halt: 1.7, tut: ["wurst"] },
    };
    // Die Hochzeitsgesellschaft. Die Nummer ist die Person, im ganzen Spiel dieselbe.
    const LEUTE = [
      ["eins", "paar"], ["zwei", "paar"], ["lea", "gast"], ["beni", "gast"], ["ruth", "gast"], ["kurt", "gast"], ["anita", "gast"], ["mehmet", "gast"],
      ["werner", "handy"], ["jasmin", "handy"], ["hans", "alt"], ["trudi", "alt"], ["amara", "alt"], ["roesli", "hut"], ["vreni", "hut"],
      ["mia", "kind"], ["luca", "kind"], ["emil", "kind"], ["zoe", "kind"], ["amir", "kind"], ["nino", "baby"], ["lina", "baby"], ["baeri", "hund"], ["waldi", "hund"],
      ["flurin", "zwilling"], ["fadri", "zwilling"], ["paul", "nies"], ["sepp", "blinz"], ["edith", "blinz"], ["priya", "gast"], ["marco", "gast"], ["kim", "gast"], ["jonas", "gast"],
      ["ueli", "musik"], ["reto", "musik"], ["heidi", "musik"], ["nora", "musik"], ["gian", "musik"], ["samuel", "gast"], ["ines", "gast"],
    ].map(([wer, typ], nr) => ({ nr, wer, typ }));
    const NR = {}; for (const l of LEUTE) NR[l.wer] = l.nr;
    const KLEIN = { kind: 1, baby: 1, hund: 1 };
    // Wo fotografiert wird, je drei Bilder lang, und was einem dort dazwischenkommt.
    const ORTE = ["kirche", "garten", "see", "alp", "rebberg", "dorf", "nacht"];
    const ortVon = (nr) => ORTE[Math.floor((nr - 1) / 3) % ORTE.length];
    // Die ersten Bilder sind gestellt: Jedes bringt höchstens etwas Neues. Gross
    // geschrieben: so viele aus diesem Topf.
    const TOPF = { G: ["lea", "beni", "ruth", "kurt", "anita", "mehmet", "priya", "marco", "kim", "jonas", "samuel", "ines"], K: ["mia", "luca", "emil", "zoe", "amir"], M: ["ueli", "reto", "heidi", "nora", "gian"], A: ["hans", "trudi", "amara"], H: ["werner", "jasmin"], D: ["baeri", "waldi"], B: ["nino", "lina"], U: ["roesli", "vreni"], Z: ["sepp", "edith"] };
    const PROGRAMM = [
      { l: "" }, { l: "lea beni" }, { l: "K2" },
      { l: "ruth kurt anita mehmet" }, { l: "H2 G1 K1" }, { l: "D1 G2 K1" },
      { l: "A3 G2", st: "vogel" }, { l: "roesli G4" }, { l: "B1 K1 G3" },
      { l: "K4", st: "schaf" }, { l: "M5 G1" }, { l: "flurin fadri D1 G3" },
      { l: "Z1 G4 A1", st: "vogel" }, { l: "paul G5 K1" }, { l: "G6 A2 H1 K2", st: "vogel" },
      { l: "B2 D1 G2" }, { l: "G4 H1 K2 Z1", st: "kellner" }, { l: "U2 H2 G4 A1" },
      { l: "G3 K2 A1", st: "rakete" }, { l: "flurin fadri Z1 M3 G3 B1" }, { l: "G5 K2 D1 B1 A2 paul" },
    ];

    // Die Welt einer Runde: alles, was aus der Saat entsteht. zahl() würfelt.
    // paar: wer heiratet (0 Braut und Bräutigam, 1 zwei Bräute, 2 zwei Bräutigame …)
    function neueWelt(zahl) { const saat = Math.floor(zahl() * 4294967296) >>> 0; return { saat, paar: Math.floor(saat / 7) % 6 }; }

    function neuerLauf(W) {
      const S = {
        W, z: wuerfel(W.saat), tick: 0, punkte: 0, aus: false, grund: "", ereignis: [],
        nr: 0, leute: [], breit: 1, reihen: 1, seit: 0, regen: K.HIMMEL, st: null, stAb: 0, spann: 0,
        fotos: 0, koepfe: 0, lachende: 0, froh: 0, schuld: -1, getippt: 0, gestoert: 0,
      };
      neueGruppe(S); return S;
    }
    // Schluss. Was danach kommt, ist nur noch Bild.
    function ende(S, grund) { if (S.aus) return; S.aus = true; S.grund = grund; S.ereignis.push({ art: "ende", grund }); }

    // Wie schwer es beim wievielten Bild ist: Die Leute halten immer kürzer still,
    // und der Regen lässt sich immer weniger abhängen.
    const haltMal = (nr) => (nr < 9 ? 1.4 - 0.05 * (nr - 1) : Math.max(0.4, 1 - 0.019 * (nr - 9)));
    const vorsprung = (nr, n) => (1.5 + 0.64 * n) * (nr < 7 ? 1.05 : Math.max(0.4, 1.05 - 0.012 * (nr - 7)));

    function mische(S, l) { const a = l.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(S.z() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function wahl(S, text) {
      const l = ["eins", "zwei"];
      for (const w of text.split(" ")) { if (!w) continue; const t = TOPF[w[0]]; if (!t || w.length !== 2) { l.push(w); continue; } const frei = mische(S, t.filter((x) => !l.includes(x))); for (let i = 0; i < Number(w[1]) && i < frei.length; i += 1) l.push(frei[i]); }
      return l.map((w) => LEUTE[NR[w]]);
    }
    // Nach dem Programm wird gewürfelt: abwechselnd klein und knifflig, mittel, gross.
    function spaeter(S, nr) {
      const w = (l) => l[Math.floor(S.z() * l.length)], k = (nr - 22) % 3, mehr = Math.min(3, Math.floor((nr - 22) / 5)), klein = w(["B2 D2 G1", "flurin fadri D1 K2", "K5 D1", "Z2 D1 B1", "U2 M3 K1"]);
      if (ortVon(nr) === "nacht") return { l: k === 0 ? klein : `G${3 + Math.min(2, mehr)} ${w(["M2 K1", "H2 D1", "A2 Z1"])}`, st: "rakete" };
      const text = k === 0 ? klein : k === 1 ? `G${3 + mehr} ${w(["U2 A2", "flurin fadri Z1", "M4", "H2 paul"])} ${w(["K2", "B1", "D1"])}` : `G${5 + mehr} K2 ${w(["A2 B1", "Z2 D1", "paul U1 B1", "flurin fadri"])}`;
      return { l: text, st: w(["", "vogel", "schaf", "kellner"]) };
    }

    function neueGruppe(S) {
      S.nr += 1; S.seit = S.tick; S.spann = K.SPANNEN; S.st = null; const nr = S.nr, plan = nr <= PROGRAMM.length ? PROGRAMM[nr - 1] : spaeter(S, nr), wer = wahl(S, plan.l), n = wer.length;
      const st = plan.st || ""; S.stArt = st; S.stAb = st ? S.tick + Math.round(HZ * (st === "rakete" ? 3.4 : 2.2 + 1.2 * S.z())) : 0;
      // Aufstellen: Kleine nach vorn, das Paar in die Mitte, die anderen dazu.
      const klein = mische(S, wer.filter((l) => KLEIN[l.typ])), paar = wer.slice(0, 2), zw = wer.filter((l) => l.typ === "zwilling"), huete = wer.filter((l) => l.typ === "hut"), rest = mische(S, wer.slice(2).filter((l) => !KLEIN[l.typ] && l.typ !== "zwilling" && l.typ !== "hut"));
      const reihen = n <= 3 ? 1 : n <= 8 ? 2 : n <= 13 ? 3 : 4, r = Array.from({ length: reihen }, () => []), soll = r.map((_, i) => Math.floor((n + i) / reihen));
      for (const l of klein) r[r[0].length < 5 ? 0 : 1].push(l);
      const p = reihen > 1 && r[0].length + 2 > soll[0] + 0 ? 1 : 0; r[p].push(...paar);
      for (const l of huete) r[reihen > 2 && r[0].length >= soll[0] ? 1 : 0].push(l);
      if (zw.length) { let i = 0; for (let j = 1; j < reihen; j += 1) if (soll[j] - r[j].length > soll[i] - r[i].length) i = j; r[i].push(...zw); }
      for (const l of rest) { let i = 0; for (let j = 1; j < reihen; j += 1) if (soll[j] - r[j].length > soll[i] - r[i].length) i = j; r[i].push(l); }
      S.leute = []; S.reihen = reihen; let rand = 0;
      const lx = r.map((l, i) => { // in der Reihe mischen, Paar und Zwillinge beisammen, Paar in der Mitte
        const eins = []; let pa = null; for (const q of mische(S, l)) { if (q.typ === "paar") { if (!pa) { pa = S.z() < 0.5 ? paar : [paar[1], paar[0]]; } } else if (q.typ === "zwilling") { if (!eins.some((x) => x[0] === zw[0])) eins.push(zw); } else eins.push([q]); }
        if (pa) eins.splice(eins.length >> 1, 0, pa); const reihe = eins.flat(), m = reihe.length, gleich = i > 0 && r[i - 1].length % 2 === m % 2; return { reihe, x: reihe.map((_, c) => (c - (m - 1) / 2) * K.AB + (gleich ? (i % 2 ? 1 : -1) * K.AB / 2 : 0)) };
      });
      // Hinter einem Hut steht genau jemand.
      lx.forEach((q, i) => q.reihe.forEach((l, c) => { if (l.typ !== "hut" || i + 1 >= reihen) return; const h = lx[i + 1]; let b = 0; h.x.forEach((x, j) => { if (Math.abs(x - q.x[c]) < Math.abs(h.x[b] - q.x[c])) b = j; }); const d = q.x[c] - h.x[b]; h.x = h.x.map((x) => x + d); }));
      const mitte = (Math.min(...lx.map((q) => q.x[0])) + Math.max(...lx.map((q) => q.x[q.x.length - 1]))) / 2;
      lx.forEach((q, i) => q.reihe.forEach((l, c) => {
        const x = q.x[c] - mitte, T = TYP[l.typ], mal = l.typ === "baby" || l.typ === "hund" ? 0.45 + 0.55 * haltMal(nr) : haltMal(nr), halt = Math.round(HZ * T.halt * mal * (0.95 + 0.1 * S.z()));
        S.leute.push({ nr: l.nr, wer: l.wer, typ: l.typ, r: i, x, y: -i * K.REIHE + (l.typ === "kind" || l.typ === "zwilling" ? 0.22 : l.typ === "baby" ? 0.42 : l.typ === "hund" ? 0.5 : 0), halt, schaut: false, seit: S.tick - 99, tipp: -99, tut: "umher", seite: 1, hinter: -1 });
        rand = Math.max(rand, Math.abs(x));
      }));
      S.breit = rand; const L = S.leute;
      L.forEach((h, i) => { if (h.typ === "hut") L.forEach((q) => { if (q.r === h.r + 1 && Math.abs(q.x - h.x) < 0.4) q.hinter = i; }); });
      L.forEach((q, i) => lenkAb(S, i, "", true));
      for (const q of schonBrav(S, nr)) { q.schaut = true; q.seit = S.tick + 24 - Math.round(q.halt * 0.2 * S.z()); }
      S.ereignis.push({ art: "gruppe", nr });
    }

    // Wer schon in die Kamera schaut, wenn die Gruppe dasteht: mal ein paar, mal
    // fast alle, und nach dem ersten Foto immer jemand. Wer alle antippt, ohne
    // hinzusehen, erwischt darum jedes Mal einen, der beleidigt ist.
    function schonBrav(S, nr) {
      const L = S.leute, n = L.length, soll = nr < 2 ? 0 : nr < 4 ? 1 : clamp(Math.round(n * (0.3 + 0.4 * S.z())), 2, n - 2), l = [];
      for (const q of mische(S, L)) { if (l.length >= soll) break; if (l.includes(q)) continue; l.push(q); if (q.typ === "zwilling") l.push(L.find((o) => o.typ === "zwilling" && o !== q)); }
      return l;
    }

    // Jemand ist abgelenkt: womit, steht in tut; seite: wohin er schaut.
    function lenkAb(S, i, tut, leise, stumm) {
      const q = S.leute[i], war = q.schaut; q.schaut = false; if (!leise) q.seit = S.tick;
      const T = TYP[q.typ]; let was = tut || T.tut[Math.floor(S.z() * T.tut.length)], seite = S.z() < 0.5 ? -1 : 1;
      const nah = (f) => { let b = -1; S.leute.forEach((o, j) => { if (j !== i && o.r === q.r && f(o) && (b < 0 || Math.abs(o.x - q.x) < Math.abs(S.leute[b].x - q.x))) b = j; }); return b; };
      if (was === "verliebt" || was === "zankt") { const j = nah((o) => o.typ === q.typ); if (j >= 0) seite = S.leute[j].x < q.x ? -1 : 1; else was = "umher"; }
      if (was === "schwatzt") { const j = nah((o) => !KLEIN[o.typ]); if (j >= 0) seite = S.leute[j].x < q.x ? -1 : 1; else was = "umher"; }
      if (was === "umher" && Math.abs(q.x) > 0.9 && S.z() < 0.7) seite = q.x < 0 ? -1 : 1;
      q.tut = was; q.seite = seite; if (war && !leise && !stumm) S.ereignis.push({ art: "weg", i });
      // Zwillinge stecken sich an.
      if (war && q.typ === "zwilling") S.leute.forEach((o, j) => { if (j !== i && o.typ === "zwilling" && o.schaut) lenkAb(S, j, "zankt"); });
    }

    // Wie jemand gerade dreinschaut: 0 weg, 1 schaut, 2 lacht, 3 hat bald genug,
    // 4 muss gleich niesen, 5 blinzelt.
    const lachAb = (q) => Math.min(60, q.halt * 0.33), muedeAb = (q) => (q.typ === "nies" ? q.halt - 66 : q.halt - clamp(q.halt * 0.16, 26, 60));
    const BLINZ = 92, ZU = 17; // alle anderthalb Sekunden, gut eine Viertelsekunde zu
    const blinzT = (q, t) => (t + 20) % BLINZ;
    function miene(S, q) {
      const t = S.tick - q.seit; if (!q.schaut) return t <= K.GNADE && t >= 0 ? 3 : 0;
      if (q.typ === "nies" && t >= muedeAb(q) + K.GNADE) return 4;
      if (q.typ === "blinz") { const b = blinzT(q, t); if (b >= BLINZ - ZU + K.GNADE - 2) return 5; }
      return t < lachAb(q) ? 1 : t < muedeAb(q) ? 2 : 3;
    }
    // Steht etwas davor? Das Schaf verdeckt die vorderste Reihe, der Kellner zwei.
    function verdeckt(S, q) { const s = S.st; if (!s || (s.art !== "schaf" && s.art !== "kellner")) return false; return s.art === "schaf" ? q.r === 0 && Math.abs(s.x - q.x) < 0.95 : q.r <= 1 && Math.abs(s.x - q.x) < 0.5; }

    // Was jemand tut, den man antippt, obwohl er schon schaut. Die meisten sind beleidigt.
    const BELEIDIGT = { hut: "hut", baby: "quengelt", hund: "wurst" };

    // Eine Handlung. p ist eine ganze Zahl (0 bis 16 777 215). Falsch heisst:
    // Hier ging das nicht – dann steht sie auch nicht in der Aufzeichnung.
    function tu(S, art, p) {
      if (S.aus) return false;
      if (art === TU.SCHLUSS) { ende(S, "zeit"); return true; }
      if (art === TU.STOER) { const s = S.st; if (!s || s.art === "rakete" || s.weg) return false; s.weg = S.tick; S.ereignis.push({ art: "weggejagt", was: s.art, x: s.x }); return true; }
      if (art === TU.TIPP) {
        let i = p; const L = S.leute; if (!L[i]) return false; if (L[i].hinter >= 0 && !L[L[i].hinter].schaut) i = L[i].hinter; // Der Hut ist davor.
        const q = L[i], war = miene(S, q); if (S.tick - q.tipp < K.DOPPELT) return false; q.tipp = S.tick; S.getippt += 1;
        // Er schaut doch schon! Nur wer bald genug hat oder gleich niest, nimmt sich auf einen Tipp hin noch einmal zusammen.
        if (war === 1 || war === 2) { S.gestoert += 1; lenkAb(S, i, BELEIDIGT[q.typ] || "beleidigt", false, true); S.ereignis.push({ art: "gestoert", i }); return true; }
        q.schaut = true; q.seit = S.tick; S.ereignis.push({ art: "tipp", i, war }); return true;
      }
      if (art === TU.KLICK) { if (S.spann > 0) return false; klick(S); return true; }
      return false;
    }
    function klick(S) {
      const L = S.leute, M = L.map((q) => miene(S, q)); let schuld = -1, wert = -1; S.schuldige = 0;
      L.forEach((q, i) => { const zu = M[i] === 0 || M[i] > 3; if (!zu) return; S.schuldige += 1; const w = 20 - q.r * 2 - Math.abs(q.x) + (M[i] === 5 ? 3 : 0) + (q.typ === "paar" ? -4 : 0) + (q.hinter >= 0 && !L[q.hinter].schaut ? -9 : 0); if (w > wert) { wert = w; schuld = i; } });
      if (schuld >= 0) { S.schuld = schuld; S.ereignis.push({ art: "klick", gut: false }); ende(S, M[schuld] === 5 ? "augen" : M[schuld] === 4 ? "niesen" : "blick"); return; }
      const davor = L.findIndex((q) => verdeckt(S, q)); if (davor >= 0) { S.schuld = davor; S.ereignis.push({ art: "klick", gut: false }); ende(S, S.st.art); return; }
      const n = L.length, lacht = M.every((m) => m === 2), plus = n * (lacht ? K.LACHT : 1);
      S.punkte += plus; S.fotos += 1; S.koepfe += n; if (lacht) { S.lachende += n; S.froh += 1; }
      S.ereignis.push({ art: "klick", gut: true, plus, n, lacht, nr: S.nr }); S.regen = Math.min(K.HIMMEL, S.regen + Math.round(HZ * vorsprung(S.nr, n))); neueGruppe(S);
    }

    function schritt(S) {
      if (S.aus) return; S.tick += 1; if (S.spann > 0) S.spann -= 1;
      const L = S.leute;
      for (let i = 0; i < L.length; i += 1) {
        const q = L[i], t = S.tick - q.seit; if (!q.schaut) continue;
        if (q.typ === "nies" && t === muedeAbGanz(q)) S.ereignis.push({ art: "haa", i });
        if (t < q.halt) continue;
        if (q.typ !== "nies") { lenkAb(S, i); continue; }
        // Hatschi: Die Nachbarn fahren zusammen.
        lenkAb(S, i, "geniest"); S.ereignis.push({ art: "hatschi", i });
        L.forEach((o, j) => { if (j !== i && o.schaut && (o.r === q.r ? Math.abs(o.x - q.x) < 1.7 : Math.abs(o.r - q.r) === 1 && Math.abs(o.x - q.x) < 0.9)) { lenkAb(S, j, "erschrickt"); o.seite = o.x < q.x ? 1 : -1; } });
      }
      stoerer(S);
      S.regen -= 1; if (S.regen === 240 || S.regen === 120) S.ereignis.push({ art: "tropfen" }); if (S.regen <= 0) ende(S, "regen");
    }
    const muedeAbGanz = (q) => Math.ceil(muedeAb(q));
    function stoerer(S) {
      let s = S.st;
      if (!s) {
        if (!S.stAb || S.tick < S.stAb) return; const d = S.z() < 0.5 ? 1 : -1, w = S.breit;
        s = S.st = { art: S.stArt, d, x: -d * (w + (S.stArt === "schaf" ? 2.6 : S.stArt === "kellner" ? 1.9 : S.stArt === "rakete" ? 0.4 : 0.3)), px: 0, seit: S.tick, weg: 0, halt: 0, stopp: S.stArt === "schaf" ? S.leute.filter((q) => q.r === 0)[Math.floor(S.z() * S.leute.filter((q) => q.r === 0).length)].x : 0 };
        s.px = s.x; S.stAb = 0; S.ereignis.push({ art: "kommt", was: s.art }); return;
      }
      s.px = s.x; const t = S.tick - s.seit, L = S.leute;
      if (s.art === "rakete") { // Sie steigt, sie knallt, und alle schauen hinauf.
        if (t === 78) { L.forEach((q, i) => { if (q.schaut) lenkAb(S, i, "hinauf"); }); S.ereignis.push({ art: "knall", x: s.x }); } if (t >= 130) { S.st = null; S.stAb = S.tick + Math.round(HZ * 4.2); } return;
      }
      if (s.art === "vogel") {
        if (s.weg) { if (S.tick - s.weg > 50) S.st = null; return; } if (t < 84) return; s.x += s.d * 3.1 * DT;
        L.forEach((q, i) => { if (q.schaut && q.r >= S.reihen - 2 && (q.x - s.px) * s.d >= 0 && (q.x - s.x) * s.d < 0) lenkAb(S, i, "hinterher"); });
        if (s.x * s.d > S.breit + 2.4) S.st = null; return;
      }
      const tempo = s.weg ? 7.5 : s.art === "schaf" ? 1.9 : 1.55;
      if (s.art === "schaf" && !s.weg && s.halt < 270 && (s.x - s.stopp) * s.d >= 0) { s.halt += 1; if (s.halt === 1) S.ereignis.push({ art: "schafda" }); } else s.x += s.d * tempo * DT;
      if (s.art === "kellner" && !s.weg) L.forEach((q, i) => { if (q.schaut && q.r <= 1 && (q.x - s.px) * s.d >= 0 && (q.x - s.x) * s.d < 0) lenkAb(S, i, "haeppchen"); });
      if (s.x * s.d > S.breit + 2.8) S.st = null;
    }

    // Was einen Lauf ausmacht, in ganzen Zahlen: Daran merken die Prüfungen,
    // ob beim Zuschauen derselbe Lauf entsteht.
    function abdruck(S) { let h = 7; for (const q of S.leute) h = (Math.imul(h, 31) + q.nr * 64 + (q.schaut ? 8 : 0) + miene(S, q) + (S.tick - q.seit) * 4096 + Math.round(q.x * 100)) | 0; return [S.tick, S.punkte, S.fotos, S.regen, S.spann, h, S.st ? Math.round(S.st.x * 1000) : 0, S.schuld]; }

    // Der eingebaute Pilot: für Vorführung und Prüfung, und mit Verzug und
    // zittriger Hand als nachgebildeter Mensch. verzug: Schritte von einem Tipp
    // zum nächsten, sieht: so spät merkt er, dass jemand wegschaut, irr: so oft
    // trifft er den Falschen, stoert: so oft tippt er einen an, der schon schaut, uebersieht: so oft entgeht ihm beim Abdrücken einer
    // (je zehn Leute), plan: so oft tippt er die Zappeligen zuletzt an, gier: so
    // lange wartet er aufs Lachen (Schritte), hand: vom Entschluss zum Klick.
    const GUETE = {
      neuling: { verzug: 42, sieht: 36, irr: 0.06, stoert: 0.08, uebersieht: 0.13, plan: 0.35, gier: 14, hand: 17 },
      geuebt: { verzug: 25, sieht: 24, irr: 0.03, stoert: 0.03, uebersieht: 0.035, plan: 0.7, gier: 30, hand: 12 },
      koenner: { verzug: 17, sieht: 16, irr: 0.015, stoert: 0.012, uebersieht: 0.012, plan: 0.93, gier: 40, hand: 9 },
      perfekt: { verzug: 11, sieht: 6, irr: 0, stoert: 0, uebersieht: 0, plan: 1, gier: 50, hand: 3 },
    };
    function pilotNeu(o = {}) { return { ...(GUETE[o.guete] || GUETE.koenner), z: wuerfel((Number(o.saat) || 1) * 7919 + 5), warte: 30, nr: 0, blind: -1, lauert: 0, klick: 0, H: { a: 0, b: 0, c: 0 } }; }
    // Gibt die Handlungen dieses Schritts: [{ art, p }]
    function pilot(S, P) {
      const L = S.leute, tipp = (i) => { P.warte = Math.round(P.verzug * (0.75 + 0.6 * P.z())); P.lauert = 0; if (P.z() < P.irr) { let b = -1; L.forEach((o, j) => { if (j !== i && (b < 0 || laenge(o.x - L[i].x, o.y - L[i].y) < laenge(L[b].x - L[i].x, L[b].y - L[i].y))) b = j; }); i = b < 0 ? i : b; } return [{ art: TU.TIPP, p: i }]; };
      if (P.nr !== S.nr) { P.nr = S.nr; P.warte = Math.max(P.warte, Math.round(P.sieht * 1.1)); P.blind = -1; P.geprueft = false; P.achtet = P.z() < 0.5 + P.plan / 2; P.lauert = 0; P.klick = 0; }
      if (P.klick > 0) { P.klick -= 1; if (P.klick === 0) { P.warte = 8; return [{ art: TU.KLICK, p: 0 }]; } return []; }
      if (P.warte > 0) { P.warte -= 1; return []; }
      const s = S.st; if (s && !s.weg && s.art !== "rakete" && S.tick - s.seit > P.sieht + 20 && Math.abs(s.x) < S.breit + 1.2) { P.warte = P.verzug; return [{ art: TU.STOER, p: 0 }]; }
      // Wer schaut nicht? Was eben erst geschah, hat er noch nicht gemerkt.
      const offen = []; L.forEach((q, i) => { if (i === P.blind || (q.hinter >= 0 && !L[q.hinter].schaut)) return; const t = S.tick - q.seit; if (!q.schaut ? t > P.sieht || t < 0 : q.typ === "nies" && t > muedeAb(q) + P.sieht) offen.push(i); });
      const brauch = (offen.length + 1) * P.verzug * 1.1;
      if (offen.length) {
        if (P.z() < P.stoert) { const da = []; L.forEach((q, i) => { if (q.schaut) da.push(i); }); if (da.length) return tipp(da[Math.floor(P.z() * da.length)]); }
        // Wem man ansieht, dass er bald genug hat, kommt auch dran – zuletzt die Zappeligen.
        if (P.z() < P.plan) { L.forEach((q, i) => { if (q.schaut && i !== P.blind && !offen.includes(i) && S.tick - q.seit > muedeAb(q) + P.sieht * 0.6 && miene(S, q) === 3 && q.halt > brauch * 1.1) offen.push(i); }); let b = offen[0]; for (const i of offen) if (L[i].halt > L[b].halt) b = i; return tipp(b); }
        return tipp(offen[Math.floor(P.z() * offen.length)]);
      }
      if (S.spann > 0) return [];
      // Alle schauen, meint er. Entgeht ihm einer?
      if (!P.geprueft) { P.geprueft = true; if (P.z() < P.uebersieht * L.length / 10) { P.blind = Math.floor(P.z() * L.length); } }
      P.lauert += 1; const M = L.map((q) => miene(S, q)), lacht = M.filter((m) => m === 2).length, eilt = L.some((q) => q.schaut && q.halt - (S.tick - q.seit) < P.hand + 6 + P.sieht * 0.5) || (s && s.art === "rakete" && S.tick - s.seit > 30) || S.regen < 150;
      const zu = L.some((q) => q.typ === "blinz" && [0.8, 1, 1.25].some((m) => blinzT(q, S.tick - q.seit + Math.round(P.hand * m)) >= BLINZ - ZU)), davor = L.some((q) => verdeckt(S, q));
      // Wer sich gleich wegdreht (oder eben weggedreht hat), wird vor dem Abdrücken noch einmal angetippt.
      const knapp = L.findIndex((q, i) => i !== P.blind && (!q.schaut || (miene(S, q) > 2 && (q.typ === "nies" || q.halt - (S.tick - q.seit) < P.hand * 1.3 + 4) && miene(S, q) < 5))); if (knapp >= 0 && P.achtet) return tipp(knapp);
      if (!davor && !(zu && P.achtet) && (lacht === L.length || P.lauert > P.gier || M.includes(3) || eilt)) P.klick = Math.max(1, Math.round(P.hand * (0.7 + 0.6 * P.z())));
      return [];
    }

    return { K, DT, HZ, TU, TYP, LEUTE, ORTE, PROGRAMM, GUETE, BLINZ, ZU, clamp, lerp, weich, laenge, sinus, cosinus, winkel, dreh, wuerfel, neueWelt, neuerLauf, tu, schritt, ende, abdruck, miene, lachAb, muedeAb, blinzT, verdeckt, ortVon, haltMal, vorsprung, pilotNeu, pilot };
  })();
  // KERN-ENDE

  const host = document.getElementById("gfo-stage");
  if (document.body.dataset.page !== "gruppenfoto" || !host) return;

  const shellApi = window.LernappGameShell;
  const { K, TU, HZ } = kern;
  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const zufall = window.LernappZufall?.fuer?.("groupPhoto");
  const TAU = Math.PI * 2;
  const { clamp, lerp, weich, laenge } = kern;
  const zufallig = (a, b) => a + Math.random() * (b - a);
  const ruhigFrage = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const ruhig = () => Boolean(ruhigFrage?.matches);
  const NEULING = 3, TOP_COUNT = 5;
  // Vor dem Start spielt der Pilot hinter dem Satz (Vorführung).
  const DEMO = true;

  const cloudApi = window.LernappGameCloud;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.gruppenfoto", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    druck: 0, wolke: 0, froh: false, // Auslöser unten; wie weit die Wolke im Bild steht; lachen alle?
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
  function kulissenAn() { kulissenAus(); if (!klang()?.kulisse) return; kulissen = [klang().kulisse("gruppenfoto.leute", { laut: 0 }), klang().kulisse("gruppenfoto.regen", { laut: 0 })]; }
  function kulissenAus() { for (const k of kulissen) k?.stop?.(); kulissen = []; }
  // Je mehr Leute nicht schauen, desto lauter das Gemurmel; der Regen kündigt sich an.
  function kulissenTakt(S) {
    if (!kulissen.length || !S) return; const da = state.phase === "spiel" || state.phase === "zuschauen", n = S.leute.filter((q) => !q.schaut).length;
    kulissen[0]?.laut?.(da && !S.aus ? Math.min(0.5, 0.1 + n * 0.035) : 0); kulissen[1]?.laut?.(!da ? 0 : S.aus && S.grund === "regen" ? 0.9 : clamp((420 - S.regen) / 420, 0, 1) * 0.5);
  }
  const zittern = (m) => { if (state.phase === "spiel" && !state.stumm) kids()?.vibrate?.(m); };

  // ---------------------------------------------------------------------------
  // Die Bilder: alles aus bilder/gruppenfoto, gezeichnet wie ein 3D-Trickfilm
  // ---------------------------------------------------------------------------
  const streu = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const oval = (c, x, y, rx, ry, w = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), w, 0, TAU); };
  const kugeln = (c, l, f) => { c.fillStyle = f; for (const [x, y, r] of l) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } };
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const ORDNER = "bilder/gruppenfoto/", STAND = "?v=1";
  /*
   * Jeder Mensch ist ein Streifen mit allen seinen Haltungen nebeneinander
   * (<name>.webp; <name>-g.webp ist derselbe grösser, für die kleinen Gruppen
   * zu Beginn und für das misslungene Foto). Die Dateien bleiben gepackt im
   * Speicher liegen; ausgepackt wird nur, wer gerade im Bild steht.
   */
  const DATEI = new Map(), HOLT = new Map();
  function hole(name) {
    if (HOLT.has(name)) return HOLT.get(name);
    const p = (async () => {
      for (let mal = 0; mal < 4; mal += 1) {
        try { const a = await fetch(`${ORDNER}${name}.webp${STAND}`); if (a.ok) { const b = await a.blob(); DATEI.set(name, b); return b; } } catch { /* gleich noch einmal */ }
        await new Promise((r) => { window.setTimeout(r, 500 * (mal + 1) * (mal + 1)); });
      }
      HOLT.delete(name); throw new Error(`Bild fehlt: ${name}`);
    })(); HOLT.set(name, p); return p;
  }
  // Mehrere zugleich; was nicht kommt, hält die anderen nicht auf.
  async function holeListe(liste, zugleich, melde) {
    let n = 0, i = 0; const einer = async () => { while (i < liste.length) { const name = liste[i]; i += 1; try { await hole(name); } catch { /* dann ohne */ } n += 1; melde?.(n / liste.length); } };
    await Promise.all(Array.from({ length: zugleich }, einer));
  }
  // Ausgepackt und gleich auf die Grösse gebracht, in der es gebraucht wird – beides neben dem Spiel her.
  // teil: nur dieser Ausschnitt. Ein Gerät, das nicht verkleinern kann, gibt das ganze Bild.
  async function auspacken(name, w, h, teil) {
    const b = await hole(name); if (!window.createImageBitmap) { const i = new Image(), u = URL.createObjectURL(b); i.src = u; try { await i.decode(); } finally { URL.revokeObjectURL(u); } return i; }
    if (w) { try { const o = { resizeWidth: Math.round(w), resizeHeight: Math.round(h), resizeQuality: "high" }; return teil ? await window.createImageBitmap(b, ...teil, o) : await window.createImageBitmap(b, o); } catch { /* dann in voller Grösse */ } } return window.createImageBitmap(b);
  }
  // stufe: welcher Streifen in podeste.webp · ton: das Licht, das dort auf die Leute fällt
  const ORT = { kirche: { stufe: 0 }, garten: { stufe: 1 }, see: { stufe: 2 }, alp: { stufe: 3 }, rebberg: { stufe: 4, ton: "#ffe3bd" }, dorf: { stufe: 5, ton: "#e6d2e6" }, nacht: { stufe: 6, ton: "#b6b3e0" } };

  // ---------------------------------------------------------------------------
  // Die Fläche: Leinwand, Massstab, Ausschnitt
  // ---------------------------------------------------------------------------
  // s: Bildpunkte (CSS) je Kopfhöhe; ox, oy: wo die Mitte der vordersten Köpfe
  // liegt. Die Kamera steht unten (hochkant und am Computer) oder rechts (Handy
  // quer); x1, y1: wo das Bild aufhört. frei: so viel verdecken Leiste und Gegner.
  const view = { cssW: 0, cssH: 0, dpr: 1, s: 60, ox: 0, oy: 0, oben: 56, frei: 56, quer: false, seitlich: false, x1: 0, y1: 0, knopf: { x: 0, y: 0, r: 38 }, stapel: { x: 0, y: 0, b: 80 }, zaehler: { x: 0, y: 0 }, mal: 1 };
  function buildPlatz() {
    const platz = shell.el("div", "gfo-platz"); feld = shell.el("div", "gfo-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "gfo-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas); platz.append(feld); return platz;
  }
  let messNr = 0, freiNeu = 56;
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    // Unter der Leiste stehen vielleicht noch die Gegner: Die Leute bleiben darunter.
    messNr += 1; if (cssW !== view.cssW || cssH !== view.cssH || messNr % 20 === 0) { const rand = feld.getBoundingClientRect().top; let frei = 0; for (const e of host.querySelectorAll(state.phase === "bereit" ? ".cm-bar, .gs-leiste, .lv-leiste, .gfo-prompt" : ".cm-bar, .gs-leiste, .lv-leiste, .gz-leiste")) { const r = e.getBoundingClientRect(); if (r.height > 0 && r.top < rand + 190) frei = Math.max(frei, r.bottom - rand); } freiNeu = Math.round(frei || 56); }
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && freiNeu === view.frei) return;
    const neu = cssW !== view.cssW || cssH !== view.cssH || dpr !== view.dpr; view.frei = freiNeu; view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.quer = cssW > cssH;
    if (neu) { canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr); }
    const leiste = host.querySelector(".cm-bar"); view.oben = leiste ? Math.max(0, leiste.getBoundingClientRect().bottom - feld.getBoundingClientRect().top) : 56;
    planen(); if (neu) vormalen(); einstellen(lauf());
  }
  function planen() {
    const w = view.cssW, h = view.cssH; view.seitlich = view.quer && h < 500;
    if (view.seitlich) { const b = clamp(w * 0.17, 104, 150); view.x1 = w - b; view.y1 = h; view.knopf = { x: w - b / 2, y: h * 0.66, r: Math.min(40, b * 0.36) }; view.stapel = { x: w - b / 2, y: view.frei + Math.max(34, (h * 0.66 - 44 - view.frei) * 0.46), b: Math.min(b * 0.62, 84) }; view.zaehler = { x: w - b / 2, y: h - 28 }; }
    else { const b = clamp(h * 0.155, 84, 128); view.x1 = w; view.y1 = h - b; view.knopf = { x: w / 2, y: h - b * 0.5, r: clamp(b * 0.38, 34, 46) }; const a = Math.min(w / 2, 300); view.stapel = { x: w / 2 - a * 0.64, y: h - b * 0.52, b: Math.min(b * 0.86, a * 0.48) }; view.zaehler = { x: w / 2 + a * 0.62, y: h - b * 0.5 }; }
  }
  // Jede Gruppe füllt das Bild: das Brautpaar gross, die ganze Verwandtschaft klein.
  function rahmen(S, x0, x1, y0, y1) {
    const w = x1 - x0, h = y1 - y0, kurz = h < 420, ueber = kurz ? 0.95 : 1.3, unter = kurz ? 1.9 : 2.25, hoch = (S.reihen - 1) * K.REIHE + ueber + unter, s = Math.min(w / (2 * S.breit + 1.72), h / hoch, 176), rest = h - hoch * s;
    return { s, ox: (x0 + x1) / 2, oy: y0 + rest * 0.56 + (ueber + (S.reihen - 1) * K.REIHE) * s };
  }
  function einstellen(S) { if (!S || !view.cssW) return; Object.assign(view, rahmen(S, 0, view.x1, view.frei, view.y1)); HALT.length = 0; dunkelStufe = dunkelSoll(); aufstellen(S); grundMalen(S); }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt.
  // FEST: Teile, die immer da sind · ORTE: die Hintergründe, höchstens dieser und
  // der nächste · grund: Ort samt Podest für die jetzige Gruppe · front: die
  // Regenwolke · kamera: was unten in der Hand liegt · KNOPF: seine beweglichen Teile
  const FEST = {}, ORTE = new Map(), KNOPF = {}; let grund = null, front = null, kamera = null;
  // Zieht der Regen heran, wird es hinter den Leuten in Stufen dunkler.
  let dunkelStufe = 0; const dunkelSoll = () => Math.round(clamp((state.wolke - 0.3) / 0.6, 0, 1) * 8);
  const ortDatei = (name) => `ort-${name}-${view.x1 > view.y1 ? "quer" : "hoch"}`;
  // Der Ort füllt das Bild: Was übersteht, fällt links und rechts gleich viel weg, oben weniger als unten.
  const ausschnitt = (B, H) => { const k = Math.max(view.x1 / B, view.y1 / H), w = view.x1 / k, h = view.y1 / k; return [(B - w) / 2, (H - h) * 0.3, w, h].map(Math.round); };
  function ortHolen(name) {
    if (ORTE.has(name)) return ORTE.get(name); ORTE.set(name, null); const w = Math.round(view.x1 * view.dpr), h = Math.round(view.y1 * view.dpr);
    auspacken(name, w, h, ausschnitt(...(name.endsWith("quer") ? [2000, 1125] : [1200, 1800]))).then((b) => { if (ORTE.get(name) !== null || w !== Math.round(view.x1 * view.dpr)) { b.close?.(); return; } ORTE.set(name, b); const S = lauf(); if (S && view.cssW && ortDatei(kern.ortVon(S.nr)) === name) grundMalen(S); }, () => ORTE.delete(name)); return null;
  }
  function grundMalen(S) {
    if (!grund || grund.width !== canvas.width || grund.height !== canvas.height) grund = leinwand(canvas.width, canvas.height);
    const c = grund.getContext("2d", { alpha: false }), name = ortDatei(kern.ortVon(S.nr)), dann = ortDatei(kern.ortVon(S.nr + 1)), d = view.dpr, w = view.x1, h = view.y1; for (const [n, b] of ORTE) if (n !== name && n !== dann) { b?.close?.(); ORTE.delete(n); }
    const b = ortHolen(name); if (b || allesDa) ortHolen(dann); c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    if (b) { if (b.width === Math.round(w * d)) c.drawImage(b, 0, 0, w, h); else c.drawImage(b, ...ausschnitt(b.width, b.height), 0, 0, w, h); } else { const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "#9cc4dc"); v.addColorStop(0.45, "#dfe6d2"); v.addColorStop(1, "#7f9a62"); c.fillStyle = v; c.fillRect(0, 0, w, h); }
    if (!leer()) podest(c, S, ORT[kern.ortVon(S.nr)]); if (dunkelStufe) { c.fillStyle = `rgba(34,40,70,${dunkelStufe * 0.055})`; c.fillRect(0, 0, w, h); } if (kamera) c.drawImage(kamera, 0, 0, view.cssW, view.cssH);
  }
  // Worauf die hinteren Reihen stehen: links das Bild vom linken Ende an, rechts sein rechtes Endstück
  function podest(c, S, O) {
    const s = view.s, steht = 3.35, P = FEST.podeste;
    for (let r = S.reihen - 1; r >= 1; r -= 1) {
      let b = 0; for (const q of S.leute) if (q.r === r) b = Math.max(b, Math.abs(q.x)); b = (b + 0.76) * s; const x = view.ox - b, y = view.oy + (steht - 0.09 - r * K.REIHE) * s, h = K.REIHE * s * 1.04;
      const v = c.createLinearGradient(0, y + h - s * 0.1, 0, y + h + s * 0.26); v.addColorStop(0, "rgba(20,10,35,.42)"); v.addColorStop(1, "rgba(20,10,35,0)"); c.fillStyle = v; c.fillRect(x - s * 0.04, y + h - s * 0.1, b * 2 + s * 0.08, s * 0.36);
      if (P) { const m = 176 / h, Y = O.stufe * 180 + 2, e = s * 0.25, B = Math.min(1400 - e * m, (b * 2 - e) * m); c.drawImage(P, 0, Y, B, 176, x, y, b * 2 - e + 0.5, h); c.drawImage(P, 1400 - e * m, Y, e * m, 176, x + b * 2 - e, y, e, h); } else { c.fillStyle = "#a98b62"; c.fillRect(x, y, b * 2, h); }
      // Wer darauf steht, wirft einen Schatten auf die Kante; wer davor steht, auf die Stirnseite.
      c.fillStyle = "rgba(20,10,35,.3)"; for (const q of S.leute) if (q.r === r) { oval(c, view.ox + (q.x + 0.06) * s, y + s * 0.09, s * 0.6, s * 0.075); c.fill(); }
      const t = c.createLinearGradient(0, y, 0, y + h); t.addColorStop(0, "rgba(20,10,35,0)"); t.addColorStop(1, "rgba(20,10,35,.34)"); c.fillStyle = t; c.fillRect(x, y, b * 2, h);
    }
    c.fillStyle = "rgba(20,10,35,.26)"; for (const q of S.leute) if (q.r === 0) { oval(c, view.ox + (q.x + 0.1) * s, view.oy + steht * s, s * 0.66, s * 0.13); c.fill(); }
  }
  // Ein Streifen wird so lang wie nötig: Stück an Stück, jedes zweite gespiegelt.
  function kacheln(c, b, x0, x1, w, h) { const t = (x1 - x0) * h / b.height; for (let x = 0, i = 0; x < w; x += t, i += 1) { c.save(); if (i % 2) { c.translate(x + t, 0); c.scale(-1, 1); } else c.translate(x, 0); c.drawImage(b, x0, 0, x1 - x0, b.height, 0, 0, t + 0.6, h); c.restore(); } }
  function vormalen() {
    for (const b of ORTE.values()) b?.close?.(); ORTE.clear(); const w = view.cssW, h = view.cssH, d = view.dpr;
    // Die Wolkenbank: links zerzaust, dann so weit wie nötig
    { const b = view.x1 * 1.25, H = Math.max(70, view.frei + (view.y1 - view.frei) * 0.25), q = Math.min(1, 1000 / b); front = leinwand(b * q, H * q); front.b = b; front.h = H; const c = front.getContext("2d"), B = FEST.wolke; c.scale(q, q); if (B) { const t = H * B.width / B.height; c.drawImage(B, 0, 0, t, H); if (t < b) { c.translate(t - 0.5, 0); wolkeWeiter(c, B, b - t, H); } } }
    kameraMalen(w, h, d);
  }
  // Rechts weiter mit ihrem dunklen Teil, gespiegelt, damit keine Naht entsteht
  function wolkeWeiter(c, B, w, h) { const x0 = B.width * 0.55, t = (B.width - x0) * h / B.height; for (let x = 0, i = 1; x < w; x += t, i += 1) { c.save(); if (i % 2) { c.translate(x + t, 0); c.scale(-1, 1); } else c.translate(x, 0); c.drawImage(B, x0, 0, B.width - x0, B.height, -0.5, 0, t + 1, h); c.restore(); } }
  // Was der Fotograf in den Händen hält: die alte Kamera von oben. Liegt das
  // Handy quer, steht sie rechts, um eine Vierteldrehung gekippt.
  // KAM: x, y, Breite, Höhe im Bogen, Drehpunkt
  const KAM = { knopf: [2, 2, 300, 301, 150, 150.3], knopf2: [308, 2, 300, 300, 150, 150], zaehler: [238, 309, 220, 149, 110, 74.3], hebel: [464, 309, 230, 87, 43.6, 43.6], rad0: [2, 309, 230, 231, 115, 115.5], rad1: [614, 2, 230, 232, 115, 115.8] };
  function kameraTeil(c, n, x, y, b) { const B = FEST.kamera, [X, Y, W, H, ax, ay] = KAM[n], k = b / W; if (B) c.drawImage(B, X, Y, W, H, x - ax * k, y - ay * k, W * k, H * k); }
  function kameraMalen(w, h, d) {
    kamera = leinwand(w * d, h * d); const c = kamera.getContext("2d"); c.scale(d, d); c.imageSmoothingQuality = "high"; const s = view.seitlich, x = s ? view.x1 : 0, y = s ? 0 : view.y1, b = w - x, t = h - y, B = view.knopf, Z = view.zaehler;
    const v = s ? c.createLinearGradient(x - 9, 0, x, 0) : c.createLinearGradient(0, y - 9, 0, y); v.addColorStop(0, "rgba(20,10,25,0)"); v.addColorStop(1, "rgba(20,10,25,.42)"); c.fillStyle = v; if (s) c.fillRect(x - 9, 0, 9, h); else c.fillRect(0, y - 9, w, 9);
    c.save(); if (s) { c.translate(x, h); c.rotate(-Math.PI / 2); } else c.translate(0, y); if (FEST.platte) kacheln(c, FEST.platte, 150, 1250, s ? h : w, s ? b : t); else { c.fillStyle = "#b3ab9c"; c.fillRect(0, 0, s ? h : w, s ? b : t); } c.restore();
    const schatten = (X, Y, r) => { c.fillStyle = "rgba(30,20,20,.3)"; oval(c, X + r * 0.07, Y + r * 0.1, r * 1.03, r * 1.03); c.fill(); };
    if (!s && w > 560) for (const [q, n] of [[-0.45, "rad0"], [0.45, "rad1"]]) { const X = w / 2 + q * Math.min(w, 1100), r = t * 0.29; schatten(X, y + t * 0.43, r); kameraTeil(c, n, X, y + t * 0.43, r * 2); }
    schatten(B.x, B.y, B.r * 1.24); c.fillStyle = "rgba(30,20,20,.28)"; c.beginPath(); c.roundRect(Z.x - 29, Z.y - 17, 62, 42, 6); c.fill(); kameraTeil(c, "zaehler", Z.x, Z.y, 62);
    for (const [n, br] of [["knopf", B.r * 2.48], ["knopf2", B.r * 2.48], ["hebel", 74]]) { const [, , W, H, ax, ay] = KAM[n], k = br / W, D = KNOPF[n] = leinwand(W * k * d, H * k * d), e = D.getContext("2d"); D.m = [ax * k, ay * k, W * k, H * k]; e.scale(d, d); e.imageSmoothingQuality = "high"; kameraTeil(e, n, ax * k, ay * k, br); }
  }

  // ---------------------------------------------------------------------------
  // Teilchen und Zahlen (nur fürs Bild, in Bildpunkten)
  // ---------------------------------------------------------------------------
  const TEILE = [], TEIL_MAX = 260; for (let i = 0; i < TEIL_MAX; i += 1) TEILE.push({ leben: 0 }); let teilZ = 0;
  function teil(x, y, vx, vy, leben, r, farbe, o = {}) {
    if (state.stumm) return; const p = TEILE[teilZ]; teilZ = (teilZ + 1) % TEIL_MAX;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.max = p.leben = leben; p.r = r; p.f = farbe; p.fall = o.fall || 0; p.bremse = o.bremse ?? 1.5; p.eckig = Boolean(o.eckig); p.w = o.w || 0; p.wd = o.wd || 0;
  }
  function funken(x, y, n, tempo, farbe, o = {}) { const m = ruhig() ? n * 0.4 : n; for (let i = 0; i < m; i += 1) { const w = Math.random() * TAU, t = tempo * (0.3 + Math.random()); teil(x, y, Math.cos(w) * t, Math.sin(w) * t, (o.leben || 0.6) * zufallig(0.5, 1.2), (o.r || 0.08) * zufallig(0.6, 1.3), farbe, o); } }
  const ZAHLEN = [];
  function zahl(text, x, y, farbe = "#fff", gr = 24, steigt = 40) { if (!state.stumm && !state.demo) { ZAHLEN.push({ text, x, y, farbe, gr, steigt, t: 0 }); if (ZAHLEN.length > 24) ZAHLEN.shift(); } }
  function teileTakt(dt) {
    for (const p of TEILE) if (p.leben > 0) { p.leben -= dt; const b = Math.max(0, 1 - p.bremse * dt); p.vx *= b; p.vy = p.vy * b + p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.wd * dt; }
    for (let i = ZAHLEN.length - 1; i >= 0; i -= 1) { ZAHLEN[i].t += dt; if (ZAHLEN[i].t > 0.9) ZAHLEN.splice(i, 1); }
    for (const a of ABZUEGE) a.t += dt;
    state.ruck = Math.max(0, state.ruck - dt * 2.8); state.blitz = Math.max(0, state.blitz - dt * 5.5); state.druck = Math.max(0, state.druck - dt);
  }
  function maleTeile() {
    for (const p of TEILE) if (p.leben > 0) {
      const x = p.x, y = p.y, r = Math.max(0.5, p.r * Math.min(1, p.leben / p.max * 1.6)); g.globalAlpha = Math.min(1, p.leben / p.max * 2); g.fillStyle = p.f;
      if (p.eckig) { g.save(); g.translate(x, y); g.rotate(p.w); g.fillRect(-r, -r * 0.6, 2 * r, 1.2 * r); g.restore(); } else { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
  }
  let schrift = ""; const schriftArt = () => (schrift ||= getComputedStyle(host).fontFamily || "system-ui, sans-serif");
  function maleZahlen() {
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const q of ZAHLEN) { const x = q.x, y = q.y - weich(q.t * 1.6) * q.steigt, k = q.t < 0.12 ? 0.6 + q.t * 3.4 : 1; g.globalAlpha = clamp((0.9 - q.t) * 4, 0, 1); g.font = `800 ${Math.round(q.gr * k)}px ${schriftArt()}`; g.lineWidth = Math.max(3, q.gr * 0.16); g.strokeStyle = "rgba(20,14,24,.65)"; g.strokeText(q.text, x, y); g.fillStyle = q.farbe; g.fillText(q.text, x, y); }
    g.globalAlpha = 1;
  }
  const ruck = (k) => { if (!ruhig() && !state.stumm) state.ruck = Math.max(state.ruck, k); };

  // ---------------------------------------------------------------------------
  // Die Leute
  // ---------------------------------------------------------------------------
  // n: Name auf der Tafel · hund, baby, kind, lippen: welche Stimme · h, hf, kf:
  // Haut, Haar und Kleid – nur für die Ersatzfigur, falls ihr Bild nicht da ist
  const HAUT = ["#f8d8c0", "#f0c29e", "#dda67c", "#bd8055", "#925e3e", "#6b442f"];
  const AUSSEHEN = {
    lea: { n: "Trauzeugin Lea", h: 1, hf: "#8a4b26", kf: "#6f9a86", lippen: 1 },
    beni: { n: "Trauzeuge Beni", h: 2, hf: "#2d221e", kf: "#46607a" },
    ruth: { n: "Mama Ruth", h: 0, hf: "#b9652f", kf: "#b4536a", lippen: 1 },
    kurt: { n: "Papa Kurt", h: 1, hf: "#8d8478", kf: "#5d5348" },
    anita: { n: "Mama Anita", h: 4, hf: "#241a18", kf: "#d9a032", lippen: 1 },
    mehmet: { n: "Papa Mehmet", h: 2, hf: "#6c6460", kf: "#3e4657" },
    werner: { n: "Onkel Werner", h: 0, hf: "#a57a4c", kf: "#e9e1cf" },
    jasmin: { n: "Cousine Jasmin", h: 3, hf: "#2a1d2c", kf: "#6b4f8a", lippen: 1 },
    hans: { n: "Opa Hans", h: 0, hf: "#e7e3da", kf: "#7b6a55" },
    trudi: { n: "Oma Trudi", h: 1, hf: "#dfdbe4", kf: "#8fa8c8" },
    amara: { n: "Oma Amara", h: 5, hf: "#c85a2e", kf: "#c85a2e" },
    roesli: { n: "Tante Rösli", h: 1, hf: "#e2c27a", kf: "#cf6d8e", lippen: 1 },
    vreni: { n: "Tante Vreni", h: 2, hf: "#5b3a2a", kf: "#3f8f8a", lippen: 1 },
    mia: { n: "Mia", h: 0, hf: "#d8a552", kf: "#f2b8c6", kind: 1 },
    luca: { n: "Luca", h: 2, hf: "#3b2a20", kf: "#f4efe2", kind: 1 },
    emil: { n: "Emil", h: 0, hf: "#c9622e", kf: "#dfe9ee", kind: 1 },
    zoe: { n: "Zoé", h: 4, hf: "#271a17", kf: "#f3cf58", kind: 1 },
    amir: { n: "Amir", h: 3, hf: "#221a18", kf: "#e8efe4", kind: 1 },
    nino: { n: "Baby Nino", h: 1, hf: "#c08a4c", kf: "#3f5f86", baby: 1 },
    lina: { n: "Baby Lina", h: 4, hf: "#2a1c18", kf: "#b85c4a", baby: 1 },
    baeri: { n: "Bäri", hund: "baeri" },
    waldi: { n: "Waldi", hund: "waldi" },
    flurin: { n: "Zwilling Flurin", h: 1, hf: "#e0a43e", kf: "#f7f2e6", kind: 1 },
    fadri: { n: "Zwilling Fadri", h: 1, hf: "#e0a43e", kf: "#f7f2e6", kind: 1 },
    paul: { n: "Onkel Paul", h: 0, hf: "#7a5a3c", kf: "#6d7f52" },
    sepp: { n: "Vetter Sepp", h: 1, hf: "#5a3c28", kf: "#86503c" },
    edith: { n: "Tante Edith", h: 3, hf: "#4a4048", kf: "#a34a58", lippen: 1 },
    priya: { n: "Nachbarin Priya", h: 3, hf: "#1f1717", kf: "#d2563c", lippen: 1 },
    marco: { n: "Götti Marco", h: 1, hf: "#4a352a", kf: "#7a3f52" },
    kim: { n: "Kollegin Kim", h: 1, hf: "#1d1a20", kf: "#e27d5c", lippen: 1 },
    jonas: { n: "Kollege Jonas", h: 5, hf: "#1d1514", kf: "#3f7a78" },
    samuel: { n: "Götti Samuel", h: 4, hf: "#1f1715", kf: "#b8895a" },
    ines: { n: "Gotte Ines", h: 2, hf: "#c2a2c8", kf: "#7d6a98", lippen: 1 },
    ueli: { n: "Tubist Ueli", h: 0, hf: "#8a5a34", kf: "#2f4468" },
    reto: { n: "Posaunist Reto", h: 1, hf: "#3a2a22", kf: "#2f4468" },
    heidi: { n: "Klarinettistin Heidi", h: 1, hf: "#d9b055", kf: "#2f4468", lippen: 1 },
    nora: { n: "Trommlerin Nora", h: 4, hf: "#241a18", kf: "#2f4468", lippen: 1 },
    gian: { n: "Trompeter Gian", h: 2, hf: "#2a201c", kf: "#2f4468" },
  };
  // Wer heiratet, entscheidet die Saat.
  const BRAUT = [[1, "#9a5a2c"], [4, "#241917"], [0, "#d8a552"], [3, "#2a1c1a"]].map(([h, hf], i) => ({ bild: `braut${i}`, braut: 1, n: "Die Braut", h, hf, kf: "#fbf7ee", lippen: 1 }));
  const MANN = [[1, "#4a3022"], [2, "#241b19"], [4, "#1f1614"], [0, "#b8632f"]].map(([h, hf], i) => ({ bild: `mann${i}`, n: "Der Bräutigam", h, hf, kf: "#2c3242" }));
  const PAAR = [[BRAUT[0], MANN[2]], [BRAUT[1], MANN[0]], [BRAUT[2], BRAUT[3]], [BRAUT[3], MANN[1]], [MANN[2], MANN[3]], [BRAUT[2], MANN[1]]].map(([a, b]) => [a, a.braut === b.braut ? { ...b, n: a.braut ? "Die andere Braut" : "Der andere Bräutigam" } : b]);
  const aussehen = (W, wer) => (wer === "eins" ? PAAR[W.paar][0] : wer === "zwei" ? PAAR[W.paar][1] : AUSSEHEN[wer]);
  const bildVon = (W, wer) => aussehen(W, wer).bild || wer;

  // Welche Haltungen im Streifen liegen, von links nach rechts
  const HALTUNGEN = {
    paar: "schaut lacht genug beleidigt umher verliebt hinauf erschrickt",
    gast: "schaut lacht genug beleidigt umher schwatzt gaehnt hinauf erschrickt",
    musik: "schaut lacht genug beleidigt umher spielt spielt2 hinauf erschrickt",
    alt: "schaut lacht genug beleidigt umher schlaeft hinauf erschrickt",
    hut: "schaut lacht genug hut hut2 umher hinauf erschrickt",
    blinz: "schaut lacht genug beleidigt umher schwatzt blinzelt hinauf erschrickt",
    handy: "schaut lacht genug beleidigt umher handy handy2 hinauf erschrickt",
    nies: "schaut lacht genug beleidigt umher gaehnt haa geniest hinauf erschrickt",
    zwilling: "schaut lacht genug beleidigt umher zankt zankt2 hinauf erschrickt",
    kind: "schaut lacht genug beleidigt umher grimasse nase hinauf erschrickt",
    baby: "schaut lacht genug umher quengelt quengelt2 hinauf erschrickt",
    hund: "schaut lacht genug umher wurst wurst2 hinauf erschrickt",
  };
  // Je Streifen: Bildpunkte von oben bis zur Kopfmitte, Höhe, dann je Haltung
  // Breite und Kopfmitte. Dazwischen liegen 8 Punkte. E: Punkte je Kopfhöhe.
  const E = 201.38, KLEIN = 0.6, LUECKE = 8;
  const BOGEN = {
    lea: [135, 824, 282, 141, 282, 141, 280, 129, 264, 142, 257, 126, 359, 121, 262, 120, 255, 128, 281, 156],
    beni: [159, 848, 295, 148, 296, 148, 295, 136, 264, 144, 258, 124, 343, 115, 289, 138, 259, 129, 309, 172],
    ruth: [140, 829, 283, 142, 283, 141, 282, 129, 269, 148, 257, 123, 362, 120, 265, 119, 258, 129, 383, 204],
    kurt: [120, 809, 297, 149, 297, 149, 297, 137, 271, 148, 263, 126, 338, 118, 270, 117, 264, 132, 309, 172],
    anita: [173, 862, 284, 142, 284, 142, 284, 130, 268, 147, 253, 122, 344, 120, 260, 119, 251, 125, 284, 160],
    mehmet: [134, 823, 295, 148, 296, 148, 295, 136, 268, 146, 263, 126, 345, 117, 266, 116, 264, 132, 298, 164],
    werner: [120, 811, 333, 167, 333, 166, 327, 152, 285, 155, 294, 142, 306, 153, 322, 168, 296, 148, 346, 187],
    jasmin: [134, 823, 283, 142, 283, 141, 283, 130, 265, 144, 252, 123, 260, 130, 266, 136, 249, 124, 284, 159],
    hans: [114, 814, 297, 149, 298, 149, 297, 137, 266, 145, 262, 126, 263, 101, 262, 131, 311, 171],
    trudi: [160, 861, 296, 148, 295, 147, 292, 134, 284, 168, 267, 130, 307, 103, 267, 137, 422, 230],
    amara: [177, 877, 280, 141, 280, 140, 280, 128, 270, 152, 251, 121, 297, 113, 249, 125, 280, 161],
    roesli: [276, 938, 289, 119, 289, 119, 295, 115, 412, 207, 411, 206, 242, 118, 239, 120, 274, 154],
    vreni: [276, 939, 293, 123, 293, 123, 295, 115, 413, 207, 413, 207, 289, 118, 290, 122, 372, 204],
    mia: [138, 784, 300, 150, 300, 150, 299, 133, 299, 177, 300, 154, 344, 133, 301, 156, 300, 156, 346, 187],
    luca: [158, 804, 241, 121, 242, 121, 243, 104, 227, 136, 236, 106, 341, 135, 229, 109, 237, 119, 293, 156],
    emil: [125, 770, 242, 121, 243, 121, 238, 104, 230, 139, 225, 108, 330, 133, 235, 115, 242, 121, 259, 148],
    zoe: [153, 799, 287, 144, 286, 142, 287, 109, 284, 187, 283, 138, 354, 135, 286, 149, 283, 148, 367, 204],
    amir: [134, 782, 244, 122, 245, 122, 239, 105, 227, 133, 213, 101, 363, 144, 253, 121, 241, 120, 271, 151],
    nino: [163, 769, 299, 150, 299, 150, 310, 148, 304, 149, 303, 149, 306, 158, 299, 150, 316, 169],
    lina: [163, 769, 298, 149, 298, 149, 310, 148, 303, 148, 304, 149, 307, 159, 299, 150, 316, 168],
    baeri: [104, 692, 305, 136, 303, 135, 291, 110, 305, 123, 297, 111, 294, 112, 311, 133, 347, 186],
    waldi: [104, 691, 297, 140, 297, 140, 279, 111, 320, 144, 316, 138, 310, 137, 320, 149, 351, 197],
    flurin: [156, 802, 250, 125, 257, 129, 243, 103, 236, 141, 237, 107, 323, 137, 302, 126, 247, 124, 264, 152],
    fadri: [159, 805, 243, 122, 243, 121, 248, 108, 233, 137, 242, 109, 326, 132, 306, 129, 241, 120, 355, 196],
    paul: [143, 833, 297, 149, 321, 160, 296, 148, 256, 141, 262, 125, 292, 137, 330, 149, 292, 133, 294, 147, 309, 166],
    sepp: [134, 823, 296, 148, 296, 148, 296, 136, 262, 143, 262, 126, 355, 209, 296, 148, 263, 131, 301, 167],
    edith: [139, 829, 296, 148, 296, 148, 295, 136, 265, 145, 259, 125, 355, 121, 296, 148, 298, 149, 291, 160],
    priya: [135, 807, 281, 141, 281, 140, 280, 131, 280, 148, 270, 135, 373, 131, 283, 131, 280, 140, 320, 154],
    marco: [113, 803, 339, 170, 339, 169, 339, 158, 299, 161, 301, 145, 314, 148, 306, 135, 301, 150, 336, 184],
    kim: [134, 823, 281, 141, 281, 140, 280, 128, 266, 146, 252, 123, 352, 120, 262, 119, 248, 124, 288, 158],
    jonas: [163, 854, 295, 148, 296, 148, 296, 137, 287, 163, 265, 127, 358, 118, 274, 117, 265, 132, 312, 177],
    samuel: [133, 823, 297, 149, 296, 148, 297, 137, 265, 145, 261, 125, 346, 117, 261, 115, 262, 131, 406, 222],
    ines: [133, 823, 283, 142, 283, 142, 283, 130, 282, 153, 265, 128, 361, 120, 268, 119, 266, 133, 281, 156],
    ueli: [141, 832, 335, 168, 335, 168, 336, 157, 306, 165, 304, 146, 396, 146, 395, 146, 304, 152, 359, 195],
    reto: [141, 831, 292, 146, 293, 146, 294, 135, 260, 141, 261, 126, 259, 120, 259, 120, 261, 130, 298, 167],
    heidi: [141, 831, 296, 148, 297, 149, 297, 137, 272, 148, 264, 127, 260, 127, 260, 127, 264, 132, 294, 163],
    nora: [140, 830, 295, 148, 296, 148, 296, 137, 272, 148, 265, 127, 291, 138, 291, 138, 265, 132, 284, 158],
    gian: [141, 831, 296, 148, 296, 148, 297, 137, 273, 149, 265, 127, 278, 133, 278, 133, 264, 132, 305, 170],
    braut0: [152, 847, 387, 193, 387, 193, 388, 193, 388, 194, 388, 194, 389, 194, 388, 194, 388, 194],
    braut1: [151, 848, 394, 197, 394, 197, 393, 196, 394, 197, 392, 196, 393, 196, 392, 195, 393, 196],
    braut2: [150, 847, 392, 196, 391, 196, 392, 196, 392, 196, 391, 196, 391, 196, 391, 196, 431, 225],
    braut3: [151, 844, 397, 199, 396, 198, 396, 198, 395, 197, 396, 198, 396, 198, 396, 198, 409, 198],
    mann0: [134, 824, 291, 146, 291, 145, 289, 135, 261, 143, 261, 125, 261, 116, 262, 131, 362, 197],
    mann1: [157, 849, 293, 147, 262, 131, 284, 132, 260, 143, 261, 126, 260, 115, 260, 130, 311, 172],
    mann2: [134, 825, 263, 132, 264, 132, 263, 119, 267, 146, 262, 126, 263, 116, 262, 131, 308, 169],
    mann3: [159, 850, 263, 132, 263, 132, 272, 120, 287, 163, 264, 126, 268, 116, 264, 132, 311, 179],
  };
  const TYP = Object.fromEntries(kern.LEUTE.map((l) => [l.wer, l.typ])), STREIFEN = {};
  for (const [name, [oben, hoch, ...l]] of Object.entries(BOGEN)) { const T = STREIFEN[name] = { e: TYP[name] === "hut" ? 193.21 : E, oben, hoch, breit: 4, f: {} }; HALTUNGEN[TYP[name] || "paar"].split(" ").forEach((h, i) => { T.f[h] = [T.breit, l[i * 2], l[i * 2 + 1]]; T.breit += l[i * 2] + LUECKE; }); T.breit -= 4; }
  // Der Bogen mit allem, was dazwischenkommt: je Ding x, y, Breite, Höhe, Anker, Punkte je Kopfhöhe
  const DING = { d0: [566, 2303, 216, 177, 107.7, 128.1, 150], d1: [1428, 2303, 217, 125, 108.3, 76.2, 150], d2: [433, 2659, 216, 70, 107.2, 21.6, 150], d3: [2, 2659, 216, 110, 107.7, 21.9, 150], d4: [1206, 2303, 216, 157, 107.7, 21.9, 150], k0: [392, 2, 384, 728, 130.2, 209.6, 140], k1: [2, 2, 384, 733, 129.9, 215.1, 140], k2: [1172, 2, 390, 721, 137.3, 203.4, 140], k3: [782, 2, 384, 725, 129.9, 207.3, 140], kw0: [2, 741, 488, 709, 246.1, 190.9, 140], kw1: [496, 741, 519, 699, 277.6, 180.8, 140], m0: [788, 2303, 203, 169, 94.9, 126.1, 150], m1: [1651, 2303, 203, 117, 94.4, 74.6, 150], m2: [655, 2659, 203, 63, 94.4, 20.6, 150], m3: [224, 2659, 203, 108, 94.9, 20.8, 150], m4: [997, 2303, 203, 157, 94.9, 21.4, 150], s0: [456, 1456, 449, 425, 192.5, -6.8, 150], s1: [1021, 741, 449, 426, 192.5, -5.5, 150], s2: [2, 1456, 448, 426, 191.2, -5.5, 150], sk0: [911, 1456, 462, 425, 191.9, -6.8, 150], sk1: [1379, 1456, 465, 425, 192.5, -6.8, 150], sw: [2, 1888, 488, 409, 228.5, -22.6, 150], u0: [1060, 1888, 276, 350, 138, 63, 150], u1: [496, 1888, 276, 351, 138, 63, 150], u2: [1342, 1888, 276, 350, 138, 63, 150], u3: [2, 2303, 276, 350, 138, 63, 150], u4: [778, 1888, 276, 351, 138, 63, 150], u5: [284, 2303, 276, 349, 138, 63, 150] };
  const DINGE = { breit: 1900, hoch: 2773, e: 150 };

  /*
   * FIGUR: die Streifen derer, die im Bild stehen, in der Grösse, in der sie
   * gebraucht werden, und im Licht des Ortes. Ausgepackt wird neben dem Spiel
   * her; wer schon da war, bleibt so lange in der alten Grösse stehen.
   */
  const FIGUR = new Map(), weglegen = (F) => { if (F.c?.close) F.c.close(); else if (F.c) F.c.width = 0; F.c = null; };
  function figur(name, punkte, ort, genau) {
    const dinge = name === "dinge", T = dinge ? DINGE : STREIFEN[name], q = dinge ? 1 : Math.min(1, punkte / T.e), ton = dinge ? "" : ORT[ort].ton || ""; let F = FIGUR.get(name); if (!F) FIGUR.set(name, F = { c: null, q: 0, ton: "", auf: "" });
    const k = `${q.toFixed(3)}${ton}`; if (F.auf === k || (!genau && !F.auf && F.c && F.ton === ton && F.q >= q * 0.93 && F.q <= q * 1.7)) return F; F.auf = k;
    const male = async (datei, q1) => {
      const w = Math.round(T.breit * q1), h = Math.round(T.hoch * q1), b = await auspacken(datei, w, h); if (F.auf !== k || FIGUR.get(name) !== F) { b.close?.(); return; }
      let c = b; if (ton || b.width !== w) { c = leinwand(w, h); const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(b, 0, 0, w, h); if (ton) { x.globalCompositeOperation = "multiply"; x.fillStyle = ton; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "destination-in"; x.drawImage(b, 0, 0, w, h); } b.close?.(); }
      weglegen(F); F.c = c; F.q = q1; F.ton = ton;
    };
    F.da = (async () => { try { if (dinge) await male("dinge", q); else if (q > KLEIN * 1.16) { if (!F.c && !DATEI.has(`${name}-g`)) await male(name, KLEIN); await male(`${name}-g`, q); } else await male(name, Math.min(q, KLEIN)); } catch { F.fehlt = true; /* dann bleibt, was da ist */ } if (F.auf === k) F.auf = ""; })();
    return F;
  }
  // Die jetzige Gruppe auspacken, die anderen weglegen
  function aufstellen(S) {
    const ort = kern.ortVon(S.nr), punkte = view.s * view.dpr, da = new Set(S.leute.map((q) => bildVon(S.W, q.wer))); if (allesDa) da.add("dinge");
    for (const [n, F] of FIGUR) if (!da.has(n)) { weglegen(F); FIGUR.delete(n); } for (const n of da) figur(n, punkte, ort);
  }
  // Ist alles, was ins Bild gehört, ausgepackt? (Prüfskripte und Vorführbild)
  const bildDa = () => { const S = lauf(); return Boolean(S && stand === S && ORTE.get(ortDatei(kern.ortVon(S.nr))) && S.leute.every((q) => { const F = FIGUR.get(bildVon(S.W, q.wer)); return F?.c && !F.auf; })); };

  // Was auf der Tafel und unter dem Foto steht, wenn er nicht geschaut hat
  const TAT = {
    umher: "schaute weg", schwatzt: "schwatzte", verliebt: "hatte nur Augen für jemand anderen", gaehnt: "gähnte", spielt: "spielte noch", schlaeft: "war eingenickt", hut: "hatte den Hut auf", handy: "schaute aufs Handy", zankt: "zankte",
    grimasse: "schnitt eine Grimasse", nase: "bohrte in der Nase", quengelt: "brüllte", wurst: "schaute zur Wurst", hinterher: "schaute dem Vogel nach", hinauf: "schaute der Rakete nach", haeppchen: "schaute den Häppchen nach", erschrickt: "war erschrocken", geniest: "hatte geniest", beleidigt: "war beleidigt",
  };
  // Was jemand gerade macht, in einem Wort: so heisst das Bild im Streifen.
  const WECHSEL = { handy: ["handy2", 1.5, 0.5], zankt: ["zankt2", 0.34, 0.5], quengelt: ["quengelt2", 0.3, 0.5], wurst: ["wurst2", 0.36, 0.5], spielt: ["spielt2", 0.9, 0.5], hut: ["hut2", 3.4, 0.24] };
  const ERSATZ = { hinterher: "hinauf", haeppchen: "umher", geniest: "geniest", erschrickt: "erschrickt" };
  function haltung(S, q, i, u) {
    if (S.aus && S.grund === "regen") return "hinauf"; const m = kern.miene(S, q); if (m) return m === 1 ? "schaut" : m === 2 ? "lacht" : m === 3 ? "genug" : m === 4 ? "haa" : "blinzelt";
    const W = WECHSEL[q.tut]; if (W && (u / W[1] + i * 0.37) % 1 > 1 - W[2]) return W[0]; if (q.typ === "hund" && q.tut === "haeppchen") return "wurst"; return ERSATZ[q.tut] || q.tut;
  }
  // Wohin er dabei schaut. Wem etwas nachschaut, der dreht sich mit.
  function richtung(S, q, A) { const s = S.st; if (!q.schaut && s && !s.weg && (q.tut === "hinterher" || q.tut === "haeppchen")) { const d = s.x - q.x; return Math.abs(d) < 0.25 && A.seite ? A.seite : d < 0 ? -1 : 1; } return q.seite; }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  /*
   * HALT: wie jeder gerade dasteht – Haltung, seit wann, welche davor; huepf:
   * eben angetippt. Bewegt wird jede Figur in zwei Teilen aus demselben Bild:
   * Der Körper lehnt und federt um die Füsse, der Kopf darüber um den Hals.
   * Genau am Hals bewegt sich nichts, darum sieht man keine Naht.
   *   rn, rh   Körper: Neigung, Streckung     kn, kh   Kopf: dasselbe
   *   dx       seitlich (zittern)
   */
  const HALT = []; let stand = null, abzug = null;
  function haltungen(S, dt) {
    for (let i = 0; i < S.leute.length; i += 1) {
      const q = S.leute[i], was = haltung(S, q, i, state.zeit); let A = HALT[i];
      if (!A || A.q !== q) { HALT[i] = { q, was, war: "", seit: -9, seite: richtung(S, q, {}), huepf: 0, rn: 0, rh: 0, kn: 0, kh: 0, dx: 0, zu: 0 }; A = HALT[i]; }
      const d = richtung(S, q, A); if (was !== A.was || d !== A.seite) { A.war = A.was; A.warSeite = A.seite; A.stoss = WECHSEL[A.war]?.[0] === was || WECHSEL[was]?.[0] === A.war ? 0.35 : 1; A.was = was; A.seite = d; A.seit = state.zeit; }
      const Z = regung(S, q, i, A, state.zeit), k = dt ? 1 - Math.exp(-dt * 16) : 1; A.rn += (Z.rn - A.rn) * k; A.kn += (Z.kn - A.kn) * k; A.rh = Z.rh; A.kh = Z.kh; A.dx = Z.dx;
      if (A.huepf > 0) A.huepf = Math.max(0, A.huepf - dt * 5);
      // Gleich kneift er die Augen zu: Die Lider senken sich schon.
      const b = q.typ === "blinz" && q.schaut && A.was !== "blinzelt" ? kern.blinzT(q, S.tick - q.seit) : 0, zu = b > kern.BLINZ - kern.ZU - 14 ? 0.5 : 0; A.zu += (zu - A.zu) * (dt ? 1 - Math.exp(-dt * 34) : 1);
    }
  }
  const REGUNG = { rn: 0, rh: 0, kn: 0, kh: 0, dx: 0 };
  function regung(S, q, i, A, u) {
    const Z = Object.assign(REGUNG, { rn: 0, rh: Math.sin(u * 1.9 + i * 1.7) * 0.005, kn: Math.sin(u * 0.8 + i * 2.3) * 0.014, kh: 0, dx: 0 }), w = u * 1.7 + i * 2.1, t = u - A.seit, was = A.was, auf = (f) => Math.abs(Math.sin(f));
    if (was === "lacht") { const k = auf(w * 3.3); Z.rh += k * 0.012; Z.kh = k * 0.022; Z.kn += Math.sin(w * 1.5) * 0.045; if (q.typ === "hund") Z.rn = Math.sin(u * 17) * 0.012; }
    else if (was === "schaut") { Z.kh = 0.006; if (q.typ === "hund") Z.rn = Math.sin(u * 17) * 0.016; }
    else if (was === "genug") { Z.kn += 0.03; Z.rh -= 0.008; Z.rn = Math.sin(w * 1.3) * 0.008; }
    else if (was === "haa") { const k = clamp((S.tick - q.seit - kern.muedeAb(q)) / 60, 0, 1); Z.rn = -0.05 * k; Z.kn = -0.1 * k; Z.kh = 0.05 * k; Z.rh = 0.012 * k; Z.dx = Math.sin(u * 43) * 0.012 * k; }
    else if (was === "geniest") { const k = Math.exp(-t * 7); Z.kn = 0.05 + 0.2 * k; Z.rn = 0.07 * k; Z.kh = -0.07 * k; Z.rh = -0.03 * k; }
    else if (was === "umher") { Z.kn += Math.sin(w * 0.5) * 0.05; Z.kh = Math.sin(w * 0.9) * 0.008; }
    else if (was === "schwatzt") { const k = Math.max(0, Math.sin(w * 6)) * (0.6 + 0.4 * Math.sin(w * 1.1)); Z.kh = k * 0.022; Z.kn += Math.sin(w * 2.3) * 0.05; Z.rn = Math.sin(w * 1.1) * 0.01; }
    else if (was === "verliebt") { Z.kn += 0.03 + Math.sin(w * 0.7) * 0.03; Z.rn = Math.sin(w * 0.5) * 0.008; }
    else if (was === "gaehnt") { const k = 0.5 + 0.5 * Math.sin(w * 1.4); Z.kh = k * 0.035; Z.kn -= k * 0.05; Z.rh += k * 0.008; }
    else if (was === "schlaeft") { const k = Math.sin(w * 0.9); Z.kn = 0.03 + k * 0.05; Z.kh = -0.012 + k * 0.014; Z.rh += k * 0.005; }
    else if (was === "handy" || was === "handy2") { Z.kh = Math.sin(w * 2.2) * 0.006; Z.kn += Math.sin(w * 0.7) * 0.02; }
    else if (was === "hut" || was === "hut2") { Z.kn += Math.sin(w * 1.1) * 0.03; Z.rn = Math.sin(w * 0.6) * 0.01; }
    else if (was === "zankt" || was === "zankt2") { Z.kn = 0.04 + Math.sin(w * 7) * 0.07; Z.kh = auf(w * 7) * 0.02; Z.rn = 0.02 + Math.sin(w * 3.5) * 0.012; }
    else if (was === "grimasse") { Z.kn = Math.sin(w * 5) * 0.08; Z.kh = auf(w * 5) * 0.014; }
    else if (was === "nase") { Z.kn += Math.sin(w * 1.2) * 0.02; Z.kh = Math.sin(w * 3.7) * 0.006; }
    else if (was === "quengelt" || was === "quengelt2") { Z.kn = Math.sin(w * 5) * 0.07; Z.kh = auf(w * 4.5) * 0.03; Z.dx = Math.sin(u * 37) * 0.007; }
    else if (was === "wurst" || was === "wurst2") { Z.kh = auf(w * 4) * 0.03; Z.rn = 0.015 + Math.sin(u * 15) * 0.01; Z.kn = 0.02; }
    else if (was === "spielt" || was === "spielt2") { Z.rh += auf(u * 3.5 + i) * 0.014; Z.rn = Math.sin(u * 3.5 + i) * 0.022; Z.kn = Math.sin(u * 3.5 + i) * 0.03; }
    else if (was === "erschrickt") { const k = Math.exp(-t * 4); Z.dx = Math.sin(u * 47) * 0.02 * k; Z.rn = -0.03 - 0.03 * k; Z.kh = 0.012; }
    else if (was === "beleidigt") { Z.kn = -0.03 + Math.sin(w * 0.9) * 0.01; Z.rh += 0.004; }
    else if (was === "hinauf") { Z.kn += -0.02 + Math.sin(w * 0.8) * 0.02; Z.kh = 0.01; }
    return Z;
  }
  // Wie ein Mensch liegt: n die Höhe des Halses über den Füssen, H die Kopfmitte darüber
  const HALS = { baby: 0.5, hund: 0.62 };
  function legeFigur(F, T, was, H, hals, A, s, licht) {
    const f = T.f[was] || T.f.umher, e = F.q, m = s / T.e, x = -f[2] * m, b = f[1] * m, oben = T.oben * m, fuss = T.hoch * m - oben; g.globalAlpha = licht;
    // Geschnitten wird genau zwischen zwei Bildzeilen: Sonst läge durch den Schleier eine Linie.
    const M = g.getTransform(), k = M.d * (1 + A.rh), n = (M.f - Math.round(M.f - (H - hals) * s * k)) / k, sy = Math.max(1, (T.oben + (H - n / s) * T.e) * e), hy = T.hoch * e - sy, ny = sy / e * m;
    // Körper: um die Füsse
    g.transform(1, 0, -A.rn, 1 + A.rh, 0, 0); g.drawImage(F.c, f[0] * e, sy, f[1] * e, hy, x, -n, b, fuss - H * s + n);
    // Kopf: um den Hals
    g.translate(0, -n); g.transform(1, 0, -A.kn, 1 + A.kh, 0, 0); g.drawImage(F.c, f[0] * e, 0, f[1] * e, sy, x, -ny, b, ny); g.globalAlpha = 1;
  }
  const WEICH_S = 0.11;
  function malePerson(S, i) {
    const q = S.leute[i], A = HALT[i], name = bildVon(S.W, q.wer), s = view.s, H = 3.35 - (q.y + q.r * K.REIHE), F = FIGUR.get(name), T = STREIFEN[name]; if (!F?.c) { A.fehlt = true; if (F?.fehlt || !DATEI.has(name)) puppe(S, q, A, aussehen(S.W, q.wer), H); return; }
    // Wer eben erst ausgepackt ist, kommt einen Augenblick später ins Bild.
    if (A.fehlt) { A.fehlt = false; A.ab = state.zeit; } const t = Math.min((S.tick - S.seit) / HZ, A.ab === undefined ? 99 : state.zeit - A.ab), da = 1 - Math.pow(1 - clamp(t / 0.38, 0, 1), 3), von = q.x < -0.01 ? -1 : q.x > 0.01 ? 1 : 0;
    const u = state.zeit - A.seit, hu = A.huepf > 0 ? Math.sin(A.huepf * Math.PI) : 0, st = (A.stoss || 0) * Math.exp(-u * 11) * Math.sin(u * 26) * 0.05, gang = (1 - da) * 0.9, x = view.ox + (q.x + A.dx + (1 - da) * von * 2.4) * s, y = view.oy + (q.y + H - Math.abs(Math.sin(t * 15 + i)) * 0.09 * (1 - da)) * s;
    const eins = (was, d, licht) => { g.save(); g.translate(x, y); g.transform(1, 0, gang * von * 0.12, 1, 0, 0); g.scale(d * (1 + hu * 0.05 - st * 0.6), 1 - hu * 0.06 + st); legeFigur(F, T, was, H, HALS[q.typ] || 0.6, A, s, licht); g.restore(); };
    eins(A.was, A.seite, 1); if (A.war && u < WEICH_S) eins(A.war, A.warSeite, 1 - u / WEICH_S); if (A.zu > 0.02) eins("blinzelt", A.seite, A.zu);
  }
  // Ihr Bild ist (noch) nicht da: eine einfache Figur, an der man trotzdem sieht, ob sie schaut
  function puppe(S, q, A, L, H) {
    const s = view.s, m = kern.miene(S, q), da = m === 1 || m === 2, d = da ? 0 : A.seite * 0.16, x = view.ox + q.x * s, y = view.oy + q.y * s; g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = L.kf || "#8a6a4a"; g.beginPath(); g.roundRect(-0.52, 0.42, 1.04, H - 0.42, 0.4); g.fill(); g.fillStyle = L.hf || "#6a4a34"; oval(g, 0, -0.06, 0.47, 0.5); g.fill(); g.fillStyle = L.hund ? "#c99a62" : HAUT[L.h]; oval(g, d * 0.7, 0.05, 0.4, 0.43); g.fill();
    for (const k of [-1, 1]) { g.fillStyle = "#fff"; oval(g, d + k * 0.15, 0, 0.09, m === 5 ? 0.015 : 0.1); g.fill(); g.fillStyle = "#231a1e"; oval(g, d * 1.35 + k * 0.15, 0, 0.05, m === 5 ? 0.01 : 0.06); g.fill(); } g.strokeStyle = "#7a3b34"; g.lineWidth = 0.05; g.lineCap = "round"; g.beginPath(); if (m === 2) g.arc(d, 0.18, 0.15, 0.1, Math.PI - 0.1); else { g.moveTo(d - 0.1, 0.26); g.lineTo(d + 0.1, 0.26); } g.stroke(); g.restore();
  }

  // Was durchs Bild will. x, y in Bildpunkten: wohin der Anker kommt; u: Punkte je Kopfhöhe
  const GETOENT = new Map();
  function getoent(c, n, D, ton) {
    const k = n + ton; let b = GETOENT.get(k); if (b) return b; b = leinwand(D[2], D[3]); const x = b.getContext("2d"); x.drawImage(c, D[0], D[1], D[2], D[3], 0, 0, D[2], D[3]); x.globalCompositeOperation = "multiply"; x.fillStyle = ton; x.fillRect(0, 0, D[2], D[3]); x.globalCompositeOperation = "destination-in"; x.drawImage(c, D[0], D[1], D[2], D[3], 0, 0, D[2], D[3]); GETOENT.set(k, b); return b;
  }
  function ding(n, x, y, u, d = 1, w = 0, sx = 1, sy = 1) {
    const F = FIGUR.get("dinge"), D = DING[n], k = u / D[6], ton = ORT[kern.ortVon(lauf().nr)].ton; g.save(); g.translate(x, y); if (d < 0) g.scale(-1, 1); if (w) g.rotate(w); g.scale(sx, sy);
    if (F?.c) { if (ton) g.drawImage(getoent(F.c, n, D, ton), -D[4] * k, -D[5] * k, D[2] * k, D[3] * k); else g.drawImage(F.c, D[0], D[1], D[2], D[3], -D[4] * k, -D[5] * k, D[2] * k, D[3] * k); } else { g.fillStyle = "rgba(60,50,55,.8)"; g.beginPath(); g.roundRect(-D[4] * k, -D[5] * k, D[2] * k, D[3] * k, u * 0.3); g.fill(); } g.restore();
  }
  function maleVogel(S, f) {
    const s = S.st, t = S.tick + f - s.seit, u = view.s, x = lerp(s.px, s.x, f), an = clamp(t / 84, 0, 1), y0 = -(S.reihen - 1) * K.REIHE - 1.02, weg = s.weg ? (S.tick + f - s.weg) / 50 : 0, y = y0 - Math.pow(1 - an, 1.6) * 3 - weg * weg * 5 + Math.sin(t * 0.13) * 0.09, X = x + (1 - an) * -s.d * 0.5 + weg * s.d * 1.6, schlag = Math.sin(t * (s.weg ? 0.9 : 0.42)), ort = kern.ortVon(S.nr);
    ding(`${ort === "see" || ort === "kirche" || ort === "dorf" ? "m" : "d"}${Math.round((1 - schlag) * 2)}`, view.ox + X * u, view.oy + (y - schlag * 0.05) * u, u, s.d, -0.12 - weg * 0.5);
  }
  function maleSchaf(S, f) {
    const s = S.st, u = view.s, x = lerp(s.px, s.x, f), t = (S.tick + f) / HZ, steht = s.halt > 0 && !s.weg && s.halt < 270, k = steht ? 0 : t * (s.weg ? 22 : 9), n = s.weg ? "sw" : steht ? (Math.sin(t * 11) > 0 ? "sk0" : "sk1") : ["s0", "s1", "s2", "s1"][Math.floor(k / Math.PI * 2) % 4];
    ding(n, view.ox + x * u, view.oy + (0.95 - Math.abs(Math.sin(k)) * (s.weg ? 0.22 : 0.07)) * u, u, s.d, s.weg ? Math.sin(k) * 0.06 : 0, 1, steht ? 1 + Math.sin(t * 11) * 0.006 : 1);
  }
  function maleKellner(S, f) {
    const s = S.st, x = lerp(s.px, s.x, f), t = (S.tick + f) / HZ, k = t * (s.weg ? 20 : 8), n = s.weg ? `kw${Math.floor(k / Math.PI) % 2}` : ["k0", "k1", "k3", "k2"][Math.floor(k / Math.PI * 2) % 4];
    ding(n, view.ox + x * view.s, view.oy + (-0.62 - Math.abs(Math.sin(k)) * 0.06) * view.s, view.s, s.d, s.weg ? 0.07 : 0);
  }
  function maleRakete(S, f) { const s = S.st, t = S.tick + f - s.seit; if (t > 78) return; const k = t / 78, y = 1.4 - Math.pow(k, 0.8) * (S.reihen * K.REIHE + 2.6), [X, Y] = zuBild(s.x, y), u = view.s; const v = g.createLinearGradient(0, Y, 0, Y + u * 1.9); v.addColorStop(0, "rgba(255,226,150,.9)"); v.addColorStop(1, "rgba(255,150,80,0)"); g.strokeStyle = v; g.lineWidth = u * 0.09; g.lineCap = "round"; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + Math.sin(t * 0.3) * u * 0.1, Y + u, X + Math.sin(t * 0.2) * u * 0.16, Y + u * 1.9); g.stroke(); kugeln(g, [[X, Y, u * 0.3]], "rgba(255,214,120,.3)"); kugeln(g, [[X, Y, u * 0.1]], "#fff6d8"); }
  // Der Himmel: je weniger Zeit, desto weiter reicht die Wolke
  function maleHimmel(S) {
    const k = state.wolke, b = front.b, x = lerp(view.x1 * 1.0, -b * 0.16, k); g.drawImage(front, x, 0, b, front.h * (0.86 + 0.22 * k));
  }
  function maleRegen(S) {
    const r = S.aus && S.grund === "regen" ? 1 : clamp((270 - S.regen) / 270, 0, 1) * 0.5; if (r <= 0) return; const n = Math.round(150 * r * (ruhig() ? 0.5 : 1)), w = view.x1, h = view.y1, u = state.zeit; g.strokeStyle = "rgba(214,228,246,.62)"; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < n; i += 1) { const v = 1.5 + streu(i) * 0.8, t = (u * v + streu(i * 3)) % 1, x = ((streu(i * 7) * 1.2 - t * 0.1) * w), y = t * (h + 40) - 20, l = 9 + streu(i * 5) * 16; g.moveTo(x, y); g.lineTo(x - l * 0.2, y + l); } g.stroke();
    if (r > 0.4) { g.fillStyle = "rgba(220,235,250,.5)"; for (let i = 0; i < n * 0.3; i += 1) { const t = (u * 3 + streu(i * 11)) % 1, x = streu(i * 13 + Math.floor(u * 3 + streu(i * 11))) * w, y = h - streu(i * 17) * h * 0.22; oval(g, x, y, 2 + t * 5, 1 + t * 1.6); g.globalAlpha = 1 - t; g.fill(); } g.globalAlpha = 1; }
  }
  function maleSchirme(S, t) {
    S.leute.forEach((q, i) => { if ((i * 7 + S.nr) % 3 === 1 && S.leute.length > 3) return; const k = clamp((t - 0.12 - (i % 7) * 0.07) / 0.2, 0, 1); if (k <= 0) return; const u = view.s * (q.typ === "hund" || q.typ === "baby" ? 0.8 : 1), [x, y] = zuBild(q.x, q.y - 0.5), auf = 1 - Math.pow(1 - k, 3) * Math.cos(k * 7); ding(`u${(i * 5 + S.nr) % 6}`, x + u * 0.33, y - u * 0.35, u, 1, Math.sin(state.zeit * 2.1 + i) * 0.03 - 0.18, 0.3 + 0.7 * auf, 0.75 + 0.25 * auf); });
  }

  // Solange noch nicht alle Bilder da sind, steht vor dem Start niemand da.
  const leer = () => state.phase === "bereit" && !state.demo;
  // Alles vor der Kamera. Auch das fertige Foto wird damit gemalt, nur grösser.
  function maleSzene(S, f) {
    if (leer()) return; const s = S.st; if (s && s.art === "rakete") maleRakete(S, f);
    for (let r = S.reihen - 1; r >= 0; r -= 1) for (let i = 0; i < S.leute.length; i += 1) if (S.leute[i].r === r) malePerson(S, i);
    if (s && s.art === "vogel") maleVogel(S, f); else if (s && s.art === "kellner") maleKellner(S, f); else if (s && s.art === "schaf") maleSchaf(S, f);
  }
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW || !bereit) return; const S = lauf(); if (!S) return; if (stand !== S || HALT.length !== S.leute.length || (HALT[0] && HALT[0].q !== S.leute[0])) { stand = S; einstellen(S); haltungen(S, 0); state.wolke = wolkeSoll(S); }
    const f = S.aus ? 1 : clamp(state.demo ? state.demo.rest : state.rest, 0, 1), d = view.dpr, wackel = state.ruck > 0 ? state.ruck * state.ruck * 7 : 0;
    if (dunkelSoll() !== dunkelStufe) { dunkelStufe = dunkelSoll(); grundMalen(S); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grund, 0, 0); g.save(); g.setTransform(d, 0, 0, d, Math.sin(state.zeit * 71) * wackel * d, Math.cos(state.zeit * 57) * wackel * d); g.beginPath(); g.rect(0, 0, view.x1, view.y1); g.clip();
    maleHimmel(S); maleSzene(S, f); if (S.aus && S.grund === "regen") maleSchirme(S, state.zeit - state.endet); maleRegen(S); maleTeile(); sucher(S); g.restore();
    g.setTransform(d, 0, 0, d, 0, 0); maleKamera(S); maleAbzuege(); maleZahlen(); maleHinweis(S); maleBlase(S);
    if (abzug) maleSchluss(S); if (state.blitz > 0) { g.fillStyle = `rgba(255,253,244,${Math.min(0.96, state.blitz)})`; g.fillRect(0, 0, view.cssW, view.cssH); }
  }
  // Die Ecken des Suchers
  function sucher(S) {
    const s = view.s, x0 = Math.max(9, view.ox - (S.breit + 1.02) * s), x1 = Math.min(view.x1 - 9, view.ox + (S.breit + 1.02) * s), y0 = Math.max(view.frei + 7, view.oy - ((S.reihen - 1) * K.REIHE + 1.25) * s), y1 = Math.min(view.y1 - 9, view.oy + 2.6 * s), l = Math.min(22, s * 0.4); g.strokeStyle = "rgba(255,255,255,.72)"; g.lineWidth = 2; g.lineCap = "butt"; g.beginPath(); for (const [x, y, a, b] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { g.moveTo(x + a * l, y); g.lineTo(x, y); g.lineTo(x, y + b * l); } g.stroke(); view.bild = [x0, y0, x1, y1];
  }
  const wolkeSoll = (S) => 1 - clamp(S.regen / K.HIMMEL, 0, 1);

  // Die Kamera: Auslöser, Zählwerk und der Hebel, der den Film weiterzieht
  function maleKamera(S) {
    const B = view.knopf, Z = view.zaehler, zu = state.druck > 0, lege = (D, x, y) => g.drawImage(D, x - D.m[0], y - D.m[1], D.m[2], D.m[3]); lege(zu ? KNOPF.knopf2 : KNOPF.knopf, B.x, B.y); if (S.spann > 0 && S.nr > 1 && !zu) { g.fillStyle = "rgba(40,16,16,.36)"; oval(g, B.x, B.y, B.r * 0.84, B.r * 0.84); g.fill(); }
    // Der Hebel zieht den Film weiter: Seine Scheibe sitzt fest, der Arm schwenkt aus.
    const w = S.nr > 1 && S.spann > 0 ? Math.sin(Math.pow(clamp(S.spann / K.SPANNEN, 0, 1), 0.7) * Math.PI) : 0; for (const [dy, schatten] of [[3, true], [0, false]]) { g.save(); g.translate(Z.x - 27, Z.y - 35 + dy); g.rotate(-w * 0.95); if (schatten) { g.fillStyle = "rgba(30,20,20,.25)"; g.beginPath(); g.roundRect(0, -6, 58, 12, 6); g.fill(); } else lege(KNOPF.hebel, 0, 0); g.restore(); }
    g.fillStyle = "#f6ecd2"; g.font = `700 16px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(S.fotos), Z.x, Z.y + 1);
  }
  // Die fertigen Bilder: Jedes fliegt auf den Stapel neben dem Auslöser.
  const ABZUEGE = [];
  function abzugVon(e) {
    if (state.stumm || !view.bild || !canvas.width) return; const [x0, y0, x1, y1] = view.bild, d = view.dpr, w = x1 - x0, h = y1 - y0, b = Math.min(420, w * d), k = b / w, rand = b * 0.05, c = leinwand(b + 2 * rand, h * k + 4 * rand), q = c.getContext("2d"); q.fillStyle = "#fdfaf1"; q.fillRect(0, 0, c.width, c.height); q.drawImage(canvas, x0 * d, y0 * d, w * d, h * d, rand, rand, w * k, h * k); q.fillStyle = e.lacht ? "#c0392b" : "#4a3f58"; q.font = `700 ${Math.round(rand * 2.1)}px ${schriftArt()}`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(`+${e.plus}`, c.width / 2, h * k + 2.5 * rand);
    ABZUEGE.push({ c, t: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, b: w, w: (streu(e.nr * 3.7) - 0.5) * 0.5, dx: (streu(e.nr * 1.9) - 0.5) * 12, dy: (streu(e.nr * 2.9) - 0.5) * 9 }); if (ABZUEGE.length > 5) ABZUEGE.shift();
  }
  function maleAbzuege() {
    const T = view.stapel; for (const a of ABZUEGE) { const k = 1 - Math.pow(1 - clamp(a.t / 0.36, 0, 1), 3), hk = a.c.height / a.c.width, b = Math.min(T.b, T.b / hk * (view.seitlich ? 0.9 : 1.05)), B = lerp(a.b * 0.8, b, k), x = lerp(a.x, T.x + a.dx, k), y = lerp(a.y, T.y + a.dy, k) - Math.sin(k * Math.PI) * 26; g.save(); g.translate(x, y); g.rotate(a.w * k); g.fillStyle = "rgba(20,10,25,.28)"; g.fillRect(-B / 2 + 2, -B * hk / 2 + 3, B, B * hk); g.drawImage(a.c, -B / 2, -B * hk / 2, B, B * hk); g.restore(); }
  }
  // Wer zum ersten Mal spielt, bekommt jeden der beiden Handgriffe einmal gesagt.
  function maleHinweis(S) {
    if (!state.neuling || state.phase !== "spiel" || S.aus || S.nr > 1) return; const i = S.leute.findIndex((q) => !q.schaut); let x, y, t; if (i >= 0) { if (S.getippt > 1) return; [x, y] = zuBild(S.leute[i].x, 0.86); t = "antippen"; } else { x = view.knopf.x; y = view.knopf.y - view.knopf.r * 1.62; t = "abdrücken"; } y += Math.sin(state.zeit * 5) * 3;
    g.font = `800 ${view.seitlich ? 17 : 20}px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "rgba(30,18,34,.75)"; g.strokeText(t, x, y); g.fillStyle = "#fff"; g.fillText(t, x, y);
  }

  // «Ich schaue ja schon!» – vorn unter dem Gesicht, sonst über der ganzen
  // Gruppe: So verdeckt die Blase niemanden.
  const BLASE_S = 1.9;
  function maleBlase(S) {
    const B = state.blase; if (!B) return; const a = state.zeit - B.t0; if (a > BLASE_S || S.aus || S.leute[B.i] !== B.q) { state.blase = null; return; }
    const q = B.q, s = view.s, text = "Ich schaue ja schon!", gr = clamp(s * 0.3, 14, 20), h = gr * 1.9, vorn = q.r === 0, [x, y] = zuBild(q.x, q.y); g.save(); g.font = `800 ${gr}px ${schriftArt()}`; const b = g.measureText(text).width + gr * 1.5;
    const bx = clamp(x, b / 2 + 8, view.x1 - b / 2 - 8), by = vorn ? Math.min(y + 1.28 * s, view.y1 - h / 2 - 4) : Math.max(view.frei + h / 2 + 4, view.oy - ((S.reihen - 1) * K.REIHE + 1.15) * s - h / 2), zu = clamp(a / 0.13, 0, 1), k = 0.6 + 0.4 * zu * (2 - zu), sy = y + (vorn ? 0.62 : -0.74) * s, kante = by + (vorn ? -h / 2 + 2 : h / 2 - 2), fx = clamp(x, bx - b / 2 + gr, bx + b / 2 - gr);
    g.globalAlpha = Math.min(zu, clamp((BLASE_S - a) / 0.2, 0, 1)); g.translate(x, sy); g.scale(k, k); g.translate(-x, -sy); const form = () => { g.beginPath(); g.roundRect(bx - b / 2, by - h / 2, b, h, h * 0.46); g.moveTo(fx - gr * 0.42, kante); g.lineTo(x, sy); g.lineTo(fx + gr * 0.42, kante); g.closePath(); };
    g.lineJoin = "round"; g.lineWidth = 3; g.strokeStyle = "rgba(51,39,58,.5)"; form(); g.stroke(); g.fillStyle = "#fffdf6"; g.fill(); g.fillStyle = "#33273a"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, bx, by + gr * 0.05); g.restore();
  }

  // ---------------------------------------------------------------------------
  // Das misslungene Foto
  // ---------------------------------------------------------------------------
  // Beim Abdrücken wird die Gruppe noch einmal gemalt, doppelt so gross; danach
  // wandert der Ausschnitt zu dem, der nicht geschaut hat. Seinen grossen
  // Streifen holt es erst jetzt – sobald er da ist, wird das Foto noch schärfer.
  function schlussBild(S) {
    HALT.length = 0; haltungen(S, 0); const q = S.leute[S.schuld], A = abzug = { ...fotoMalen(S), x: clamp(q.x, -99, 99), y: q.y, t0: state.zeit, satz: satzVon(S) }, b = view.cssW;
    figur(bildVon(S.W, q.wer), Math.min(E, view.cssW * 1.2), kern.ortVon(S.nr), true).da?.then(() => { if (abzug === A && view.cssW === b && stand === S) Object.assign(A, fotoMalen(S)); });
  }
  function fotoMalen(S) {
    const x1 = view.x1, y0 = view.frei, h = view.y1 - y0, e = Math.max(1, Math.min(2.2, 2300 / (Math.max(x1, h) * view.dpr))), k = view.dpr * e, c = leinwand(x1 * k, h * k), merke = g; g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 0, -y0 * k); g.drawImage(grund, 0, 0, grund.width, grund.height, 0, 0, view.cssW, view.cssH); maleSzene(S, 1); g = merke; return { c, k, y0 };
  }
  function satzVon(S) {
    const q = S.leute[S.schuld]; if (!q) return ""; const n = aussehen(S.W, q.wer).n; if (S.grund === "schaf") return `Ein Schaf stand vor ${vor(n)}`; if (S.grund === "kellner") return `Der Kellner lief vor ${vor(n)} durch`; if (S.grund === "augen") return `${n} hatte die Augen zu`; if (S.grund === "niesen") return `${n} musste niesen`; return `${n} ${TAT[q.tut] || TAT.umher}`;
  }
  const vor = (n) => n.replace(/^Die /, "der ").replace(/^der andere Braut/, "der anderen Braut").replace(/^Der andere /, "dem anderen ").replace(/^Der /, "dem ");
  function maleSchluss(S) {
    const t = state.zeit - abzug.t0, W = view.cssW, top = view.frei + 8, platz = view.cssH - top - 14, a = clamp(t / 0.3, 0, 1); g.fillStyle = `rgba(28,20,34,${0.66 * a})`; g.fillRect(0, 0, W, view.cssH);
    const quer = view.quer, unten = clamp(platz * 0.14, 46, 84), b = quer ? Math.min(W * 0.7, (platz - unten) * 1.5) : Math.min(W - 58, (platz - unten) * 0.92), h = quer ? platz - unten - 20 : Math.min(platz - unten - 16, b * 1.16), rand = clamp(b * 0.035, 9, 20), x = (W - b) / 2, y = top + (platz - h - unten) / 2, k = 1 - Math.pow(1 - clamp(t / 0.28, 0, 1), 3);
    g.save(); g.translate(W / 2, y + h / 2); g.rotate(-0.022 * k); g.scale(1.12 - 0.12 * k, 1.12 - 0.12 * k); g.translate(-W / 2, -(y + h / 2)); g.fillStyle = "rgba(10,5,16,.45)"; g.fillRect(x - rand + 5, y - rand + 8, b + 2 * rand, h + rand + unten); g.fillStyle = "#fdfaf1"; g.fillRect(x - rand, y - rand, b + 2 * rand, h + rand + unten);
    // Ausschnitt: erst alle, dann nur noch er
    const s = view.s, alle = { b: Math.min(view.x1, (S.breit * 2 + 2.2) * s), x: view.ox, y: view.oy - ((S.reihen - 1) * K.REIHE * 0.5 - 0.5) * s }, nah = { b: 3.3 * s * Math.max(1, b / h), x: view.ox + abzug.x * s, y: view.oy + (abzug.y + 0.3) * s }; alle.b = Math.max(alle.b, ((S.reihen - 1) * K.REIHE + 3) * s * b / h); alle.b = Math.min(alle.b, view.x1, (view.y1 - view.frei) * b / h); nah.b = Math.min(nah.b, alle.b);
    const z = weich((t - 0.62) / 0.5), B = lerp(alle.b, nah.b, z), H = B * h / b, cx = clamp(lerp(alle.x, nah.x, z), B / 2, view.x1 - B / 2), cy = clamp(lerp(alle.y, nah.y, z), view.frei + H / 2, view.y1 - H / 2), kk = abzug.k; g.drawImage(abzug.c, (cx - B / 2) * kk, (cy - H / 2 - abzug.y0) * kk, B * kk, H * kk, x, y, b, h);
    const u = clamp((t - 0.95) / 0.25, 0, 1); if (u > 0) { g.globalAlpha = u; g.fillStyle = "#3b2f4a"; let gr = Math.min(30, unten * 0.42); g.textAlign = "center"; g.textBaseline = "middle"; g.font = `italic 700 ${gr}px Georgia, "Times New Roman", serif`; const br = g.measureText(abzug.satz).width; if (br > b * 0.94) { gr *= b * 0.94 / br; g.font = `italic 700 ${gr}px Georgia, "Times New Roman", serif`; } g.fillText(abzug.satz, W / 2, y + h + unten * 0.5 - rand * 0.3); g.globalAlpha = 1; } g.restore();
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Klang
  // ---------------------------------------------------------------------------
  // Jede und jeder antwortet mit eigener Stimme.
  function stimme(L, i) { if (L.hund) { ton("gruppenfoto.wuff", { hoehe: L.hund === "baeri" ? 0.8 : 1.3 }, 30); return; } const h = L.baby ? 1.9 : L.kind ? 1.55 : L.lippen ? 1.18 : 0.78; ton("gruppenfoto.he", { hoehe: h * (0.93 + streu(i * 3.1 + L.n.length) * 0.16) }, 30); }
  // Er schaut doch schon! Warum er sich wegdreht, sagt in jeder Runde nur der erste.
  function gestoert(S, q, i) {
    const L = aussehen(S.W, q.wer), A = HALT[i]; if (A) A.huepf = 1; zittern(12);
    if (q.tut === "quengelt") ton("gruppenfoto.baby", { hoehe: 1 }, 300); else if (L.hund) stimme(L, i); else ton("gruppenfoto.hmpf", { hoehe: (L.kind ? 1.6 : L.lippen ? 1.25 : 0.85) * (0.95 + streu(i * 2.3) * 0.1) }, 60);
    if (!state.gesagt && !state.stumm && !state.demo && !KLEINLAUT[q.typ]) { state.gesagt = true; state.blase = { q, i, t0: state.zeit }; }
  }
  const KLEINLAUT = { baby: 1, hund: 1 };
  function ereignisse(S) {
    if (!S.ereignis.length) return; const l = S.ereignis.slice(); S.ereignis.length = 0;
    for (const e of l) {
      if (e.art === "gestoert") { const q = S.leute[e.i]; if (!q) continue; gestoert(S, q, e.i); }
      else if (e.art === "tipp") { const A = HALT[e.i], q = S.leute[e.i]; if (A) { A.huepf = 1; } if (q) stimme(aussehen(S.W, q.wer), e.i); zittern(6); }
      else if (e.art === "klick") { state.druck = Math.max(state.druck, 0.12); ton("gruppenfoto.klick"); zittern(14); if (e.gut) { bildGemacht(e); state.blitz = ruhig() ? 0.5 : 0.92; } else state.blitz = ruhig() ? 0.5 : 1; }
      else if (e.art === "gruppe") { if (!state.stumm && view.cssW) { einstellen(S); stand = S; haltungen(S, 0); } }
      else if (e.art === "weg") { const q = S.leute[e.i]; if (q.tut === "quengelt") ton("gruppenfoto.baby", { hoehe: 1 }, 400); else if (q.tut === "spielt") ton("gruppenfoto.tuba", { hoehe: 0.8 + streu(e.i) * 0.6 }, 250); else if (q.tut !== "hinauf") ton("gruppenfoto.weg", { hoehe: q.typ === "kind" ? 1.4 : 1 }, 90); }
      else if (e.art === "kommt") ton({ vogel: "gruppenfoto.vogel", schaf: "gruppenfoto.schaf", kellner: "gruppenfoto.kellner", rakete: "gruppenfoto.rakete" }[e.was], {}, 200);
      else if (e.art === "schafda") ton("gruppenfoto.schaf", { hoehe: 0.86 });
      else if (e.art === "weggejagt") { ton(e.was === "schaf" ? "gruppenfoto.schaf" : e.was === "kellner" ? "gruppenfoto.glas" : "gruppenfoto.flattern", { hoehe: 1.25 }); zittern(10); if (e.was === "vogel" && S.st) { const [x, y] = zuBild(e.x, -(S.reihen - 1) * K.REIHE - 1); funken(x, y, 7, 70, "#f4f0ea", { r: 3.4, leben: 1, fall: 60, eckig: true, wd: 4 }); } }
      else if (e.art === "haa") ton("gruppenfoto.haa"); else if (e.art === "hatschi") { ton("gruppenfoto.hatschi"); ruck(0.5); const q = S.leute[e.i], [x, y] = zuBild(q.x, q.y + 0.3); funken(x, y, 12, 130, "rgba(225,240,250,.9)", { r: 2.4, leben: 0.45, fall: 120 }); }
      else if (e.art === "knall") { const [x, y] = zuBild(e.x, 1.4 - (S.reihen * K.REIHE + 2.6)), f = ["#ffd36b", "#f58a6c", "#9fd0ff", "#f7b6d6"][S.tick % 4], Y = Math.max(view.frei + 20, y); ton("gruppenfoto.knall"); ruck(0.35); for (let i = 0; i < 46; i += 1) { const w = i / 46 * TAU, v = 60 + 110 * ((i % 3) / 3 + 0.34); teil(x, Y, Math.cos(w) * v, Math.sin(w) * v, 1.1, 3, i % 4 ? f : "#fff8dc", { fall: 50, bremse: 1.3 }); } }
      else if (e.art === "tropfen") ton("gruppenfoto.grollen");
      else if (e.art === "ende") schluss(S, e);
    }
  }
  // Ein Foto im Kasten: Über dem Auslöser steht, was es zählt (golden, wenn
  // alle gelacht haben), und der Abzug fliegt auf den Stapel.
  function bildGemacht(e) {
    if (state.stumm || !view.bild) return; abzugVon(e); const B = view.knopf; zahl(`+${e.plus}`, B.x, B.y - B.r * 1.5, e.lacht ? "#ffd75e" : "#ffffff", clamp(B.r * (e.lacht ? 1.05 : 0.8), 24, 48), B.r * 0.7);
    ton("gruppenfoto.punkte", { n: e.lacht ? 4 : 2 }); if (e.nr % 3 === 0) ton("gruppenfoto.ort");
  }
  // Der Lauf ist aus: Die Welt steht still, nur das Unglück läuft noch ab.
  // So viele Sekunden, je Grund; danach kommt die Tafel.
  const ENDE_S = { zeit: 0.06, regen: 2.3 }, ENDE_SONST = 2.7;
  const endeDauer = (grund) => ENDE_S[grund] ?? ENDE_SONST;
  function schluss(S, e) {
    if (state.demo) { if (state.demo.S === S) state.demo = null; return; }
    if (state.endet) return; state.endet = state.zeit || 1e-3; state.dauer = S.tick * K.TAKT_MS / 1000; state.grund = e.grund;
    allesLos();
    if (state.stumm) return;
    if (e.grund === "regen") { ton("gruppenfoto.schirme"); ton("gruppenfoto.grollen"); } else if (e.grund !== "zeit") { if (view.cssW) { if (stand !== S) { einstellen(S); stand = S; haltungen(S, 0); } schlussBild(S); } ton("gruppenfoto.ende"); }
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
  const finger = { id: null, x: 0, y: 0 };
  const allesLos = () => { finger.id = null; };
  const ortIm = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  // Was liegt unter dem Finger? Das nächste Gesicht gewinnt, daneben gibt es
  // nicht. Genau zwischen zweien ist eher gemeint, wer nicht schaut.
  function werDa(x, y) {
    const S = state.S, B = view.knopf; if (Math.hypot(x - B.x, y - B.y) < B.r * 1.35) return { art: TU.KLICK, p: 0 }; if (x > view.x1 || y > view.y1) return null;
    const [X, Y] = zuWelt(x, y), s = S.st; let best = 9, wer = null;
    if (s && !s.weg && s.art !== "rakete") { const d = s.art === "vogel" ? laenge(s.x - X, -(S.reihen - 1) * K.REIHE - 1.02 - Y) * 0.8 : s.art === "schaf" ? (Y > -0.7 ? Math.abs(s.x + s.d * 0.3 - X) * 0.45 : 9) : Y > -1.3 ? Math.abs(s.x + s.d * 0.3 - X) * 0.9 : 9; if (d < 0.75) { best = d; wer = { art: TU.STOER, p: 0 }; } }
    S.leute.forEach((q, i) => { const unten = q.r === 0 ? 2.6 : 0.55, m = kern.miene(S, q), d = laenge(q.x - X, Y < q.y ? Y - q.y : Math.max(0, Y - q.y - unten)) * (m === 1 || m === 2 ? 1.15 : 1); if (d < best) { best = d; wer = { art: TU.TIPP, p: i }; } });
    return best < 1.5 ? wer : null;
  }
  function fingerAn(id, x, y) { finger.id = id; finger.x = x; finger.y = y; const w = werDa(x, y); if (!w) return; if (w.art === TU.KLICK) state.druck = 0.12; handle(w.art, w.p); }
  function fingerZug(id, x, y) { if (finger.id !== id) return; finger.x = x; finger.y = y; }
  function fingerAus(id) { if (finger.id !== id) return; finger.id = null; }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input") || event.button > 0 || !canvas) return;
    if (state.phase === "bereit") { if (!shell.live && bereit) losGehts(); return; }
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
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); if (bereit) losGehts(); return; }
    if (state.phase === "spiel") { event.preventDefault(); state.druck = 0.12; handle(TU.KLICK, 0); }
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
  const DEMO_SAATEN = [3, 8, 11], DEMO_S = 30, demoDa = (S) => S.nr >= 14 && S.tick - S.seit < 3;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) { for (const e of kern.pilot(D.S, D.P)) kern.tu(D.S, e.art, e.p); kern.schritt(D.S); }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length; const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919))), D = { S, P: kern.pilotNeu({ guete: "perfekt", saat }), rest: 0, bis: 0 };
    for (let n = 0; n < 9000 && !S.aus && !demoDa(S); n += 1) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS; state.demo = D; anfang(S);
  }
  function demoTakt(dt) {
    if (!DEMO || !allesDa) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
    while (D.rest >= 1 && state.demo === D) { D.rest -= 1; demoSchritt(D); ereignisse(D.S); }
  }
  // Bild und Kamera auf einen Lauf einstellen, ohne Übergang
  function anfang(S) { for (const p of TEILE) p.leben = 0; ZAHLEN.length = 0; ABZUEGE.length = 0; abzug = null; stand = null; state.blitz = 0; if (S) state.wolke = wolkeSoll(S); }
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(); else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) { if (state.halt > 0) state.halt -= dt; else spielTakt(dt); }
    teileTakt(dt); const S = lauf(); if (S) { const froh = !S.aus && S.leute.every((q) => kern.miene(S, q) === 2); if (froh && !state.froh) ton("gruppenfoto.lachen", { n: Math.min(6, S.leute.length) }, 250); state.froh = froh; if (!state.endet || S.grund === "regen") haltungen(S, dt); state.wolke += (wolkeSoll(S) - state.wolke) * Math.min(1, dt * 5); } if (!state.demo) kulissenTakt(state.S);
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
    if (!zuschauer?.lauf || !zuschauer.seit) return; if (!bereit) { erste.then(zuschauenStarten); return; } // zuerst die Bilder
    startRun(); state.demo = null; state.phase = "zuschauen"; state.neuling = false; anfang(state.S); shell.setPhase("play");
    gesehenBis = -Infinity; zugListe = []; zugNaechster = 0; zugAnker = -1; zugErwartet = 0; zuschauer.los?.(); kulissenAn(); zuschauenTakt();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return; state.phase = "spiel"; state.demo = null; state.rest = 0; state.zeit = 0; messNr = -1; messen(); anfang(state.S);
    shell.setPhase("play"); gegner?.los(); aufnahme?.los(); meldeZug(TU.START); kulissenAn(); kids()?.vibrate?.(8);
  }
  function startRun() {
    clearStep(); stopLoop(); kulissenAus(); shell.closeOverlay(); zufall.neu(); shell.setPhase("intro"); state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, { phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, ms: 0, halt: 0, ruck: 0, blitz: 0, druck: 0, zugNr: 0, zugVor: null, stumm: false, gesagt: false, blase: null });
    state.neuling = (Number(store.read()?.runs) || 0) < NEULING; if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {}); allesLos(); shell.setCount(0); gegner?.runde(); shell.clear();
    promptEl = shell.el("p", "cm-prompt gfo-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0;
    if (!bereit) { ladeEl = shell.el("div", "gfo-laden"); ladeEl.append(shell.el("div", "gfo-balken")); feld.append(ladeEl); ladeStand(ladeAnteil); promptEl.hidden = true; }
    messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
  }
  /*
   * Zuerst kommt, was das erste Foto braucht: der Ort, die Kamera und die
   * Leute der ersten Bilder. Dann kann es losgehen; die übrigen laden weiter,
   * in der Reihenfolge, in der sie auftreten können. Erst wenn alle da sind,
   * beginnt hinter dem Satz die Vorführung.
   */
  let bereit = false, allesDa = false, ladeEl = null, ladeAnteil = 0, erste = Promise.resolve();
  function ladeStand(k) { ladeAnteil = k; const b = ladeEl?.firstChild; if (b) b.style.setProperty("--k", String(k)); }
  const TEILE_FEST = ["podeste", "platte", "kamera", "wolke"];
  function laden() {
    const paar = PAAR[state.S.W.paar].map((L) => L.bild), vorn = [ortDatei("kirche"), ...TEILE_FEST, ...paar, "lea", "beni", "mia", "luca", "emil", "zoe", "amir"], form = (o) => ortDatei(o);
    erste = holeListe(vorn, 6, ladeStand).then(async () => {
      await Promise.all(TEILE_FEST.map((n) => auspacken(n).then((b) => { FEST[n] = b; }, () => {})));
      bereit = true; view.cssW = 0; messen(); ladeEl?.remove(); ladeEl = null; if (promptEl) promptEl.hidden = false;
    });
    erste.then(() => holeListe([...kern.LEUTE.map((l) => l.wer).filter((n) => BOGEN[n] && !vorn.includes(n)), ...Object.keys(BOGEN).filter((n) => /\d$/.test(n) && !paar.includes(n)), "dinge", ...kern.ORTE.map(form)], 5)).then(() => {
      allesDa = true; const S = lauf(); if (S && view.cssW) aufstellen(S);
      // Die ersten Gruppen stehen gross im Bild: ihre grossen Streifen gleich mit
      holeListe([...paar, "lea", "beni"].map((n) => `${n}-g`), 2);
    });
  }
  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score"); if (!zahlEl) return; if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; } const dauer = Math.min(900, 200 + ziel * 4), start = performance.now(); zahlEl.textContent = "0";
    const weiter = (now) => { if (!zahlEl.isConnected) return; const k = Math.min(1, (now - start) / dauer); zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k)))); if (k < 1) window.requestAnimationFrame(weiter); }; window.requestAnimationFrame(weiter);
  }
  // Der Satz vor dem Start: die ganze Regel.
  const PROMPT = "Tipp nur an, wer nicht schaut – die anderen sind sonst beleidigt. Drück ab, wenn alle in die Kamera sehen. Lachen alle, zählt das Foto dreifach. Aber es kommt Regen.";
  // Woran es lag: derselbe Satz, der unter dem Foto steht.
  const grundText = (S) => (S.grund === "regen" ? "Es begann zu regnen" : S.grund && S.grund !== "zeit" ? satzVon(S) : "");
  function finish() {
    if (state.phase === "zuschauen" || state.phase === "ende") return; clearStep(); stopLoop(); kulissenAus();
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (state.phase === "spiel" && !state.S.aus) { kern.tu(state.S, TU.SCHLUSS, 0); meldeZug(TU.SCHLUSS); state.S.ereignis.length = 0; state.grund = "zeit"; state.dauer = state.S.tick * K.TAKT_MS / 1000; }
    state.phase = "ende"; allesLos(); const S = state.S, punkte = S.punkte; state.punkte = punkte;
    const geist = aufnahme?.ende(gegner?.ende(punkte) || null) || null;
    store.update((old) => ({ runs: (Number(old.runs) || 0) + 1, scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT) }));
    shell.showResult({
      label: "Punkte", points: punkte,
      // Wie die Zahl zustande kam: jeder Kopf einer, auf Fotos, auf denen alle lachen, zwei dazu
      rechnung: punkte ? [{ was: S.fotos === 1 ? "Köpfe auf einem Foto" : `Köpfe auf ${S.fotos} Fotos`, punkte: S.koepfe }, S.froh ? { was: "Alle lachen", mal: S.froh === 1 ? "auf einem" : `auf ${S.froh}`, punkte: S.lachende * (K.LACHT - 1) } : null].filter(Boolean) : null,
      detail: [grundText(S), `${Math.round(state.dauer)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host, title: "Gruppenfoto", area: "geschwindigkeit", clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({ host, spiel: "groupPhoto", fassung: "z2", zufall, zuege: true, einheit: "Punkte", nochmal: zuschauenStarten }) || null;
  if (!zuschauer) { gegner = window.LernappGeist?.fuer?.({ spiel: "groupPhoto", host, art: "ziel" }) || null; aufnahme = window.LernappGeist?.zuege?.({ fassung: "z2", zufall }) || null; }
  startRun(); laden(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer auf den ersten Fotos wo steht – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < 6 && l.length < n; i += 1) { for (const q of S.leute) { l.push(`${q.wer}@${q.x.toFixed(2)}/${q.r}`); q.schaut = true; q.seit = S.tick; q.typ = "gast"; } S.spann = 0; S.st = null; if (!kern.tu(S, TU.KLICK, 0) || S.aus) break; } return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappGruppenfoto = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, werDa, zuBild, zuWelt, anfang, schluss, einstellen,
    bereit: () => Boolean(g && view.cssW > 0 && bereit && allesDa), bildDa, streifen: STREIFEN,
    satz: () => abzug?.satz || "",
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
