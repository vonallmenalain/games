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
  // Die Orte: einmal klein gemalt und weich vergrössert – hinter den Leuten ist
  // es ein wenig unscharf, wie auf einem richtigen Foto
  // ---------------------------------------------------------------------------
  const streu = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const verlauf = (c, y0, y1, l) => { const v = c.createLinearGradient(0, y0, 0, y1); l.forEach(([t, f]) => v.addColorStop(t, f)); return v; };
  function huegel(c, w, h, y, a, nr, f, n = 2.2) { c.fillStyle = f; c.beginPath(); c.moveTo(-5, h + 5); for (let i = 0; i <= 40; i += 1) { const x = i / 40; c.lineTo(x * (w + 10) - 5, y - a * (0.5 + 0.5 * Math.sin(x * n * TAU + nr)) - a * 0.35 * Math.sin(x * n * 2.3 * TAU + nr * 2.1)); } c.lineTo(w + 5, h + 5); c.closePath(); c.fill(); }
  function baum(c, x, y, s, f, nr = 1, stamm = "#6b4a34") { c.fillStyle = stamm; c.beginPath(); c.moveTo(x - 0.07 * s, y); c.lineTo(x - 0.04 * s, y - 0.6 * s); c.lineTo(x + 0.04 * s, y - 0.6 * s); c.lineTo(x + 0.08 * s, y); c.fill(); for (let i = 0; i < 16; i += 1) { const w = streu(nr + i) * TAU, r = Math.sqrt(streu(nr + i * 3.3)) * 0.34 * s, X = x + Math.cos(w) * r, Y = y - 0.86 * s + Math.sin(w) * r * 0.9; kugeln(c, [[X, Y, (0.13 + streu(nr + i * 7) * 0.09) * s]], misch(f, Math.cos(w) * r - Math.sin(w) * r > 0 ? "#22303a" : "#fff2b8", 0.12 + 0.16 * streu(i + nr * 2))); } }
  function tanne(c, x, y, s, f) { c.fillStyle = f; for (let i = 0; i < 4; i += 1) { const b = (0.16 + i * 0.07) * s, t = y - s + i * 0.2 * s; c.beginPath(); c.moveTo(x, t - 0.12 * s); c.lineTo(x + b, t + 0.26 * s); c.lineTo(x - b, t + 0.26 * s); c.fill(); } }
  function wolken(c, w, y, s, f, nr) { for (let k = 0; k < 3; k += 1) { const x = (streu(nr + k) * 1.1 - 0.05) * w, Y = y + streu(nr + k * 5) * s * 1.6; for (let i = 0; i < 6; i += 1) kugeln(c, [[x + (i - 2.5) * s * 0.42, Y - Math.sin(i / 5 * Math.PI) * s * 0.3, s * (0.24 + 0.16 * Math.sin(i / 5 * Math.PI))]], f); } }
  function haus(c, x, y, b, h, f, dach, o = {}) { c.fillStyle = f; c.fillRect(x, y - h, b, h); c.fillStyle = "rgba(30,15,40,.13)"; c.fillRect(x + b * 0.62, y - h, b * 0.38, h); c.fillStyle = dach; c.beginPath(); c.moveTo(x - b * 0.09, y - h); c.lineTo(x + b / 2, y - h - b * (o.steil || 0.42)); c.lineTo(x + b * 1.09, y - h); c.fill(); if (o.balken) { c.strokeStyle = o.balken; c.lineWidth = b * 0.03; c.strokeRect(x, y - h, b, h); for (let i = 1; i < 3; i += 1) { c.beginPath(); c.moveTo(x, y - h * i / 3); c.lineTo(x + b, y - h * i / 3); c.moveTo(x + b * (i - 1) / 2, y - h * i / 3); c.lineTo(x + b * i / 2, y - h * (i - 1) / 3); c.stroke(); } } for (let r = 0; r < (o.r || 2); r += 1) for (let k = 0; k < (o.k || 3); k += 1) { const X = x + b * (k + 0.5) / (o.k || 3), Y = y - h * (r + 0.62) / (o.r || 2); c.fillStyle = o.licht && streu(x + r * 3 + k * 7) < 0.75 ? "#ffd98a" : o.fenster || "#6f7f8a"; c.fillRect(X - b * 0.075, Y - h * 0.07, b * 0.15, h * 0.16); if (o.laden) { c.fillStyle = o.laden; c.fillRect(X - b * 0.13, Y - h * 0.07, b * 0.045, h * 0.16); c.fillRect(X + b * 0.085, Y - h * 0.07, b * 0.045, h * 0.16); } if (o.blumen) { c.fillStyle = "#d8453f"; c.fillRect(X - b * 0.11, Y + h * 0.085, b * 0.22, h * 0.035); } } }
  function wimpel(c, x0, y0, x1, y1, tief, f, gr) { c.strokeStyle = "rgba(70,55,50,.6)"; c.lineWidth = gr * 0.1; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + tief * 2, x1, y1); c.stroke(); const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / gr / 1.35)); for (let i = 0; i < n; i += 1) { const t = (i + 0.5) / n, x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * (x0 + x1) / 2 + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + tief * 2) + t * t * y1; c.fillStyle = f[i % f.length]; c.beginPath(); c.moveTo(x - gr * 0.42, y); c.lineTo(x + gr * 0.42, y); c.lineTo(x, y + gr * 0.95); c.fill(); } }
  function lichter(c, x0, y0, x1, y1, tief, gr) { c.strokeStyle = "rgba(20,14,30,.7)"; c.lineWidth = gr * 0.18; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + tief * 2, x1, y1); c.stroke(); const n = Math.max(5, Math.round(Math.abs(x1 - x0) / gr / 3.4)); for (let i = 0; i < n; i += 1) { const t = (i + 0.5) / n, x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * (x0 + x1) / 2 + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * ((y0 + y1) / 2 + tief * 2) + t * t * y1 + gr * 0.5; kugeln(c, [[x, y, gr * 2.1]], "rgba(255,190,90,.10)"); kugeln(c, [[x, y, gr * 1.1]], "rgba(255,205,110,.22)"); kugeln(c, [[x, y, gr * 0.55]], "#ffe6ac"); } }
  // c, Breite, Höhe (bis zur Kamera), Horizont, Mass
  const ORT = {
    kirche: { stufe: ["#e3d6bd", "#c9b998", "#ab9a7c"], himmel: 0, licht: "#fff2cf", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#74b4dd"], [0.7, "#bfe0ea"], [1, "#e9eedd"]]); c.fillRect(0, 0, w, h); wolken(c, w, y * 0.34, m * 0.5, "rgba(255,255,255,.75)", 3); huegel(c, w, h, y + m * 0.1, m * 0.6, 1, "#9dbd90"); for (let i = 0; i < 12; i += 1) baum(c, (i + 0.3) / 12 * w, y + m * 0.5, m * (1.5 + streu(i) * 0.9), i % 3 ? "#7ea267" : "#94b271", i * 9);
      const b = Math.min(w * 0.8, m * 5.6), x = w / 2 - b / 2, d = y + m * 1.1, t = Math.max(m * 0.2, d - Math.max(y * 0.86, m * 3.4)); c.fillStyle = "#eadcc0"; c.beginPath(); c.moveTo(x, d); c.lineTo(x, t + b * 0.34); c.lineTo(w / 2, t); c.lineTo(x + b, t + b * 0.34); c.lineTo(x + b, d); c.fill(); c.fillStyle = "#d3c19f"; c.beginPath(); c.moveTo(w / 2 + b * 0.24, d); c.lineTo(w / 2 + b * 0.24, t + b * 0.17); c.lineTo(x + b, t + b * 0.34); c.lineTo(x + b, d); c.fill(); c.strokeStyle = "#a9583f"; c.lineWidth = b * 0.035; c.beginPath(); c.moveTo(x - b * 0.05, t + b * 0.37); c.lineTo(w / 2, t - b * 0.01); c.lineTo(x + b * 1.05, t + b * 0.37); c.stroke();
      c.fillStyle = "#c9b591"; oval(c, w / 2, t + b * 0.25, b * 0.105, b * 0.105); c.fill(); c.fillStyle = "#54708e"; oval(c, w / 2, t + b * 0.25, b * 0.082, b * 0.082); c.fill(); c.strokeStyle = "#eadcc0"; c.lineWidth = b * 0.012; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.moveTo(w / 2 + Math.cos(i * 0.785) * b * 0.08, t + b * 0.25 + Math.sin(i * 0.785) * b * 0.08); c.lineTo(w / 2 - Math.cos(i * 0.785) * b * 0.08, t + b * 0.25 - Math.sin(i * 0.785) * b * 0.08); c.stroke(); }
      for (const q of [-1, 1]) { c.fillStyle = "#5d7c98"; c.beginPath(); const X = w / 2 + q * b * 0.35; c.moveTo(X - b * 0.04, d - b * 0.1); c.lineTo(X - b * 0.04, t + b * 0.5); c.arc(X, t + b * 0.5, b * 0.04, Math.PI, 0); c.lineTo(X + b * 0.04, d - b * 0.1); c.fill(); }
      c.fillStyle = "#c2ad87"; c.beginPath(); c.moveTo(w / 2 - b * 0.2, d); c.lineTo(w / 2 - b * 0.2, t + b * 0.6); c.arc(w / 2, t + b * 0.6, b * 0.2, Math.PI, 0); c.lineTo(w / 2 + b * 0.2, d); c.fill(); c.fillStyle = "#7b4a32"; c.beginPath(); c.moveTo(w / 2 - b * 0.155, d); c.lineTo(w / 2 - b * 0.155, t + b * 0.6); c.arc(w / 2, t + b * 0.6, b * 0.155, Math.PI, 0); c.lineTo(w / 2 + b * 0.155, d); c.fill(); c.fillStyle = "#4d2d22"; c.fillRect(w / 2 - b * 0.006, t + b * 0.45, b * 0.012, d);
      c.fillStyle = verlauf(c, d, h, [[0, "#d9cbab"], [1, "#b9a582"]]); c.fillRect(0, d, w, h); c.strokeStyle = "rgba(120,100,80,.22)"; c.lineWidth = 1.2; for (let i = 0; i < 9; i += 1) { const Y = d + (h - d) * (i / 9) * (i / 9); c.beginPath(); c.moveTo(0, Y); c.lineTo(w, Y); c.stroke(); }
      for (let i = 0; i < 46; i += 1) { c.fillStyle = ["#fff", "#f7c4cf", "#f3a9b9"][i % 3]; oval(c, streu(i) * w, d + streu(i + 50) * (h - d), m * 0.045, m * 0.025, i); c.fill(); } } },
    garten: { stufe: ["#c79a62", "#a87c48", "#8a6338"], licht: "#fff0c0", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#86c3dc"], [1, "#e6f0d8"]]); c.fillRect(0, 0, w, h); wolken(c, w, y * 0.3, m * 0.45, "rgba(255,255,255,.7)", 9); for (let i = 0; i < 9; i += 1) baum(c, (i + 0.5) / 9 * w, y + m * 0.3, m * (2.2 + streu(i * 3) * 1.3), ["#7fae63", "#98bd6c", "#e9b7c4", "#6f9f66"][i % 4], i * 5 + 2);
      c.fillStyle = "#5f8f54"; c.fillRect(0, y - m * 0.2, w, m * 0.7); for (let i = 0; i < w / m * 3; i += 1) kugeln(c, [[i * m / 3, y - m * 0.18 + streu(i) * 4, m * 0.24]], i % 2 ? "#6a9b5b" : "#578750"); c.fillStyle = verlauf(c, y + m * 0.3, h, [[0, "#a4cb72"], [1, "#6fa354"]]); c.fillRect(0, y + m * 0.35, w, h); for (let i = 0; i < 6; i += 1) { c.fillStyle = "rgba(255,255,210,.13)"; c.fillRect(0, y + m * 0.35 + (h - y) * (i / 6) ** 1.5, w, (h - y) * 0.05); }
      // Der Rosenbogen und der Tisch mit dem Apéro
      const B = Math.min(w * 0.42, m * 2.7), t = y + m * 0.6; for (let i = 0; i <= 44; i += 1) { const a = Math.PI + i / 44 * Math.PI, X = w / 2 + Math.cos(a) * B, Y = t - m * 0.9 + Math.sin(a) * B * 0.92; kugeln(c, [[X, Y, m * 0.2]], i % 2 ? "#5f8f52" : "#76a55e"); kugeln(c, [[X + (streu(i) - 0.5) * m * 0.3, Y + (streu(i + 9) - 0.5) * m * 0.3, m * 0.09]], ["#f6b6c3", "#fff3ea", "#e77f95"][i % 3]); } for (const q of [-1, 1]) for (let i = 0; i < 9; i += 1) { const Y = t - m * 0.9 + i * m * 0.14; kugeln(c, [[w / 2 + q * B, Y, m * 0.19]], i % 2 ? "#5f8f52" : "#76a55e"); kugeln(c, [[w / 2 + q * B + (streu(i) - 0.5) * m * 0.24, Y, m * 0.08]], ["#f6b6c3", "#fff3ea", "#e77f95"][i % 3]); }
      for (const q of [0.06, 0.94]) { const X = w * q, Y = y + m * 1.5; c.fillStyle = "#fbf6ea"; c.beginPath(); c.moveTo(X - m * 1.2, Y); c.lineTo(X + m * 1.2, Y); c.lineTo(X + m * 1.3, Y + m * 1.1); c.lineTo(X - m * 1.3, Y + m * 1.1); c.fill(); for (let i = 0; i < 9; i += 1) { c.fillStyle = ["#e9a13c", "#9fc3cf", "#d86a6a"][i % 3]; c.fillRect(X - m * 1.05 + i * m * 0.24, Y - m * 0.24, m * 0.09, m * 0.24); } } wimpel(c, -4, y * 0.5, w * 0.5, y * 0.42, m * 0.5, ["#e77f95", "#fbf3e0", "#e9b94e", "#7fb0c0"], m * 0.3); wimpel(c, w * 0.5, y * 0.42, w + 4, y * 0.5, m * 0.5, ["#e9b94e", "#7fb0c0", "#e77f95", "#fbf3e0"], m * 0.3); } },
    see: { stufe: ["#c2a67e", "#a1845e", "#7f6648"], licht: "#fdf6dc", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#5fa9d4"], [0.75, "#c3e2ea"], [1, "#f2efdc"]]); c.fillRect(0, 0, w, h); wolken(c, w, y * 0.26, m * 0.45, "rgba(255,255,255,.8)", 17);
      const berg = (Y, f, s, nr) => { c.fillStyle = f; c.beginPath(); c.moveTo(-5, y); for (let i = 0; i <= 12; i += 1) c.lineTo(i / 12 * (w + 10) - 5, Y - s * (i % 2 ? 1 : 0.25) * (0.55 + 0.6 * streu(nr + i))); c.lineTo(w + 5, y); c.fill(); }; berg(y - m * 0.5, "#a9c3d2", m * 2.3, 3); berg(y - m * 0.2, "#86a9b4", m * 1.5, 21); huegel(c, w, y, y - m * 0.1, m * 0.5, 2, "#6d9777", 1.6);
      c.fillStyle = verlauf(c, y, h, [[0, "#9fd0da"], [0.35, "#4f9db6"], [1, "#2f7d9a"]]); c.fillRect(0, y, w, h); for (let i = 0; i < 70; i += 1) { const t = streu(i), Y = y + (h - y) * t * t; c.fillStyle = `rgba(255,255,255,${0.14 + 0.25 * streu(i + 4)})`; c.fillRect(streu(i * 3) * w, Y, m * (0.3 + t * 0.9), 1 + t * 2); }
      for (const [X, s] of [[0.16, 1], [0.87, 0.75], [0.66, 0.5]]) { const x = X * w, Y = y + m * 0.34 * s, q = m * s; c.fillStyle = "#fdfaf0"; c.beginPath(); c.moveTo(x, Y - q * 1.7); c.lineTo(x + q * 0.8, Y - q * 0.14); c.lineTo(x, Y - q * 0.14); c.fill(); c.fillStyle = "#e9786a"; c.beginPath(); c.moveTo(x - q * 0.07, Y - q * 1.5); c.lineTo(x - q * 0.55, Y - q * 0.14); c.lineTo(x - q * 0.07, Y - q * 0.14); c.fill(); c.fillStyle = "#7b4a32"; c.beginPath(); c.moveTo(x - q * 0.7, Y - q * 0.08); c.lineTo(x + q * 0.9, Y - q * 0.08); c.lineTo(x + q * 0.6, Y + q * 0.2); c.lineTo(x - q * 0.5, Y + q * 0.2); c.fill(); }
      // der Steg
      const s = y + m * 1.35; c.fillStyle = verlauf(c, s, h, [[0, "#c9ac80"], [1, "#a78459"]]); c.beginPath(); c.moveTo(w * 0.5 - m * 3.6, s); c.lineTo(w * 0.5 + m * 3.6, s); c.lineTo(w * 0.5 + m * 9, h); c.lineTo(w * 0.5 - m * 9, h); c.fill(); c.strokeStyle = "rgba(80,55,35,.4)"; c.lineWidth = 1.6; for (let i = 0; i < 9; i += 1) { const Y = s + (h - s) * (i / 9) ** 1.5; c.beginPath(); c.moveTo(0, Y); c.lineTo(w, Y); c.stroke(); } for (const q of [-1, 1]) for (let i = 0; i < 26; i += 1) { c.strokeStyle = i % 2 ? "#5f8a4f" : "#83a65a"; c.lineWidth = m * 0.05; const x = w / 2 + q * (w * 0.5 - streu(i + q) * m * 0.9); c.beginPath(); c.moveTo(x, s + m * 1.1); c.quadraticCurveTo(x, s - m * 0.2, x + (streu(i * 2) - 0.5) * m * 0.7, s - m * (0.5 + streu(i * 5) * 0.9)); c.stroke(); } } },
    alp: { stufe: ["#d2a868", "#ad8349", "#8b6737"], licht: "#fff6d8", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#3f93cf"], [0.8, "#aedcee"], [1, "#e4f2e6"]]); c.fillRect(0, 0, w, h); wolken(c, w, y * 0.24, m * 0.5, "rgba(255,255,255,.85)", 31);
      const zacke = (x, b, H, f, sch) => { c.fillStyle = f; c.beginPath(); c.moveTo(x - b, y); c.lineTo(x - b * 0.3, y - H * 0.72); c.lineTo(x, y - H); c.lineTo(x + b * 0.24, y - H * 0.66); c.lineTo(x + b, y); c.fill(); c.fillStyle = "rgba(40,50,90,.2)"; c.beginPath(); c.moveTo(x, y - H); c.lineTo(x + b * 0.24, y - H * 0.66); c.lineTo(x + b, y); c.lineTo(x + b * 0.1, y); c.lineTo(x - b * 0.06, y - H * 0.55); c.fill(); c.fillStyle = sch; c.beginPath(); c.moveTo(x - b * 0.3, y - H * 0.72); c.lineTo(x, y - H); c.lineTo(x + b * 0.24, y - H * 0.66); c.lineTo(x + b * 0.1, y - H * 0.6); c.lineTo(x + b * 0.02, y - H * 0.7); c.lineTo(x - b * 0.1, y - H * 0.58); c.lineTo(x - b * 0.2, y - H * 0.66); c.fill(); };
      const H = Math.min(y * 0.66, m * 4.2); zacke(w * 0.16, m * 2.8, H * 0.8, "#8fa3b8", "#f7fbfd"); zacke(w * 0.86, m * 3, H * 0.92, "#8699b2", "#f7fbfd"); zacke(w * 0.5, m * 3.2, H, "#9aaec2", "#ffffff"); huegel(c, w, h, y - m * 0.1, m * 0.9, 4, "#6fa163", 1.4); for (let i = 0; i < 16; i += 1) tanne(c, streu(i * 7) * w, y + m * 0.1 + streu(i) * m * 0.25, m * (0.8 + streu(i * 2) * 0.5), i % 2 ? "#3f6f52" : "#4d7f58"); huegel(c, w, h, y + m * 0.5, m * 0.4, 1, "#8fc062", 1.1);
      c.fillStyle = verlauf(c, y + m * 0.5, h, [[0, "rgba(160,208,100,.0)"], [1, "#5f9a48"]]); c.fillRect(0, y + m * 0.5, w, h); const X = w * 0.5 + Math.min(w * 0.3, m * 3.4); haus(c, X - m * 1.5, y + m * 0.9, m * 2.6, m * 1.2, "#8a5a36", "#5b3d2c", { r: 1, k: 3, fenster: "#3c4a50", blumen: 1, steil: 0.34 }); haus(c, w * 0.5 - Math.min(w * 0.42, m * 5) - m * 0.4, y + m * 0.7, m * 1.5, m * 0.7, "#9a6a42", "#6b4a34", { r: 1, k: 2, fenster: "#3c4a50", steil: 0.34 });
      for (let i = 0; i < 90; i += 1) { const t = streu(i * 1.7); kugeln(c, [[streu(i) * w, y + m * 0.8 + (h - y) * t * t, 1 + t * m * 0.06]], ["#fff", "#f6d44e", "#d987c4", "#7f9fe0"][i % 4]); } c.strokeStyle = "#a9855a"; c.lineWidth = m * 0.09; for (const Y of [0.9, 1.2]) { c.beginPath(); c.moveTo(0, y + m * (Y + 0.1)); c.lineTo(w, y + m * Y); c.stroke(); } for (let i = 0; i < w / m; i += 1) { c.beginPath(); c.moveTo(i * m, y + m * 0.8); c.lineTo(i * m, y + m * 1.6); c.stroke(); } } },
    rebberg: { stufe: ["#c98f58", "#a56e3e", "#83532f"], licht: "#ffdd9a", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#6f86b8"], [0.45, "#e6a987"], [0.85, "#fbd28c"], [1, "#fde6ae"]]); c.fillRect(0, 0, w, h); for (let i = 0; i < 7; i += 1) { c.fillStyle = i % 2 ? "rgba(255,214,170,.5)" : "rgba(190,120,140,.35)"; oval(c, streu(i) * w, y * (0.2 + 0.09 * i), m * (1.6 + streu(i + 3) * 2), m * 0.1); c.fill(); }
      huegel(c, w, h, y - m * 0.5, m * 0.9, 5, "#b98a8e", 1.3); huegel(c, w, h, y - m * 0.1, m * 0.8, 2, "#a8804f", 1.7); haus(c, w * 0.5 - Math.min(w * 0.33, m * 4), y - m * 0.2, m * 1.0, m * 1.5, "#ecc894", "#a5533a", { r: 2, k: 2, fenster: "#6b4a42" }); haus(c, w * 0.5 - Math.min(w * 0.33, m * 4) + m * 0.9, y - m * 0.1, m * 1.7, m * 0.8, "#f0d3a4", "#b0603f", { r: 1, k: 3, fenster: "#6b4a42" }); for (const q of [0.62, 0.7, 0.93]) { c.fillStyle = "#4f6142"; oval(c, w * q, y - m * 0.9, m * 0.16, m * 0.95); c.fill(); }
      c.fillStyle = verlauf(c, y, h, [[0, "#c79a4e"], [1, "#8a6a3a"]]); c.fillRect(0, y + m * 0.1, w, h); for (let r = 0; r < 9; r += 1) { const t = r / 9, Y = y + m * 0.2 + (h - y) * t * t * 0.9, s = m * (0.16 + t * 0.46); for (let i = 0; i <= w / s / 0.9 + 1; i += 1) { const X = i * s * 0.9 + (r % 2) * s * 0.4; kugeln(c, [[X, Y, s * 0.6]], misch("#7f9a44", "#d8872f", 0.15 + 0.6 * streu(i + r * 13))); if (t > 0.3 && i % 3 === 0) kugeln(c, [[X, Y + s * 0.4, s * 0.16], [X + s * 0.16, Y + s * 0.34, s * 0.16], [X + s * 0.08, Y + s * 0.56, s * 0.15]], "#5d3a66"); } } c.fillStyle = verlauf(c, h * 0.72, h, [[0, "rgba(176,132,76,0)"], [0.4, "#b08a52"], [1, "#94703f"]]); c.fillRect(0, h * 0.72, w, h); } },
    dorf: { stufe: ["#a58d86", "#85706e", "#685758"], licht: "#ffc98a", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#3e4a80"], [0.5, "#9a6f97"], [0.9, "#f0a584"], [1, "#f6bf8e"]]); c.fillRect(0, 0, w, h); wolken(c, w, y * 0.3, m * 0.35, "rgba(240,160,150,.35)", 5); const n = Math.max(5, Math.ceil(w / m / 1.7)), b = w / n, F = ["#e9cfa4", "#d9a58a", "#c7b6a8", "#e2c0a0", "#b9a9b8"]; for (let i = 0; i < n; i += 1) { const H = m * (2 + streu(i * 3 + 1) * 1.5); haus(c, i * b - b * 0.02, y + m * 0.9, b * 1.04, H, misch(F[i % 5], "#5d3f66", 0.24), misch(["#8a4638", "#6f4038"][i % 2], "#3a2a4a", 0.2), { r: 3, k: 2, licht: 1, fenster: "#4a4260", balken: i % 2 ? "#5d4038" : "", laden: i % 2 ? "" : "#5d7a66", steil: 0.55 }); }
      c.fillStyle = verlauf(c, y + m * 0.9, h, [[0, "#a58896"], [1, "#6d5a6e"]]); c.fillRect(0, y + m * 0.9, w, h); for (let r = 0; r < 12; r += 1) { const t = r / 12, Y = y + m * 0.9 + (h - y) * t * t; for (let i = 0; i < w / (m * (0.2 + t * 0.5)); i += 1) { c.fillStyle = `rgba(40,25,60,${0.06 + 0.07 * streu(i + r * 31)})`; oval(c, (i + (r % 2) / 2) * m * (0.2 + t * 0.5), Y, m * (0.08 + t * 0.2), m * (0.04 + t * 0.09)); c.fill(); } }
      const X = w * 0.5 - Math.min(w * 0.4, m * 4.4); c.fillStyle = "#8f8494"; c.fillRect(X - m * 0.95, y + m * 1.0, m * 1.9, m * 0.65); c.fillStyle = "#b9aebd"; oval(c, X, y + m * 1.0, m * 0.98, m * 0.2); c.fill(); c.fillStyle = "#7fa6c0"; oval(c, X, y + m * 1.01, m * 0.8, m * 0.13); c.fill(); c.fillStyle = "#9c90a0"; c.fillRect(X - m * 0.11, y - m * 0.3, m * 0.22, m * 1.3); kugeln(c, [[X, y - m * 0.4, m * 0.2]], "#b9aebd"); lichter(c, -5, y * 0.42, w * 0.52, y * 0.5, m * 0.5, m * 0.13); lichter(c, w * 0.48, y * 0.5, w + 5, y * 0.38, m * 0.5, m * 0.13); } },
    nacht: { stufe: ["#5f5878", "#47415f", "#332e4a"], licht: "#ffd9a0", male(c, w, h, y, m) {
      c.fillStyle = verlauf(c, 0, y, [[0, "#0f1738"], [0.7, "#2f3568"], [1, "#5d4f7f"]]); c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i += 1) kugeln(c, [[streu(i) * w, streu(i + 200) * y * 0.9, 0.6 + streu(i * 5) * 1.1]], `rgba(255,250,225,${0.35 + 0.6 * streu(i * 9)})`); kugeln(c, [[w * 0.2, y * 0.3, m * 0.5]], "#fdf3d0"); kugeln(c, [[w * 0.2 + m * 0.17, y * 0.3 - m * 0.08, m * 0.42]], "#1a2148");
      huegel(c, w, h, y, m * 0.7, 3, "#262a52", 1.5); const X = w * 0.5 + Math.min(w * 0.16, m * 2); c.fillStyle = "#1e2145"; c.fillRect(X - m * 1.3, y - m * 1.9, m * 2.6, m * 2); for (const [q, H] of [[-1.5, 2.7], [1.2, 3.1], [-0.2, 2.5]]) { c.fillRect(X + q * m, y - H * m, m * 0.6, H * m); c.beginPath(); c.moveTo(X + (q - 0.1) * m, y - H * m); c.lineTo(X + (q + 0.3) * m, y - (H + 0.9) * m); c.lineTo(X + (q + 0.7) * m, y - H * m); c.fill(); } for (let i = 0; i < 12; i += 1) { c.fillStyle = "#ffcf7a"; c.fillRect(X - m * 1.2 + streu(i) * m * 2.3, y - m * (0.5 + streu(i + 30) * 1.6), m * 0.09, m * 0.16); }
      c.fillStyle = verlauf(c, y, h, [[0, "#3a3f6e"], [0.3, "#3b3a5f"], [1, "#26233f"]]); c.fillRect(0, y + m * 0.1, w, h); for (let i = 0; i < 40; i += 1) { const t = streu(i * 3), r = m * (0.12 + t * 0.3); kugeln(c, [[streu(i) * w, y + m * 0.2 + (streu(i * 7) - 0.3) * m * 1.5, r]], ["rgba(255,196,96,.16)", "rgba(255,150,110,.13)", "rgba(160,190,255,.10)"][i % 3]); } lichter(c, -5, y * 0.34, w * 0.5, y * 0.46, m * 0.55, m * 0.15); lichter(c, w * 0.5, y * 0.46, w + 5, y * 0.3, m * 0.55, m * 0.15);
      for (const q of [-1, 1]) for (let i = 0; i < 3; i += 1) { const x = w / 2 + q * (Math.min(w * 0.44, m * 4) + i * m * 1.3), Y = y + m * (1.3 + i * 0.3); kugeln(c, [[x, Y, m * 0.7]], "rgba(255,180,80,.16)"); c.fillStyle = "#ffd48a"; c.beginPath(); c.roundRect(x - m * 0.16, Y - m * 0.24, m * 0.32, m * 0.48, m * 0.08); c.fill(); c.fillStyle = "#3a2c3a"; c.fillRect(x - m * 0.18, Y - m * 0.3, m * 0.36, m * 0.08); c.fillRect(x - m * 0.18, Y + m * 0.22, m * 0.36, m * 0.08); } } },
  };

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
  function einstellen(S) { if (!S || !view.cssW) return; Object.assign(view, rahmen(S, 0, view.x1, view.frei, view.y1)); bilder.clear(); HALT.length = 0; dunkelStufe = dunkelSoll(); grundMalen(S); }
  const zuBild = (x, y) => [view.ox + x * view.s, view.oy + y * view.s];
  const zuWelt = (x, y) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  // Was stillsteht und gross ist, wird einmal gemalt und dann nur noch aufgelegt
  // (iPhones rastern Canvas 2D auf dem Prozessor).
  const leinwand = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  // orte: der Hintergrund je Ort, klein · grund: er samt Podest für die jetzige
  // Gruppe · front: die Regenwolke · kamera: was unten in der Hand liegt
  const orte = new Map(), bilder = new Map(); let grund = null, grundOrt = "", front = null, kamera = null;
  const SONNE = [0.17, 0.3];
  // Zieht der Regen heran, wird es hinter den Leuten in Stufen dunkler.
  let dunkelStufe = 0; const dunkelSoll = () => Math.round(clamp((state.wolke - 0.3) / 0.6, 0, 1) * 8);
  function ortBild(name) {
    let b = orte.get(name); if (b) return b; const w = view.x1, h = view.y1, q = Math.min(1, 620 / Math.max(w, h)); b = leinwand(w * q, h * q); const c = b.getContext("2d"); c.scale(q, q);
    const y = view.frei + (h - view.frei) * (view.seitlich ? 0.42 : 0.4), m = clamp(Math.min(h * 0.115, w * 0.17), 34, 92); ORT[name].male(c, w, h, y, m);
    // Die Sonne steht links oben; von rechts kommt der Regen.
    if (name !== "nacht") { const x = w * SONNE[0], Y = view.frei + (y - view.frei) * SONNE[1], r = m * 3.4, v = c.createRadialGradient(x, Y, 0, x, Y, r); v.addColorStop(0, "rgba(255,250,222,.95)"); v.addColorStop(0.16, "rgba(255,246,206,.75)"); v.addColorStop(0.2, "rgba(255,240,190,.28)"); v.addColorStop(1, "rgba(255,236,180,0)"); c.fillStyle = v; c.fillRect(x - r, Y - r, 2 * r, 2 * r); }
    orte.set(name, b); return b;
  }
  function grundMalen(S) {
    if (!grund || grund.width !== canvas.width || grund.height !== canvas.height) grund = leinwand(canvas.width, canvas.height);
    const c = grund.getContext("2d", { alpha: false }), name = kern.ortVon(S.nr), O = ORT[name], d = view.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(ortBild(name), 0, 0, view.x1 * d, view.y1 * d); grundOrt = name; c.setTransform(d, 0, 0, d, 0, 0); podest(c, S, O); if (dunkelStufe) { c.fillStyle = `rgba(34,40,70,${dunkelStufe * 0.055})`; c.fillRect(0, 0, view.x1, view.y1); } if (kamera) c.drawImage(kamera, 0, 0, view.cssW, view.cssH);
  }
  // Worauf die hinteren Reihen stehen
  function podest(c, S, O) {
    const s = view.s, [f, seite, tief] = O.stufe, steht = 3.35;
    for (let r = S.reihen - 1; r >= 1; r -= 1) { let b = 0; for (const q of S.leute) if (q.r === r) b = Math.max(b, Math.abs(q.x)); b = (b + 0.72) * s; const y = view.oy + (steht - r * K.REIHE) * s, h = K.REIHE * s * (r === 1 ? 1 : 1.02); c.fillStyle = "rgba(20,10,35,.2)"; oval(c, view.ox + s * 0.12, y + h, b * 1.06, s * 0.16); c.fill(); c.fillStyle = seite; c.fillRect(view.ox - b, y, b * 2, h); c.fillStyle = tief; c.fillRect(view.ox - b, y + h * 0.5, b * 2, h * 0.5); c.strokeStyle = "rgba(40,20,20,.2)"; c.lineWidth = Math.max(1, s * 0.02); for (let x = -b; x < b; x += s * 0.62) { c.beginPath(); c.moveTo(view.ox + x, y + s * 0.1); c.lineTo(view.ox + x, y + h); c.stroke(); } c.fillStyle = f; c.fillRect(view.ox - b - s * 0.06, y - s * 0.12, b * 2 + s * 0.12, s * 0.2); c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(view.ox - b - s * 0.06, y - s * 0.12, b * 2 + s * 0.12, s * 0.035); }
    c.fillStyle = "rgba(20,10,35,.2)"; for (const q of S.leute) if (q.r === 0) { oval(c, view.ox + (q.x + 0.1) * s, view.oy + steht * s, s * 0.66, s * 0.13); c.fill(); }
  }
  function vormalen() {
    orte.clear(); const w = view.cssW, h = view.cssH, d = view.dpr;
    // Die Wolkenbank: vorn zerzaust und hell gerändert, dahinter dunkel
    { const b = view.x1 * 1.25, H = Math.max(70, view.frei + (view.y1 - view.frei) * 0.25), q = Math.min(1, 900 / b); front = leinwand(b * q, H * q); front.b = b; front.h = H; const c = front.getContext("2d"); c.scale(q, q);
      const bank = (dx, dy, f, nr, r0) => { const n = Math.ceil(b / (r0 * 0.9)), P = []; for (let i = 0; i <= n; i += 1) { const t = i / n, auf = Math.min(1, t * 2.6); P.push([b * (0.07 + dx + 0.95 * t), H * (0.02 + 0.56 * Math.sqrt(auf)) + dy * auf + (streu(nr + i) - 0.5) * r0 * 0.5, r0 * (0.55 + 0.5 * streu(nr * 3 + i)) * (0.5 + 0.5 * auf)]); } c.fillStyle = f; c.beginPath(); c.moveTo(b * 1.1, -9); c.lineTo(P[0][0], -9); for (const [x, y] of P) c.lineTo(x, y); c.lineTo(b * 1.1, H * 0.5); c.fill(); kugeln(c, P, f); };
      bank(-0.03, H * 0.09, "rgba(222,224,236,.55)", 5, H * 0.2); bank(0, 0, "#767d97", 9, H * 0.2); bank(0.05, -H * 0.12, "#596079", 14, H * 0.21); bank(0.13, -H * 0.27, "#434a63", 23, H * 0.19); }
    kameraMalen(w, h, d);
  }
  // Was der Fotograf in den Händen hält: die alte Kamera von oben
  function kameraMalen(w, h, d) {
    kamera = leinwand(w * d, h * d); const c = kamera.getContext("2d"); c.scale(d, d); const s = view.seitlich, x = s ? view.x1 : 0, y = s ? 0 : view.y1, b = w - x, t = h - y;
    c.fillStyle = "rgba(20,10,25,.28)"; if (s) c.fillRect(x - 7, 0, 7, h); else c.fillRect(0, y - 7, w, 7);
    const v = s ? c.createLinearGradient(x, 0, w, 0) : c.createLinearGradient(0, y, 0, h); v.addColorStop(0, "#fbf7ee"); v.addColorStop(0.1, "#d9d3c6"); v.addColorStop(0.75, "#b3ab9c"); v.addColorStop(1, "#8f877a"); c.fillStyle = v; c.fillRect(x, y, b, t);
    c.fillStyle = "#2b2629"; if (s) { c.fillRect(w - 12, 0, 12, h); c.fillRect(x, 0, 3, h); } else { c.fillRect(0, h - 12, w, 12); c.fillRect(0, y, w, 3); } c.fillStyle = "rgba(255,255,255,.07)"; for (let i = 0; i < (s ? h : w) / 5; i += 1) { if (s) c.fillRect(w - 10 + (i % 3) * 3, i * 5, 1.5, 1.5); else c.fillRect(i * 5, h - 10 + (i % 3) * 3, 1.5, 1.5); }
    c.strokeStyle = "rgba(70,60,50,.35)"; c.lineWidth = 1; if (s) { c.beginPath(); c.moveTo(x + 9, 0); c.lineTo(x + 9, h); c.stroke(); } else { c.beginPath(); c.moveTo(0, y + 9); c.lineTo(w, y + 9); c.stroke(); for (const X of [0.05, 0.95]) { const k = w / 2 + (X - 0.5) * Math.min(w, 1100); if (w > 560) { c.fillStyle = "#9f978a"; oval(c, k, y + t * 0.5, t * 0.3, t * 0.3); c.fill(); c.strokeStyle = "rgba(50,40,35,.5)"; for (let i = 0; i < 28; i += 1) { const a = i / 28 * TAU; c.beginPath(); c.moveTo(k + Math.cos(a) * t * 0.25, y + t * 0.5 + Math.sin(a) * t * 0.25); c.lineTo(k + Math.cos(a) * t * 0.3, y + t * 0.5 + Math.sin(a) * t * 0.3); c.stroke(); } c.fillStyle = "#cfc8ba"; oval(c, k, y + t * 0.48, t * 0.23, t * 0.23); c.fill(); } } }
    // Fassung des Auslösers und Zählwerk
    const B = view.knopf, Z = view.zaehler; c.fillStyle = "rgba(40,30,30,.35)"; oval(c, B.x, B.y + 3, B.r * 1.22, B.r * 1.22); c.fill(); const e = c.createLinearGradient(B.x - B.r, B.y - B.r, B.x + B.r, B.y + B.r); e.addColorStop(0, "#fffdf6"); e.addColorStop(0.5, "#a9a193"); e.addColorStop(1, "#6e675c"); c.fillStyle = e; oval(c, B.x, B.y, B.r * 1.2, B.r * 1.2); c.fill(); c.fillStyle = "#3a3232"; oval(c, B.x, B.y, B.r * 1.02, B.r * 1.02); c.fill();
    c.fillStyle = "#8d8578"; c.beginPath(); c.roundRect(Z.x - 25, Z.y - 17, 50, 34, 9); c.fill(); c.fillStyle = "#1f1b1e"; c.beginPath(); c.roundRect(Z.x - 20, Z.y - 13, 40, 26, 6); c.fill();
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
  // Die Hochzeitsgesellschaft: wie jede und jeder aussieht
  // ---------------------------------------------------------------------------
  // n: Name auf der Tafel · h: Haut (0 hell bis 5 dunkel) · f: Kopfform · hs, hf:
  // Haar · k, kf, kz: Kleider und ihre Farben · b: Brille · bart · nase · alt: Falten
  const HAUT = ["#f8d8c0", "#f0c29e", "#dda67c", "#bd8055", "#925e3e", "#6b442f"];
  const AUSSEHEN = {
    lea: { n: "Trauzeugin Lea", h: 1, f: "oval", hs: "lang", hf: "#8a4b26", k: "kleid", kf: "#6f9a86", kz: "#8cb39f", lippen: 1, ohr: "#f2d27a" },
    beni: { n: "Trauzeuge Beni", h: 2, f: "eckig", hs: "welle", hf: "#2d221e", k: "anzug", kf: "#46607a", kz: "#d98a5b", bart: "stoppel", nase: "lang" },
    ruth: { n: "Mama Ruth", h: 0, f: "rund", hs: "bob", hf: "#b9652f", k: "kleid", kf: "#b4536a", kz: "#cf7488", lippen: 1, alt: 1, ohr: "#fff3d6" },
    kurt: { n: "Papa Kurt", h: 1, f: "birne", hs: "kranz", hf: "#8d8478", k: "anzug", kf: "#5d5348", kz: "#7ea0b8", bart: "schnauz", nase: "knolle", alt: 1 },
    anita: { n: "Mama Anita", h: 4, f: "oval", hs: "hoch", hf: "#241a18", k: "kleid", kf: "#d9a032", kz: "#f0c15e", lippen: 1, alt: 1, ohr: "#f2d27a" },
    mehmet: { n: "Papa Mehmet", h: 2, f: "eckig", hs: "kurz", hf: "#6c6460", k: "anzug", kf: "#3e4657", kz: "#a8433f", bart: "voll", nase: "haken", alt: 1 },
    werner: { n: "Onkel Werner", h: 0, f: "birne", hs: "kranz", hf: "#a57a4c", k: "hemd", kf: "#e9e1cf", kz: "#3f6f8f", b: "eckig", nase: "knolle", dick: 1 },
    jasmin: { n: "Cousine Jasmin", h: 3, f: "herz", hs: "pony", hf: "#2a1d2c", k: "kleid", kf: "#6b4f8a", kz: "#8a6dab", lippen: 1, strahn: "#e06aa0" },
    hans: { n: "Opa Hans", h: 0, f: "lang", hs: "glatze", hf: "#e7e3da", k: "anzug", kf: "#7b6a55", kz: "#5a7a52", bart: "schnauz", nase: "lang", b: "rund", alt: 2 },
    trudi: { n: "Oma Trudi", h: 1, f: "rund", hs: "dauer", hf: "#dfdbe4", k: "bluse", kf: "#8fa8c8", kz: "#f4f1ea", b: "rund", alt: 2, ohr: "#fff3d6", nase: "knolle" },
    amara: { n: "Oma Amara", h: 5, f: "rund", hs: "wickel", hf: "#c85a2e", k: "kleid", kf: "#c85a2e", kz: "#f0b43c", alt: 2, ohr: "#f2d27a", nase: "knolle" },
    roesli: { n: "Tante Rösli", h: 1, f: "herz", hs: "bob", hf: "#e2c27a", k: "kleid", kf: "#cf6d8e", kz: "#f3a9bd", hut: "#e0668c", lippen: 1, alt: 1 },
    vreni: { n: "Tante Vreni", h: 2, f: "oval", hs: "hoch", hf: "#5b3a2a", k: "kleid", kf: "#3f8f8a", kz: "#7cc0b4", hut: "#f0c64e", lippen: 1, alt: 1 },
    mia: { n: "Mia", h: 0, f: "kind", hs: "zoepfe", hf: "#d8a552", k: "kleid", kf: "#f2b8c6", kz: "#fff", kind: 1 },
    luca: { n: "Luca", h: 2, f: "kind", hs: "strubbel", hf: "#3b2a20", k: "latz", kf: "#f4efe2", kz: "#9a5a3c", kind: 1 },
    emil: { n: "Emil", h: 0, f: "kind", hs: "topf", hf: "#c9622e", k: "latz", kf: "#dfe9ee", kz: "#3f6f8f", kind: 1, sprossen: 1, b: "rund" },
    zoe: { n: "Zoé", h: 4, f: "kind", hs: "puffs", hf: "#271a17", k: "kleid", kf: "#f3cf58", kz: "#fff", kind: 1 },
    amir: { n: "Amir", h: 3, f: "kind", hs: "kurz", hf: "#221a18", k: "latz", kf: "#e8efe4", kz: "#56784e", kind: 1 },
    nino: { n: "Baby Nino", h: 1, f: "baby", hs: "flaum", hf: "#c08a4c", k: "wagen", kf: "#3f5f86", kz: "#f4efe2", baby: 1 },
    lina: { n: "Baby Lina", h: 4, f: "baby", hs: "flaum", hf: "#2a1c18", k: "wagen", kf: "#b85c4a", kz: "#f8efdc", baby: 1 },
    baeri: { n: "Bäri", hund: "baeri" }, waldi: { n: "Waldi", hund: "waldi" },
    flurin: { n: "Zwilling Flurin", h: 1, f: "kind", hs: "strubbel", hf: "#e0a43e", k: "latz", kf: "#f7f2e6", kz: "#b8433c", kind: 1, sprossen: 1, luecke: 1 },
    fadri: { n: "Zwilling Fadri", h: 1, f: "kind", hs: "strubbel", hf: "#e0a43e", k: "latz", kf: "#f7f2e6", kz: "#3d7a58", kind: 1, sprossen: 1, luecke: 1 },
    paul: { n: "Onkel Paul", h: 0, f: "lang", hs: "scheitel", hf: "#7a5a3c", k: "anzug", kf: "#6d7f52", kz: "#e0b04a", nase: "rot", alt: 1 },
    sepp: { n: "Vetter Sepp", h: 1, f: "eckig", hs: "scheitel", hf: "#5a3c28", k: "anzug", kf: "#86503c", kz: "#f0d9a8", b: "dick", nase: "haken" },
    edith: { n: "Tante Edith", h: 3, f: "oval", hs: "bob", hf: "#4a4048", k: "bluse", kf: "#a34a58", kz: "#f4e6d0", b: "dick", alt: 1, lippen: 1 },
    priya: { n: "Nachbarin Priya", h: 3, f: "herz", hs: "lang", hf: "#1f1717", k: "sari", kf: "#d2563c", kz: "#f2b544", lippen: 1, punkt: 1, ohr: "#f2d27a" },
    marco: { n: "Götti Marco", h: 1, f: "rund", hs: "glatze", hf: "#4a352a", k: "anzug", kf: "#7a3f52", kz: "#f0e6d4", bart: "voll", nase: "knolle", dick: 1 },
    kim: { n: "Kollegin Kim", h: 1, f: "herz", hs: "pony", hf: "#1d1a20", k: "kleid", kf: "#e27d5c", kz: "#f4a384", lippen: 1 },
    jonas: { n: "Kollege Jonas", h: 5, f: "eckig", hs: "locken", hf: "#1d1514", k: "anzug", kf: "#3f7a78", kz: "#f2d27a", bart: "ziege" },
    samuel: { n: "Götti Samuel", h: 4, f: "lang", hs: "kurz", hf: "#1f1715", k: "anzug", kf: "#b8895a", kz: "#4a5a7a", bart: "voll" },
    ines: { n: "Gotte Ines", h: 2, f: "oval", hs: "tuch", hf: "#c2a2c8", k: "kleid", kf: "#7d6a98", kz: "#a894c0", lippen: 1 },
    ueli: { n: "Tubist Ueli", h: 0, f: "birne", hs: "muetze", hf: "#8a5a34", k: "uniform", kf: "#2f4468", kz: "#e0b34a", bart: "schnauz", nase: "knolle", dick: 1, spielt: "tuba" },
    reto: { n: "Posaunist Reto", h: 1, f: "lang", hs: "muetze", hf: "#3a2a22", k: "uniform", kf: "#2f4468", kz: "#e0b34a", nase: "lang", spielt: "posaune" },
    heidi: { n: "Klarinettistin Heidi", h: 1, f: "rund", hs: "muetze", hf: "#d9b055", zopf: 1, k: "uniform", kf: "#2f4468", kz: "#e0b34a", lippen: 1, spielt: "klarinette" },
    nora: { n: "Trommlerin Nora", h: 4, f: "oval", hs: "muetze", hf: "#241a18", zopf: 1, k: "uniform", kf: "#2f4468", kz: "#e0b34a", lippen: 1, spielt: "trommel" },
    gian: { n: "Trompeter Gian", h: 2, f: "eckig", hs: "muetze", hf: "#2a201c", k: "uniform", kf: "#2f4468", kz: "#e0b34a", bart: "stoppel", spielt: "trompete" },
    kellner: { n: "Der Kellner", h: 2, f: "lang", hs: "welle", hf: "#2a201c", k: "kellner", kf: "#2b2f38", kz: "#f7f4ec", bart: "schnauz", nase: "lang" },
  };
  // Wer heiratet, entscheidet die Saat.
  const BRAUT = [{ h: 1, hs: "braut", hf: "#9a5a2c" }, { h: 4, hs: "braut", hf: "#241917" }, { h: 0, hs: "braut", hf: "#d8a552" }, { h: 3, hs: "braut", hf: "#2a1c1a" }].map((x, i) => ({ n: i % 2 ? "Die andere Braut" : "Die Braut", f: i % 2 ? "herz" : "oval", k: "braut", kf: "#fbf7ee", kz: "#e8dfd0", lippen: 1, ohr: "#fff3d6", ...x }));
  const MANN = [{ h: 1, hs: "scheitel", hf: "#4a3022" }, { h: 2, hs: "welle", hf: "#241b19", bart: "stoppel" }, { h: 4, hs: "kurz", hf: "#1f1614" }, { h: 0, hs: "locken", hf: "#b8632f" }].map((x, i) => ({ n: i % 2 ? "Der andere Bräutigam" : "Der Bräutigam", f: i % 2 ? "eckig" : "oval", k: "frack", kf: "#2c3242", kz: "#fbf7ee", ...x }));
  const PAARE = [[BRAUT[0], MANN[2]], [BRAUT[1], MANN[0]], [BRAUT[2], BRAUT[3]], [BRAUT[3], MANN[1]], [MANN[2], MANN[3]], [BRAUT[2], MANN[1]]];
  const einzeln = (x) => ({ ...x, n: x.k === "braut" ? "Die Braut" : "Der Bräutigam" });
  const PAAR = PAARE.map(([a, b]) => (a.k === b.k ? [{ ...a, n: einzeln(a).n }, { ...b, n: a.k === "braut" ? "Die andere Braut" : "Der andere Bräutigam" }] : [einzeln(a), einzeln(b)]));
  const aussehen = (W, wer) => (wer === "eins" ? PAAR[W.paar][0] : wer === "zwei" ? PAAR[W.paar][1] : AUSSEHEN[wer]);

  // Farben mischen und abdunkeln
  const rgb = (h) => { const x = h.length === 4 ? h.replace(/[^#]/g, "$&$&") : h, n = parseInt(x.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const MISCH = new Map();
  function misch(a, b, t) { const k = `${a}${b}${t}`; let f = MISCH.get(k); if (!f) { const p = rgb(a), q = rgb(b); f = `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("")}`; MISCH.set(k, f); } return f; }
  const dunkel = (f, t = 0.2) => misch(f, "#3a1a2c", t), hell = (f, t = 0.2) => misch(f, "#fff6e0", t);

  // ---------------------------------------------------------------------------
  // Der Kopf
  // ---------------------------------------------------------------------------
  /*
   * kopf(c, L, P) malt einen Kopf um den Nullpunkt, 1 hoch. P ist die Haltung:
   *   yaw   −1 nach links bis 1 nach rechts gedreht · pitch −1 hinauf bis 1 hinab
   *   gx gy wohin die Augen schauen · lid 0 offen bis 1 zu · braue −1 bis 1
   *   mund  −1 traurig bis 1 Lächeln · auf 0 zu bis 1 offen (lacht) · o: rund offen
   */
  const FORM = { oval: [0.395, 0.3, 0.5], rund: [0.435, 0.37, 0.47], birne: [0.39, 0.42, 0.5], eckig: [0.395, 0.37, 0.5], lang: [0.36, 0.29, 0.55], herz: [0.42, 0.25, 0.49], kind: [0.445, 0.36, 0.44], baby: [0.47, 0.43, 0.42] };
  function schaedel(c, F, w = 1) {
    const [a, b, h] = F; c.beginPath(); c.moveTo(0, -0.5);
    c.bezierCurveTo(a * 0.66 * w, -0.5, a * w, -0.34, a * w, -0.05); c.bezierCurveTo(a * w, 0.14, b * 1.04 * w, 0.26, b * 0.8 * w, h * 0.78); c.bezierCurveTo(b * 0.52 * w, h * 1.02, 0.1, h * 1.03, 0, h * 1.03);
    c.bezierCurveTo(-0.1, h * 1.03, -b * 0.52 * w, h * 1.02, -b * 0.8 * w, h * 0.78); c.bezierCurveTo(-b * 1.04 * w, 0.26, -a * w, 0.14, -a * w, -0.05); c.bezierCurveTo(-a * w, -0.34, -a * 0.66 * w, -0.5, 0, -0.5); c.closePath();
  }
  const oval = (c, x, y, rx, ry, w = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), w, 0, TAU); };
  const kugeln = (c, l, f) => { c.fillStyle = f; for (const [x, y, r] of l) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } };
  // Was hinter dem Kopf liegt: langes Haar, Dutt, Schleier
  function haarHinten(c, L, P) {
    const y = -P.yaw * 0.07, hf = L.hf, hd = dunkel(hf, 0.28);
    c.save(); c.translate(y, 0);
    if (L.hs === "braut") { // Schleier und Hochsteckfrisur
      c.fillStyle = "rgba(255,253,246,.82)"; c.beginPath(); c.moveTo(-0.3, -0.5); c.bezierCurveTo(-0.72, -0.2, -0.78, 0.7, -0.66, 1.25); c.lineTo(0.66, 1.25); c.bezierCurveTo(0.78, 0.7, 0.72, -0.2, 0.3, -0.5); c.closePath(); c.fill();
      c.strokeStyle = "rgba(190,176,160,.5)"; c.lineWidth = 0.018; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.42, -0.2); c.bezierCurveTo(s * 0.6, 0.3, s * 0.56, 0.8, s * 0.52, 1.22); c.stroke(); }
      c.fillStyle = hd; oval(c, 0, -0.14, 0.47, 0.46); c.fill();
    } else if (L.hs === "lang") { c.fillStyle = hd; c.beginPath(); c.moveTo(0, -0.58); c.bezierCurveTo(0.62, -0.58, 0.5, 0.2, 0.56, 0.78); c.quadraticCurveTo(0.3, 0.9, 0, 0.8); c.quadraticCurveTo(-0.3, 0.9, -0.56, 0.78); c.bezierCurveTo(-0.5, 0.2, -0.62, -0.58, 0, -0.58); c.fill(); }
    else if (L.hs === "pony" || L.hs === "bob") { const t = L.hs === "bob" ? 0.3 : 0.52; c.fillStyle = hd; c.beginPath(); c.moveTo(0, -0.58); c.bezierCurveTo(0.6, -0.58, 0.54, -0.05, 0.52, t); c.quadraticCurveTo(0.3, t + 0.13, 0, t + 0.04); c.quadraticCurveTo(-0.3, t + 0.13, -0.52, t); c.bezierCurveTo(-0.54, -0.05, -0.6, -0.58, 0, -0.58); c.fill(); }
    else if (L.hs === "hoch") { c.fillStyle = hd; oval(c, -P.yaw * 0.1, -0.56, 0.25, 0.22); c.fill(); oval(c, 0, -0.14, 0.45, 0.44); c.fill(); c.fillStyle = hell(hf, 0.14); oval(c, -P.yaw * 0.1 - 0.06, -0.61, 0.12, 0.09, -0.4); c.fill(); }
    else if (L.hs === "zoepfe") { for (const s of [-1, 1]) { kugeln(c, [[s * 0.55, 0.14, 0.15], [s * 0.6, 0.35, 0.13], [s * 0.6, 0.53, 0.1]], hd); c.fillStyle = "#e8607a"; oval(c, s * 0.5, 0.0, 0.075, 0.06); c.fill(); } }
    else if (L.hs === "puffs") { for (const s of [-1, 1]) { kugeln(c, [[s * 0.44, -0.42, 0.25]], hd); kugeln(c, [[s * 0.4, -0.48, 0.12]], hell(hf, 0.1)); c.fillStyle = "#f08a5a"; oval(c, s * 0.33, -0.3, 0.07, 0.05, s); c.fill(); } }
    else if (L.hs === "locken") kugeln(c, [[-0.38, -0.26, 0.2], [-0.2, -0.46, 0.2], [0.04, -0.52, 0.2], [0.26, -0.43, 0.2], [0.4, -0.22, 0.19], [-0.44, -0.04, 0.14], [0.45, 0, 0.13]], hd);
    else if (L.hs === "dauer") kugeln(c, [[-0.42, -0.2, 0.2], [-0.28, -0.44, 0.2], [0, -0.53, 0.21], [0.28, -0.44, 0.2], [0.43, -0.2, 0.2], [-0.48, 0.04, 0.16], [0.48, 0.04, 0.16], [-0.44, 0.22, 0.12], [0.44, 0.22, 0.12]], hd);
    else if (L.hs === "tuch") { c.fillStyle = dunkel(hf, 0.16); c.beginPath(); c.moveTo(0, -0.6); c.bezierCurveTo(0.62, -0.6, 0.52, 0.1, 0.56, 0.5); c.quadraticCurveTo(0.5, 0.86, 0, 0.9); c.quadraticCurveTo(-0.5, 0.86, -0.56, 0.5); c.bezierCurveTo(-0.52, 0.1, -0.62, -0.6, 0, -0.6); c.fill(); }
    else if (L.zopf) { c.strokeStyle = hd; c.lineWidth = 0.16; c.lineCap = "round"; c.beginPath(); c.moveTo(0.36, 0.1); c.quadraticCurveTo(0.56, 0.4, 0.46, 0.72); c.stroke(); }
    c.restore();
  }
  // Was vorn über der Stirn liegt
  function haarVorn(c, L, P, F) {
    const y = P.yaw, hf = L.hf, a = F[0], g1 = hell(hf, 0.16), s = y * 0.1, auf = -P.pitch * 0.07; c.save(); c.translate(s, auf); c.fillStyle = hf;
    const kappe = (tief, seite = 0) => { c.beginPath(); c.moveTo(-a - 0.03 - s, 0.02); c.bezierCurveTo(-a - 0.1 - s * 0.6, -0.42, -0.26, -0.62, 0.02, -0.6); c.bezierCurveTo(0.3, -0.62, a + 0.1 - s * 0.6, -0.42, a + 0.03 - s, 0.02); c.bezierCurveTo(a - 0.04, -0.12, a - 0.06, -0.2, 0.24 + seite, tief - 0.04); c.quadraticCurveTo(seite, tief, -0.24 + seite * 0.6, tief - 0.02); c.bezierCurveTo(-a + 0.06, -0.2, -a + 0.04, -0.12, -a - 0.03 - s, 0.02); c.fill(); };
    const glanz = () => { c.strokeStyle = g1; c.lineWidth = 0.045; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.27, -0.42); c.quadraticCurveTo(-0.12, -0.53, 0.06, -0.52); c.stroke(); };
    switch (L.hs) {
      case "kurz": kappe(-0.33); glanz(); break;
      case "scheitel": kappe(-0.3, 0.1); c.beginPath(); c.moveTo(-0.3, -0.4); c.bezierCurveTo(-0.1, -0.7, 0.34, -0.64, a + 0.03, -0.24); c.bezierCurveTo(0.2, -0.32, 0, -0.3, -0.3, -0.4); c.fill(); glanz(); break;
      case "welle": kappe(-0.34); c.beginPath(); c.moveTo(-0.34, -0.3); c.bezierCurveTo(-0.44, -0.72, 0.1, -0.84, 0.3, -0.62); c.bezierCurveTo(0.44, -0.5, 0.2, -0.36, 0.34, -0.3); c.bezierCurveTo(0.1, -0.4, -0.1, -0.34, -0.34, -0.3); c.fill(); c.strokeStyle = g1; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.22, -0.5); c.quadraticCurveTo(-0.04, -0.68, 0.16, -0.62); c.stroke(); break;
      case "strubbel": kappe(-0.28); c.beginPath(); c.moveTo(-0.42, -0.14); for (const [x, z] of [[-0.5, -0.4], [-0.34, -0.36], [-0.34, -0.62], [-0.16, -0.5], [-0.04, -0.72], [0.08, -0.52], [0.28, -0.66], [0.28, -0.44], [0.5, -0.46], [0.42, -0.14]]) c.lineTo(x, z); c.bezierCurveTo(0.2, -0.34, 0.02, -0.18, -0.08, -0.32); c.bezierCurveTo(-0.2, -0.2, -0.3, -0.24, -0.42, -0.14); c.fill(); break;
      case "topf": c.beginPath(); c.moveTo(-a - 0.05, 0.06); c.bezierCurveTo(-a - 0.14, -0.66, a + 0.14, -0.66, a + 0.05, 0.06); c.lineTo(a - 0.05, -0.04); c.quadraticCurveTo(a - 0.06, -0.18, 0.28, -0.19); c.lineTo(-0.28, -0.19); c.quadraticCurveTo(-a + 0.06, -0.18, -a + 0.05, -0.04); c.fill(); glanz(); break;
      case "lang": c.beginPath(); c.moveTo(-a - 0.07 - s, 0.34); c.bezierCurveTo(-a - 0.16, -0.2, -0.34, -0.64, 0.04, -0.6); c.bezierCurveTo(0.36, -0.62, a + 0.16, -0.2, a + 0.07 - s, 0.34); c.bezierCurveTo(a + 0.02, 0.06, 0.36, -0.16, 0.1, -0.44); c.bezierCurveTo(-0.1, -0.2, -a - 0.02, -0.1, -a - 0.07 - s, 0.34); c.fill(); glanz(); break;
      case "bob": c.beginPath(); c.moveTo(-a - 0.08 - s, 0.26); c.bezierCurveTo(-a - 0.18, -0.22, -0.34, -0.64, 0.02, -0.61); c.bezierCurveTo(0.36, -0.64, a + 0.18, -0.22, a + 0.08 - s, 0.26); c.bezierCurveTo(a - 0.02, 0.1, a - 0.01, -0.1, 0.3, -0.24); c.bezierCurveTo(0.1, -0.16, -0.16, -0.2, -0.26, -0.34); c.bezierCurveTo(-a + 0.02, -0.14, -a + 0.02, 0.1, -a - 0.08 - s, 0.26); c.fill(); glanz(); break;
      case "pony": c.beginPath(); c.moveTo(-a - 0.07 - s, 0.4); c.bezierCurveTo(-a - 0.16, -0.24, -0.34, -0.64, 0, -0.61); c.bezierCurveTo(0.34, -0.64, a + 0.16, -0.24, a + 0.07 - s, 0.4); c.bezierCurveTo(a - 0.02, 0.2, a - 0.02, 0, a - 0.06, -0.16); c.quadraticCurveTo(0, -0.24, -a + 0.06, -0.16); c.bezierCurveTo(-a + 0.02, 0, -a + 0.02, 0.2, -a - 0.07 - s, 0.4); c.fill(); glanz(); if (L.strahn) { c.strokeStyle = L.strahn; c.lineWidth = 0.06; c.beginPath(); c.moveTo(0.3, -0.46); c.quadraticCurveTo(a + 0.06, -0.1, a + 0.03 - s, 0.3); c.stroke(); } break;
      case "hoch": case "braut": kappe(-0.36, 0.06); glanz(); if (L.hs === "braut") { for (const [x, z, r] of [[-0.3, -0.5, 0.07], [-0.17, -0.57, 0.085], [-0.02, -0.6, 0.09], [0.14, -0.58, 0.085], [0.28, -0.51, 0.07]]) { kugeln(c, [[x, z, r]], "#fffaf0"); kugeln(c, [[x, z, r * 0.4]], "#f0c66a"); } } break;
      case "zoepfe": case "puffs": kappe(-0.32); c.strokeStyle = dunkel(hf, 0.3); c.lineWidth = 0.018; c.beginPath(); c.moveTo(0.01, -0.6); c.lineTo(0.01, -0.35); c.stroke(); break;
      case "locken": kugeln(c, [[-0.33, -0.3, 0.13], [-0.18, -0.42, 0.14], [0, -0.45, 0.14], [0.18, -0.42, 0.14], [0.33, -0.3, 0.13]], hf); kugeln(c, [[-0.2, -0.47, 0.05], [0, -0.51, 0.05]], g1); break;
      case "dauer": kugeln(c, [[-0.38, -0.2, 0.14], [-0.25, -0.36, 0.15], [-0.06, -0.43, 0.15], [0.14, -0.42, 0.15], [0.3, -0.32, 0.14], [0.4, -0.16, 0.13]], hf); kugeln(c, [[-0.28, -0.41, 0.06], [-0.08, -0.49, 0.06], [0.12, -0.48, 0.05]], g1); break;
      case "kranz": for (const q of [-1, 1]) { const x = q * (a + 0.01) - s; kugeln(c, [[x, -0.1, 0.1], [x + q * 0.02, 0.02, 0.09], [x - q * 0.03, -0.22, 0.075]], hf); } c.strokeStyle = hf; c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.2, -0.47); c.quadraticCurveTo(0.02, -0.57, 0.2, -0.45); c.stroke(); break;
      case "glatze": c.fillStyle = "rgba(255,255,255,.28)"; oval(c, -0.14 - s, -0.37, 0.12, 0.055, -0.5); c.fill(); break;
      case "flaum": c.strokeStyle = hf; c.lineWidth = 0.035; c.lineCap = "round"; for (const [x, w] of [[-0.05, -0.1], [0.02, 0.02], [0.08, 0.13]]) { c.beginPath(); c.moveTo(x * 0.6, -0.48); c.quadraticCurveTo(x, -0.58, x + w, -0.62); c.stroke(); } break;
      case "wickel": c.fillStyle = hf; c.beginPath(); c.moveTo(-a - 0.05, -0.14); c.bezierCurveTo(-a - 0.2, -0.76, a + 0.2, -0.8, a + 0.05, -0.14); c.quadraticCurveTo(0, -0.36, -a - 0.05, -0.14); c.fill(); kugeln(c, [[0.1, -0.68, 0.17], [-0.1, -0.7, 0.13]], dunkel(hf, 0.12)); c.strokeStyle = L.kz; c.lineWidth = 0.04; for (const d of [0, 0.13, 0.26]) { c.beginPath(); c.moveTo(-a - 0.04, -0.2 - d * 0.7); c.quadraticCurveTo(0, -0.42 - d, a + 0.04, -0.2 - d * 0.7); c.stroke(); } break;
      case "tuch": c.beginPath(); c.moveTo(0, -0.58); c.bezierCurveTo(0.56, -0.58, 0.5, 0.2, 0.34, 0.44); c.quadraticCurveTo(0.2, 0.62, 0, 0.62); c.quadraticCurveTo(-0.2, 0.62, -0.34, 0.44); c.bezierCurveTo(-0.5, 0.2, -0.56, -0.58, 0, -0.58); c.moveTo(0, -0.36); c.bezierCurveTo(-0.34, -0.36, -0.36, 0.06, -0.3, 0.24); c.quadraticCurveTo(-0.2, 0.5, 0, 0.5); c.quadraticCurveTo(0.2, 0.5, 0.3, 0.24); c.bezierCurveTo(0.36, 0.06, 0.34, -0.36, 0, -0.36); c.fill("evenodd"); c.strokeStyle = g1; c.lineWidth = 0.035; c.beginPath(); c.moveTo(-0.34, -0.3); c.quadraticCurveTo(-0.16, -0.5, 0.08, -0.5); c.stroke(); break;
      case "muetze": for (const q of [-1, 1]) kugeln(c, [[q * (a - 0.02) - s, -0.06, 0.075]], hf); c.fillStyle = L.kf; c.beginPath(); c.moveTo(-0.46, -0.3); c.bezierCurveTo(-0.66, -0.74, 0.66, -0.74, 0.46, -0.3); c.closePath(); c.fill(); c.fillStyle = hell(L.kf, 0.14); oval(c, -0.1, -0.56, 0.3, 0.07, -0.05); c.fill(); c.fillStyle = "#1c2438"; c.beginPath(); c.moveTo(-0.44, -0.3); c.quadraticCurveTo(0, -0.12, 0.44, -0.3); c.quadraticCurveTo(0.3, -0.13, 0, -0.12); c.quadraticCurveTo(-0.3, -0.13, -0.44, -0.3); c.fill(); c.strokeStyle = L.kz; c.lineWidth = 0.055; c.beginPath(); c.moveTo(-0.45, -0.33); c.quadraticCurveTo(0, -0.24, 0.45, -0.33); c.stroke(); kugeln(c, [[s * 0.6, -0.45, 0.06]], L.kz); break;
      default: break;
    }
    c.restore();
  }
  function auge(c, x, y, rx, ry, P, L, w) {
    const haut = HAUT[L.h], lid = clamp(P.lid, 0, 1);
    if (lid > 0.9) { c.strokeStyle = dunkel(haut, 0.62); c.lineWidth = 0.034; c.lineCap = "round"; const b = P.froh ? -1 : 1; c.beginPath(); c.moveTo(x - rx * w, y + 0.02); c.quadraticCurveTo(x, y + 0.02 + b * ry * 0.7, x + rx * w, y + 0.02); c.stroke(); if (L.lippen) { c.lineWidth = 0.02; for (const q of [-0.7, 0, 0.7]) { c.beginPath(); c.moveTo(x + q * rx * w, y + 0.03 + b * 0.03); c.lineTo(x + q * rx * 1.3 * w, y + 0.075 + b * 0.03); c.stroke(); } } return; }
    c.save(); oval(c, x, y, rx * w, ry); c.fillStyle = "#fffdf8"; c.fill(); c.clip();
    const px = x + P.gx * rx * w * 0.56, py = y + P.gy * ry * 0.5, r = rx * 0.58;
    oval(c, px, py, r * Math.sqrt(w), r); c.fillStyle = L.iris || (L.h > 2 ? "#3a2416" : "#4a3a2c"); c.fill(); oval(c, px, py, r * 0.62 * Math.sqrt(w), r * 0.62); c.fillStyle = "#16100e"; c.fill(); kugeln(c, [[px - r * 0.34, py - r * 0.4, r * 0.3]], "#fff");
    if (lid > 0.02) { c.fillStyle = dunkel(haut, 0.16); c.fillRect(x - rx, y - ry * 1.05, rx * 2, ry * 2.05 * lid); }
    if (P.kneif > 0.05) { c.fillStyle = haut; c.beginPath(); c.ellipse(x, y + ry * (1.9 - P.kneif * 0.62), rx * 1.5, ry, 0, 0, TAU); c.fill(); }
    c.restore();
    c.strokeStyle = dunkel(haut, 0.66); c.lineWidth = L.lippen ? 0.034 : 0.024; c.lineCap = "round"; c.beginPath(); c.ellipse(x, y - ry * (1 - 2 * lid) * 0.02, rx * w, ry * (1 - lid * 0.6), 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    if (L.lippen && lid < 0.5) { c.lineWidth = 0.024; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x + q * rx * w * 0.86, y - ry * 0.55); c.lineTo(x + q * rx * w * 1.2, y - ry * 0.95); c.stroke(); } }
  }
  function mund(c, x, y, P, L, w) {
    const haut = HAUT[L.h], lippe = L.lippen ? (L.h > 3 ? "#a83a44" : "#c8434f") : dunkel(haut, 0.5), b = (L.baby ? 0.12 : L.kind ? 0.15 : 0.165) * w, auf = clamp(P.auf, 0, 1);
    c.lineCap = "round"; c.lineJoin = "round";
    if (P.o > 0.05) { const r = 0.03 + P.o * 0.075; oval(c, x, y + 0.02 + P.o * 0.03, r * (1.05 - P.o * 0.1), r * (1 + P.o * 0.75)); c.fillStyle = "#5c1f28"; c.fill(); c.strokeStyle = lippe; c.lineWidth = 0.026; c.stroke(); if (P.o > 0.55) { c.fillStyle = "#d86a70"; oval(c, x, y + 0.05 + P.o * 0.085, r * 0.62, r * 0.45); c.fill(); } return; }
    if (auf < 0.06) { c.strokeStyle = lippe; c.lineWidth = L.lippen ? 0.046 : 0.034; c.beginPath(); c.moveTo(x - b, y - P.mund * 0.035); c.quadraticCurveTo(x, y + P.mund * 0.11, x + b, y - P.mund * 0.035); c.stroke(); return; }
    // Offen und lachend: Zähne oben, Zunge unten
    const klein = L.kind || L.baby, ob = y - P.mund * 0.045 * (1 + auf * 0.4) + (klein ? 0.03 * auf : 0), B = b * (1 + auf * 0.28), t = auf * (L.baby ? 0.17 : klein ? 0.21 : 0.235);
    const form = () => { c.beginPath(); c.moveTo(x - B, ob); c.quadraticCurveTo(x, ob + 0.05, x + B, ob); c.bezierCurveTo(x + B * 0.86, ob + t * 1.16, x - B * 0.86, ob + t * 1.16, x - B, ob); c.closePath(); };
    form(); c.fillStyle = "#67202b"; c.fill(); c.save(); c.clip(); c.fillStyle = "#e0767a"; oval(c, x, ob + t, B * 0.62, t * 0.42); c.fill();
    if (!L.baby) { const Z = B * (klein ? 0.78 : 0.94); c.fillStyle = "#fffef8"; c.beginPath(); c.moveTo(x - Z, ob - 0.02); c.lineTo(x + Z, ob - 0.02); c.lineTo(x + Z * 0.96, ob + t * 0.16); c.quadraticCurveTo(x, ob + 0.055 + t * 0.32, x - Z * 0.96, ob + t * 0.16); c.fill(); if (L.luecke) { c.fillStyle = "#67202b"; c.fillRect(x - 0.02, ob, 0.045, t * 0.6); } }
    c.restore(); form(); c.strokeStyle = lippe; c.lineWidth = L.lippen ? 0.032 : 0.022; c.stroke();
  }
  function brille(c, L, x, y, e, w1, w2) {
    const f = L.b === "dick" ? "#2a2326" : L.b === "eckig" ? "#5a3a2c" : "#a8823c", r = L.b === "dick" ? 0.152 : 0.142; c.strokeStyle = f; c.lineWidth = L.b === "dick" ? 0.042 : 0.026;
    for (const [q, w] of [[-1, w1], [1, w2]]) { const cx = x + q * e * (q < 0 ? w1 * 0.5 + 0.5 : w2 * 0.5 + 0.5); if (L.b === "eckig") { c.beginPath(); c.roundRect(cx - r * w, y - r * 0.86, 2 * r * w, r * 1.8, 0.05); } else oval(c, cx, y, r * w, r); c.fillStyle = "rgba(255,255,255,.13)"; c.fill(); c.stroke(); }
    c.beginPath(); c.moveTo(x - e + r * w1 * 0.9, y - 0.02); c.quadraticCurveTo(x, y - 0.06, x + e - r * w2 * 0.9, y - 0.02); c.stroke();
  }
  function kopf(c, L, P) {
    const F = FORM[L.f] || FORM.oval, haut = HAUT[L.h], a = F[0], yaw = clamp(P.yaw, -1, 1), ay = Math.abs(yaw), d = yaw < 0 ? -1 : 1, schief = yaw * 0.07;
    c.save(); haarHinten(c, L, P);
    // Ohren: Das nahe wandert ins Gesicht hinein, das ferne verschwindet.
    const ohr = (q) => { const fern = q === d && ay > 0.25; if (fern && ay > 0.6) return; const x = q * (a + 0.015) - yaw * (fern ? 0.1 : 0.2), y = 0.03 + P.pitch * -0.04; c.fillStyle = dunkel(haut, 0.08); oval(c, x, y, 0.085, 0.12); c.fill(); c.fillStyle = dunkel(haut, 0.26); oval(c, x, y + 0.005, 0.04, 0.065); c.fill(); if (L.ohr) kugeln(c, [[x, y + 0.155, 0.036]], L.ohr); };
    const bedeckt = ["lang", "bob", "pony", "tuch", "dauer"].includes(L.hs); if (!bedeckt) { ohr(-1); ohr(1); }
    c.save(); c.transform(1, 0, schief, 1, 0, 0);
    schaedel(c, F, 1 - ay * 0.03); c.fillStyle = haut; c.fill(); c.save(); c.clip();
    // Licht von links oben: rechts und unter dem Kinn ein Schatten
    c.fillStyle = dunkel(haut, 0.13); c.beginPath(); c.moveTo(0.5, -0.5); c.lineTo(0.6, 0.6); c.lineTo(-0.3, 0.62); c.bezierCurveTo(0.1, 0.5, a * 0.86, 0.3, a * 0.72, -0.1); c.bezierCurveTo(a * 0.68, -0.3, 0.2, -0.5, 0.5, -0.5); c.fill();
    c.restore();
    if (!bedeckt && ay > 0.35) { // das nahe Ohr liegt nun auf dem Kopf
      const q = -d, x = q * (a - 0.02) - yaw * 0.16; c.fillStyle = dunkel(haut, 0.1); oval(c, x, 0.04, 0.075, 0.115); c.fill(); c.fillStyle = dunkel(haut, 0.28); oval(c, x, 0.05, 0.034, 0.06); c.fill(); if (L.ohr) kugeln(c, [[x, 0.19, 0.036]], L.ohr);
    }
    const fx = yaw * 0.2, fy = P.pitch * 0.12, gross = L.baby ? 1.16 : L.kind ? 1.14 : 1, e = (L.baby ? 0.185 : 0.165) * (1 - ay * 0.24), ey = (L.kind || L.baby ? 0.03 : -0.02) + fy, rx = 0.108 * gross, ry = 0.132 * gross;
    const wl = 1 - Math.max(0, -yaw) * 0.42, wr = 1 - Math.max(0, yaw) * 0.42, mx = fx * 1.06, my = (L.baby ? 0.26 : 0.265) * (F[2] / 0.5) + fy * 0.9;
    // Wangen, Falten, Sommersprossen
    const rot = L.h > 3 ? "rgba(190,70,60,.22)" : "rgba(232,110,96,.3)"; c.fillStyle = P.rot ? "rgba(224,70,60,.5)" : rot; oval(c, fx - e * 1.45, ey + 0.17, 0.085 * wl, 0.06); c.fill(); oval(c, fx + e * 1.45, ey + 0.17, 0.085 * wr, 0.06); c.fill();
    if (L.sprossen) { c.fillStyle = "rgba(170,90,50,.55)"; for (const [x, y] of [[-0.25, 0.13], [-0.2, 0.17], [-0.16, 0.13], [0.16, 0.13], [0.2, 0.17], [0.25, 0.13]]) { oval(c, fx + x * (x < 0 ? wl : wr), ey + y, 0.014, 0.014); c.fill(); } }
    if (L.alt) { c.strokeStyle = dunkel(haut, 0.26); c.lineWidth = 0.016; c.lineCap = "round"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(mx + q * 0.2, my - 0.1); c.quadraticCurveTo(mx + q * 0.25, my - 0.02, mx + q * 0.22, my + 0.05); c.stroke(); if (L.alt > 1) { c.beginPath(); c.moveTo(fx + q * e - 0.07, ey + 0.16); c.quadraticCurveTo(fx + q * e, ey + 0.19, fx + q * e + 0.07, ey + 0.16); c.stroke(); } } if (L.alt > 1) { c.beginPath(); c.moveTo(fx - 0.12, ey - 0.3); c.quadraticCurveTo(fx, ey - 0.32, fx + 0.12, ey - 0.3); c.stroke(); } }
    // Bart unter der Nase und ums Kinn
    const bf = L.hs === "glatze" ? L.hf : dunkel(L.hf || "#000", 0.06);
    if (L.bart === "voll") { c.save(); schaedel(c, F); c.clip(); c.fillStyle = bf; c.beginPath(); c.moveTo(-0.6, 0.02); c.bezierCurveTo(mx - 0.34, 0.06, mx - 0.34, my - 0.1, mx - 0.13, my - 0.1); c.quadraticCurveTo(mx, my - 0.05, mx + 0.13, my - 0.1); c.bezierCurveTo(mx + 0.34, my - 0.1, mx + 0.34, 0.06, 0.6, 0.02); c.lineTo(0.6, 0.7); c.lineTo(-0.6, 0.7); c.closePath(); c.fill(); c.restore(); }
    else if (L.bart === "stoppel") { c.save(); schaedel(c, F); c.clip(); c.fillStyle = dunkel(haut, 0.17); oval(c, mx * 0.7, 0.46, 0.34, 0.27); c.fill(); c.restore(); } else if (L.bart === "ziege") { c.fillStyle = bf; oval(c, mx, my + 0.19, 0.1, 0.085); c.fill(); }
    mund(c, mx, my, P, L, 1 - ay * 0.16); if (P.zunge) { c.fillStyle = "#e0767a"; c.beginPath(); c.roundRect(mx - 0.06, my + 0.02, 0.12, 0.19, 0.06); c.fill(); c.strokeStyle = "#b8505c"; c.lineWidth = 0.014; c.beginPath(); c.moveTo(mx, my + 0.05); c.lineTo(mx, my + 0.14); c.stroke(); }
    if (L.bart === "schnauz") { c.fillStyle = bf; const y = my - 0.085 - P.auf * 0.02, B = 0.2 * (1 - ay * 0.14); c.beginPath(); c.moveTo(mx, y - 0.035); c.bezierCurveTo(mx + B * 0.4, y - 0.09, mx + B, y - 0.02, mx + B * 1.16, y + 0.07); c.quadraticCurveTo(mx + B * 0.5, y + 0.085, mx, y + 0.035); c.quadraticCurveTo(mx - B * 0.5, y + 0.085, mx - B * 1.16, y + 0.07); c.bezierCurveTo(mx - B, y - 0.02, mx - B * 0.4, y - 0.09, mx, y - 0.035); c.fill(); }
    auge(c, fx - e, ey, rx, ry, P, L, wl); auge(c, fx + e, ey, rx, ry, P, L, wr);
    // Brauen
    c.strokeStyle = L.hs === "tuch" || L.hs === "wickel" ? "#3a2622" : L.hs === "flaum" ? dunkel(haut, 0.25) : dunkel(L.hf, 0.22); c.lineWidth = L.lippen || L.kind || L.baby ? 0.034 : 0.052; c.lineCap = "round"; const br = ey - ry - 0.055 - P.braue * 0.05; for (const [q, w] of [[-1, wl], [1, wr]]) { const x = fx + q * e; c.beginPath(); c.moveTo(x - q * 0.085 * w, br + (P.zorn || 0) * 0.06 - (P.bang || 0) * 0.05); c.quadraticCurveTo(x, br - 0.035, x + q * 0.1 * w, br + 0.02 - (P.zorn || 0) * 0.03 + (P.bang || 0) * 0.04); c.stroke(); }
    if (L.b) brille(c, L, fx, ey, e, wl, wr); if (L.punkt) kugeln(c, [[fx, ey - 0.16, 0.026]], "#b8282c");
    // Nase: steht vor, dreht darum am weitesten mit
    const nx = fx * 1.5, ny = ey + 0.135, N = L.nase || "stups", nf = N === "rot" ? "#e88a74" : dunkel(haut, 0.16), nr = N === "knolle" || N === "rot" ? 0.082 : N === "stups" ? 0.05 : 0.06;
    if (!L.baby && (N === "lang" || N === "haken")) { c.fillStyle = nf; c.beginPath(); c.moveTo(fx * 1.1 - 0.02, ey - 0.03); c.quadraticCurveTo(nx + yaw * 0.06, ny - 0.03, nx + yaw * 0.05 + 0.055, ny + 0.03); c.quadraticCurveTo(nx, ny + 0.1, nx - 0.065, ny + 0.035); c.closePath(); c.fill(); }
    c.fillStyle = nf; oval(c, nx + yaw * 0.03, ny + (N === "haken" ? 0.03 : 0.01), (L.baby ? 0.038 : nr), (L.baby ? 0.03 : nr * 0.84)); c.fill(); c.fillStyle = hell(N === "rot" ? "#f0a48e" : haut, 0.25); oval(c, nx + yaw * 0.03 - nr * 0.3, ny - nr * 0.2, nr * 0.34, nr * 0.26); c.fill();
    haarVorn(c, L, P, F); c.restore(); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Körper: der Kopf liegt im Nullpunkt, der Boden bei H
  // ---------------------------------------------------------------------------
  function blume(c, x, y, r, f = "#fff6ec", m = "#f0b84a") { for (let i = 0; i < 5; i += 1) kugeln(c, [[x + Math.cos(i * 1.257) * r * 0.62, y + Math.sin(i * 1.257) * r * 0.62, r * 0.55]], f); kugeln(c, [[x, y, r * 0.36]], m); }
  function strauss(c, x, y, s = 1) { c.fillStyle = "#5d8a54"; for (let i = 0; i < 7; i += 1) { oval(c, x + Math.cos(i * 0.9) * 0.24 * s, y + Math.sin(i * 0.9) * 0.18 * s, 0.1 * s, 0.05 * s, i * 0.9); c.fill(); } [[-0.13, -0.05, "#f4a9b6"], [0.1, -0.09, "#fff3e6"], [0.02, 0.07, "#e9788c"], [-0.05, -0.15, "#fff3e6"], [0.17, 0.05, "#f6c9a8"], [-0.18, 0.08, "#fff3e6"]].forEach(([a, b, f]) => blume(c, x + a * s, y + b * s, 0.1 * s, f)); c.fillStyle = "#f4ead8"; c.beginPath(); c.moveTo(x - 0.06 * s, y + 0.16 * s); c.lineTo(x + 0.06 * s, y + 0.16 * s); c.lineTo(x + 0.09 * s, y + 0.4 * s); c.lineTo(x - 0.09 * s, y + 0.4 * s); c.fill(); }
  // Ein Arm: Schulter, Ellbogen, Hand
  function arm(c, L, x0, y0, x1, y1, x2, y2, f, dick = 0.2, hand = true) { c.strokeStyle = f; c.lineWidth = dick; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); if (hand) kugeln(c, [[x2, y2, dick * 0.52]], HAUT[L.h]); }
  const nackt = (L) => (L.k === "kleid" || L.k === "braut" || L.k === "sari" ? HAUT[L.h] : L.k === "latz" || L.k === "hemd" ? L.kf : L.k === "kellner" ? "#2b2f38" : L.kf);
  function rumpf(c, L, H, ganz, haltung) {
    const haut = HAUT[L.h], m = L.kind ? 0.8 : 1, d = L.dick ? 1.16 : 1, f = L.kf, fd = dunkel(f, 0.18), B = 0.56 * m * d, ys = L.kind ? 0.55 : 0.64, yt = ys + 1.16 * m, frau = ["kleid", "braut", "sari"].includes(L.k);
    if (L.k === "wagen") { wagen(c, L, H); return; }
    // Beine und Schuhe
    if (ganz) {
      if (frau && L.k !== "braut" && L.k !== "sari") { for (const q of [-1, 1]) { c.fillStyle = dunkel(haut, 0.06); c.fillRect(q * 0.17 * m - 0.07, H - 0.95, 0.14, 0.85); c.fillStyle = L.kind ? "#8a3f4c" : dunkel(f, 0.4); oval(c, q * 0.19 * m, H - 0.05, 0.14, 0.075); c.fill(); } }
      else if (!frau) { const hose = L.k === "latz" ? dunkel(L.kz, 0.1) : L.k === "hemd" ? "#5b5346" : L.k === "frack" || L.k === "kellner" ? "#272b38" : L.k === "uniform" ? "#25344f" : dunkel(f, 0.14); c.fillStyle = hose; c.beginPath(); c.moveTo(-B * 0.8, yt - 0.15); c.lineTo(B * 0.8, yt - 0.15); c.lineTo(B * 0.74, H - 0.12); c.lineTo(0.05, H - 0.12); c.lineTo(0, yt + 0.35); c.lineTo(-0.05, H - 0.12); c.lineTo(-B * 0.74, H - 0.12); c.closePath(); c.fill(); c.fillStyle = "rgba(20,10,30,.14)"; c.beginPath(); c.moveTo(B * 0.3, yt); c.lineTo(B * 0.8, yt - 0.15); c.lineTo(B * 0.74, H - 0.12); c.lineTo(B * 0.44, H - 0.12); c.fill(); c.fillStyle = "#3a2a24"; for (const q of [-1, 1]) { oval(c, q * B * 0.42, H - 0.06, 0.19 * m, 0.085); c.fill(); } }
    }
    // Hals
    c.fillStyle = dunkel(haut, 0.2); c.beginPath(); c.roundRect(-0.14 * m, 0.3, 0.28 * m, 0.42, 0.06); c.fill();
    // Rumpf
    const torso = (w1, w2, unten) => { c.beginPath(); c.moveTo(-0.15 * m, ys - 0.07); c.bezierCurveTo(-0.3 * m, ys - 0.02, -B * 0.98, ys, -B, ys + 0.24); c.bezierCurveTo(-B, ys + 0.5, -w1, yt - 0.5, -w1, yt - 0.3); c.lineTo(-w2, unten); c.quadraticCurveTo(0, unten + 0.1, w2, unten); c.lineTo(w1, yt - 0.3); c.bezierCurveTo(w1, yt - 0.5, B, ys + 0.5, B, ys + 0.24); c.bezierCurveTo(B * 0.98, ys, 0.3 * m, ys - 0.02, 0.15 * m, ys - 0.07); c.closePath(); };
    const armF = frau ? haut : L.k === "latz" || L.k === "hemd" ? dunkel(L.kf, 0.07) : dunkel(f, 0.1), aD = frau ? 0.17 * m : 0.23 * m * (L.dick ? 1.08 : 1), sx = B - 0.07, sy = ys + 0.18;
    const arme = () => { if (haltung === "frei") { arm(c, L, -sx, sy, -B - 0.16, sy + 0.5, -B * 0.96, sy + 0.96 * m, armF, aD); arm(c, L, sx, sy, B + 0.16, sy + 0.5, B * 0.96, sy + 0.96 * m, armF, aD); } else if (haltung === "vorn") { arm(c, L, -sx, sy, -B - 0.14, sy + 0.62 * m, -0.1, sy + 0.84 * m, armF, aD); arm(c, L, sx, sy, B + 0.14, sy + 0.62 * m, 0.08, sy + 0.86 * m, armF, aD); } };
    if (frau) {
      if (L.k === "braut") { torso(B * 0.66, ganz ? 0.98 : 0.8, ganz ? H - 0.02 : 2.2); c.fillStyle = f; c.fill(); c.save(); c.clip(); c.fillStyle = "rgba(160,140,170,.2)"; c.beginPath(); c.moveTo(0.12, ys); c.lineTo(1.2, ys); c.lineTo(1.2, H); c.lineTo(0.42, H); c.fill(); c.strokeStyle = "rgba(170,150,160,.4)"; c.lineWidth = 0.022; for (const q of [-0.6, -0.3, 0.05, 0.4, 0.66]) { c.beginPath(); c.moveTo(q * 0.3, yt - 0.25); c.quadraticCurveTo(q * 0.6, yt + 0.5, q * 1.25, H); c.stroke(); } c.restore(); c.fillStyle = "#efd9b0"; c.beginPath(); c.moveTo(-B * 0.66, yt - 0.34); c.quadraticCurveTo(0, yt - 0.26, B * 0.66, yt - 0.34); c.lineTo(B * 0.66, yt - 0.24); c.quadraticCurveTo(0, yt - 0.16, -B * 0.66, yt - 0.24); c.fill(); }
      else { torso(B * 0.68, ganz ? 0.62 * m : 0.55 * m, ganz ? H - 0.72 : 2.0); c.fillStyle = f; c.fill(); c.save(); c.clip(); if (L.k === "sari") { c.fillStyle = L.kz; c.beginPath(); c.moveTo(-B, ys); c.lineTo(-0.1, ys - 0.1); c.lineTo(0.8, yt + 0.3); c.lineTo(0.8, yt + 0.85); c.closePath(); c.fill(); c.strokeStyle = f; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.1, ys + 0.02); c.lineTo(0.8, yt + 0.42); c.stroke(); } else { c.fillStyle = L.kz; if (L.kind) { for (let i = 0; i < 14; i += 1) { oval(c, -0.5 + ((i * 0.37) % 1.05), ys + 0.25 + ((i * 0.53) % 1.9), 0.045, 0.045); c.fill(); } } else { c.globalAlpha = 0.5; c.fillRect(-0.8, yt - 0.34, 1.6, 0.12); c.globalAlpha = 1; } } c.fillStyle = "rgba(40,10,40,.13)"; c.beginPath(); c.moveTo(0.2, ys - 0.1); c.lineTo(1, ys - 0.1); c.lineTo(1, H); c.lineTo(0.3, H); c.quadraticCurveTo(0.1, yt - 0.2, 0.2, ys - 0.1); c.fill(); c.restore(); }
      // Ausschnitt
      c.fillStyle = haut; c.beginPath(); c.moveTo(-0.3 * m, ys - 0.03); c.quadraticCurveTo(0, ys + (L.kind ? 0.16 : 0.42), 0.3 * m, ys - 0.03); c.quadraticCurveTo(0.14, ys - 0.1, 0.13 * m, ys - 0.2); c.lineTo(-0.13 * m, ys - 0.2); c.quadraticCurveTo(-0.14, ys - 0.1, -0.3 * m, ys - 0.03); c.fill(); c.fillStyle = dunkel(haut, 0.2); c.beginPath(); c.moveTo(-0.13 * m, 0.4); c.lineTo(0.13 * m, 0.4); c.lineTo(0.13 * m, ys - 0.12); c.quadraticCurveTo(0, ys + 0.02, -0.13 * m, ys - 0.12); c.fill();
      if (!L.kind) { c.strokeStyle = L.ohr || "#f2d27a"; c.lineWidth = 0.022; c.beginPath(); c.moveTo(-0.17, ys - 0.1); c.quadraticCurveTo(0, ys + 0.16, 0.17, ys - 0.1); c.stroke(); }
      arme(); if (L.k === "braut" && haltung === "vorn") strauss(c, 0, sy + 0.72, 1.15); return;
    }
    torso(B * 0.86, B * 0.86, yt); c.fillStyle = f; c.fill(); c.save(); c.clip(); c.fillStyle = "rgba(20,10,35,.14)"; c.beginPath(); c.moveTo(0.3 * m, ys - 0.1); c.lineTo(1, ys - 0.1); c.lineTo(1, yt + 0.2); c.lineTo(0.34 * m, yt + 0.2); c.fill();
    if (L.k === "anzug" || L.k === "frack" || L.k === "kellner") {
      const weste = L.k === "anzug" ? dunkel(L.kz, 0.05) : "#fbf8f0"; c.fillStyle = "#fbf8f0"; c.beginPath(); c.moveTo(-0.17, ys - 0.14); c.lineTo(0.17, ys - 0.14); c.lineTo(0.02, yt - 0.1); c.lineTo(-0.02, yt - 0.1); c.fill();
      if (L.k === "anzug") { c.fillStyle = weste; c.beginPath(); c.moveTo(-0.05, ys - 0.02); c.lineTo(0.05, ys - 0.02); c.lineTo(0.075, yt - 0.36); c.lineTo(0, yt - 0.22); c.lineTo(-0.075, yt - 0.36); c.fill(); }
      c.fillStyle = hell(f, 0.1); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 0.15, ys - 0.12); c.lineTo(q * 0.34, ys + 0.1); c.lineTo(q * 0.25, ys + 0.26); c.lineTo(q * 0.02, yt - 0.12); c.closePath(); c.fill(); } c.strokeStyle = dunkel(f, 0.3); c.lineWidth = 0.018; c.beginPath(); c.moveTo(0, yt - 0.14); c.lineTo(0, yt + 0.1); c.stroke();
      c.restore(); if (L.k !== "anzug") { c.fillStyle = L.k === "frack" ? "#f4efe4" : "#23262e"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(0, ys - 0.02); c.lineTo(q * 0.16, ys - 0.1); c.lineTo(q * 0.16, ys + 0.08); c.fill(); } kugeln(c, [[0, ys - 0.01, 0.035]], dunkel(L.k === "frack" ? "#f4efe4" : "#23262e", 0.2)); }
      if (L.k === "frack") blume(c, -0.3, ys + 0.24, 0.085, "#fff3e6"); else if (L.k === "anzug") blume(c, -0.32 * d, ys + 0.27, 0.05, "#f7dfe2", "#e9a84a");
    } else if (L.k === "hemd") { c.strokeStyle = L.kz; c.lineWidth = 0.075; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 0.3, ys - 0.02); c.lineTo(q * 0.27, yt + 0.1); c.stroke(); } c.restore(); c.fillStyle = L.kz; c.beginPath(); c.moveTo(-0.055, ys - 0.06); c.lineTo(0.055, ys - 0.06); c.lineTo(0.09, yt - 0.2); c.lineTo(0, yt - 0.06); c.lineTo(-0.09, yt - 0.2); c.fill(); c.fillStyle = hell(f, 0.3); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(0, ys - 0.02); c.lineTo(q * 0.18, ys - 0.13); c.lineTo(q * 0.19, ys + 0.05); c.fill(); } }
    else if (L.k === "latz") { c.fillStyle = L.kz; c.fillRect(-0.06, ys, 0.02, 2); c.strokeStyle = L.kz; c.lineWidth = 0.07; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 0.22, ys - 0.05); c.lineTo(q * 0.2, yt + 0.1); c.stroke(); } c.restore(); c.fillStyle = L.kz; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(0, ys + 0.02); c.lineTo(q * 0.14, ys - 0.06); c.lineTo(q * 0.14, ys + 0.1); c.fill(); } }
    else if (L.k === "uniform") { c.restore(); c.fillStyle = L.kz; c.fillRect(-0.14, ys - 0.1, 0.28, 0.07); for (const q of [-1, 1]) { kugeln(c, [[q * 0.13, ys + 0.2, 0.034], [q * 0.13, ys + 0.44, 0.034], [q * 0.13, ys + 0.68, 0.034]], L.kz); c.beginPath(); c.ellipse(q * (B - 0.1), ys + 0.07, 0.16, 0.06, q * 0.35, 0, TAU); c.fill(); } c.strokeStyle = L.kz; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-B + 0.1, ys + 0.1); c.quadraticCurveTo(-0.3, ys + 0.55, -0.12, ys + 0.2); c.stroke(); }
    else { c.restore(); c.fillStyle = L.kz; c.beginPath(); c.moveTo(-0.2, ys - 0.1); c.quadraticCurveTo(0, ys + 0.3, 0.2, ys - 0.1); c.lineTo(0.24, ys + 0.1); c.quadraticCurveTo(0, ys + 0.44, -0.24, ys + 0.1); c.fill(); kugeln(c, [[0, ys + 0.24, 0.045]], "#f2d27a"); }
    arme();
  }
  // Der Kinderwagen
  function wagen(c, L, H) {
    const f = L.kf, y = 0.34; c.strokeStyle = "#6a5f58"; c.lineWidth = 0.05; c.lineCap = "round"; c.beginPath(); c.moveTo(-0.5, y + 0.9); c.lineTo(0.42, H - 0.3); c.moveTo(0.5, y + 0.9); c.lineTo(-0.42, H - 0.3); c.stroke();
    for (const q of [-1, 1]) { c.strokeStyle = "#4a4240"; c.lineWidth = 0.06; oval(c, q * 0.46, H - 0.27, 0.25, 0.25); c.stroke(); c.lineWidth = 0.02; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.moveTo(q * 0.46 + Math.cos(i * 0.785) * 0.24, H - 0.27 + Math.sin(i * 0.785) * 0.24); c.lineTo(q * 0.46 - Math.cos(i * 0.785) * 0.24, H - 0.27 - Math.sin(i * 0.785) * 0.24); c.stroke(); } kugeln(c, [[q * 0.46, H - 0.27, 0.05]], "#d9c9a8"); }
    c.fillStyle = dunkel(f, 0.35); c.beginPath(); c.ellipse(0, y - 0.32, 0.67, 0.79, 0, 0, TAU); c.fill(); c.fillStyle = dunkel(f, 0.12); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(q * 0.68, y - 0.2); c.bezierCurveTo(q * 0.74, y - 0.9, q * 0.3, y - 1.12, 0, y - 1.12); c.bezierCurveTo(q * 0.26, y - 0.98, q * 0.5, y - 0.8, q * 0.52, y - 0.1); c.fill(); }
    c.fillStyle = L.kz; oval(c, 0, y + 0.12, 0.56, 0.26); c.fill(); // Kissen und Decke
    c.fillStyle = f; c.beginPath(); c.moveTo(-0.72, y + 0.06); c.bezierCurveTo(-0.7, y + 0.95, -0.44, y + 1.12, 0, y + 1.12); c.bezierCurveTo(0.44, y + 1.12, 0.7, y + 0.95, 0.72, y + 0.06); c.quadraticCurveTo(0, y + 0.34, -0.72, y + 0.06); c.fill(); c.fillStyle = "rgba(20,10,35,.16)"; c.beginPath(); c.moveTo(0.3, y + 0.24); c.lineTo(0.72, y + 0.06); c.bezierCurveTo(0.7, y + 0.95, 0.44, y + 1.12, 0.05, y + 1.12); c.quadraticCurveTo(0.36, y + 0.8, 0.3, y + 0.24); c.fill();
    c.strokeStyle = L.kz; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.71, y + 0.14); c.quadraticCurveTo(0, y + 0.42, 0.71, y + 0.14); c.stroke(); for (let i = -2; i <= 2; i += 1) kugeln(c, [[i * 0.26, y + 0.56 - Math.abs(i) * 0.05, 0.035]], L.kz);
  }
  // Der Hund sitzt auf einem Hocker. Der Kopf dreht mit der Haltung.
  const HUND = { baeri: { f: "#2e2628", b: "#a65a2c", w: "#fbf5ea", ohr: 0.3 }, waldi: { f: "#8a4a26", b: "#b8713c", w: "#c98a54", ohr: 0.42 } };
  function hundKoerper(c, L, H) {
    const D = HUND[L.hund]; c.fillStyle = "#8a6238"; c.fillRect(-0.44, 1.64, 0.1, H - 1.64); c.fillRect(0.34, 1.64, 0.1, H - 1.64); c.fillStyle = "#6e4c2a"; c.fillRect(-0.4, 2.2, 0.8, 0.08); c.fillStyle = "#a87a48"; c.beginPath(); c.roundRect(-0.58, 1.52, 1.16, 0.17, 0.05); c.fill(); c.fillStyle = "#b8505c"; c.beginPath(); c.roundRect(-0.5, 1.42, 1, 0.14, 0.07); c.fill();
    c.fillStyle = D.f; c.beginPath(); c.moveTo(-0.26, 0.2); c.bezierCurveTo(-0.62, 0.7, -0.6, 1.46, -0.44, 1.46); c.lineTo(0.44, 1.46); c.bezierCurveTo(0.6, 1.46, 0.62, 0.7, 0.26, 0.2); c.fill(); c.fillStyle = D.w; c.beginPath(); c.moveTo(0, 0.24); c.bezierCurveTo(-0.3, 0.6, -0.2, 1.1, 0, 1.2); c.bezierCurveTo(0.2, 1.1, 0.3, 0.6, 0, 0.24); c.fill();
    for (const q of [-1, 1]) { c.fillStyle = dunkel(D.f, 0.1); c.beginPath(); c.roundRect(q * 0.17 - 0.1, 0.9, 0.2, 0.56, 0.09); c.fill(); c.fillStyle = D.w; oval(c, q * 0.17, 1.42, 0.13, 0.08); c.fill(); }
    c.fillStyle = "#c8434f"; for (const q of [-1, 1]) { c.beginPath(); c.moveTo(0, 0.44); c.lineTo(q * 0.22, 0.32); c.lineTo(q * 0.22, 0.58); c.fill(); } kugeln(c, [[0, 0.45, 0.055]], "#a8303c");
  }
  function hundKopf(c, L, P) {
    const D = HUND[L.hund], y = P.yaw, ay = Math.abs(y), d = y < 0 ? -1 : 1, fx = y * 0.26, fy = P.pitch * 0.1; c.save();
    const ohr = (q) => { c.save(); c.translate(q * 0.34 - y * 0.16, -0.26); c.rotate(-q * (0.22 + P.auf * 0.16) + y * 0.1); c.fillStyle = dunkel(D.f, 0.16); c.beginPath(); c.moveTo(-0.1, -0.06); c.bezierCurveTo(q * 0.3, -0.16, q * 0.34, D.ohr, q * 0.12, D.ohr + 0.18); c.bezierCurveTo(-q * 0.06, D.ohr + 0.16, -q * 0.1, 0.1, -0.1, -0.06); c.fill(); c.restore(); };
    ohr(d); c.fillStyle = D.f; c.beginPath(); c.moveTo(0, -0.46); c.bezierCurveTo(0.44, -0.46, 0.46, 0, 0.36, 0.2); c.bezierCurveTo(0.26, 0.42, -0.26, 0.42, -0.36, 0.2); c.bezierCurveTo(-0.46, 0, -0.44, -0.46, 0, -0.46); c.fill();
    c.fillStyle = D.w; c.beginPath(); c.moveTo(fx * 0.7, -0.45); c.bezierCurveTo(fx + 0.1, -0.3, fx + 0.06, -0.06, fx + 0.12, 0.06); c.lineTo(fx - 0.12, 0.06); c.bezierCurveTo(fx - 0.06, -0.06, fx - 0.1, -0.3, fx * 0.7, -0.45); c.fill();
    const sx = fx * 1.5, sy = 0.16 + fy; kugeln(c, [[fx - 0.2, 0.1 + fy, 0.1], [fx + 0.2, 0.1 + fy, 0.1]], D.b);
    if (P.auf > 0.15) { c.fillStyle = "#4a1f24"; oval(c, sx, sy + 0.2, 0.15, 0.07 + P.auf * 0.06); c.fill(); c.fillStyle = "#ec7c84"; c.beginPath(); c.roundRect(sx - 0.075 + y * 0.03, sy + 0.17, 0.15, 0.13 + P.auf * 0.17, 0.07); c.fill(); }
    c.fillStyle = D.w; oval(c, sx * 0.85, sy + 0.05, 0.25 - ay * 0.02, 0.17); c.fill(); c.fillStyle = dunkel(D.w, 0.12); oval(c, sx * 0.85 + 0.1, sy + 0.1, 0.12, 0.1); c.fill();
    const A = { h: 3, iris: "#5a3216" }, wl = 1 - Math.max(0, -y) * 0.4, wr = 1 - Math.max(0, y) * 0.4; for (const [q, w] of [[-1, wl], [1, wr]]) { const x = fx + q * 0.155, z = -0.1 + fy; if (P.lid > 0.9) { c.strokeStyle = "#120c0c"; c.lineWidth = 0.03; c.beginPath(); c.arc(x, z, 0.07, 0.3, 2.8); c.stroke(); } else { c.save(); oval(c, x, z, 0.1 * w, 0.115); c.fillStyle = "#fffdf6"; c.fill(); c.clip(); const X = x + P.gx * 0.05, Y = z + P.gy * 0.05; kugeln(c, [[X, Y, 0.066]], A.iris); kugeln(c, [[X, Y, 0.042]], "#120c0a"); kugeln(c, [[X - 0.022, Y - 0.026, 0.018]], "#fff"); c.fillStyle = D.f; c.fillRect(x - 0.12, z - 0.13, 0.24, 0.24 * P.lid); c.restore(); } kugeln(c, [[x + q * 0.01, z - 0.17, 0.045]], D.b); }
    c.fillStyle = "#171114"; c.beginPath(); c.roundRect(sx - 0.095, sy - 0.1, 0.19, 0.13, 0.06); c.fill(); c.fillStyle = "rgba(255,255,255,.55)"; oval(c, sx - 0.035, sy - 0.07, 0.03, 0.018); c.fill(); c.strokeStyle = "#171114"; c.lineWidth = 0.02; c.beginPath(); c.moveTo(sx, sy + 0.02); c.lineTo(sx, sy + 0.1); c.moveTo(sx - 0.12, sy + 0.1); c.quadraticCurveTo(sx - 0.05, sy + 0.17, sx, sy + 0.1); c.quadraticCurveTo(sx + 0.05, sy + 0.17, sx + 0.12, sy + 0.1); c.stroke();
    ohr(-d); c.restore();
  }
  // Der Hut, so gross, dass dahinter niemand zu sehen ist
  function hut(c, L, x, y, s, w) {
    const f = L.hut; c.save(); c.translate(x, y); c.rotate(w); c.scale(s, s); c.fillStyle = dunkel(f, 0.24); oval(c, 0, 0.1, 1.04, 0.24); c.fill(); c.fillStyle = f; c.beginPath(); c.moveTo(-0.5, 0.06); c.bezierCurveTo(-0.56, -0.9, 0.56, -0.9, 0.5, 0.06); c.closePath(); c.fill(); c.fillStyle = hell(f, 0.2); oval(c, -0.16, -0.5, 0.2, 0.1, -0.3); c.fill();
    c.fillStyle = f; c.beginPath(); c.ellipse(0, 0.05, 1.04, 0.2, 0, 0, TAU); c.fill(); c.fillStyle = dunkel(f, 0.42); c.beginPath(); c.moveTo(-0.5, -0.1); c.quadraticCurveTo(0, 0.08, 0.5, -0.1); c.lineTo(0.5, 0.05); c.quadraticCurveTo(0, 0.24, -0.5, 0.05); c.fill(); c.fillStyle = "rgba(255,255,255,.16)"; oval(c, -0.5, 0.0, 0.4, 0.07, -0.06); c.fill();
    // Federn und eine Blume
    for (const [a, l, q] of [[-0.5, 0.95, "#fff6ea"], [-0.16, 1.05, hell(f, 0.45)], [0.2, 0.86, "#fff6ea"]]) { c.save(); c.translate(0.36, -0.12); c.rotate(a + 0.25); c.fillStyle = q; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.24, -l * 0.4, -0.16, -l, 0.05, -l); c.bezierCurveTo(0.18, -l * 0.8, 0.14, -l * 0.3, 0, 0); c.fill(); c.strokeStyle = "rgba(90,60,70,.35)"; c.lineWidth = 0.02; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-0.05, -l * 0.5, 0.03, -l * 0.94); c.stroke(); c.restore(); }
    blume(c, 0.34, -0.1, 0.19, "#fff3e6"); blume(c, 0.16, 0, 0.12, "#f6c9a8"); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Haltung: wie jemand gerade dasteht und dreinschaut
  // ---------------------------------------------------------------------------
  // Was auf der Tafel und unter dem Foto steht, wenn er nicht geschaut hat
  const TAT = {
    umher: "schaute weg", schwatzt: "schwatzte", verliebt: "hatte nur Augen für jemand anderen", gaehnt: "gähnte", spielt: "spielte noch", schlaeft: "war eingenickt", hut: "hatte den Hut auf", handy: "schaute aufs Handy", zankt: "zankte",
    grimasse: "schnitt eine Grimasse", nase: "bohrte in der Nase", quengelt: "brüllte", wurst: "schaute zur Wurst", hinterher: "schaute dem Vogel nach", hinauf: "schaute der Rakete nach", haeppchen: "schaute den Häppchen nach", erschrickt: "war erschrocken", geniest: "hatte geniest", beleidigt: "war beleidigt",
  };
  const RUHE = { yaw: 0, pitch: 0, gx: 0, gy: 0, lid: 0, kneif: 0, braue: 0, mund: 0.6, auf: 0, o: 0, neig: 0, hoch: 0, zorn: 0, bang: 0 }, FELDER = Object.keys(RUHE);
  // Wohin die Haltung will. t: Sekunden, seit sie begann; u: Uhr des Bildes.
  function ziel(S, q, i, u) {
    const t = Math.max(0, S.tick - q.seit) / HZ, m = kern.miene(S, q), d = q.seite, w = u * 1.7 + i * 2.1, Z = { ...RUHE }, was = q.tut;
    if (q.schaut || m === 3) {
      if (m === 2) { Z.auf = (q.typ === "hund" ? 0.8 : 0.78) + 0.16 * Math.sin(w * 3.4); Z.mund = 1; Z.kneif = 0.42; Z.braue = 0.5; Z.neig = Math.sin(w * 1.5) * 0.035; Z.hoch = 0.04; }
      else if (m === 1) { Z.mund = 0.75; Z.braue = 0.25; Z.hoch = 0.05; Z.auf = q.typ === "hund" ? 0.2 : 0; }
      else if (m === 4) { const k = clamp((t * HZ - kern.muedeAb(q)) / 60, 0, 1); Z.pitch = -0.25 - k * 0.65; Z.lid = 0.55 + k * 0.45; Z.o = 0.3 + k * 0.7; Z.braue = 1; Z.bang = 1; Z.hoch = 0.04 + k * 0.08; Z.mund = 0; }
      else if (m === 5) { Z.lid = 1; Z.mund = 0.75; Z.hoch = 0.05; }
      else { Z.mund = -0.25; Z.lid = 0.3; Z.braue = -0.4; Z.neig = d * 0.1; Z.hoch = -0.05; Z.gx = d * 0.1; } // bald genug
      if (q.typ === "blinz" && m < 4) { const b = kern.blinzT(q, S.tick - q.seit); if (b > kern.BLINZ - kern.ZU - 14) Z.lid = 0.42; }
      return Z;
    }
    Z.hoch = -0.07; Z.mund = 0.1;
    if (was === "umher") { Z.yaw = d * 0.86; Z.gx = d * 0.95; Z.pitch = -0.1 + 0.12 * Math.sin(w * 0.5); Z.neig = d * 0.05; Z.mund = 0; }
    else if (was === "schwatzt") { Z.yaw = d * 0.84; Z.gx = d * 0.9; Z.auf = 0.25 + 0.3 * Math.max(0, Math.sin(w * 6)) * (0.6 + 0.4 * Math.sin(w * 1.1)); Z.mund = 0.5; Z.braue = 0.5 * Math.sin(w * 2.3); Z.neig = d * 0.12; }
    else if (was === "verliebt") { Z.yaw = d * 0.82; Z.gx = d * 0.9; Z.lid = 0.3; Z.mund = 0.95; Z.neig = d * 0.13; Z.rot = 1; }
    else if (was === "gaehnt") { const k = 0.72 + 0.28 * Math.sin(w * 1.4); Z.lid = 1; Z.o = k; Z.pitch = -0.35; Z.yaw = d * 0.22; Z.neig = d * 0.13; Z.braue = 0.9; }
    else if (was === "handy") { Z.pitch = 1; Z.gy = 0.95; Z.lid = 0.45; Z.yaw = d * 0.16; Z.mund = Math.sin(w * 0.7) > 0.2 ? 0.5 : -0.1; Z.braue = -0.2; }
    else if (was === "schlaeft") { const k = Math.sin(w * 0.9); Z.lid = 1; Z.pitch = 0.75 + 0.14 * k; Z.neig = d * (0.24 + 0.05 * k); Z.o = 0.26 + 0.12 * k; Z.hoch = -0.15; }
    else if (was === "hut") { Z.pitch = 0.8; Z.lid = 0.3; Z.gy = 0.7; Z.yaw = d * 0.12; Z.mund = 0.35; }
    else if (was === "zankt") { Z.yaw = d * 0.86; Z.gx = d; Z.zorn = 1; Z.braue = -0.4; Z.auf = 0.5 + 0.4 * Math.sin(w * 7); Z.mund = -0.5; Z.neig = d * (0.12 + 0.07 * Math.sin(w * 7)); }
    else if (was === "grimasse") { Z.gy = -1; Z.gx = d * 0.2; Z.yaw = d * 0.3; Z.pitch = -0.2; Z.zunge = 1; Z.auf = 0.35; Z.mund = 0.9; Z.neig = d * (0.14 + 0.05 * Math.sin(w * 5)); Z.braue = 0.9; }
    else if (was === "nase") { Z.yaw = d * 0.42; Z.gx = -d * 0.3; Z.gy = 0.9; Z.lid = 0.2; Z.pitch = 0.1; Z.mund = -0.2; Z.braue = 0.6; }
    else if (was === "quengelt") { Z.lid = 1; Z.auf = 0.94 + 0.06 * Math.sin(w * 9); Z.mund = -0.9; Z.braue = -0.1; Z.bang = 1; Z.rot = 1; Z.neig = Math.sin(w * 5) * 0.09; Z.yaw = Math.sin(w * 2.6) * 0.25; }
    else if (was === "wurst") { Z.yaw = d * 0.95; Z.gx = d; Z.pitch = -0.15; Z.auf = 0.5 + 0.3 * Math.sin(w * 8); Z.neig = d * 0.08; }
    else if (was === "spielt") { const k = Math.sin(u * 7 + i); Z.lid = 1; Z.braue = 0.5 + 0.4 * k; Z.pitch = 0.2; Z.neig = Math.sin(u * 3.5 + i) * 0.07; Z.rot = 1; Z.yaw = d * 0.14; Z.mund = 0; }
    else if (was === "erschrickt") { Z.yaw = d * 0.8; Z.gx = d * 0.7; Z.braue = 1.3; Z.o = 0.5; Z.neig = -d * 0.15; Z.bang = 1; }
    else if (was === "beleidigt") { Z.yaw = d * 0.78; Z.pitch = -0.5; Z.lid = 1; Z.zorn = 1; Z.braue = -0.2; Z.mund = -1; Z.neig = -d * 0.1; Z.hoch = 0.02; } // Nase hoch, Arme verschränkt
    else if (was === "geniest") { Z.lid = 1; Z.zorn = 1; Z.pitch = 0.9; Z.o = t < 0.4 ? 0.7 : 0.1; Z.neig = d * 0.1; Z.rot = 1; }
    else { const s = S.st, x = s && !s.weg ? clamp((s.x - q.x) * 0.5, -1, 1) : d * 0.5, auf = was !== "haeppchen"; Z.yaw = x * 0.85; Z.gx = x; if (auf) { Z.pitch = -1; Z.gy = -0.95; Z.o = 0.35; Z.braue = 0.8; } else { Z.gy = 0.2; Z.pitch = 0.1; Z.zunge = 0; Z.auf = 0.25; Z.mund = 0.7; } }
    return Z;
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // HALT: wie jeder gerade dasteht (läuft seiner Haltung nach); huepf: eben angetippt
  const HALT = []; let stand = null, abzug = null;
  function haltungen(S, dt) {
    for (let i = 0; i < S.leute.length; i += 1) {
      const q = S.leute[i], Z = ziel(S, q, i, state.zeit); let A = HALT[i]; if (S.aus && S.grund === "regen") Object.assign(Z, RUHE, { pitch: -0.5, gy: -0.8, o: i % 3 ? 0.5 : 0, braue: 1, bang: 1, mund: -0.4, neig: Math.sin(i * 2.3) * 0.08 });
      if (!A || A.q !== q) { A = HALT[i] = { ...Z, q, huepf: 0 }; continue; }
      const k = 1 - Math.exp(-dt * (q.schaut ? 34 : 15)); for (const n of FELDER) A[n] += (Z[n] - A[n]) * k; A.rot = Z.rot; A.zunge = Z.zunge; A.froh = Z.froh; if (A.huepf > 0) A.huepf = Math.max(0, A.huepf - dt * 5);
    }
  }
  // Köpfe und Körper liegen als fertige Bildchen bereit und werden nur neu
  // gemalt, wenn sich etwas daran ändert.
  // kopfMass, koerperMass: halbe Breite, oben, unten – so knapp, wie es die Gestalt erlaubt
  const kopfMass = (L) => (L.hund ? [0.78, 0.66, 0.66] : L.k === "braut" ? [0.84, 0.78, 1.28] : L.k === "wagen" ? [0.56, 0.68, 0.56] : L.hs === "zoepfe" || L.hs === "puffs" ? [0.78, 0.78, 0.68] : L.hs === "lang" || L.hs === "tuch" || L.zopf ? [0.68, 0.76, 0.96] : [0.68, 0.9, 0.72]);
  const koerperMass = (L, H) => [L.k === "braut" ? 1.04 : L.k === "wagen" ? 0.82 : L.dick ? 0.92 : 0.82, L.k === "wagen" ? 0.84 : -0.2, H + 0.06];
  function bildchen(name, [bx, oben, unten], schluessel, male) {
    const s = view.s * view.dpr * view.mal; let b = bilder.get(name); if (b && b.k === schluessel) return b; if (!b) { b = leinwand(Math.ceil(2 * bx * s), Math.ceil((oben + unten) * s)); b.c = b.getContext("2d"); b.m = [bx, oben, b.width / s, b.height / s]; bilder.set(name, b); } const c = b.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, b.width, b.height); c.setTransform(s, 0, 0, s, bx * s, oben * s); male(c); b.k = schluessel; return b;
  }
  const legeAuf = (b, dy, s) => g.drawImage(b, -b.m[0] * s, (dy - b.m[1]) * s, b.m[2] * s, b.m[3] * s);
  // Steht jemand gerade, liegt sein Bildchen auf ganzen Bildpunkten: Das rechnet sich viel schneller.
  function legeGerade(b, x, y, s) { const d = view.dpr * view.mal; g.save(); const m = g.getTransform(); g.setTransform(1, 0, 0, 1, Math.round(m.e + (x - b.m[0] * s) * d), Math.round(m.f + (y - b.m[1] * s) * d)); g.drawImage(b, 0, 0); g.restore(); }
  const stufen = (x, n) => Math.round(x * n) / n;
  function kopfBild(i, L, A) {
    const P = { yaw: stufen(A.yaw, 12), pitch: stufen(A.pitch, 7), gx: stufen(A.gx, 5), gy: stufen(A.gy, 4), lid: stufen(A.lid, 6), kneif: stufen(A.kneif, 3), braue: stufen(A.braue, 4), mund: stufen(A.mund, 5), auf: stufen(A.auf, 9), o: stufen(A.o, 7), zorn: stufen(A.zorn, 2), bang: stufen(A.bang, 2), zunge: A.zunge || 0, rot: A.rot || 0 };
    let k = ""; for (const n in P) k += `${P[n]}|`; return bildchen(`k${i}`, kopfMass(L), k, (c) => { if (L.hund) hundKopf(c, L, P); else kopf(c, L, P); });
  }
  function koerperBild(i, L, H, haltung) { return bildchen(`r${i}${haltung}`, koerperMass(L, H), "da", (c) => { if (L.hund) hundKoerper(c, L, H); else rumpf(c, L, H, true, haltung); }); }
  // Hält er etwas in den Händen, hängen die Arme nicht im Bildchen.
  const HAENDE = { handy: 1, nase: 1, spielt: 1, grimasse: 1, geniest: 1, hut: 1, beleidigt: 1 };
  function malePerson(S, i) {
    const q = S.leute[i], A = HALT[i], L = aussehen(S.W, q.wer), s = view.s, H = 3.35 - (q.y + q.r * K.REIHE), t = (S.tick - S.seit) / HZ, da = S.nr > 1 || t > 0 ? 1 - Math.pow(1 - clamp(t / 0.34, 0, 1), 3) : 1;
    const tut = q.schaut ? "" : q.tut, hu = A.huepf > 0 ? Math.sin(A.huepf * Math.PI) : 0, u = state.zeit, atem = Math.sin(u * 1.9 + i * 1.7) * 0.012, x = view.ox + (q.x + (1 - da) * (q.x < -0.01 ? -2.4 : q.x > 0.01 ? 2.4 : 0)) * s, y = view.oy + (q.y - Math.abs(Math.sin(t * 15 + i)) * 0.07 * (1 - da)) * s;
    const frei = tut && HAENDE[tut], haltung = L.hund || L.baby ? "" : frei ? "ohne" : q.schaut && q.typ !== "paar" && i % 3 === 0 ? "frei" : q.typ === "kind" || q.typ === "zwilling" ? "frei" : q.typ === "hut" && q.schaut ? "ohne" : "vorn";
    const k = koerperBild(i, L, H, haltung), kh = A.hoch * 0.55, gerade = Math.abs(A.neig) < 0.05 && hu === 0;
    g.save(); if (gerade) { legeGerade(k, x, y - kh * s, s); g.translate(x, y); } else { g.translate(x, y + H * s); g.rotate(A.neig * 0.28); g.scale(1 + hu * 0.05, 1 - hu * 0.06); g.translate(0, -H * s); legeAuf(k, -kh, s); }
    if (L.hund) { g.strokeStyle = HUND[L.hund].f; g.lineWidth = 0.13 * s; g.lineCap = "round"; const w = q.schaut ? Math.sin(u * 17) * 0.24 : Math.sin(u * 9) * 0.1; g.beginPath(); g.moveTo(0.42 * s, 1.34 * s); g.quadraticCurveTo(0.78 * s, 1.24 * s, (0.8 + w * 0.4) * s, (0.78 + w) * s); g.stroke(); }
    const hut2 = q.typ === "hut" && q.schaut; if (tut || hut2) { g.save(); g.scale(s, s); g.translate(0, -kh); if (hut2) { const c = Math.min(1, (S.tick - q.tipp) / 5); hut(g, L, lerp(0, 0.3, c), lerp(-0.4, 1.62, c), lerp(1, 0.56, c), lerp(0, -0.25, c)); arm(g, L, -0.5, 0.82, -0.72, 1.4, 0, 1.72, HAUT[L.h], 0.17); arm(g, L, 0.5, 0.82, 0.74, 1.3, 0.46, 1.66, HAUT[L.h], 0.17); } else dingVor(L, q, A, u, i); g.restore(); }
    // Der Kopf nickt und neigt sich um den Hals.
    g.translate(0, (0.42 - A.hoch - atem + A.pitch * 0.03 - hu * 0.09) * s); const kb = kopfBild(i, L, A); if (Math.abs(A.neig) < 0.012 && hu === 0) { g.translate(0, -0.42 * s); legeGerade(kb, 0, 0, s); } else { g.rotate(A.neig * 0.9); g.translate(0, -0.42 * s); legeAuf(kb, 0, s); }
    if (tut) { g.scale(s, s); dingDrauf(L, q, A, u, i); } g.restore();
  }
  // Was jemand vor der Brust hält
  function dingVor(L, q, A, u, i) {
    const f = nackt(L), B = L.dick ? 0.58 : L.kind ? 0.4 : 0.5, y0 = L.kind ? 0.72 : 0.82; if (q.tut === "handy") {
      // In den hinteren Reihen hält er es vors Kinn, sonst verdeckt es der Vordermann.
      const h = q.r ? 0.5 : 0; arm(g, L, -B, y0, -B - 0.18, 1.5 - h * 0.6, -0.12, 1.22 - h, f); arm(g, L, B, y0, B + 0.18, 1.5 - h * 0.6, 0.14, 1.24 - h, f); if (!h) telefon(L, u, i, 0.86);
    } else if (q.tut === "spielt") instrument(L, u, i, B, f);
    else if (q.tut === "hut") { arm(g, L, -B, y0, -B - 0.16, 1.36, -0.16, 1.5, f, 0.17); g.fillStyle = L.kz; g.beginPath(); g.roundRect(-0.26, 1.42, 0.56, 0.42, 0.1); g.fill(); g.strokeStyle = dunkel(L.kz, 0.3); g.lineWidth = 0.04; g.beginPath(); g.arc(0.02, 1.42, 0.16, Math.PI, 0); g.stroke(); arm(g, L, B, y0, B + 0.16, 1.3, 0.12 + 0.05 * Math.sin(u * 8), 1.44, f, 0.17); }
    else if (q.tut === "geniest") arm(g, L, -B, y0, -B - 0.1, 1.3, -B * 0.7, 1.6, f);
    else if (q.tut === "beleidigt") { const y = y0 + 0.5; for (const s of [-1, 1]) { const h = s < 0 ? 0 : 0.13, v = s < 0 ? f : hell(f, 0.1); arm(g, L, s * B, y0, s * (B + 0.16), y0 + 0.3, s * B * 0.94, y + 0.1, v, 0.21, false); arm(g, L, s * B * 0.94, y + 0.1, 0, y + 0.06 - h * 0.4, -s * B * 0.62, y - 0.07 + h * 0.5, v, 0.19); } }
  }
  function telefon(L, u, i, y) {
    g.fillStyle = "rgba(170,210,255,.22)"; g.beginPath(); g.moveTo(-0.14, y + 0.12); g.lineTo(-0.5, y - 0.76); g.lineTo(0.5, y - 0.76); g.lineTo(0.16, y + 0.12); g.fill(); g.fillStyle = "#1c1d24"; g.beginPath(); g.roundRect(-0.17, y, 0.34, 0.5, 0.05); g.fill(); kugeln(g, [[-0.09, y + 0.08, 0.035]], "#6a7088"); kugeln(g, [[-0.15 + 0.02 * Math.sin(u * 9 + i), y + 0.34, 0.07], [0.16, y + 0.38, 0.07]], HAUT[L.h]);
  }
  // … und was er vors Gesicht oder auf den Kopf nimmt
  function dingDrauf(L, q, A, u, i) {
    const f = nackt(L), d = A.yaw; if (q.tut === "hut") hut(g, L, 0, -0.34, 1.02, 0.02 + Math.sin(u * 1.3 + i) * 0.03);
    else if (q.tut === "handy") { if (q.r) telefon(L, u, i, 0.38); }
    else if (q.tut === "nase") { arm(g, L, 0.36, 0.78, 0.66, 0.86, d * 0.33 + 0.06, 0.28, f, 0.17); g.strokeStyle = HAUT[L.h]; g.lineWidth = 0.06; g.beginPath(); g.moveTo(d * 0.33 + 0.05, 0.26); g.lineTo(d * 0.33 + 0.012 + 0.012 * Math.sin(u * 7), 0.16); g.stroke(); }
    else if (q.tut === "grimasse") { for (const s of [-1, 1]) { arm(g, L, s * 0.38, 0.8, s * 0.86, 0.5, s * 0.5, 0.02, f, 0.16); g.strokeStyle = HAUT[L.h]; g.lineWidth = 0.055; for (const w of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(s * 0.5, 0); g.lineTo(s * (0.56 + 0.1 * Math.cos(w)), -0.1 - 0.1 * Math.cos(w * 1.4) + w * 0.1 + 0.03 * Math.sin(u * 9 + w * 4)); g.stroke(); } } }
    else if (q.tut === "geniest") { g.fillStyle = "#fbfaf4"; g.beginPath(); g.moveTo(-0.24, 0.1); g.quadraticCurveTo(0, -0.02, 0.24, 0.08); g.lineTo(0.3, 0.42); g.quadraticCurveTo(0, 0.5, -0.27, 0.4); g.closePath(); g.fill(); g.strokeStyle = "rgba(120,120,150,.4)"; g.lineWidth = 0.02; g.beginPath(); g.moveTo(-0.1, 0.1); g.lineTo(-0.14, 0.38); g.moveTo(0.1, 0.1); g.lineTo(0.12, 0.4); g.stroke(); arm(g, L, 0.5, 0.82, 0.82, 0.74, 0.18, 0.34, f, 0.19); }
    else if (q.tut === "quengelt") { g.fillStyle = "rgba(140,200,240,.9)"; for (const s of [-1, 1]) { const t = (u * 1.7 + (s > 0 ? 0.5 : 0) + i * 0.3) % 1; oval(g, s * (0.26 + t * 0.12), 0.08 + t * 0.34, 0.035, 0.055); g.fill(); } }
    else if (q.tut === "schlaeft") { const k = (u * 0.5 + i * 0.37) % 1; g.fillStyle = "rgba(200,230,245,.55)"; oval(g, d * 0.3 + 0.05, 0.2, 0.05 + 0.07 * Math.sin(k * Math.PI), 0.05 + 0.07 * Math.sin(k * Math.PI)); g.fill(); }
    else if (q.tut === "spielt") instrumentVorn(L, u, i);
  }
  const GOLD = "#e3b344", GOLDD = "#b07f26", GOLDH = "#fbe3a0";
  function trichter(x, y, r, w) { g.save(); g.translate(x, y); g.rotate(w); g.fillStyle = GOLD; oval(g, 0, 0, r, r * 0.82); g.fill(); g.fillStyle = "#8a5f1c"; oval(g, 0.02, 0.03, r * 0.72, r * 0.58); g.fill(); g.strokeStyle = GOLDH; g.lineWidth = r * 0.1; g.beginPath(); g.ellipse(0, 0, r * 0.93, r * 0.76, 0, 3.4, 5.2); g.stroke(); g.restore(); }
  function rohr(l, b, f = GOLD) { g.strokeStyle = GOLDD; g.lineCap = "round"; g.lineJoin = "round"; g.lineWidth = b * 1.3; g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.strokeStyle = f; g.lineWidth = b * 0.86; g.stroke(); }
  function instrument(L, u, i, B, f) {
    if (L.spielt === "tuba") { g.strokeStyle = GOLDD; g.lineWidth = 0.3; oval(g, 0.02, 1.35, 0.38, 0.46); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 0.2; g.stroke(); rohr([[0.4, 1.3], [0.6, 0.3], [0.68, -0.1]], 0.26); trichter(0.72, -0.32, 0.46, 0.2); arm(g, L, -B, 0.82, -0.84, 1.3, -0.26, 1.4, f); arm(g, L, B, 0.82, 0.8, 1.5, 0.3, 1.62, f); }
    else if (L.spielt === "trommel") { arm(g, L, -B, 0.82, -0.8, 1.2, -0.36, 1.26, f); arm(g, L, B, 0.82, 0.8, 1.2, 0.36, 1.26, f); g.fillStyle = "#c8434f"; g.fillRect(-0.46, 1.5, 0.92, 0.5); g.fillStyle = "#f7efdc"; oval(g, 0, 1.5, 0.46, 0.13); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 0.05; oval(g, 0, 1.5, 0.46, 0.13); g.stroke(); oval(g, 0, 2, 0.46, 0.13); g.stroke(); g.strokeStyle = "#e9c48c"; g.lineWidth = 0.05; for (const s of [-1, 1]) { const k = Math.max(0, Math.sin(u * 14 + (s > 0 ? Math.PI : 0))) * 0.24; g.beginPath(); g.moveTo(s * 0.36, 1.26); g.lineTo(s * 0.1, 1.46 - k); g.stroke(); } }
  }
  function instrumentVorn(L, u, i) {
    const f = L.kf, mx = 0.02, my = 0.27; if (L.spielt === "posaune") { const z = 0.5 + 0.28 * Math.sin(u * 3.1 + i); rohr([[mx, my], [mx - 0.1, my + 0.3 + z * 0.9], [mx + 0.12, my + 0.32 + z * 0.9], [mx + 0.16, my - 0.02]], 0.06); trichter(mx + 0.34, my + 0.42, 0.25, 0.4); arm(g, L, -0.5, 0.82, -0.7, 0.9, mx - 0.06, my + 0.3 + z * 0.75, f, 0.19); arm(g, L, 0.5, 0.82, 0.74, 0.82, mx + 0.16, my + 0.16, f, 0.19); }
    else if (L.spielt === "trompete") { rohr([[mx, my], [mx - 0.02, my + 0.34], [mx + 0.14, my + 0.36], [mx + 0.14, my + 0.08]], 0.055); trichter(mx, my + 0.42, 0.24, 0); arm(g, L, -0.5, 0.82, -0.8, 0.72, mx - 0.1, my + 0.17, f, 0.19); arm(g, L, 0.5, 0.82, 0.8, 0.72, mx + 0.16, my + 0.15, f, 0.19); }
    else if (L.spielt === "klarinette") { rohr([[mx, my], [mx + 0.02, my + 0.86]], 0.085, "#2a2428"); g.strokeStyle = "#cfd3da"; g.lineWidth = 0.03; for (let k = 1; k < 5; k += 1) { g.beginPath(); g.moveTo(mx - 0.04, my + k * 0.16); g.lineTo(mx + 0.07, my + k * 0.16); g.stroke(); } g.fillStyle = "#1d191c"; oval(g, mx + 0.02, my + 0.9, 0.1, 0.05); g.fill(); arm(g, L, -0.5, 0.82, -0.72, 1.0, mx - 0.06, my + 0.34, f, 0.19); arm(g, L, 0.5, 0.82, 0.72, 1.2, mx + 0.08, my + 0.58, f, 0.19); }
    else if (L.spielt === "tuba") { g.strokeStyle = GOLDD; g.lineWidth = 0.08; g.beginPath(); g.moveTo(mx, my + 0.02); g.quadraticCurveTo(mx + 0.3, my + 0.2, 0.34, 1.0); g.stroke(); kugeln(g, [[mx, my + 0.02, 0.07]], GOLD); }
  }

  // Was durchs Bild will
  function maleVogel(S, f) {
    const s = S.st, t = S.tick + f - s.seit, u = view.s, x = lerp(s.px, s.x, f), an = clamp(t / 84, 0, 1), y0 = -(S.reihen - 1) * K.REIHE - 1.02, weg = s.weg ? (S.tick + f - s.weg) / 50 : 0, y = y0 - Math.pow(1 - an, 1.6) * 3 - weg * weg * 5 + Math.sin(t * 0.13) * 0.09, X = x + (1 - an) * -s.d * 0.5 + weg * s.d * 1.6, schlag = Math.sin(t * (s.weg ? 0.9 : 0.42)), ort = kern.ortVon(S.nr), [a, b, c] = ort === "see" || ort === "kirche" || ort === "dorf" ? ["#f8f6f2", "#a9b2c0", "#f0a53a"] : ["#2c2a36", "#45424f", "#e9b53e"];
    g.save(); g.translate(view.ox + X * u, view.oy + y * u); g.scale(u * 0.86 * s.d, u * 0.86); g.rotate(-0.12 - weg * 0.5); g.lineCap = "round"; g.fillStyle = b; g.beginPath(); g.moveTo(0.1, -0.06); g.quadraticCurveTo(-0.15, -0.3 - schlag * 0.62, -0.62, -0.18 - schlag * 0.9); g.quadraticCurveTo(-0.3, 0.02, -0.2, 0.06); g.fill();
    g.fillStyle = a; g.beginPath(); g.moveTo(-0.62, 0.02); g.quadraticCurveTo(-0.1, -0.24, 0.3, -0.13); g.bezierCurveTo(0.46, -0.3, 0.66, -0.16, 0.56, 0.0); g.quadraticCurveTo(0.3, 0.26, -0.1, 0.2); g.lineTo(-0.66, 0.16); g.fill(); g.fillStyle = b; g.beginPath(); g.moveTo(0.16, -0.04); g.quadraticCurveTo(-0.05, -0.2 - schlag * 0.7, -0.44, -0.1 - schlag * 1.05); g.quadraticCurveTo(-0.16, 0.08, -0.08, 0.1); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(0.55, -0.14); g.lineTo(0.84, -0.03); g.lineTo(0.54, 0.0); g.fill(); kugeln(g, [[0.46, -0.11, 0.06]], "#fff"); kugeln(g, [[0.475, -0.105, 0.034]], "#15121a"); g.restore();
  }
  function maleSchaf(S, f) {
    const s = S.st, u = view.s, x = lerp(s.px, s.x, f), t = (S.tick + f) / HZ, steht = s.halt > 0 && !s.weg && s.halt < 270, k = steht ? 0 : t * (s.weg ? 22 : 9), kau = steht ? Math.sin(t * 11) : 0; g.save(); g.translate(view.ox + x * u, view.oy + (0.95 + Math.abs(Math.sin(k)) * -0.07 - (s.weg ? 0.1 : 0)) * u); g.scale(u * s.d * 1.12, u * 1.12);
    g.strokeStyle = "#4a3a38"; g.lineWidth = 0.17; g.lineCap = "round"; for (const [a, q] of [[-0.66, 0], [-0.34, 2.2], [0.3, 1.1], [0.6, 3.3]]) { g.beginPath(); g.moveTo(a, 0.6); g.lineTo(a + Math.sin(k + q) * 0.2, 1.72); g.stroke(); }
    const W = [[-0.72, 0.1, 0.42], [-0.5, -0.32, 0.4], [-0.1, -0.46, 0.42], [0.34, -0.38, 0.4], [0.62, -0.02, 0.38], [0.4, 0.4, 0.4], [-0.06, 0.52, 0.42], [-0.52, 0.44, 0.4]]; kugeln(g, W.map(([a, b, r]) => [a + 0.03, b + 0.07, r]), "#cdbfa6"); kugeln(g, W, "#f6efdf"); g.fillStyle = "#f6efdf"; oval(g, 0, 0.06, 0.8, 0.5); g.fill(); g.strokeStyle = "rgba(170,150,120,.5)"; g.lineWidth = 0.035; for (const [a, b] of [[-0.5, -0.1], [-0.1, -0.2], [0.24, 0.02], [-0.3, 0.26], [0.1, 0.3]]) { g.beginPath(); g.arc(a, b, 0.11, 0.4, 3.4); g.stroke(); }
    // Kopf: schaut in die Kamera und kaut am Brautstrauss
    g.translate(0.98, -0.32 + (steht ? 0.05 : 0)); g.rotate(Math.sin(t * 2) * 0.05); g.fillStyle = "#3a2f33"; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(q * 0.34, -0.1, 0.2, 0.09, q * 0.4, 0, TAU); g.fill(); } g.fillStyle = "#4a3d40"; g.beginPath(); g.ellipse(0, 0.06, 0.25, 0.4, 0, 0, TAU); g.fill(); kugeln(g, [[-0.12, -0.32, 0.15], [0.06, -0.36, 0.16], [0.18, -0.28, 0.12]], "#f6efdf"); for (const q of [-1, 1]) { g.fillStyle = "#fbf3dc"; oval(g, q * 0.13, -0.04, 0.085, 0.07); g.fill(); g.fillStyle = "#1a1416"; g.fillRect(q * 0.13 - 0.05, -0.065, 0.1, 0.05); } g.fillStyle = "#2a2124"; oval(g, 0, 0.36, 0.17, 0.11); g.fill();
    if (s.halt > 0) { g.strokeStyle = "#5d8a54"; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.1, 0.38 + kau * 0.02); g.lineTo(0.4, 0.5 + kau * 0.05); g.stroke(); blume(g, 0.44, 0.5 + kau * 0.06, 0.13, "#f4a9b6"); } g.fillStyle = "#e3b344"; g.beginPath(); g.moveTo(-0.34, 0.5); g.lineTo(-0.12, 0.5); g.lineTo(-0.06, 0.78); g.lineTo(-0.4, 0.78); g.fill(); g.restore();
  }
  function maleKellner(S, f) {
    const s = S.st, u = view.s * 1.22, x = lerp(s.px, s.x, f), t = (S.tick + f) / HZ, L = AUSSEHEN.kellner, k = t * (s.weg ? 20 : 8), X = view.ox + x * view.s, Y = view.oy + (-0.62 - Math.abs(Math.sin(k)) * 0.06) * view.s, alt = view.s; g.save(); g.translate(X, Y); g.scale(u, u); g.rotate(s.d * (s.weg ? 0.16 : 0.03)); rumpf(g, L, 3.5, true, "ohne"); arm(g, L, -s.d * 0.48, 0.82, -s.d * 0.7, 1.3, -s.d * 0.4, 1.66 + Math.sin(k) * 0.06, L.kf, 0.22);
    kopf(g, L, { ...RUHE, yaw: s.d * 0.8, gx: s.d, mund: s.weg ? -0.4 : 0.5, braue: s.weg ? 1 : 0.2, o: s.weg ? 0.5 : 0, auf: 0 }); arm(g, L, s.d * 0.48, 0.82, s.d * 1.0, 1.0, s.d * 0.86, 0.42, L.kf, 0.22); g.fillStyle = "#b9bec9"; oval(g, s.d * 0.9, 0.3, 0.62, 0.1); g.fill(); g.fillStyle = "#eef1f6"; oval(g, s.d * 0.9, 0.27, 0.62, 0.09); g.fill();
    for (let i = 0; i < 5; i += 1) { const a = s.d * 0.9 + (i - 2) * 0.22, w = Math.sin(k + i) * 0.02; if (i % 2) { g.fillStyle = "rgba(250,225,140,.9)"; g.fillRect(a - 0.05, -0.06 + w, 0.1, 0.2); g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 0.022; g.strokeRect(a - 0.06, -0.14 + w, 0.12, 0.28); g.beginPath(); g.moveTo(a, 0.14); g.lineTo(a, 0.26); g.stroke(); } else { g.fillStyle = "#d9a25c"; g.beginPath(); g.roundRect(a - 0.1, 0.13 + w, 0.2, 0.1, 0.03); g.fill(); g.fillStyle = "#e0564a"; g.beginPath(); g.ellipse(a, 0.12 + w, 0.09, 0.05, 0, 0, TAU); g.fill(); g.fillStyle = "#7fae63"; kugeln(g, [[a + 0.04, 0.08 + w, 0.03]], "#7fae63"); } } g.restore(); view.s = alt;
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
  const SCHIRM = ["#c8434f", "#f0c64e", "#3f8f8a", "#46607a", "#e27d5c", "#7d6a98"];
  function maleSchirme(S, t) {
    S.leute.forEach((q, i) => { if ((i * 7 + S.nr) % 3 === 1 && S.leute.length > 3) return; const k = clamp((t - 0.12 - (i % 7) * 0.07) / 0.16, 0, 1); if (k <= 0) return; const u = view.s * (0.35 + 0.65 * k) * (q.typ === "hund" || q.typ === "baby" ? 0.8 : 1), [x, y] = zuBild(q.x, q.y - 0.5), f = SCHIRM[(i * 5 + S.nr) % 6], Y = y - u * 0.35; g.strokeStyle = "#3a2f33"; g.lineWidth = u * 0.05; g.beginPath(); g.moveTo(x + u * 0.1, Y); g.lineTo(x + u * 0.16, y + u * 1.6); g.stroke(); g.fillStyle = f; g.beginPath(); g.moveTo(x - u * 0.92, Y + u * 0.34); g.bezierCurveTo(x - u * 0.84, Y - u * 0.5, x + u * 0.84, Y - u * 0.5, x + u * 0.92, Y + u * 0.34); for (let j = 3; j >= 0; j -= 1) { const a = x - u * 0.92 + (j + 0.5) * u * 0.46; g.quadraticCurveTo(a, Y + u * 0.12, a - u * 0.23, Y + u * 0.34); } g.fill(); g.fillStyle = "rgba(20,10,40,.16)"; g.beginPath(); g.moveTo(x + u * 0.1, Y - u * 0.28); g.bezierCurveTo(x + u * 0.5, Y - u * 0.3, x + u * 0.86, Y, x + u * 0.92, Y + u * 0.34); g.quadraticCurveTo(x + u * 0.7, Y + u * 0.12, x + u * 0.46, Y + u * 0.34); g.fill(); });
  }

  // Alles vor der Kamera. Auch das fertige Foto wird damit gemalt, nur grösser.
  function maleSzene(S, f) {
    const s = S.st; if (s && s.art === "rakete") maleRakete(S, f);
    for (let r = S.reihen - 1; r >= 0; r -= 1) for (let i = 0; i < S.leute.length; i += 1) if (S.leute[i].r === r) malePerson(S, i);
    if (s && s.art === "vogel") maleVogel(S, f); else if (s && s.art === "kellner") maleKellner(S, f); else if (s && s.art === "schaf") maleSchaf(S, f);
  }
  // Gemalt wird zwischen den beiden letzten Schritten (f), damit es auf jedem
  // Bildschirm gleitet.
  function zeichnen() {
    if (!g || !view.cssW) return; const S = lauf(); if (!S) return; if (stand !== S || HALT.length !== S.leute.length || (HALT[0] && HALT[0].q !== S.leute[0])) { stand = S; einstellen(S); haltungen(S, 0); state.wolke = wolkeSoll(S); }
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
    const B = view.knopf, Z = view.zaehler, zu = state.druck > 0 ? 1 : 0, r = B.r * (1 - zu * 0.05), y = B.y + zu * 2, rot = S.spann > 0 && S.nr > 1 ? 0.55 : 1; const v = g.createRadialGradient(B.x - r * 0.35, y - r * 0.42, r * 0.1, B.x, y, r); v.addColorStop(0, zu ? "#e06a52" : "#f58a6c"); v.addColorStop(0.45, "#cf4331"); v.addColorStop(1, "#982a22"); g.fillStyle = v; oval(g, B.x, y, r * 0.96, r * 0.96); g.fill(); if (!zu) { g.fillStyle = "rgba(255,255,255,.38)"; oval(g, B.x - r * 0.26, y - r * 0.46, r * 0.36, r * 0.17, -0.5); g.fill(); } if (rot < 1) { g.fillStyle = "rgba(50,20,20,.34)"; oval(g, B.x, y, r * 0.96, r * 0.96); g.fill(); }
    const w = S.nr > 1 ? Math.sin(clamp(S.spann / K.SPANNEN, 0, 1) * Math.PI) : 0; g.save(); g.translate(Z.x, Z.y + (view.seitlich ? -34 : 0)); if (!view.seitlich) { g.translate(0, -2); } g.rotate(-0.16 - w * 1.0); g.fillStyle = "rgba(30,20,20,.25)"; g.beginPath(); g.roundRect(-6, -30 + 3, 66, 11, 5); g.fill(); g.fillStyle = "#efe9dc"; g.beginPath(); g.roundRect(-6, -30, 66, 10, 5); g.fill(); g.fillStyle = "#8d8578"; g.fillRect(46, -29, 2, 8); g.fillRect(50, -29, 2, 8); g.restore();
    g.fillStyle = "#f6ecd2"; g.font = `700 17px ${schriftArt()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(S.fotos), Z.x, Z.y + 1);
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
  // wandert der Ausschnitt zu dem, der nicht geschaut hat.
  function schlussBild(S) {
    const x1 = view.x1, y0 = view.frei, h = view.y1 - y0, q = S.leute[S.schuld], alt = { ...view }, e = Math.max(1, Math.min(2.2, 2300 / (Math.max(x1, h) * view.dpr)));
    const C = leinwand(x1 * view.dpr * e, h * view.dpr * e), c = C.getContext("2d"), merke = g; for (let i = 0; i < S.leute.length; i += 1) { const Z = ziel(S, S.leute[i], i, state.zeit); Object.assign(HALT[i], Z, { huepf: 0 }); }
    view.mal = e; bilder.clear(); g = c; const k = view.dpr * e; c.setTransform(k, 0, 0, k, 0, -y0 * k); c.drawImage(grund, 0, 0, grund.width, grund.height, 0, 0, view.cssW, view.cssH); maleSzene(S, 1); g = merke; Object.assign(view, alt); bilder.clear();
    abzug = { c: C, k, y0, x: clamp(q.x, -99, 99), y: q.y, t0: state.zeit, satz: satzVon(S) };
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
    if (event.code !== "Space" && event.code !== "Enter") return;
    if (state.phase === "bereit" && !shell.live) { event.preventDefault(); losGehts(); return; }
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
    if (!DEMO) return; if (!state.demo || state.demo.S.tick > state.demo.bis) demoNeu(); const D = state.demo; D.rest = Math.min(D.rest + dt * 1000 / K.TAKT_MS, 8);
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
    if (!zuschauer?.lauf || !zuschauer.seit) return;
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
    promptEl = shell.el("p", "cm-prompt gfo-prompt", PROMPT); shell.play.append(promptEl, buildPlatz()); view.cssW = 0; messen(); anfang(state.S);
    last = performance.now(); frame = window.requestAnimationFrame(loop);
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
  startRun(); zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });
  window.addEventListener("resize", messen); window.addEventListener("orientationchange", messen); window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted && !frame && state.phase !== "ende") { last = performance.now(); frame = window.requestAnimationFrame(loop); } });

  // Die Welt als Text: wer auf den ersten Fotos wo steht – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) { const S = kern.neuerLauf(state.S.W), l = []; for (let i = 0; i < 6 && l.length < n; i += 1) { for (const q of S.leute) { l.push(`${q.wer}@${q.x.toFixed(2)}/${q.r}`); q.schaut = true; q.seit = S.tick; q.typ = "gast"; } S.spann = 0; S.st = null; if (!kern.tu(S, TU.KLICK, 0) || S.aus) break; } return l.slice(0, n).join(" "); }

  // Für die Prüfskripte und die Vorführung.
  window.LernappGruppenfoto = {
    K, kern, state, view, takt, zeichnen, messen, losGehts, finish, stopLoop, kursText, fingerAn, fingerZug, fingerAus, finger, werDa, zuBild, zuWelt, anfang, schluss, einstellen,
    bereit: () => Boolean(g && view.cssW > 0),
    satz: () => abzug?.satz || "",
    // Der eingebaute Pilot spielt ({ guete, saat }) oder die Hände (false).
    autopilot(an) { state.autopilotArt = typeof an === "string" ? { guete: an } : an && typeof an === "object" ? an : {}; state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
