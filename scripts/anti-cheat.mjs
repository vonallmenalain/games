/*
 * anti-cheat.mjs – Die Anti-Cheat-Analyse, für Claude Code.
 * ---------------------------------------------------------------------------
 * Jede Runde mit Aufzeichnung legt ihren Lauf in miniLaeufe ab (cloud.js,
 * speichereLauf) – nicht nur den besten. Dieses Skript liest sie alle, rechnet
 * je Lauf ein paar Merkmale aus, die ein Mensch kaum zustande bringt, und
 * schreibt einen ENTWURF des Berichts. Den liest Claude, prüft die
 * Auffälligkeiten nach, ergänzt, streicht, stuft ein (bot, verdacht,
 * hinweis) – und schickt ihn dann über GitHub in die Datenbank, wo ihn der
 * Admin im Bereich Anti-Cheat sieht. Danach können die Läufe weg.
 *
 *   node scripts/anti-cheat.mjs [--aus entwurf.json] [--cache daten.json]
 *        Läufe und Hall of Fame lesen (ohne Anmeldung, wie jeder Besucher),
 *        Merkmale rechnen, Übersicht ausgeben, Entwurf schreiben – dazu je
 *        Lauf alle Merkmale in <aus>.merkmale.json. Mit --cache werden die
 *        gelesenen Daten dort abgelegt und beim nächsten Mal von dort
 *        genommen: Jeder gelesene Lauf ist ein Lesevorgang.
 *
 *   node scripts/anti-cheat.mjs --senden bericht.json [--loeschen analyse]
 *        Den fertigen Bericht prüfen (scripts/anti-cheat-schreiben.mjs,
 *        pruefeBericht) und den Workflow .github/workflows/anti-cheat.yml
 *        starten (gh api). --loeschen: analyse (bis zum Stand des Berichts),
 *        alle, oder eine Zahl von Tagen. Ein Entwurf geht nicht hinaus.
 *        Mit --probe nur prüfen, nichts senden.
 *
 * Der Bericht nennt Namen und gehört NIE ins Repository (es ist öffentlich):
 * Entwürfe heissen anti-cheat-*.json und stehen in .gitignore.
 *
 * Was die Merkmale bedeuten, und was sie nicht können:
 *
 *   blipsMin     Wechsel eines Zustands (c), die nach genau einer Probe
 *                zurückkehren, je Minute – ein Finger, der kürzer als ein
 *                Takt (33 ms) drückt. Ein Bot im Hügelflieger kam auf rund
 *                90 je Minute, alle anderen Läufe auf 0.
 *   schnell      Anteil der Züge, die weniger als 35 ms nach dem vorigen
 *                kommen (Spiele mit Zügen).
 *   gleich       Anteil der Abstände zwischen Zügen, die (auf 4 ms gerundet)
 *                mindestens dreimal gleich vorkommen – ein Takt statt einer Hand.
 *   exakt        Zahlengleis: wie viele der zehn Zahlen auf den Millionstel
 *                genau getroffen sind (aus der Saat nachgerechnet, wie in
 *                zahlengleis.js). Ein Mensch trifft das nie.
 *   sprung       die Punkte, gemessen am Median der eigenen übrigen Läufe
 *                im selben Spiel.
 *   endeP        wo die Punktkurve endet – passt sie nicht zu den Punkten
 *                der Runde (wo das im Spiel sonst passt), stimmt etwas mit
 *                der Aufzeichnung nicht.
 *
 * Auffällig ist ein Wert erst gegen die anderen Läufe desselben Spiels (weit
 * über dem Median) UND über einer festen Schwelle. Das ist ein Sieb, kein
 * Urteil: Jeder Treffer wird von Hand angesehen.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { pruefeBericht, loeschWahl, BERICHT_MAX } from "./anti-cheat-schreiben.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJEKT = "games-a0cd4";
const REPO = "vonallmenalain/games";
const WORKFLOW = "anti-cheat.yml";
const SEITE = 300;
const MINUTE = 60 * 1000;
const TAG = 24 * 60 * MINUTE;

// --- Werkzeuge aus den Spielen selbst ---------------------------------------
// geist.js entpackt die Aufzeichnungen – dieselbe Datei, die im Browser läuft,
// hier mit einem Fenster aus Pappe.
export function ladeGeist() {
  const pappe = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "" : pappe()), apply: () => pappe(), construct: () => pappe() });
  const speicher = { getItem: () => null, setItem() {}, removeItem() {} };
  const document = { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], createElement: () => pappe(), body: pappe(), documentElement: pappe(), readyState: "complete" };
  const window = {
    addEventListener() {}, removeEventListener() {}, document, localStorage: speicher, sessionStorage: speicher,
    location: { search: "", pathname: "/", href: "https://localhost/" }, matchMedia: () => ({ matches: false, addEventListener() {} }),
    setTimeout, clearTimeout, setInterval, clearInterval,
  };
  const ctx = { window, document, localStorage: speicher, sessionStorage: speicher, navigator: { onLine: true }, console, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame: () => 0, performance: { now: () => 0 }, URLSearchParams };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(path.join(WURZEL, "geist.js"), "utf8"), ctx);
  return ctx.window.LernappGeist;
}

// Wie zufall.js (mulberry32) und zahlengleis.js (GLEISE, PLAN, zahlFuer).
function mulberry32(saat) {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function zahlengleisZahlen(saat) {
  const quelle = readFileSync(path.join(WURZEL, "zahlengleis.js"), "utf8");
  const bis = [...quelle.match(/const GLEISE = \[([^\]]+)\]/)[1].matchAll(/bis:\s*(\d+)/g)].map((m) => Number(m[1]));
  const plan = JSON.parse(quelle.match(/const PLAN = (\[[^\]]+\])/)[1]);
  const zufall = mulberry32(saat);
  const zahlen = [];
  let vorher = null;
  for (const gleis of plan) {
    const moeglich = [];
    for (let n = 1; n < bis[gleis]; n += 1) if (n !== vorher) moeglich.push(n);
    const zahl = moeglich[Math.floor(zufall() * moeglich.length)];
    zahlen.push({ zahl, bis: bis[gleis] });
    vorher = zahl;
  }
  return zahlen;
}

// --- Lesen --------------------------------------------------------------------
const apiKey = () => /apiKey:\s*"([^"]+)"/.exec(readFileSync(path.join(WURZEL, "cloud.js"), "utf8"))?.[1];

function wert(x) {
  if (!x || typeof x !== "object") return null;
  if ("stringValue" in x) return x.stringValue;
  if ("integerValue" in x) return Number(x.integerValue);
  if ("doubleValue" in x) return x.doubleValue;
  if ("booleanValue" in x) return x.booleanValue;
  if ("timestampValue" in x) return x.timestampValue;
  if ("arrayValue" in x) return (x.arrayValue.values || []).map(wert);
  if ("mapValue" in x) return Object.fromEntries(Object.entries(x.mapValue.fields || {}).map(([k, y]) => [k, wert(y)]));
  return null;
}

async function sammlung(name) {
  const key = apiKey();
  const liste = [];
  let seite = "";
  for (let runde = 0; runde < 10000; runde += 1) {
    const url = new URL(`https://firestore.googleapis.com/v1/projects/${PROJEKT}/databases/(default)/documents/${name}`);
    url.searchParams.set("pageSize", String(SEITE));
    url.searchParams.set("key", key);
    if (seite) url.searchParams.set("pageToken", seite);
    const antwort = await fetch(url);
    const daten = await antwort.json().catch(() => ({}));
    if (!antwort.ok) throw new Error(`${name}: ${antwort.status} ${daten?.error?.message || ""}`.trim());
    for (const d of daten.documents || []) {
      liste.push({ id: d.name.split("/").pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, x]) => [k, wert(x)])) });
    }
    seite = daten.nextPageToken || "";
    if (!seite) break;
  }
  return liste;
}

async function daten(cache) {
  if (cache && existsSync(cache)) {
    console.log(`Daten aus ${cache} (nichts gelesen).`);
    return JSON.parse(readFileSync(cache, "utf8"));
  }
  const [laeufe, scores] = await Promise.all([sammlung("miniLaeufe"), sammlung("miniScores")]);
  const d = { gelesenMs: Date.now(), laeufe, scores };
  if (cache) writeFileSync(cache, JSON.stringify(d));
  console.log(`Gelesen: ${laeufe.length} Läufe, ${scores.length} Einträge der Hall of Fame (${laeufe.length + scores.length} Lesevorgänge).`);
  return d;
}

// --- Merkmale -----------------------------------------------------------------
const median = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
const mad = (a) => { const m = median(a); return median(a.map((x) => Math.abs(x - m))); };
function cv(a) {
  if (a.length < 2) return null;
  const m = a.reduce((s, x) => s + x, 0) / a.length;
  return m ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length) / m : null;
}
const runde2 = (x) => (x === null || x === undefined ? x : Math.round(x * 100) / 100);

export function merkmale(lauf, G) {
  const r = {
    id: lauf.id, game: lauf.game, spieler: lauf.spieler, name: lauf.name, nr: lauf.nr, punkte: lauf.punkte,
    ms: lauf.ms, zeitMs: lauf.zeitMs, quelle: lauf.quelle || "", zeichen: lauf.zeichen || String(lauf.bahn || "").length,
  };
  const bahn = G.entpacke(lauf.bahn);
  const zuege = G.entpackeZuege(lauf.bahn);
  if (bahn) {
    r.art = "bahn";
    r.dauerMs = (bahn.p.length - 1) * bahn.dt;
    r.endeP = bahn.p[bahn.p.length - 1];
    if (bahn.c && bahn.c.length > 10) {
      const c = bahn.c;
      let wechsel = 0;
      let blips = 0;
      for (let i = 1; i < c.length; i += 1) {
        if (c[i] !== c[i - 1]) wechsel += 1;
        if (i < c.length - 1 && c[i] !== c[i - 1] && c[i + 1] === c[i - 1]) blips += 1;
      }
      // In einer verdichteten Aufzeichnung (v 5) kann c feiner stehen als die Punkte.
      const minuten = Math.max(1 / 60, (c.length * (bahn.g?.includes("c") ? bahn.dg : bahn.dt)) / MINUTE);
      r.wechselMin = runde2(wechsel / minuten);
      r.blipsMin = runde2(blips / minuten);
      r.blips = blips;
    }
  }
  if (zuege) {
    r.art = r.art ? "beides" : "zuege";
    const t = zuege.proben.map((z) => z.t);
    r.zuege = t.length;
    r.dauerMs = Math.max(r.dauerMs || 0, t[t.length - 1] || 0, zuege.e || 0);
    if (!bahn) r.endeP = zuege.proben[zuege.proben.length - 1].p;
    const abstaende = t.slice(1).map((x, i) => x - t[i]).filter((x) => x > 0);
    if (abstaende.length >= 8) {
      r.schnell = runde2(abstaende.filter((x) => x < 35).length / abstaende.length);
      const gerundet = abstaende.filter((x) => x > 5).map((x) => Math.round(x / 4));
      const zahl = {};
      gerundet.forEach((x) => { zahl[x] = (zahl[x] || 0) + 1; });
      r.gleich = gerundet.length ? runde2(gerundet.filter((x) => zahl[x] >= 3).length / gerundet.length) : 0;
      r.abstandCv = runde2(cv(abstaende.filter((x) => x > 5)));
    }
    // Zahlengleis: a = wo der Finger losliess, in Millionsteln der Strecke;
    // c = Zahl × 4 + was (1: losgelassen).
    if (lauf.game === "numberLine" && Number.isInteger(zuege.s)) {
      const ziele = zahlengleisZahlen(zuege.s);
      let exakt = 0;
      let antworten = 0;
      ziele.forEach(({ zahl, bis }, k) => {
        const z = zuege.proben.find((p) => p.c === k * 4 + 1);
        if (!z) return;
        antworten += 1;
        if (Math.abs(z.a - Math.round((zahl / bis) * 1e6)) <= 1) exakt += 1;
      });
      r.exakt = exakt;
      r.antworten = antworten;
    }
  }
  if (r.dauerMs && r.ms) r.dauerVerhaeltnis = runde2(r.dauerMs / r.ms);
  return r;
}

// Wann ein Wert auffällt: weit über dem Median des Spiels und über einer Schwelle.
const SCHWELLEN = {
  blipsMin: { ab: 15, text: (r) => `${r.blips} Wechsel kürzer als ein Takt (${r.blipsMin} je Minute)` },
  schnell: { ab: 0.25, text: (r) => `${Math.round(r.schnell * 100)} % der Züge in unter 35 ms` },
  gleich: { ab: 0.6, text: (r) => `${Math.round(r.gleich * 100)} % der Abstände zwischen Zügen gleich lang` },
};

export function sieben(alle) {
  const treffer = [];
  const jeSpiel = new Map();
  alle.forEach((r) => { if (!jeSpiel.has(r.game)) jeSpiel.set(r.game, []); jeSpiel.get(r.game).push(r); });
  for (const [game, liste] of jeSpiel) {
    for (const [feld, { ab, text }] of Object.entries(SCHWELLEN)) {
      const werte = liste.map((r) => r[feld]).filter((x) => typeof x === "number");
      if (!werte.length) continue;
      const m = median(werte);
      const grenze = Math.max(ab, m + 6 * Math.max(mad(werte), ab / 10));
      liste.filter((r) => r[feld] > grenze).forEach((r) => treffer.push({ r, merkmal: feld, text: `${text(r)} – im Spiel sonst ${runde2(m)}` }));
    }
    // Die Punktkurve endet anderswo als die Runde – wo das sonst passt.
    const mitEnde = liste.filter((r) => typeof r.endeP === "number");
    const passend = mitEnde.filter((r) => r.endeP === r.punkte).length;
    if (mitEnde.length >= 5 && passend / mitEnde.length >= 0.8) {
      mitEnde.filter((r) => r.endeP !== r.punkte).forEach((r) => treffer.push({ r, merkmal: "endeP", text: `Die Aufzeichnung endet bei ${r.endeP}, die Runde zählte ${r.punkte}` }));
    }
    // Ein Sprung weit über die eigenen übrigen Läufe.
    const jeSpieler = new Map();
    liste.forEach((r) => { const k = r.name || r.spieler; if (!jeSpieler.has(k)) jeSpieler.set(k, []); jeSpieler.get(k).push(r); });
    for (const eigene of jeSpieler.values()) {
      if (eigene.length < 5) continue;
      eigene.forEach((r) => {
        const uebrige = median(eigene.filter((x) => x !== r).map((x) => x.punkte));
        if (uebrige > 0 && r.punkte >= 4 * uebrige && r.punkte - uebrige >= 20) {
          treffer.push({ r, merkmal: "sprung", text: `${r.punkte} Punkte, in den übrigen ${eigene.length - 1} Läufen im Median ${uebrige}` });
        }
      });
    }
  }
  alle.filter((r) => r.exakt >= 3).forEach((r) => treffer.push({ r, merkmal: "exakt", text: `${r.exakt} von ${r.antworten} Zahlen auf den Millionstel genau` }));
  return treffer;
}

const tag = (ms) => new Date(ms).toLocaleString("de-CH", { timeZone: "Europe/Zurich", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });

export function entwurf(d, alle, treffer, { jetzt = Date.now() } = {}) {
  const zeiten = alle.map((r) => r.zeitMs).filter((x) => x > 0);
  const vonMs = zeiten.length ? Math.min(...zeiten) : jetzt;
  const bisMs = zeiten.length ? Math.max(...zeiten) : jetzt;
  const namen = new Set(alle.map((r) => r.name || r.spieler));
  const tage = Math.max(1, (bisMs - vonMs) / TAG);
  // Je Name ein Befund, mit allen Spielen und Belegen.
  const jeName = new Map();
  treffer.forEach(({ r, merkmal, text }) => {
    const k = r.name || r.spieler;
    if (!jeName.has(k)) jeName.set(k, { name: k, spieler: new Set(), spiele: new Set(), belege: [], merkmale: new Set() });
    const b = jeName.get(k);
    b.spieler.add(r.spieler);
    b.spiele.add(r.game);
    b.merkmale.add(merkmal);
    if (b.belege.length < 15) b.belege.push(`${r.game} · Runde ${r.nr} · ${r.punkte} Punkte · ${tag(r.zeitMs)}: ${text}`.slice(0, 400));
  });
  const befunde = [...jeName.values()].map((b) => ({
    stufe: b.merkmale.has("exakt") || b.merkmale.has("blipsMin") ? "verdacht" : "hinweis",
    name: String(b.name).slice(0, 40),
    spieler: [...b.spieler].filter((k) => /^mini_[A-Za-z0-9_-]{8,48}$/.test(k)).slice(0, 10),
    spiele: [...b.spiele].slice(0, 20),
    titel: `Auffällig: ${[...b.merkmale].join(", ")}`,
    text: "ENTWURF – nachprüfen und in eigenen Worten sagen, was es ist.",
    belege: b.belege,
  })).slice(0, 40);
  return {
    v: 1,
    zeitMs: jetzt,
    vonMs,
    bisMs,
    laeufe: {
      anzahl: d.laeufe.length,
      zeichen: d.laeufe.reduce((s, l) => s + (Number(l.zeichen) || String(l.bahn || "").length), 0),
      geprueft: alle.length,
      spieler: namen.size,
      jeTag: Math.round(alle.length / tage),
    },
    zusammenfassung: `ENTWURF – ${befunde.length ? `${befunde.length} Spieler mit Auffälligkeiten` : "nichts aufgefallen"}. Von Hand prüfen.`,
    befunde,
    unauffaellig: `${namen.size - befunde.length} von ${namen.size} Spielern ohne Auffälligkeit, in ${new Set(alle.map((r) => r.game)).size} Spielen.`,
    grenzen: "Geprüft wird nur, was eine Aufzeichnung zeigt – Spiele ohne sie bleiben ungeprüft. Ein Bot, der wie ein Mensch zögert und danebenliegt, fällt so nicht auf.",
    quellen: [`miniLaeufe (${d.laeufe.length} Läufe)`, `Hall of Fame (${d.scores.length} Einträge)`],
  };
}

// --- Senden -------------------------------------------------------------------
function senden(datei, loeschen, { probe = false } = {}) {
  const bericht = pruefeBericht(readFileSync(datei, "utf8"));
  if (/^ENTWURF/i.test(bericht.zusammenfassung) || bericht.befunde.some((f) => /ENTWURF/.test(f.text))) {
    throw new Error("Das ist noch ein Entwurf (ENTWURF in der Zusammenfassung oder einem Befund) – erst von Hand fertig machen.");
  }
  const wahl = loeschWahl(loeschen);
  const text = JSON.stringify(bericht);
  if (text.length > BERICHT_MAX) throw new Error(`Der Bericht ist ${text.length} Zeichen lang, erlaubt sind ${BERICHT_MAX}.`);
  if (probe) {
    console.log(`In Ordnung: ${bericht.befunde.length} Befunde, ${text.length} Zeichen${wahl ? `, löschen: ${wahl}` : ""}. Nichts gesendet (--probe).`);
    return;
  }
  const lauf = spawnSync("gh", ["api", "-X", "POST", `repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, "--input", "-"], {
    input: JSON.stringify({ ref: "main", inputs: { bericht: text, loeschen: wahl } }),
    encoding: "utf8",
  });
  if (lauf.status !== 0) throw new Error(`gh api: ${(lauf.stderr || lauf.stdout || "").trim()}`);
  console.log(`Gestartet: ${WORKFLOW} auf main – ${bericht.befunde.length} Befunde${wahl ? `, löschen: ${wahl}` : ""}. Der Lauf steht unter https://github.com/${REPO}/actions/workflows/${WORKFLOW}`);
}

// --- Los ----------------------------------------------------------------------
async function los(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] || "" : null; };
  if (opt("--senden") !== null) return senden(opt("--senden"), opt("--loeschen") || "", { probe: argv.includes("--probe") });
  const aus = path.resolve(opt("--aus") || "anti-cheat-entwurf.json");
  if (!/anti-cheat-[^/\\]*\.json$/.test(aus) && aus.startsWith(WURZEL)) {
    throw new Error("Im Repository nur unter anti-cheat-*.json (steht in .gitignore) – der Bericht nennt Namen.");
  }
  const d = await daten(opt("--cache"));
  const G = ladeGeist();
  const alle = d.laeufe.map((l) => merkmale(l, G));
  const treffer = sieben(alle);

  // Die Übersicht: je Spiel, dann die Treffer.
  const jeSpiel = new Map();
  alle.forEach((r) => { const s = jeSpiel.get(r.game) || { laeufe: 0, namen: new Set() }; s.laeufe += 1; s.namen.add(r.name); jeSpiel.set(r.game, s); });
  console.log(`\n${alle.length} Läufe in ${jeSpiel.size} Spielen:`);
  [...jeSpiel].sort((a, b) => b[1].laeufe - a[1].laeufe).forEach(([g, s]) => console.log(`  ${g.padEnd(18)} ${String(s.laeufe).padStart(5)} Läufe  ${String(s.namen.size).padStart(3)} Spieler`));
  console.log(`\n${treffer.length} Treffer im Sieb:`);
  treffer.forEach(({ r, merkmal, text }) => console.log(`  [${merkmal}] ${r.name} · ${r.game} · Runde ${r.nr}: ${text}`));

  const bericht = entwurf(d, alle, treffer);
  writeFileSync(aus, `${JSON.stringify(bericht, null, 2)}\n`);
  writeFileSync(aus.replace(/\.json$/, ".merkmale.json"), JSON.stringify(alle));
  console.log(`\nEntwurf: ${aus}\nMerkmale je Lauf: ${aus.replace(/\.json$/, ".merkmale.json")}`);
  console.log("Fertig machen, dann: node scripts/anti-cheat.mjs --senden <datei> [--loeschen analyse]");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  los(process.argv.slice(2)).catch((fehler) => {
    console.error(`Das ging nicht: ${fehler?.message || fehler}`);
    process.exit(1);
  });
}
