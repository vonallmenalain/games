/*
 * Himmelmagie zu zweit, ohne Browser (für pruefen.mjs).
 * ---------------------------------------------------------------------------
 * Zwei Tablets sind zwei Flüge (himmelszauber-flug.js), die einander Nachrichten
 * schreiben. Hier laufen beide nebeneinander in Node: Eine träge Leitung mit
 * Zittern trägt die Nachrichten so, wie sie auch durch die Datenbank gehen
 * (packe, entpacke aus himmelzweit.js). Danach muss auf beiden dasselbe da sein.
 * Gemalt wird nichts: Leinwand und Bilder sind Attrappen.
 *
 *   regeln()   der Ablauf aus Zügen (lage, darf): [[Satz, stimmt es?], …]
 *   leitung()  der gemeinsame Himmel und jeder Zauber: ebenso
 *   felsen()   der Felsen, der kleine Knallwolken schiesst, allein und zu zweit
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lies = (datei) => readFileSync(path.join(WURZEL, datei), "utf8");
const nichts = () => {};

export function laden() {
  const verlauf = { addColorStop: nichts };
  const stift = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => verlauf), set: (t, k, w) => { t[k] = w; return true; } });
  const leinwand = (breite, hoehe) => ({ width: breite, height: hoehe, clientWidth: breite, getContext: stift, addEventListener: nichts, removeEventListener: nichts, getBoundingClientRect: () => ({ width: breite, height: hoehe }) });
  let angemeldet = null;
  const stand = {};
  const fenster = {
    devicePixelRatio: 1, addEventListener: nichts, removeEventListener: nichts, requestAnimationFrame: () => 0, cancelAnimationFrame: nichts, clearTimeout: nichts, setTimeout: () => 0,
    LernappKids: { prefersReducedMotion: () => true, readJSON: () => stand.wert ?? null },
    LernappZwei: { starte: (s) => { angemeldet = s; }, el: () => ({}) },
  };
  // Fester Zufall: Jeder Lauf geht gleich aus.
  let saat = 20261231;
  const Mathe = Object.create(Math, { random: { value: () => { saat = (Math.imul(saat, 1103515245) + 12345) >>> 0; return saat / 4294967296; } } });
  for (const k of Object.getOwnPropertyNames(Math)) if (k !== "random") Object.defineProperty(Mathe, k, { value: Math[k] });
  const kasten = { window: fenster, Math: Mathe, console, performance: { now: () => 0 }, Image: class {}, document: { hidden: false, body: { dataset: { page: "himmelzweit" } }, querySelector: () => null, addEventListener: nichts, createElement: () => leinwand(8, 8) } };
  for (const datei of ["himmelszauber-bild.js", "himmelszauber-flug.js"]) vm.runInNewContext(lies(datei), kasten);
  Object.assign(fenster.HimmelBild, { klang: nichts, sprich: nichts, bild: () => ({ naturalWidth: 300, naturalHeight: 200, width: 300, height: 200 }), getoent: () => leinwand(8, 8), flugBilder: () => [leinwand(8, 8)] });
  vm.runInNewContext(lies("himmelzweit.js"), kasten);
  return { spiel: angemeldet, F: fenster.HimmelFlug, B: fenster.HimmelBild, stand, leinwand, zufall: Mathe.random };
}

export function regeln() {
  const { spiel, F, B, stand } = laden();
  const { lage, darf, auto } = spiel; const { packe, entpacke, spielerVon } = spiel.fuerPruefung;
  const raus = []; const p = (wort, stimmt) => raus.push([wort, Boolean(stimmt)]);
  const hallo = ["Ha,1,0,2", "Hb,3,7,4"]; const los = [...hallo, "Ba,2,7,7,0,0,0,0,0,3", "Bb,2,7,7,1,1,0,2,1,4"];
  p("Offen ist, was eines der beiden Kinder schon fliegen darf; ausgesucht ist zuerst, wo das erste zuletzt war", lage([hallo[0]]).offen === 2 && lage(hallo).offen === 4 && lage(hallo).stufe === 2);
  p("Eine Stufe, die noch zu ist, nimmt kein Tablet an", darf(lage(hallo), "S4", "a") && !darf(lage(hallo), "S5", "a") && !darf(lage(hallo), "S0", "b"));
  p("Jedes Tablet sagt nur für sich selbst, dass es bereit ist – mit zwei verschiedenen Magien", darf(lage(hallo), los[2], "a") && !darf(lage(hallo), los[2], "b") && !darf(lage(hallo), "Ba,2,7,7,0,0,0,0,3,3", "a") && !darf(lage([]), los[2], "a"));
  p("Erst wenn beide bereit sind, geht es los; davor kann man noch ändern", lage(los.slice(0, 3)).phase === "wahl" && darf(lage(los.slice(0, 3)), "Ua", "a") && lage(los).phase === "flug" && !darf(lage(los), "Ua", "a"));
  p("Der Himmel ist der, den ein Kind sich ausgesucht hat, sonst der zur Stufe", lage(los).flug.himmel === 7 && lage(["Ha,1,0,2", "Hb,1,0,1", ...los.slice(2)]).flug.himmel === 2);
  const zwei = spielerVon(lage(los), { a: "A", b: "B" });
  p("Zwei gleiche Tiere bekommen verschiedenes Haar", zwei[0].tier === zwei[1].tier && zwei[0].look.maehne !== zwei[1].look.maehne);
  p("Das Ziel feiern beide, dann geht es hier weiter oder eine Stufe höher", lage([...los, "G1"]).phase === "ziel" && lage([...los, "G1", "G1", "W1"]).phase === "flug" && lage([...los, "G1", "W1", "N1,3"]).flug.stufe === 3 && lage([...los, "G1", "N1,3"]).nr === 2 && !darf(lage(los), "N1,3", "a"));
  p("Das Ende sagt nur das erste Tablet, und nur einmal", darf(lage(los), "E1,40", "a") && !darf(lage(los), "E1,40", "b") && !darf(lage([...los, "E1,40"]), "E1,41", "a") && lage([...los, "E1,40"]).punkte === 40);
  p("Ein Zug zu einem alten Flug gilt nicht mehr", !darf(lage([...los, "E1,40", "N1,2"]), "E1,3", "a") && !darf(lage([...los, "E1,40", "N1,2"]), "Z1", "b"));
  p("Zurück zur Auswahl: Beide wählen neu, geschaffte Stufen bleiben offen", (() => { const l = lage([...los, "S2", "G1", "N1,4", "G2", "Z2"]); return l.phase === "wahl" && !l.bereit.a && !l.bereit.b && l.offen === 5; })());
  p("Unsinn ändert nichts", ["", "X", "Hc,1,1,1", "Ha,9,0,1", "Ba", "Ba,9,9,9,9,9,9,9,9,9", "S1.5", "E", "N1", "G-1"].every((z) => !darf(lage(hallo.slice(1)), z || "?", "a")));
  stand.wert = { geschafft: 3, stufe: 9, himmel: 4 };
  p("Was ein Tablet schon geschafft hat, sagt es von selbst (auto), auch mit einem seltsamen Spielstand", auto(lage([]), "a") === "Ha,3,4,4" && auto(lage(hallo), "a") === null && (() => { stand.wert = null; return darf(lage([]), auto(lage([]), "b"), "b"); })());
  p("Alle Züge kommen mit den Zeichen aus, die die Datenbank erlaubt", [...los, "S2", "E1,40"].every((z) => /^[A-Za-z0-9,:;_-]+$/.test(z)));
  const zahlen = [[1, -2, 0], [], [-300, 12, 5]];
  p("Was über die Leitung geht, kommt so an, wie es hinausging – nur Ziffern und Trenner", /^[0-9,;]+$/.test(packe(zahlen)) && JSON.stringify(entpacke(packe(zahlen))) === JSON.stringify([[1, -2, 0], [0], [-300, 12, 5]]));
  p("Jedes Ding im Himmel und jede Art Hindernis hat eine Nummer für die Leitung", F.alleBilder.length > 10 && lies("himmelszauber-flug.js").match(/const DING = \{([\s\S]*?)\n {2}\};/)[1].match(/"?[\w-]+"?(?=: \{ w:)/g).every((n) => lies("himmelszauber-flug.js").match(/const BILDER = \[([^\]]*)\]/)[1].includes(`"${n.replaceAll('"', "")}"`)));
  p("Tiere, Haare und Leder sind da, in fester Reihenfolge", B.HAARE.length >= 12 && B.LEDER.length >= 6 && Object.keys(B.TIERE).join() === "pegasus,alihorn,einhorn");
  return raus;
}

// Ein Paar von Flügen. groessen: der Bildschirm jedes Tablets.
function paar(w, { stufe = 1, magien = ["feuer", "eis"], groessen = [[1180, 820], [820, 1180]] } = {}) {
  const { packe, entpacke } = w.spiel.fuerPruefung;
  const spieler = ["pegasus", "einhorn"].map((tier, i) => ({ tier, magien, name: `K${i}`, look: { maehne: "blau", schweif: "blau", leder: "rot", sattel: false, zaum: false, reiter: 0 } }));
  const rufe = [[], []]; const post = []; let i = 0; let laengste = 0;
  const fl = [0, 1].map((ich) => w.F.starten(w.leinwand(...groessen[ich]), { spieler, ich, stufe, himmel: stufe, bei: new Proxy({}, { get: (_, n) => (...a) => { rufe[ich].push([n, ...a]); if (n === "beide") fl.forEach((f) => f.beenden(a[0])); return false; } }) }));
  function lauf(sekunden, dabei) {
    for (let q = 0; q < sekunden * 60; q += 1) {
      i += 1;
      if (i % 4 === 0) fl.forEach((f, k) => { const text = packe(f.nachricht()); laengste = Math.max(laengste, text.length); post.push([i + 4 + Math.floor(w.zufall() * 6), 1 - k, text]); });
      while (post.some((x) => x[0] <= i)) { const [[, an, text]] = post.splice(post.findIndex((x) => x[0] <= i), 1); fl[an].hoeren(entpacke(text)); }
      dabei?.(i);
      fl.forEach((f) => f.schritt(1 / 60));
    }
  }
  return { fl, lauf, rufe, laengste: () => laengste, heil: () => fl.forEach((f, k) => { f.R.P[k].heil = 9; }) };
}

export function leitung() {
  const w = laden(); const raus = []; const p = (wort, stimmt) => raus.push([wort, Boolean(stimmt)]);
  let nr = 900001;
  const setze = (f, dinge) => dinge.map((d) => { nr += 2; const o = { nr, w: 240, h: 200, rx: 90, ry: 80, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0, takt: 0, strahl: 400, ...d }; f.fl.forEach((fl) => fl.R.dinge.push({ ...o })); return nr; });
  const stand = (fl) => new Map(fl.R.dinge.filter((o) => !o.geloest && o.x > -150).map((o) => [o.nr, o]));

  // Derselbe Himmel, auch wenn ein Tablet quer und das andere hochkant liegt. Was gerade
  // geschossen kam, ist drüben um die Laufzeit der Nachricht später – das zählt hier nicht.
  for (const stufe of [1, 5]) {
    const f = paar(w, { stufe }); const [a, b] = f.fl; let gleich = 0; let anders = 0; let arten = new Set();
    f.lauf(45, (i) => {
      f.heil();
      a.R.P[0].ty = 300 + 200 * Math.sin(i / 70); b.R.P[1].ty = 640 + 180 * Math.sin(i / 90);
      if (i % 90 || i < 120) return;
      const [x, y] = [stand(a), stand(b)];
      for (const [n, o] of x) { if (o.x < 150 || o.x > 1300 || o.flug || o.klein) continue; const q = y.get(n); arten.add(o.art); if (!q) { anders += 1; continue; } if (q.art === o.art && Math.abs(q.x + b.R.weg - o.x - a.R.weg) < 90 + Math.abs(o.art === "fels" ? o.vx : 0) * 0.15 && Math.abs(q.y - o.y) < 70) gleich += 1; else anders += 1; }
    });
    p(`Stufe ${stufe}: Auf beiden Tablets fliegt dasselbe am selben Ort (${gleich} gleich, ${anders} verschieden, ${arten.size} Arten)`, gleich > 40 && anders <= gleich * 0.06 && arten.size >= 3);
    f.fl.forEach((fl) => { fl.R.dinge = []; fl.R.naechstes = 1e9; fl.R.warnungen = []; }); f.lauf(1); f.fl.forEach((fl) => { fl.R.dinge = []; }); f.lauf(1);
    p(`Stufe ${stufe}: Die Punkte stimmen überein (${a.R.punkte} und ${b.R.punkte})`, a.R.punkte > 5 && a.R.punkte === b.R.punkte && a.R.meine === b.R.deine);
    p(`Stufe ${stufe}: Eine Nachricht bleibt klein (höchstens ${f.laengste()} Zeichen)`, f.laengste() < 6000);
  }

  // Jeder Zauber, von jedem Tablet aus: Drüben ist danach dasselbe übrig.
  for (const m of w.F.MAGIEN) for (const n of [1, 2, 3]) {
    const schlecht = [];
    for (const k of [0, 1]) {
      const f = paar(w, { magien: [m.id, m.id === "eis" ? "feuer" : "eis"] }); f.fl[0].R.naechstes = 1e9;
      f.lauf(1.5, () => f.fl.forEach((fl, i) => { fl.R.P[i].ty = i === k ? 450 : 760; }));
      setze(f, [{ bild: "wolke-1", art: "wolke", x: 900, y: 400 }, { bild: "stein-1", art: "stein", x: 1150, y: 520 }, { bild: "wolke-2", art: "wolke", x: 1350, y: 300 }, { bild: "stein-3", art: "stein", x: 1500, y: 620 }, { bild: "schuetze", art: "schuetze", x: 1750, y: 300 }]);
      const da = f.fl[1 - k].R; let sah = false; const ging = f.fl[k].zaubern(0, n);
      f.lauf(2.8, () => { f.heil(); if (da.effekte.length || da.bahn || da.turbo > 0 || da.P[k].schutz) sah = true; });
      const [x, y] = f.fl.map(stand);
      const gleich = [...x.keys(), ...y.keys()].every((q) => { const o = x.get(q); const u = y.get(q); if (!o || !u) return (o || u).x < 0; return o.art === u.art && Boolean(o.eis) === Boolean(u.eis); });
      if (!ging || !sah || !gleich || f.fl[0].R.punkte !== f.fl[1].R.punkte || !f.fl[0].R.punkte) schlecht.push(`${"ab"[k]}: ${[ging, sah, gleich, f.fl[0].R.punkte, f.fl[1].R.punkte]}`);
    }
    p(`${m.name}, ${m.zauber[n - 1].name}: ist auf dem anderen Tablet zu sehen und wirkt dort genauso${schlecht.length ? ` – ${schlecht.join(" · ")}` : ""}`, !schlecht.length);
  }

  for (const k of [0, 1]) {
    const f = paar(w); const [A, D] = [f.fl[k], f.fl[1 - k]]; const a = A.R.P[k]; const d = D.R.P[1 - k]; const wer = k ? "zweites Tablet" : "erstes Tablet";
    const wo = (ya, yd) => { a.ty = ya; d.ty = yd; f.lauf(1); };
    f.fl[0].R.naechstes = 1e9; wo(480, 520);
    setze(f, Array.from({ length: 12 }, (_, i) => ({ bild: "stern", art: "stern", x: 600 + i * 100, y: 500, w: 90 }))); f.lauf(4);
    p(`Fliegen beide dicht beisammen, zählt ein Stern nur einmal (${wer}: ${A.R.punkte} für 12)`, A.R.punkte === D.R.punkte && A.R.punkte >= 12 && A.R.punkte <= 14);
    wo(250, 780); d.herzen = 1; f.lauf(0.5);
    setze(f, [{ bild: "herz", art: "herz", x: a.x + 200, y: a.y, w: 100 }]); f.lauf(1.5);
    p(`Wer schon drei Herzen hat, schenkt seines dem anderen Tier (${wer})`, a.herzen === 3 && d.herzen === 2 && A.R.P[1 - k].herzen === 2);
    a.laden = [4, 4]; d.laden = [4, 4]; setze(f, [{ bild: "kristall", art: "kristall", x: a.x + 200, y: a.y, w: 120 }]); f.lauf(1.2);
    p(`Ein Kristall lädt die Magien beider Tiere (${wer})`, !a.laden[0] && !d.laden[1]);
    wo(400, 560); A.schuetzen(); a.heil = 0; d.heil = 0; const vorher = [a.herzen, d.herzen];
    setze(f, [{ bild: "knallwolke", art: "knall", x: a.x + 330, y: a.y, w: 270 }]); f.lauf(1.6);
    p(`Eine Knallwolke trifft auf beiden Tablets – nur wer die Schutz-Magie offen hat, dem tut sie nichts (${wer})`, a.herzen === vorher[0] && d.herzen === vorher[1] - 1);
    a.schutz = null; f.lauf(3); A.menue(true); f.lauf(1); const langsam = f.fl.every((fl) => fl.R.zeit < 0.3); A.menue(false); f.lauf(1);
    p(`Sucht ein Kind ein Zauberbild aus, steht der Himmel auf beiden Tablets fast still (${wer})`, langsam && f.fl.every((fl) => fl.R.zeit > 0.9));
    wo(250, 780); a.heil = 0; a.herzen = 1; a.schutz = null; f.lauf(0.4); a.heil = 0;
    setze(f, [{ bild: "stein-1", art: "stein", x: a.x + 200, y: a.y }]); f.lauf(4);
    const inBlase = a.blase && D.R.P[k].blase && !f.fl.some((fl) => fl.R.ende);
    d.tx = a.x; d.ty = a.y; f.lauf(2);
    p(`Ohne Herzen schwebt ein Tier in der Blase, und das andere befreit es, wenn es sie berührt (${wer})`, inBlase && !a.blase && a.herzen > 0 && !D.R.P[k].blase);
    wo(250, 780); for (const q of [a, d]) { q.heil = 0; q.herzen = 0; q.blase = { t: 0 }; } f.lauf(4);
    p(`Sitzen beide in der Blase, endet der Flug auf beiden Tablets (${wer})`, f.rufe.every((r) => r.filter((x) => x[0] === "ende").length === 1));
  }

  // Lädt ein Tablet neu, bekommt es Himmel und Punkte vom anderen.
  for (const k of [0, 1]) {
    const f = paar(w); f.lauf(20, () => f.heil()); const alt = f.fl.map((fl) => ({ weg: fl.R.weg, meine: fl.R.meine }));
    f.fl[k] = paar(w).fl[k]; f.lauf(3, () => f.heil()); f.fl.forEach((fl) => { fl.R.dinge = []; }); f.fl[0].R.naechstes = 1e9; f.lauf(1, () => f.heil());
    p(`Lädt das ${k ? "zweite" : "erste"} Tablet neu, geht der Flug dort weiter, wo er war`, f.fl[k].R.weg > alt[k].weg && Math.abs(f.fl[0].R.weg - f.fl[1].R.weg) < 250 && f.fl[k].R.meine >= alt[k].meine && f.fl[0].R.punkte === f.fl[1].R.punkte);
  }
  return raus;
}

export function felsen() {
  const w = laden(); const raus = []; const p = (wort, stimmt) => raus.push([wort, Boolean(stimmt)]);
  const allein = (stufe, magien = ["regenbogen", "sturm"], bild = [1180, 820]) => {
    const fl = w.F.starten(w.leinwand(...bild), { spieler: [{ tier: "pegasus", magien, name: "", look: { maehne: "blau", schweif: "blau", leder: "rot", sattel: false, zaum: false, reiter: 0 } }], stufe, himmel: stufe, bei: new Proxy({}, { get: () => () => false }) });
    return { fl, R: fl.R, tier: fl.R.P[0], lauf(sekunden, dabei) { for (let i = 0; i < sekunden * 60; i += 1) { dabei?.(i); fl.schritt(1 / 60); } } };
  };
  const fels = (f, mehr = {}) => { const { W, H } = f.fl.groesse(); f.R.naechstes = 1e9; f.R.dinge = []; const o = { bild: "schuetze", art: "schuetze", x: W + 100, y: H / 2, y0: H / 2, w: 290, h: 234, rx: 110, ry: 84, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0, welle: 40, schuesse: 2, takt: -0.3, ...mehr }; f.R.dinge.push(o); return o; };
  const kugeln = (R) => R.dinge.filter((o) => o.klein && o.art === "knall" && !o.geloest);

  // Er kommt in jeder Stufe, und Blitze gibt es keine mehr.
  for (const stufe of [1, 2, 3, 4, 5]) {
    const f = allein(stufe); const arten = new Set(); let felsen = 0; let schuesse = 0; let steil = 0;
    f.lauf(120, () => { f.tier.heil = 9; f.tier.herzen = 3; for (const o of f.R.dinge) { if (o.gesehen) continue; o.gesehen = true; arten.add(o.art); if (o.art === "schuetze") felsen += 1; if (o.klein) { schuesse += 1; if (Math.abs(o.vy) > Math.abs(o.vx - f.R.v)) steil += 1; } } });
    p(`Stufe ${stufe}: Felsen schiessen (${felsen} Felsen, ${schuesse} Schüsse), immer von vorn, und keine Wolke blitzt`, felsen >= 2 && schuesse >= felsen && !steil && !arten.has("gewitter"));
  }
  // Hochkant wie quer: Wer bleibt, wo er ist, wird getroffen. Wer ausweicht, nicht.
  for (const [wort, bild] of [["quer", [1180, 820]], ["hochkant", [390, 780]]]) for (const stufe of [1, 5]) {
    const still = allein(stufe, undefined, bild); fels(still, { schuesse: 1 }); still.tier.heil = 0; let warnt = 0;
    still.lauf(7, () => { if (kugeln(still.R).length) warnt += 1 / 60; });
    const weg = allein(stufe, undefined, bild); fels(weg, { schuesse: 3 }); weg.tier.heil = 0; let geschossen = 0; const H = weg.fl.groesse().H;
    weg.lauf(12, () => { for (const o of kugeln(weg.R)) if (!o.gesehen) { o.gesehen = true; geschossen += 1; weg.tier.ty = weg.tier.y > H * 0.48 ? weg.tier.y - 260 : weg.tier.y + 260; } for (const o of weg.R.dinge) if (o.art === "schuetze" && !o.schuesse && !kugeln(weg.R).length && o.x < weg.tier.x + 620) weg.tier.ty = H * 0.84; });
    p(`Stufe ${stufe}, ${wort}: Wer stehen bleibt, den trifft die kleine Knallwolke (${still.tier.herzen} Herzen); wer ausweicht, den nicht (${weg.tier.herzen}) – sie ist ${warnt.toFixed(1)} s lang zu sehen`, still.tier.herzen === 2 && weg.tier.herzen === 3 && geschossen === 3 && warnt > 0.65);
  }
  // Jeder Schild wehrt sie ab: Sie fliegt zurück und zerlegt ihren Felsen.
  for (const [m, n] of [["regenbogen", 2], ["wasser", 3], ["feuer", 3], ["eis", 3]]) {
    const f = allein(2, [m, "sturm"]); const o = fels(f, { schuesse: 1 }); f.tier.heil = 0; let knall = null; let mal = 0;
    f.lauf(7, () => { const k = kugeln(f.R)[0]; if (k && !knall) { knall = k; f.fl.zaubern(0, n); } if (knall?.geloest === "prallt") mal += 1; });
    p(`${w.F.MAGIEN.find((q) => q.id === m).zauber[n - 1].name.replace("\u00ad", "")}: wehrt die kleine Knallwolke ab, und der Felsen zerfällt`, f.tier.herzen === 3 && knall?.geloest === "prallt" && mal > 5 && o.geloest === "platzt");
  }
  // Was gegen Wolken hilft, hilft auch gegen die kleinen; was gegen Steine hilft, gegen den Felsen.
  for (const m of w.F.MAGIEN) for (const n of [1, 2]) {
    if (m.zauber[n - 1].hilft === "alles") continue;
    const f = allein(2, [m.id, "sturm"]); const o = fels(f, { schuesse: 2 }); f.tier.heil = 0; f.tier.ty = 420; let an = false; let schuesse = 0;
    f.lauf(9, () => { for (const k of kugeln(f.R)) if (!k.gesehen) { k.gesehen = true; schuesse += 1; } const los = n === 1 ? kugeln(f.R).some((k) => k.x < f.fl.groesse().K * 0.72) : o.da && o.takt > 0.1; if (los && !an) { an = true; f.fl.zaubern(0, n); } if (an && n === 1) { o.schuesse = 0; f.tier.ty = o.x < 700 ? 850 : f.tier.ty; } });
    p(`${m.name}, ${m.zauber[n - 1].name}: hilft gegen ${n === 1 ? "die kleine Knallwolke" : "den Felsen, bevor er schiesst"} (${f.tier.herzen} Herzen, ${schuesse} Schüsse)`, an && f.tier.herzen === 3 && (n === 1 ? schuesse === 1 : schuesse === 0));
  }

  // Der Wirbelwind saugt auch ein, was auf und ab schwebt – früher warf er es aus dem Bild.
  {
    const f = allein(2, ["sturm", "eis"]); f.R.naechstes = 1e9; f.R.dinge = []; f.tier.heil = 99; const o = { bild: "stein-1", art: "stein", x: 1150, y: 520, y0: 520, w: 230, h: 200, rx: 87, ry: 80, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0, welle: 75 }; f.R.dinge.push(o); f.tier.ty = 440; f.fl.zaubern(0, 2); let weit = 0;
    f.lauf(2.5, () => { if (!o.geloest) weit = Math.max(weit, Math.abs(o.y - 480)); });
    p(`Der Wirbelwind saugt auch einen schwebenden Stein ein (${Math.round(weit)} daneben)`, o.geloest === "wirbelt" && weit < 160);
  }

  // Zu zweit: Er zielt abwechselnd auf beide. Der Schutz wehrt ab, auf beiden Tablets ist danach dasselbe da.
  for (const k of [0, 1]) {
    const f = paar(w, { stufe: 2 }); const [A, D] = [f.fl[k], f.fl[1 - k]]; const wer = k ? "zweites Tablet" : "erstes Tablet"; f.fl[0].R.naechstes = 1e9;
    f.fl.forEach((fl, i) => { fl.R.P[i].ty = i ? 800 : 200; }); f.lauf(1.5); let nr = 800000;
    const setzen = (schuesse, auf = 0) => { nr += 4; while (((nr >> 1) + schuesse - 1) % 2 !== auf) nr += 2; f.fl.forEach((fl) => fl.R.dinge.push({ nr, bild: "schuetze", art: "schuetze", x: 1500, y: 500, y0: 500, w: 290, h: 234, rx: 110, ry: 84, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0, welle: 40, schuesse, takt: -0.3 })); return nr; };
    setzen(2); const hin = new Set(); f.lauf(7, () => { f.heil(); for (const o of kugeln(f.fl[0].R)) if (!o.gesehen) { o.gesehen = true; hin.add(Math.sign(o.vy)); } });
    p(`Der Felsen schiesst abwechselnd auf beide Tiere (${wer})`, hin.size === 2);
    f.fl.forEach((fl) => { fl.R.dinge = []; }); f.lauf(1); f.fl.forEach((fl, i) => { fl.R.P[i].ty = i === k ? 480 : 850; }); f.lauf(1.5);
    const n = setzen(1, k); const dort = () => D.R.dinge.find((o) => o.nr === n); let sahFels = false; let sahKugel = false; let rueck = false; A.R.P[k].heil = 0; A.R.P[k].herzen = 3; D.R.P[1 - k].heil = 9;
    f.lauf(7, () => { if (!A.R.P[k].schutz) A.schuetzen(); D.R.P[1 - k].heil = 9; if (dort()?.geloest === "platzt") sahFels = true; if (kugeln(D.R).length) sahKugel = true; if (D.R.dinge.some((o) => o.klein && o.geloest === "prallt")) rueck = true; });
    p(`Mit der Schutz-Magie abgewehrt: Auch das andere Tablet sieht die Wolke zurückfliegen und den Felsen zerfallen (${wer}: ${[sahKugel, rueck, sahFels]})`, sahKugel && rueck && sahFels && A.R.P[k].herzen === 3 && A.R.punkte === D.R.punkte);
  }
  return raus;
}
