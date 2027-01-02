#!/usr/bin/env node
/*
 * pruefen.mjs – Hält das Repository zusammen.
 * ---------------------------------------------------------------------------
 * Die Spiele stehen an drei Stellen: in der Tabelle, aus der die Seiten
 * entstehen (scripts/seiten-bauen.mjs), in der Liste, die der Browser zur
 * Laufzeit benutzt (mini-games.js), und als Dateien auf der Platte. Laufen die
 * auseinander, merkt das sonst erst jemand, dem eine weisse Seite entgegenkommt.
 *
 * Geprüft wird ohne Browser und ohne Netz – das gehört nach
 * scripts/check-spiele.mjs.
 *
 *   node scripts/pruefen.mjs
 */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abdruck, ausBetreff, version } from "../netlify/version.mjs";
import { SPIELE, ARCHIV as ALTE_SPIELE, FASSUNG, MEDIEN, v, alleDateien, seitenSkripte, hubSkripte, turnierSkripte, adminSkripte, spielrundeSkripte, ZWEI, zweiSkripte, VIER, EIGENE, EIGENE_ZWEI, eigeneSkripte } from "./seiten-bauen.mjs";
import { regeln as himmelRegeln, leitung as himmelLeitung, felsen as himmelFelsen } from "./himmel-probe.mjs";
import { logikLaden as vierLogik, stimmeOffen as vierStimme, VIER_SEITEN } from "./vier-stimme.mjs";
import { probeSpiel as vierProbe } from "./vier-probe.mjs";
import vm from "node:vm";
import { pruefeBericht, loeschWahl, loeschGrenze, BERICHT_MAX, ARCHIV, archivId, archivFassung } from "./anti-cheat-schreiben.mjs";
import { aufgabeZug, partieZug, flugPlan, naechstesZiel, seeKurs } from "./einhorninsel-loesung.mjs";
import { kennung as eiKennung, texteLesen as eiTexteLesen } from "./einhorninsel-stimme.mjs";
import { merkmale, sieben, entwurf, ladeGeist, zahlengleisZahlen } from "./anti-cheat.mjs";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lies = (p) => readFileSync(path.join(WURZEL, p), "utf8");

let geprueft = 0;
const fehler = [];
function pruefe(was, bedingung) {
  geprueft += 1;
  if (!bedingung) fehler.push(was);
}

// Zwei Kinder aus Rechenzeit laufen durch alle Karten der Einhorninsel. Das
// dauert, darum nebenher in einem eigenen Prozess; gelesen wird es unten.
// Drei Prozesse teilen sich die Karten.
const EI_AUTOMAT = Promise.all([0, 1, 2].map((teil) => new Promise((fertig) => {
  const p = spawn(process.execPath, [path.join(WURZEL, "scripts", "einhorninsel-automat.mjs"), "2", "", `${teil}/3`], { stdio: ["ignore", "pipe", "inherit"] });
  let text = "";
  p.stdout.on("data", (d) => { text += d; });
  p.on("close", () => { try { fertig(JSON.parse(text)); } catch { fertig(null); } });
}))).then((l) => (l.every(Boolean) ? l.reduce((a, b) => ({ karten: a.karten + b.karten, laeufe: a.laeufe + b.laeufe, fehlt: [...a.fehlt, ...b.fehlt], haengt: [...a.haengt, ...b.haengt], leitung: [...a.leitung, ...b.leitung] })) : null));

// --- 1. Die erzeugten Dateien sind die, die das Skript baut -----------------
for (const [name, inhalt] of alleDateien()) {
  pruefe(`${name} stimmt mit scripts/seiten-bauen.mjs überein ("npm run bauen")`,
    existsSync(path.join(WURZEL, name)) && lies(name) === inhalt);
}

// --- 2. Die Tabelle und die Liste zur Laufzeit sagen dasselbe ---------------
const miniJs = lies("mini-games.js");
const tabelle = miniJs.match(/const SPIELE = \[([\s\S]*?)\];/);
pruefe("mini-games.js hat eine Tabelle SPIELE", Boolean(tabelle));
if (tabelle) {
  const zeilen = [...tabelle[1].matchAll(/\{\s*id:\s*"([^"]+)",\s*seite:\s*"([^"]+)",\s*page:\s*"([^"]+)"\s*\}/g)]
    .map((m) => ({ spiel: m[1], seite: m[2], page: m[3] }));
  pruefe(`mini-games.js kennt ${SPIELE.length} Spiele (gefunden: ${zeilen.length})`, zeilen.length === SPIELE.length);
  SPIELE.forEach((s, i) => {
    const z = zeilen[i];
    pruefe(`mini-games.js, Platz ${i + 1}: ${s.spiel}/${s.seite}/${s.page}`,
      z && z.spiel === s.spiel && z.seite === s.seite && z.page === s.page);
  });
}
// Seit wann es jedes Spiel gibt (SEIT): Davon hängt «Neu» im Regal der
// Startseite ab. Ein Spiel ohne Tag wäre nie neu – auch nicht am ersten Tag.
const seitTabelle = miniJs.match(/const SEIT = \{([\s\S]*?)\};/);
pruefe("mini-games.js hat eine Tabelle SEIT", Boolean(seitTabelle));
if (seitTabelle) {
  const seit = new Map([...seitTabelle[1].matchAll(/(\w+):\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]));
  for (const s of SPIELE) {
    const tag = seit.get(s.spiel) || "";
    pruefe(`SEIT nennt den Tag, an dem ${s.spiel} dazukam (gefunden: "${tag}")`,
      /^\d{4}-\d{2}-\d{2}$/.test(tag) && !Number.isNaN(Date.parse(`${tag}T00:00:00Z`)));
  }
  for (const id of seit.keys()) pruefe(`SEIT kennt kein erfundenes Spiel (${id})`, SPIELE.some((s) => s.spiel === id));
}

// --- 3. Jedes Spiel hat sein Skript, und das Skript kennt seine Seite -------
for (const s of SPIELE) {
  pruefe(`${s.js} liegt da`, existsSync(path.join(WURZEL, s.js)));
  if (!existsSync(path.join(WURZEL, s.js))) continue;
  const quelle = lies(s.js);
  pruefe(`${s.js} prüft dataset.page === "${s.page}"`,
    new RegExp(`dataset\\.page\\s*!==?\\s*"${s.page}"`).test(quelle));
}

// --- 4. Was eine Seite lädt, liegt auch da ----------------------------------
const alleSkripte = new Set([...hubSkripte(), ...adminSkripte(), ...ZWEI.flatMap(zweiSkripte), ...EIGENE.flatMap(eigeneSkripte), ...EIGENE_ZWEI.flatMap(zweiSkripte)]);
for (const s of SPIELE) for (const d of seitenSkripte(s)) alleSkripte.add(d);
for (const datei of alleSkripte) {
  if (datei.startsWith("http")) continue;
  pruefe(`${datei} liegt da`, existsSync(path.join(WURZEL, datei)));
}

// Die Turnierseite ist die Startseite mit anderem Kopf: Sie baut dieselbe
// Bühne (mini-games.js, arcadeBuehne) und lädt dieselben Skripte.
pruefe("mini-games.js baut die Bühne der arcade (arcadeBuehne), turnier.js stellt sie hin",
  /function arcadeBuehne\(/.test(miniJs) && lies("turnier.js").includes("m.arcadeBuehne("));
pruefe("Die Turnierseite lädt dieselben Skripte wie die Startseite",
  JSON.stringify(turnierSkripte()) === JSON.stringify(hubSkripte()));

// --- arcade: die Startseite und ihre Bilder ------------------------------------
// Jedes Spiel hat drei aufgenommene Bilder – quer, hoch und klein für die Zeile
// (scripts/filme-aufnehmen.mjs --standbild) – und eine Vorführung, die es
// spielt. Die Filme von früher (filme/) sind ausgeschaltet (mini-games.js,
// FILME) und kein Muss mehr.
{
  for (const s of SPIELE) {
    pruefe(`scripts/vorfuehrung/${s.seite}.mjs liegt da`, existsSync(path.join(WURZEL, "scripts", "vorfuehrung", `${s.seite}.mjs`)));
    for (const datei of [`${s.seite}-quer.webp`, `${s.seite}-hoch.webp`, `${s.seite}-klein.webp`]) {
      pruefe(`bilder/${datei} liegt da`, existsSync(path.join(WURZEL, "bilder", datei)));
    }
  }
  pruefe("netlify/build.mjs nimmt bilder/ mit", /const ORDNER = \[[^\]]*"bilder"/.test(lies("netlify/build.mjs")));
  pruefe("mini-games.js zeigt oben Bilder (FILME = false)", /const FILME = false;/.test(miniJs));
  // Die Filme nimmt der Service Worker nicht in die Hand: Safari spielt ein
  // Video nur mit Range-Anfragen, und die beantwortet nur der Server.
  pruefe("service-worker.js lässt Videos durch (kein respondWith für video)",
    !/destination === "video"/.test(lies("service-worker.js")));
}

// --- 5. Der Service Worker kennt jede Datei ---------------------------------
const sw = lies("service-worker.js");
pruefe(`service-worker.js trägt die Fassung ${FASSUNG}`, sw.includes(`const APP_VERSION = "${FASSUNG}"`));
// Der Adminbereich gehört NICHT in den Zwischenspeicher: Er zeigt Zahlen, die
// stimmen sollen, und er gehört nicht in die installierte App.
const NUR_ADMIN = new Set(["admin.js", "admin-spielrunde.js", "admin-version.js", "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth-compat.js"]);
// Die Realtime Database braucht nur, wer zu zweit spielt (Multiplayer,
// Viererreihe) – und das geht ohne Netz ohnehin nicht. Ihr SDK muss nicht in
// den Zwischenspeicher.
const NUR_MIT_NETZ = new Set(["https://www.gstatic.com/firebasejs/12.7.0/firebase-database-compat.js"]);
for (const datei of alleSkripte) {
  if (NUR_ADMIN.has(datei) || NUR_MIT_NETZ.has(datei)) continue;
  if (datei.startsWith("http")) { pruefe(`SW kennt ${datei}`, sw.includes(datei)); continue; }
  pruefe(`SW kennt ${datei}`, sw.includes(`"./${v(datei)}"`));
}
for (const datei of NUR_ADMIN) {
  pruefe(`SW lässt ${datei} aussen vor`, !sw.includes(datei));
}
pruefe("SW lässt admin.html aussen vor", !sw.includes("admin.html"));
// Grosse Bilder behält der Service Worker für immer, unter ihrer Nummer (STAND
// im Skript des Spiels). Ein neues Bild unter altem Namen braucht darum eine
// neue Nummer: Am 30.12.2026 fehlte sie beim Tierbogen von Tunnelflug 2, und
// wer schon gespielt hatte, sah aus dem alten Bild falsch geschnittene Stücke
// durch die Luft schweben. Hier steht zu jeder Nummer der Abdruck des Ordners.
for (const [seite, stand, abdruck] of [["tunnelflug-2", "?v=2", "5b87fa2f038be4ec"], ["lavaflucht", "?v=1", "32eb9af82a0c09cf"]]) {
  const ordner = path.join(WURZEL, "bilder", seite), h = createHash("sha256");
  for (const d of readdirSync(ordner).sort()) { h.update(d); h.update(readFileSync(path.join(ordner, d))); }
  const ist = h.digest("hex").slice(0, 16);
  pruefe(`${seite}.js: Zu den Bildern gehört STAND ${stand} (Ordner jetzt ${ist}: Ist ein Bild neu, STAND im Skript erhöhen und beides hier eintragen)`,
    ist === abdruck && lies(`${seite}.js`).includes(`STAND = "${stand}"`));
}
// … auch beim Besuch: Seite und Skript des Adminbereichs reicht er am
// Zwischenspeicher vorbei, bevor er eine Seite in die Hand nimmt. Bis
// Dezember 2026 speicherte er sie wie jede andere und zeigte nach einem
// Publish die alte Fassung (check-spiele.mjs, 6c, prüft es im Browser).
{
  const vorbei = /function nurVomServer\(wo\) \{\s*return \/\^\\\/admin\(\?:\\\.html\|\(\?:-spielrunde\|-version\)\?\\\.js\)\?\\\/\?\$\/\.test\(wo\.pathname\) \|\| wo\.pathname\.startsWith\("\/downloads\/"\);\s*\}/.test(sw);
  const holen = sw.slice(sw.indexOf('self.addEventListener("fetch"'));
  pruefe("SW reicht den Adminbereich (Seite und Skript) und die Downloads (die App mit dem Widget) am Zwischenspeicher vorbei",
    vorbei && holen.includes("if (nurVomServer(requestUrl)) return;")
    && holen.indexOf("if (nurVomServer(requestUrl)) return;") < holen.indexOf("documentFirstFromCache(event)"));
  const muster = /function nurVomServer\(wo\) \{\s*return (\/[^\n]*\/)\.test/.exec(sw)?.[1];
  const greift = muster ? new Function(`return ${muster}`)() : null;
  pruefe("SW: Das Muster trifft /admin, /admin.html, /admin.js, /admin-spielrunde.js, /admin-version.js – und sonst nichts",
    Boolean(greift) && ["/admin", "/admin/", "/admin.html", "/admin.js", "/admin-spielrunde.js", "/admin-version.js"].every((p) => greift.test(p))
    && !["/", "/index.html", "/turnier", "/administrator", "/admin.js.map", "/cloud.js", "/kreidebahn"].some((p) => greift.test(p)));
}
for (const s of SPIELE) pruefe(`SW kennt ${s.seite}.html`, sw.includes(`"./${s.seite}.html"`));
pruefe("SW kennt die Startseite", sw.includes('"./"') && sw.includes('"./index.html"'));
pruefe("SW kennt styles.css", sw.includes(`"./${v("styles.css")}"`));

// --- 6. Manifest und Zeichen ------------------------------------------------
const manifest = JSON.parse(lies("app.webmanifest"));
pruefe("Das Manifest wohnt an der Wurzel (scope /)", manifest.scope === "/" && manifest.start_url === "/" && manifest.id === "/");
for (const icon of manifest.icons) {
  pruefe(`${icon.src} liegt da`, existsSync(path.join(WURZEL, icon.src.replace(/^\//, ""))));
}
pruefe("Es gibt ein maskierbares Zeichen", manifest.icons.some((i) => i.purpose === "maskable"));
for (const name of ["icon-32.png", "icon-180.png", "vorschau.jpg"]) {
  pruefe(`icons/${name} liegt da`, existsSync(path.join(WURZEL, "icons", name)));
}
pruefe("Die App heisst «arcade»", manifest.name === "arcade" && manifest.short_name === "arcade");
// Ein geteilter Link (WhatsApp & Co.) zeigt Titel, einen kurzen Satz und ein
// Bild – das nur über eine volle Adresse. Ein Spiel zeigt sich selbst
// (scripts/vorschau-bauen.mjs), alles andere das Logo.
const MIT_SPIELBILD = new Set([...SPIELE, ...ZWEI, ...EIGENE, ...EIGENE_ZWEI].map((s) => s.seite));
{
  const { abdruck, herkunft, KACHELN, BREIT, HOCH } = await import("./vorschau-bauen.mjs");
  // Breite und Höhe stehen im ersten SOF-Abschnitt der Datei.
  const mass = (jpeg) => {
    for (let i = 2; i + 9 < jpeg.length && jpeg[i] === 0xff; i += 2 + jpeg.readUInt16BE(i + 2)) {
      if (jpeg[i + 1] >= 0xc0 && jpeg[i + 1] <= 0xc2) return `${jpeg.readUInt16BE(i + 7)} × ${jpeg.readUInt16BE(i + 5)}`;
    }
    return "?";
  };
  const ausKachel = new Set(KACHELN.map((k) => k.name));
  for (const seite of MIT_SPIELBILD) {
    const datei = path.join(WURZEL, "bilder", "vorschau", `${seite}.jpg`);
    pruefe(`bilder/vorschau/${seite}.jpg liegt da (npm run vorschau -- ${seite})`, existsSync(datei));
    if (!existsSync(datei)) continue;
    const jpeg = readFileSync(datei);
    pruefe(`bilder/vorschau/${seite}.jpg misst ${BREIT} × ${HOCH} (${mass(jpeg)})`, mass(jpeg) === `${BREIT} × ${HOCH}`);
    pruefe(`bilder/vorschau/${seite}.jpg ist klein genug für WhatsApp (${Math.round(jpeg.length / 1024)} KB)`, jpeg.length > 5000 && jpeg.length < 300 * 1024);
    pruefe(`bilder/vorschau/${seite}.jpg stammt aus dem heutigen Bild des Spiels (npm run vorschau -- ${seite})`,
      herkunft(datei) === abdruck(seite) && (ausKachel.has(seite) || abdruck(seite) !== "kachel"));
  }
  const fremd = readdirSync(path.join(WURZEL, "bilder", "vorschau")).filter((d) => !MIT_SPIELBILD.has(d.replace(/\.jpg$/, "")));
  pruefe(`bilder/vorschau/ hat nur Bilder von Spielen (${fremd.join(", ")})`, fremd.length === 0);
}
for (const datei of ["index.html", "turnier.html", "live.html", ...ZWEI.map((z) => `${z.seite}.html`), ...[...EIGENE, ...EIGENE_ZWEI].map((e) => `${e.seite}.html`), ...SPIELE.map((sp) => `${sp.seite}.html`)]) {
  const html = lies(datei);
  const seite = datei.replace(/\.html$/, "");
  const bild = MIT_SPIELBILD.has(seite) ? `bilder/vorschau/${seite}.jpg` : "icons/vorschau.jpg";
  pruefe(`${datei}: Vorschau mit Bild (${bild})`, html.includes(`<meta property="og:image" content="https://games.alae.app/${bild}" />`));
  pruefe(`${datei}: Vorschau mit Titel und Satz`, /<meta property="og:title" content="(?:[^"]+ · )?arcade" \/>/.test(html) && /<meta property="og:description" content="[^"]{10,80}" \/>/.test(html));
  pruefe(`${datei}: kein «alae arcade» mehr`, !/alae arcade/i.test(html));
}

// --- 7. Die Bühne jedes Spiels hat eine Regel im Stylesheet -----------------
const css = lies("styles.css");
for (const s of SPIELE) {
  const seite = lies(`${s.seite}.html`);
  pruefe(`${s.seite}.html hat die Bühne #${s.buehne.id}`, seite.includes(`id="${s.buehne.id}"`));
  for (const klasse of s.buehne.klasse.split(" ")) {
    pruefe(`styles.css kennt .${klasse}`, new RegExp(`\\.${klasse}(?![\\w-])`).test(css));
  }
}

// --- 7b. Himmelszauber: jedes Bild und jeder Satz liegt da ------------------
{
  const ordner = path.join(WURZEL, "bilder", "himmelszauber");
  const da = new Set(readdirSync(ordner));
  const quellen = ["himmelszauber.js", "himmelszauber-bild.js", "himmelszauber-flug.js", "himmelzweit.js"].map(lies).join("\n");
  const { SAETZE } = await import("./himmelszauber-stimme.mjs");
  for (const id of Object.keys(SAETZE)) pruefe(`Himmelszauber: der Satz s-${id}.mp3 liegt da`, da.has(`s-${id}.mp3`));
  for (const [id, satz] of Object.entries(SAETZE)) pruefe(`Himmelszauber: «${satz}» ist ein ganzer Satz (ein einzelnes Wort nuschelt die Stimme)`, satz.trim().split(/\s+/).length >= 3);
  for (const n of ["k-sturm-1", "k-sturm-2", "k-eis"]) pruefe(`Himmelszauber: der Klang ${n}.mp3 liegt da`, da.has(`${n}.mp3`));
  for (const [, id] of quellen.matchAll(/sprich\((?:\d+, )?"([\w-]+)"/g)) pruefe(`Himmelszauber: der Satz «${id}» ist geschrieben`, id in SAETZE);
  // Was der Flug zum ersten Mal erklärt, und was zu zweit anders heisst.
  for (const [, id] of quellen.matchAll(/\blernen\("([\w-]+)"\)/g)) if (id !== "himmel") pruefe(`Himmelszauber: «${id}» wird beim ersten Mal erklärt`, id in SAETZE);
  for (const id of ["schutz2", "blase", "blase-ich", "warten", "wo-tablet"]) pruefe(`Himmelszauber: der Satz «${id}» für zwei Tablets wird gebraucht und ist geschrieben`, quellen.includes(`"${id}"`) && id in SAETZE);
  for (const id of ["hundert", "alle", "rekord", "ende"]) pruefe(`Himmelszauber: der Satz «${id}» hat auch eine Fassung für zwei`, `${id}2` in SAETZE);
  // Die Blitzwolken sind weg, auf Wunsch – auch keine Reste davon.
  pruefe("Himmelszauber: keine Blitzwolke mehr, kein Bild, kein Satz, kein Donner", !da.has("gewitter.webp") && !da.has("s-gewitter.mp3") && !("gewitter" in SAETZE) && !/\bgewitter\b|donner/.test(quellen));
  for (const n of ["magie-schutz", "knallwolke", "schuetze"]) pruefe(`Himmelszauber: das Bild ${n} liegt da`, da.has(`${n}.webp`));
  for (const m of ["wasser", "sturm", "feuer", "eis", "regenbogen"]) {
    pruefe(`Himmelszauber: das Bild der Magie ${m} liegt da`, da.has(`magie-${m}.webp`));
    for (const nr of [1, 2, 3]) pruefe(`Himmelszauber: das Bild zauber-${m}-${nr} liegt da`, da.has(`zauber-${m}-${nr}.webp`));
  }
  const himmel = [...quellen.matchAll(/\{ name: "([^"]+)", bank: /g)];
  pruefe("Himmelszauber: mindestens fünf Himmel, einer je Stufe", himmel.length >= 5);
  himmel.forEach(([, name], i) => {
    for (const art of ["himmel", "himmel-klein"]) pruefe(`Himmelszauber: ${art}-${i + 1} (${name}) liegt da`, da.has(`${art}-${i + 1}.webp`));
    pruefe(`Himmelszauber: der Satz zum Himmel «${name}» ist geschrieben`, `h-${i + 1}` in SAETZE);
  });
  for (const [, bild] of quellen.matchAll(/\{ bild: "([\w-]+)", wort: /g)) pruefe(`Himmelszauber: ${bild} liegt da`, da.has(`${bild}.webp`));
  // Zu jedem Namen, den man im Stall antippen kann, gehört ein Satz.
  const namen = [...quellen.matchAll(/^    (?:tier|sie|er): \[(.+)\],$/gm)].flatMap(([, liste]) => JSON.parse(`[${liste}]`));
  pruefe("Himmelszauber: es gibt Namen zum Antippen", namen.length >= 30);
  for (const n of namen) pruefe(`Himmelszauber: der Name «${n}» wird gesprochen`, `n-${n.toLowerCase().replace("ö", "oe")}` in SAETZE);
  // «hmz-» gehört diesem Spiel: Jede Klasse, die es setzt, kennt das Stylesheet.
  pruefe("Himmelszauber: styles.css hat seinen Block", /\.hmz\b/.test(css));
}

// --- 7c. Reitplatzferien: jeder Satz, jedes Bild und jedes Teil liegt da ------
{
  const ordner = path.join(WURZEL, "bilder", "reitplatzferien");
  const da = new Set(readdirSync(ordner));
  const eintrag = EIGENE.find((e) => e.seite === "reitplatzferien");
  const quellen = eintrag.js.filter((n) => n !== "reitplatz-atlas.js").map(lies).join("\n");
  const { SAETZE } = await import("./reitplatz-stimme.mjs");
  const text = (s) => (Array.isArray(s) ? s[1] : s);
  for (const id of Object.keys(SAETZE)) pruefe(`Reitplatzferien: der Satz s-${id}.mp3 liegt da`, da.has(`s-${id}.mp3`));
  for (const [id, satz] of Object.entries(SAETZE)) pruefe(`Reitplatzferien: ${id} ist ein ganzer Satz (ein einzelnes Wort nuschelt die Stimme)`, text(satz).trim().split(/\s+/).length >= 3);
  for (const [, id] of quellen.matchAll(/sprich\("([\w-]+)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  for (const [, id] of quellen.matchAll(/return "((?:schlaf|kette|sauger|graben|gommeli|selbst|ball|edel|fest|regen|moosloch|rennen|waffe|krone)-\d)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  for (const [, innen] of quellen.matchAll(/(?:sprich|einmal)\(([^()]*)\)/g)) for (const [, id] of innen.matchAll(/"([a-z]\w*-\w+)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  for (const [, id] of quellen.matchAll(/"((?:lehr|nacht|schleich|sattel|horde|raeuber|blitze|duester|dhaus|thron|abend)-\d[a-d]?|stall-(?:\d|strick))"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  // Jedes Kapitel der Reihe gibt es, jede Stube hat ihr Bild, jeder Töggel redet.
  const reihe = JSON.parse(quellen.match(/const REIHE = (\[[^\]]+\])/)[1]);
  for (const id of reihe) pruefe(`Reitplatzferien: das Kapitel «${id}» ist geschrieben`, new RegExp(`\\bK\\.${id} = |^ {4}${id}: \\{`, "m").test(quellen));
  for (const [, id] of quellen.matchAll(/\bRAUM\.(\w+) = \{/g)) if (!["film", "malen", "bus", "piste"].includes(id)) pruefe(`Reitplatzferien: das Bild der Stube «${id}» liegt da`, da.has(id === "stall" ? "s-box.webp" : `s-${id}.webp`));
  for (const [, id] of quellen.match(/const TOEGGEL = \[([\s\S]*?)\n {2}\];/)[1].matchAll(/\["([\w-]+)"/g)) pruefe(`Reitplatzferien: der Töggel «${id}» redet`, `toeg-${id}` in SAETZE);
  // Was der Feldstecher vorschlägt, wird vorgelesen: Kein Kind muss lesen.
  for (const id of ["springen", "rennen", "zimmer", "stall", "malen", "feen", "tunnel", "basteln", "bank", "futter", "nacht", "landschaft", "kochen", "meer", "palast", "toeggel", "dornen", "wild2", "duester", "bauernhof", "emiliana", "ninja", "altestor", "steintor", "schule", "bus", "show", "kino", "internet", "gras", "himmel", "grasinsel", "hausinsel", "dach", "rossstall", "bauer", "weide", "nett", "versteck", "glace", "musik", "blumen", "tierhaus", "laternen", "fische"]) pruefe(`Reitplatzferien: der Vorschlag «${id}» wird vorgelesen`, `will-${id}` in SAETZE);
  const fenster = {};
  new Function("window", lies("reitplatz-atlas.js"))(fenster);
  const atlas = fenster.ReitplatzAtlas;
  for (const [blatt] of atlas.blatt) pruefe(`Reitplatzferien: das Blatt ${blatt}.webp liegt da`, da.has(`${blatt}.webp`));
  pruefe("Reitplatzferien: das Blatt mit den Zeichen liegt da", da.has("a-zeichen.webp"));
  for (const [, name] of quellen.matchAll(/(?:zeichen|bildFoto)\("(z-[\w-]+)"/g)) pruefe(`Reitplatzferien: das Zeichen «${name}» ist im Atlas`, name in atlas.zeichen);
  // Bauernhof, Tore und die Bösewichtländer: Jeder Satz ist da, jedes Land sagt, wie es heisst.
  for (const [, id] of quellen.matchAll(/"(farm-\w+|hofstaat-\w+|(?:altestor|stern|steintor)-\d|boese-(?!i\b)\w+)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  const themen = quellen.match(/const BOESE = \[\n([\s\S]*?)\n {2}\];/)[1].split("\n").filter((z) => /^ {4}\{/.test(z)).length;
  pruefe("Reitplatzferien: es gibt acht verschiedene Bösewichtländer", themen === 8);
  for (let i = 0; i < themen; i++) pruefe(`Reitplatzferien: das Bösewichtland ${i} sagt, wie es heisst`, `boese-land-${i}` in SAETZE);
  for (const teil of ["steintor", "altes-tor", "k-burg", "thron-leer", "k-ninja", "k-stern", "h-bauer", ...[1, 2, 3, 4, 5, 6, 7].map((n) => `hof-${n}`), ...[1, 2, 3].map((n) => `baby-${n}`)]) pruefe(`Reitplatzferien: das Teil «${teil}» ist im Atlas`, teil in atlas.plan);
  // Schule, Show, Kino, Bus und die neuen Länder: Jeder Satz ist da, jede Frage hat ihre Erklärung und ihre Karten.
  for (const [, id] of quellen.matchAll(/"((?:schule|rechnen|bus|daheim|pokal|ferne|gras|himmel|show|plakat|kino|staub|internet)-\w+(?:-\w+)*)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  for (const [name, art] of [["GEFAHR", "gefahr"], ["BABY", "baby"]]) {
    const fragen = [...quellen.match(new RegExp(`const ${name} = \\[\\n([\\s\\S]*?)\\n {2}\\];`))[1].matchAll(/id: "(\w+)", bild: \["([\w-]+)".*?gut: "([\w-]+)", nein: "([\w-]+)"/g)];
    pruefe(`Reitplatzferien: im Klassenzimmer gibt es mindestens sechs Fragen «${art}»`, fragen.length >= 6);
    for (const [, id, ...bilder] of fragen) {
      pruefe(`Reitplatzferien: die Frage «${art}-${id}» ist geschrieben und wird erklärt`, `${art}-${id}` in SAETZE && `${art}-${id}-gut` in SAETZE);
      for (const b of bilder) pruefe(`Reitplatzferien: die Karte «${b}» ist im Atlas`, b in atlas.plan || b === "einhorn");
    }
  }
  for (let n = 1; n <= 10; n++) pruefe(`Reitplatzferien: die Zahl ${n} wird gesagt`, `zahl-${n}` in SAETZE);
  for (let n = 1; n <= 5; n++) pruefe(`Reitplatzferien: das Plakat sagt «in ${n} Minuten»`, `plakat-min-${n}` in SAETZE);
  // In jedes Haus kann man hineingehen: Jede Tür führt in eine Stube, und wo jemand wohnt, liegen Bild und Begrüssung da.
  const wohnt = [...quellen.matchAll(/^ {2}haus\("(\w+)", \[/gm)].map(([, id]) => id);
  pruefe("Reitplatzferien: in zehn neuen Häusern wohnt jemand", wohnt.length === 10);
  for (const id of wohnt) pruefe(`Reitplatzferien: das Haus «${id}» hat Bild und Begrüssung`, da.has(`s-${id}.webp`) && `${id}-1` in SAETZE && `${id}-2` in SAETZE);
  const land = lies("reitplatz-land.js");
  for (const [, id] of land.matchAll(/tuer: "(\w+)"/g)) pruefe(`Reitplatzferien: die Tür «${id}» führt in eine Stube`, wohnt.includes(id) || new RegExp(`\\bRAUM\\.${id} = \\{`).test(quellen));
  for (const [, art, rest] of land.slice(0, land.indexOf("const haus = ")).matchAll(/\{ art: "(h-(?!halt)\w+|scheune)"([^}]*)\}/g)) pruefe(`Reitplatzferien: das Haus «${art}» auf der hellen Insel hat eine Tür`, /tuer: "/.test(rest));
  for (const [, id] of quellen.matchAll(/"((?:treppe|keller|oben|piste|ross|bauer|glace|musik|blumen|tierhaus|laternen|fische|versteck|nett)-(?!bild")(?:\d|\w{3,})(?:-\d)?)"/g)) pruefe(`Reitplatzferien: der Satz «${id}» ist geschrieben`, id in SAETZE);
  for (const teil of ["tuer-zu", "tuer-offen", "bandit-schlaf", "oma", "kapitaen", "glacemann"]) pruefe(`Reitplatzferien: das Teil «${teil}» ist auf dem Haus-Blatt`, teil in atlas.haus);
  // Ein Film hat so viele Szenen wie Sätze – und er ist lang genug, um es sich bequem zu machen.
  for (const [, film, rest] of quellen.match(/const FILME = \{\n([\s\S]*?)\n {2}\};/)[1].matchAll(/^ {4}(\w+): \{ bild: .*szenen: \[\n([\s\S]*?)\n {4}\] \},?$/gm)) {
    const szenen = rest.split("\n").filter((z) => z.startsWith(`      S("${film}-`)).length, saetze = Object.keys(SAETZE).filter((id) => new RegExp(`^${film}-\\d+$`).test(id)).length;
    pruefe(`Reitplatzferien: der Film «${film}» hat zu jeder Szene einen Satz (${szenen} zu ${saetze})`, szenen >= 20 && szenen === saetze);
  }
  // Malvinas vier Einhörner: Jedes hat sein Zeichen und stellt sich in seiner Box vor.
  const drei = [...quellen.match(/const DREI = \{\n([\s\S]*?)\n {2}\};/)[1].matchAll(/^ {4}(\w+): \{.*zeichen: "([\w-]+)"/gm)];
  pruefe("Reitplatzferien: Malvina hat genau vier weitere Einhörner", drei.length === 4);
  for (const [, id, zeichen] of drei) { pruefe(`Reitplatzferien: «${id}» stellt sich in der Box vor`, `box-${id}` in SAETZE); pruefe(`Reitplatzferien: das Zeichen von «${id}» ist im Atlas`, zeichen in atlas.plan); }
  for (const teil of ["strick", "glitzersack", "glitzerhaufen", "schaufel"]) pruefe(`Reitplatzferien: das Teil «${teil}» ist im Atlas`, teil in atlas.plan);
  for (const n of [1, 2, 3]) pruefe(`Reitplatzferien: das Blatt zum Ausmalen ${n} liegt da`, da.has(`ausmalen-${n}.webp`));
  for (const n of ["hof", "wunder", "finster", "rennen", "fest"]) pruefe(`Reitplatzferien: die Musik ${n} liegt da`, da.has(`musik-${n}.mp3`));
  // «rpf-» gehört diesem Spiel: Jede Klasse, die es setzt, kennt das Stylesheet.
  pruefe("Reitplatzferien: styles.css hat seinen Block", /\.rpf\b/.test(css));
  // Der Name des Kindes steht nur im Titel (seiten-bauen.mjs, mini-games.js).
  const kind = eintrag.titel.match(/\((.+)\)/)[1];
  pruefe("Reitplatzferien: der Name im Titel steht sonst nirgends im Spiel", !new RegExp(`\\b${kind}\\b`).test(quellen));
}

// --- 8. Nichts mehr von der App, was es hier nicht gibt ---------------------
// Die Extraktion ist nur sauber, wenn niemand mehr nach etwas fragt, das
// hier nie antwortet: die Schranke, die Reise, der grosse Firebase-Client.
const VERBOTEN = [
  ["LernappEntitlement", "die Schranke – hier ist alles frei"],
  ["LernappReise", "die Reise – hier gibt es keine Karte"],
  ["LernappFirebase", "der Firebase-Client der App – hier ist es cloud.js"],
  ["LernappTrain\\b", "der Zug der App"],
  ["journey-plan", "die Reise"],
  ["entitlement\\.js", "die Schranke"],
  ["help-voice|mountHelpButton|setHelp|pushHelp", "der Vorlese-Knopf der App – hier liest vorlesen.js vor"],
];
for (const name of readdirSync(WURZEL).filter((n) => n.endsWith(".js"))) {
  const quelle = lies(name);
  for (const [muster, warum] of VERBOTEN) {
    pruefe(`${name} fragt nicht nach ${muster} (${warum})`, !new RegExp(muster).test(quelle));
  }
}
pruefe("styles.css gestaltet keinen Vorlese-Knopf mehr (.help-voice)", !/\.help-voice/.test(lies("styles.css")));
// Vorlesen gibt es wieder – aber nur an einem Ort (vorlesen.js), nur auf
// Wunsch (ein Lautsprecher neben dem Text) und nur bei den Spielen zu zweit.
for (const name of readdirSync(WURZEL).filter((n) => n.endsWith(".js") && n !== "vorlesen.js")) {
  pruefe(`${name} spricht nicht selbst (speechSynthesis nur in vorlesen.js)`, !/speechSynthesis|SpeechSynthesisUtterance/.test(lies(name)));
}
{
  const v = lies("vorlesen.js");
  pruefe("vorlesen.js liest nur auf einen Tipp vor (knopf, sprich, stopp) und hält beim Verlassen der Seite an",
    /window\.LernappVorlesen = \{ kann, knopf, sprich, stopp, sauber, zustand \}/.test(v) && /addEventListener\("pagehide", stopp\)/.test(v));
  pruefe("vorlesen.js spricht auf Deutsch und hat Auswege: erst die deutsche Stimme, dann nur die Sprache, dann die des Geräts",
    /a\.lang = stimme\.lang; a\.voice = stimme;/.test(v) && /a\.lang = "de-DE";/.test(v) && /weg \+ 1 < liste\.length/.test(v));
  pruefe("vorlesen.js bricht nur ab, was läuft, und wartet danach kurz (Android verschluckt sonst das Nächste)",
    /if \(!laeuft\) return;/.test(v) && /250 - \(Date\.now\(\) - abgebrochenUm\)/.test(v));
}

// --- 9. Jeder globale Name, den jemand benutzt, wird hier auch gesetzt ------
const dateien = readdirSync(WURZEL).filter((n) => n.endsWith(".js"));
const gesetzt = new Set();
for (const name of dateien) {
  for (const m of lies(name).matchAll(/window\.(\w+)\s*=/g)) gesetzt.add(m[1]);
}
const gebraucht = new Set();
for (const name of dateien) {
  for (const m of lies(name).matchAll(/window\.(Lernapp\w+|MiniCloud)\b/g)) gebraucht.add(m[1]);
}
for (const name of gebraucht) {
  pruefe(`window.${name} wird in diesem Repository gesetzt`, gesetzt.has(name));
}

// --- 10. Der Adminbereich ---------------------------------------------------
// Er ist der einzige Ort mit Anmeldung. Die Spielseiten dürfen firebase-auth
// nicht laden – ein SDK, das niemand braucht, lädt sonst jeder Besucher mit.
const adminSeite = lies("admin.html");
pruefe("admin.html lädt firebase-auth", adminSeite.includes("firebase-auth-compat.js"));
pruefe("admin.html lädt admin.js", adminSeite.includes("admin.js?v="));
pruefe("admin.html lädt kein pwa.js", !/<script[^>]+pwa\.js/.test(adminSeite));
pruefe("admin.html hängt nicht am Manifest", !adminSeite.includes('rel="manifest"'));
pruefe("admin.html bittet um kein Google-Ergebnis", adminSeite.includes('name="robots"'));
pruefe("admin.html trägt data-page=\"admin\"", adminSeite.includes('data-page="admin"'));
const adminJs = lies("admin.js");
pruefe("admin.js baut nur auf der Adminseite", adminJs.includes('dataset?.page !== "admin"'));
pruefe("admin.js legt keinen zweiten Firebase-Client an", !adminJs.includes("initializeApp"));
pruefe("styles.css kennt den Adminbereich", /\.adm-seite(?![\w-])/.test(css));
// Einen Spieler löschen (loeschWahl): Hall of Fame UND Turniere, abgehakt nur
// ein Teil. Bis Dezember 2026 löschte der Knopf nur die Hall of Fame, und ein
// gelöschter Bot stand danach noch im Wochencup.
{
  const wahl = adminJs.match(/function loeschWahl\([\s\S]*?\n  \}\n/)?.[0] || "";
  pruefe("admin.js: «Löschen…» in der Auswertung öffnet die Auswahl (loeschWahl)", /knopf\("Löschen…", "adm-knopf-weg"[\s\S]{0,240}?loeschWahl\(wegWahl/.test(adminJs));
  pruefe("admin.js: Die Auswahl löscht die Hall of Fame (loesche) und die Turniere (entferneAusTurnier)",
    /await ungestoert\(loesche\(hofEintraege\)\)/.test(wahl) && /stand\.entferneAusTurnier/.test(wahl) && /alleTurnierStaende/.test(wahl));
  pruefe("admin.js: Die Auswahl fragt vor dem Löschen nach", /window\.confirm\(`\$\{alles \? "Alles" : "Das"\} von «\$\{name\}» löschen\?/.test(wahl));
  pruefe("admin.js: Gelöscht wird erst, wenn die Turniere gelesen sind", /loeschKnopf\.disabled = loescht \|\| !gewaehlt\.length \|\| !turniereDa/.test(wahl));
  pruefe("admin.js: Der Bereich «Turniere» entfernt für die Auswertung (entferneAusTurnier, mit ohneEintraege)",
    /stand\.entferneAusTurnier = async \(t, ids\) => \{\s*await cloud\(\)\.loescheTurnierEintraege\(t\.id, ids\);\s*ohneEintraege\(t, ids\);/.test(adminJs));
  pruefe("admin.js: Kein Knopf mehr, der nur die Hall of Fame löscht («Alle … Einträge löschen»)", !/`Alle \$\{wieViele\} löschen`/.test(adminJs));
  pruefe("styles.css: Die Auswahl zum Löschen hat ihre Regeln", ["adm-weg-wahl", "adm-weg-gruppe", "adm-weg-detail", "adm-weg-fuss"].every((k) => new RegExp(`\\.${k}\\b`).test(css)));
}

// --- 10b. Die Spielrunde ----------------------------------------------------
// Ein geschlossener Bereich für eine Gruppe (spielrunde.js): Hinein führt nur
// der Link, darum darf sie nirgends stehen, wo man sie findet.
{
  const html = lies("spielrunde.html");
  for (const datei of spielrundeSkripte()) {
    if (datei.startsWith("http")) continue;
    pruefe(`Spielrunde: ${datei} liegt da und wird geladen`, existsSync(path.join(WURZEL, datei)) && html.includes(v(datei)));
  }
  const srCss = lies("spielrunde.css");
  const bilder = new Set(readdirSync(path.join(WURZEL, "bilder", "spielrunde")));
  for (const [, datei] of srCss.matchAll(/bilder\/spielrunde\/([\w.-]+)/g)) pruefe(`Spielrunde: bilder/spielrunde/${datei} liegt da`, bilder.has(datei));
  for (let w = -2; w <= 12; w += 1) pruefe(`Spielrunde: die Karte ${w} von Tiefstapler liegt da`, bilder.has(`ts-${w}.webp`));
  for (let w = 0; w <= 12; w += 1) pruefe(`Spielrunde: die Karte ${w || "Joker"} vom Zwölferturm liegt da`, bilder.has(`zt-${w}.webp`));
  pruefe("Spielrunde: bittet um kein Google-Ergebnis", html.includes('name="robots" content="noindex, nofollow"'));
  pruefe("Spielrunde: lädt keine Anmeldung und nichts vom Adminbereich", !/firebase-auth|admin/.test(html));
  // (404.html kennt den Namen, damit ihn niemand als eigenen Turnier-Link nimmt.)
  const verraten = ["index.html", "turnier.html", "live.html", "app.webmanifest", "mini-games.js"].filter((d) => /spielrunde/i.test(lies(d)));
  pruefe("Spielrunde: steht nicht im Zwischenspeicher des Service Workers", !/"\.\/(spielrunde|tiefstapler|zwoelferturm)/.test(sw));
  pruefe(`Spielrunde: steht nirgends, wo man sie ohne Link fände (${verraten.join(", ")})`, !verraten.length);
  pruefe("Spielrunde: Karten stehen in keinem Zug – beide Spiele rechnen ohne Uhr und Zufall, nur aus der Saat",
    ["tiefstapler-logik.js", "zwoelferturm-logik.js"].every((d) => !/Math\.random|Date\.now|new Date|document\./.test(lies(d))));
  pruefe("Spielrunde: Der Adminbereich legt sie an", lies("admin.js").includes("window.AdminSpielrunde?.baue(") && lies("admin-spielrunde.js").includes("bereichGeheim/"));
  pruefe("Spielrunde: Die Regeln werden geprüft, auch in der CI", lies("scripts/test-rules.mjs").includes("await pruefeSpielrunde(") && lies(".github/workflows/firestore-rules.yml").includes("scripts/regeln-spielrunde.mjs"));
}

// --- 11. Die Regeln und das Projekt -----------------------------------------
// Vier Stellen nennen dasselbe Firebase-Projekt. Laufen sie auseinander,
// schreibt der Browser in die eine Datenbank und der Workflow die Regeln in
// die andere – und niemand merkt es, bis ein Schreibvorgang abgewiesen wird.
const PROJEKT = "games-a0cd4";
pruefe(`cloud.js zeigt auf ${PROJEKT}`, lies("cloud.js").includes(`projectId: "${PROJEKT}"`));
pruefe(`netlify/edge-functions/turnier-vorschau.js liest aus ${PROJEKT}`,
  lies("netlify/edge-functions/turnier-vorschau.js").includes(`const PROJEKT = "${PROJEKT}";`));
pruefe(`netlify/functions/nutzung.mjs fragt nach ${PROJEKT}`,
  lies("netlify/functions/nutzung.mjs").includes(`const PROJEKT = "${PROJEKT}";`));
// Wer die Nutzung der Datenbank sehen darf, sind dieselben wie im Adminbereich.
{
  const adminsIn = (text) => JSON.stringify((/const ADMINS = (\[[^\]]*\]);/.exec(text)?.[1] || "[]").match(/"[^"]+"/g)?.map((a) => a.slice(1, -1).toLowerCase()).sort() || []);
  const ausRegeln = JSON.stringify([...new Set((/request\.auth\.token\.email in (\[[^\]]*\])/.exec(lies("firestore.rules"))?.[1] || "").match(/"[^"]+"/g)?.map((a) => a.slice(1, -1).toLowerCase()) || [])].sort());
  pruefe("netlify/functions/nutzung.mjs kennt dieselben Admins wie admin.js und firestore.rules",
    adminsIn(lies("netlify/functions/nutzung.mjs")) === adminsIn(lies("admin.js")) && adminsIn(lies("admin.js")) === ausRegeln && ausRegeln !== "[]");
}
pruefe(`.firebaserc zeigt auf ${PROJEKT}`, JSON.parse(lies(".firebaserc")).projects.default === PROJEKT);
const workflow = lies(".github/workflows/firestore-rules.yml");
pruefe(`Der Workflow zeigt auf ${PROJEKT}`, workflow.includes(`FIREBASE_PROJEKT: ${PROJEKT}`));
pruefe("Der Workflow veröffentlicht nur aus der Umgebung produktion",
  /veroeffentlichen:[\s\S]*environment: produktion/.test(workflow));
pruefe("Der Workflow veröffentlicht nur von main",
  /veroeffentlichen:[\s\S]*if: github\.ref == 'refs\/heads\/main'/.test(workflow));
pruefe("Der Prüf-Job sieht den Deploy-Schlüssel nicht",
  !/pruefen:[\s\S]*?secrets\.FIREBASE_SERVICE_ACCOUNT\b(?![_A-Z])[\s\S]*?veroeffentlichen:/.test(workflow));
pruefe("firebase.json zeigt auf firestore.rules", JSON.parse(lies("firebase.json")).firestore.rules === "firestore.rules");

// Die Realtime Database (Live-Modus) hängt am selben Workflow. Ihre Regeln
// stehen in database.rules.json; der Workflow prüft und veröffentlicht sie,
// sobald sich die Datei ändert.
pruefe("firebase.json zeigt auf database.rules.json", JSON.parse(lies("firebase.json")).database?.rules === "database.rules.json");
pruefe("Der Workflow beobachtet database.rules.json", /paths: &pfade[\s\S]*?- "database\.rules\.json"/.test(workflow));
pruefe("Der Workflow veröffentlicht die Regeln der Realtime Database",
  /veroeffentlichen:[\s\S]*firebase deploy --only database\b/.test(workflow));
pruefe("Der Workflow liest die Regeln der Realtime Database im Pull Request gegen",
  /pruefen:[\s\S]*--only firestore:rules,database[\s\S]*--dry-run[\s\S]*veroeffentlichen:/.test(workflow));
let liveRegeln = null;
try { liveRegeln = JSON.parse(lies("database.rules.json")).rules; } catch { /* unten gemeldet */ }
pruefe("database.rules.json ist gültiges JSON mit «rules»", Boolean(liveRegeln));
// Oben an der Wurzel ist zu. Was offen sein soll, öffnet ein Zweig weiter
// unten – eine Wurzel mit true öffnete alles darunter, egal was dort steht.
pruefe("Die Realtime Database ist an der Wurzel zu",
  liveRegeln?.[".read"] === false && liveRegeln?.[".write"] === false);

// Netlify bricht den Deploy ab, wenn es im Ergebnis etwas findet, das nach
// einem Geheimnis aussieht – der Web-API-Schlüssel tut das. Freigegeben wird
// er in netlify.toml, und zwar genau der, der auch in cloud.js steht. Nach
// einem Projektwechsel ist das die Stelle, die man vergisst.
const schluessel = lies("cloud.js").match(/apiKey: "([^"]+)"/)?.[1] || "";
const netlify = lies("netlify.toml");
pruefe("cloud.js hat einen Web-API-Schlüssel", schluessel.length > 20);
pruefe("netlify.toml gibt genau diesen Schlüssel für den Scanner frei",
  netlify.includes(`SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES = "${schluessel}"`));

const regeln = lies("firestore.rules");
pruefe("Die Regeln verlangen eine bestätigte Adresse", regeln.includes("email_verified == true"));
pruefe("Löschen darf nur der Admin", /allow delete: if istAdmin\(\)/.test(regeln));
pruefe("Lesen darf jeder", /allow read: if true/.test(regeln));
pruefe("Alles andere ist zu", /match \/\{document=\*\*\}[\s\S]*allow read, write: if false/.test(regeln));
// Die Liste der Spiele steht in den Regeln ein zweites Mal – sonst stünde in
// game, was der Schreiber hineinschreibt. Hier laufen die beiden nicht
// auseinander.
//
// Dort steht sie als Text (split), nicht als Liste: Firestore rechnet je
// Zugriff höchstens 1000 Ausdrücke, und in einer Liste zählt jeder Eintrag.
// Mit 110 Spielen ging im Turnier darum kein neuer Name mehr.
const spieleText = regeln.match(/function miniSpiele\(\) \{\s*let namen = ([\s\S]*?);\s*return namen\.split\(","\);\s*\}/)?.[1] || "";
const inRegeln = [...spieleText.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("").split(",");
pruefe("firestore.rules: miniSpiele ist Text in höchstens 25 Zeilen, keine Liste (1000 Ausdrücke je Zugriff)",
  spieleText.length > 0 && (spieleText.match(/"/g) || []).length <= 50);
pruefe("firestore.rules: miniSpiele hat keine Lücken, Leerzeichen oder doppelten Namen",
  inRegeln.every((id) => /^[A-Za-z]+$/.test(id)) && new Set(inRegeln).size === inRegeln.length);
// Die Spiele aus dem Archiv bleiben in den Regeln stehen: In der Datenbank
// liegen noch ihre Runden und die Turniere, in denen sie vorkamen. Ohne ihren
// Namen liesse sich dort nichts mehr ändern – auch der eigene Name nicht.
pruefe(`firestore.rules kennt ${SPIELE.length} Spiele und ${ALTE_SPIELE.length} aus dem Archiv (gefunden: ${inRegeln.length})`, inRegeln.length === SPIELE.length + ALTE_SPIELE.length);
for (const spiel of [...SPIELE, ...ALTE_SPIELE]) {
  pruefe(`firestore.rules lässt ${spiel.spiel} zu`, inRegeln.includes(spiel.spiel));
}
for (const id of inRegeln) {
  pruefe(`firestore.rules kennt kein erfundenes Spiel (${id})`, [...SPIELE, ...ALTE_SPIELE].some((s) => s.spiel === id));
}

// --- 9b. Das Archiv: Spiele, die es in der App nicht mehr gibt ---------------
// Ihr Code liegt in archiv/<seite>/. In der App darf keine Spur davon bleiben:
// keine Seite, kein Skript, kein Bild, kein Eintrag in einer Tabelle.
{
  const zeilen = [...(miniJs.match(/const ARCHIV = \[([\s\S]*?)\];/)?.[1] || "").matchAll(/\{ id: "([^"]+)", seite: "([^"]+)" \}/g)].map((m) => `${m[1]}/${m[2]}`);
  pruefe(`Archiv: mini-games.js führt dieselben ${ALTE_SPIELE.length} Spiele wie scripts/seiten-bauen.mjs (gefunden: ${zeilen.length})`,
    JSON.stringify(zeilen) === JSON.stringify(ALTE_SPIELE.map((s) => `${s.spiel}/${s.seite}`)));
  pruefe("Archiv: archiv/README.md sagt, wie man ein Spiel zurückholt", existsSync(path.join(WURZEL, "archiv", "README.md")) && lies("archiv/README.md").includes("zurückholen"));
  const klangJs = lies("klang.js"), swJs = lies("service-worker.js"), stile = lies("styles.css"), nichtDa = lies("404.html");
  for (const s of ALTE_SPIELE) {
    pruefe(`Archiv: ${s.seite} ist kein Spiel der App mehr`, !SPIELE.some((x) => x.spiel === s.spiel || x.seite === s.seite || x.page === s.seite));
    const weg = [`${s.seite}.js`, `${s.seite}.html`, `scripts/vorfuehrung/${s.seite}.mjs`, ...["quer", "hoch", "klein"].map((f) => `bilder/${s.seite}-${f}.webp`), ...["quer", "hoch"].flatMap((f) => [`filme/${s.seite}-${f}.mp4`, `filme/${s.seite}-${f}.webp`])];
    pruefe(`Archiv: von ${s.seite} liegt nichts mehr im Ausgelieferten`, weg.every((d) => !existsSync(path.join(WURZEL, d))));
    pruefe(`Archiv: archiv/${s.seite}/ hat Skript, Bilder, Vorführung, Stil, Einträge und Prüfung`,
      [`${s.seite}.js`, `${s.seite}.css`, "vorfuehrung.mjs", "pruefung.mjs", "eintraege.md", ...["quer", "hoch", "klein"].map((f) => `bilder/${s.seite}-${f}.webp`)].every((d) => existsSync(path.join(WURZEL, "archiv", s.seite, d))));
    pruefe(`Archiv: ${s.spiel} steht in keiner Tabelle mehr (SPIELE, SEIT, TIERS_VORGABE, ANSEHBAR, Klänge)`,
      !new RegExp(`\\b${s.spiel}\\s*:`).test(miniJs + klangJs) && !klangJs.includes(`"${s.seite}.`));
    pruefe(`Archiv: Service Worker und Stylesheet kennen ${s.seite} nicht mehr`,
      !swJs.includes(`./${s.seite}.`) && !stile.includes(`(${s.seite}.js)`));
    pruefe(`Archiv: Ein alter Link (/${s.seite}) führt auf die Startseite`, new RegExp(`var archiv = \\[[^\\]]*"${s.seite}"`).test(nichtDa));
  }
  pruefe("Archiv: 404.html schickt ein Spiel aus dem Archiv auf die Startseite, bevor es nach einem Turnier sucht",
    /if \(weg === "index" \|\| archiv\.indexOf\(weg\) >= 0\) ziel = "\/";/.test(nichtDa));
  pruefe("Archiv: netlify/build.mjs nimmt archiv/ nicht mit",
    !/const ORDNER = \[[^\]]*"archiv"/.test(lies("netlify/build.mjs")));
}

// Die Grenzen, die an der Zahl der Spiele hängen. Bis November 2026 liessen
// die Regeln in config/miniGames höchstens 50 Spiele und 50 Tiers zu – mit
// dem 51. Spiel liess sich im Adminbereich nichts mehr speichern, und
// niemand merkte es, bis es jemand versuchte. Erreicht die Zahl der Spiele
// (oder der Spiele zu zweit) eine dieser Grenzen, schlägt die Prüfung an:
// dann die Grenze hochsetzen, in den Regeln und in cloud.js zugleich.
{
  const block = (name) => regeln.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n    \\}`))?.[0] || "";
  const grenze = (text, muster) => Number(text.match(muster)?.[1] || NaN);
  const cloudJs = lies("cloud.js");
  const zweiZahl = [...(regeln.match(/function zweiSpielerSpiele\(\) \{\s*return \[([^\]]*)\];/)?.[1] || "").matchAll(/"([a-z]+)"/g)].length;
  const grenzen = [
    ["config/miniGames: spiele", grenze(block("istSpieleListe"), /d\.spiele\.size\(\) <= (\d+)/), SPIELE.length],
    ["config/miniGames: tiers", grenze(block("istSpieleListe"), /d\.tiers\.size\(\) <= (\d+)/), SPIELE.length],
    ["config/miniGames: stand", grenze(block("istSpieleListe"), /d\.stand\.size\(\) <= (\d+)/), SPIELE.length],
    ["config/miniNotizen: notizen", grenze(block("istNotizen"), /d\.notizen\.size\(\) <= (\d+)/), SPIELE.length],
    ["config/miniGames: zweiSpieler", grenze(block("istSpieleListe"), /d\.zweiSpieler\.size\(\) <= (\d+)/), zweiZahl],
    ["Turnier: spiele", grenze(block("istTurnier"), /d\.spiele\.size\(\) <= (\d+)/), SPIELE.length],
    ["Turnier: zweiSpieler", grenze(block("istTurnier"), /d\.get\("zweiSpieler", \[\]\)\.size\(\) <= (\d+)/), zweiZahl],
    ["Endstand eines Multiplayers: spiele", grenze(block("istLiveErgebnis"), /d\.spiele\.size\(\) <= (\d+)/), SPIELE.length],
    ["cloud.js: MAX_JE_SPIELER (vonKennung, Umbenennen)", grenze(cloudJs, /const MAX_JE_SPIELER = (\d+);/), SPIELE.length],
    ["cloud.js: SPIELE_LISTE_MAX", grenze(cloudJs, /const SPIELE_LISTE_MAX = (\d+);/), SPIELE.length],
  ];
  for (const [wo, max, zahl] of grenzen) {
    pruefe(`${wo}: Grenze ${Number.isFinite(max) ? max : "nicht gefunden"} liegt über den ${zahl} Spielen`, Number.isFinite(max) && zahl < max);
  }
  pruefe("cloud.js hält dieselbe Grenze für Spiellisten wie firestore.rules",
    grenze(cloudJs, /const SPIELE_LISTE_MAX = (\d+);/) === grenze(block("istSpieleListe"), /d\.spiele\.size\(\) <= (\d+)/)
    && /slice\(0, SPIELE_LISTE_MAX\)/.test(cloudJs));
}

// Nur Geändertes lesen (cloud.js, ergebnisse; turnier.js, turnierHoeren mit
// seit): Das geht nur, wenn jeder Schreibweg die Uhr des Servers (updatedAt)
// setzt – sonst kommt eine Änderung auf keinem anderen Gerät an. Und ein
// Löschen braucht den Stempel, weil ein gelöschtes Dokument sich nicht mehr
// ändert. scripts/check-lesen.mjs fährt das im Emulator wirklich ab.
{
  const cloudJs = lies("cloud.js");
  const adminJs = lies("admin.js");
  const turnierJs = lies("turnier.js");
  const block = (text, name) => text.match(new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n  \\}\\n`))?.[0] || "";
  const speichere = block(cloudJs, "speichere");
  pruefe("cloud.js, speichere: jede Runde setzt updatedAt – beim ersten Eintrag und bei jedem weiteren",
    (speichere.match(/updatedAt: jetztAufDemServer\(\)/g) || []).length >= 2);
  pruefe("cloud.js, schreibeNamen: Umbenennen setzt updatedAt (die Listen sehen es sonst nicht)",
    /updatedAt: zeit/.test(block(cloudJs, "schreibeNamen")));
  pruefe("cloud.js: Turnierversuch und Ergebnis setzen updatedAt",
    /updatedAt: jetztAufDemServer\(\)/.test(block(cloudJs, "turnierVersuch")) && /updatedAt: jetztAufDemServer\(\)/.test(block(cloudJs, "turnierErgebnis")));
  pruefe("admin.js, benenneUm: Umbenennen im Adminbereich setzt updatedAt",
    /updatedAt: zeit/.test(block(adminJs, "benenneUm")));
  pruefe("admin.js, fuehreZusammen: Zusammenführen setzt updatedAt",
    /updatedAt: window\.firebase\?\.firestore\?\.FieldValue\?\.serverTimestamp/.test(block(adminJs, "fuehreZusammen")));
  pruefe("admin.js, loesche: Nach dem Löschen setzt der Adminbereich den Stempel (setzeListenStand)",
    /setzeListenStand/.test(block(adminJs, "loesche")));
  pruefe("mini-games.js: Hat der Adminbereich gelöscht, gilt der Abgleich im Turnier nicht mehr (kuerzlichAbgeglichen)",
    /listenStand\?\.\(\)/.test(block(lies("mini-games.js"), "kuerzlichAbgeglichen")) && /!\(stempel > wann\)/.test(block(lies("mini-games.js"), "kuerzlichAbgeglichen")));
  pruefe("admin.js: Das Fenster eines Spiels zeigt seine Listen im Wochencup und in Turnieren, mit «Hier leeren»",
    /spielInTurnieren\(stand, spiel, name, neuLaden/.test(block(adminJs, "zeigeSpielFenster"))
    && /window\.confirm\([\s\S]*?stand\.entferneAusTurnier[\s\S]*?neuLaden/.test(block(adminJs, "spielInTurnieren")));
  pruefe("Steht im Turnier jemand anders vorne, holen die Schalter Platz 1 neu (turnier.js → geist.js)",
    /new CustomEvent\("mini-turnier-spitze"/.test(block(turnierJs, "frischLaden")) && /addEventListener\("mini-turnier-spitze"/.test(lies("geist.js")));
  pruefe("cloud.js, loescheTurnierEintraege: Das Turnier bekommt danach eine neue Uhr",
    /updatedAtMs: Date\.now\(\)/.test(block(cloudJs, "loescheTurnierEintraege")));
  pruefe("Die Regeln lassen den Stempel in config/miniGames zu (listenStandMs, eine Zahl, freiwillig)",
    /"listenStandMs"/.test(regeln.match(/function istSpieleListe[\s\S]*?hasOnly\(\[[^\]]*\]\)/)?.[0] || "")
    && /!\("listenStandMs" in d\) \|\| d\.listenStandMs is int/.test(regeln)
    && !/hasAll\(\[[^\]]*"listenStandMs"/.test(regeln));
  pruefe("Im Turnier ist eine 0 kein Ergebnis: Liste und Adminbereich lassen sie weg (ohneErgebnis)",
    /const ohneErgebnis = \(e\) => typeof e\?\.offen === "boolean" && !\(\(Number\(e\.punkte\) \|\| 0\) > 0\);/.test(lies("mini-games.js"))
    && /const ohneErgebnis = \(e\) => !\(\(Number\(e\?\.punkte\) \|\| 0\) > 0\);/.test(adminJs));
  pruefe("Ohne Bremsen: Die Regeln prüfen die Punkte gegen die Dauer – in der Hall of Fame und im Turnier (glaubhaft)",
    /function glaubhaft\(spiel, punkte, ms\) \{\s*return spiel != "noBrakes"/.test(regeln) && (regeln.match(/glaubhaft\(request/g) || []).length === 3);
  pruefe("Die Startseite merkt sich den Stempel, wenn sie config/miniGames liest (konfig → merkeListenStand)",
    /function konfig\(\)[\s\S]*?merkeListenStand\(stand\)/.test(cloudJs));
  pruefe("Die Turnierseite fragt mit dem gemerkten Stand nur nach Geändertem (turnierHoeren, seit)",
    /turnierHoeren\(id, \{\s*seit,/.test(turnierJs) && /function nachGeaendertem/.test(turnierJs));
}

// --- 13. Offline: die Adresse, die man weitergibt ---------------------------
// /turmbau ist die Adresse; im Zwischenspeicher liegt turmbau.html. Ohne die
// Umrechnung im Service Worker endet offline jeder Weg in ein Spiel auf der
// Startseite. scripts/check-spiele.mjs fährt das im Browser wirklich ab.
pruefe("Der Service Worker rechnet /turmbau auf turmbau.html um",
  /function mitEndung/.test(sw) && /ausDemSpeicher\(cache, event\.request\)/.test(sw));

// --- 12. Die Bestenliste ----------------------------------------------------
// Geschrieben wird nach miniScores im Firebase-Projekt der App. Welche Spiele
// dort erlaubt sind, steht in firestore.rules – im Repository der App. Ein
// neues Spiel hier braucht dort eine Zeile, sonst weist die Datenbank jeden
// Eintrag ab. Hier lässt sich das nicht prüfen; erinnert sei trotzdem daran.
pruefe("cloud.js schreibt nach miniScores", lies("cloud.js").includes('collection("miniScores")'));
pruefe("cloud.js meldet niemanden an", !/firebase\.auth\s*\(/.test(lies("cloud.js")));
// Eine Runde wird gelesen und geschrieben – das muss in einem Zug gehen.
// Sonst hielte sich, wenn zwei Tabs kurz nacheinander enden, die schlechtere
// Runde für einen Rekord, und die Regeln wiesen sie ab.
pruefe("cloud.js trägt eine Runde in einer Transaktion ein",
  /runTransaction/.test(lies("cloud.js")));
// Und der Name gehört dem Gerät, nicht einem Spiel: Bliebe er in einem Spiel
// alt, stünde derselbe Mensch zweimal in der Hall of Fame.
pruefe("cloud.js benennt alle Spiele dieses Geräts um",
  /where\("spieler", "==", spielerId\)/.test(lies("cloud.js")));
// Namen ändern nimmt alles mit: Umbenannt wird auf dem Server, unter der
// Kennung und unter dem alten Namen, dazu in den Turnieren des Geräts. Der
// neue Name gilt auf dem Gerät sofort; das Umbenennen wartet als Auftrag,
// bis das Netz es zulässt – und bis dahin holt der Abgleich den alten Namen
// nicht zurück.
pruefe("Namen ändern gilt sofort und benennt danach alles um, auch in den Turnieren",
  /async function namenAendern[\s\S]*?merkeUmbenennen\(auftrag\)[\s\S]*?setzeName\(neu\)/.test(miniJs)
  && /function sendeUmbenennen[\s\S]*?cloud\(\)\.benenneUm\(\{[\s\S]*?alt:[\s\S]*?turnierIds/.test(miniJs)
  && /function uebernimmName[\s\S]*?umbenennenWartet\(\)\.some/.test(miniJs)
  && /function umzubenennen[\s\S]*?where\("name", "==", vorher\)/.test(lies("cloud.js")));
// Jemand anderes auf demselben Gerät ist ein neuer Mitspieler.
pruefe("Jemand anderes auf dem Gerät ist ein neuer Mitspieler (eigene Kennung)",
  /function namenWechseln[\s\S]*?schreibe\(ID_KEY, neueKennung\(\)\)/.test(miniJs));
// Eine Runde schreibt den Namen eines Eintrags nicht zurück – sonst holte ein
// zweites Gerät mit dem alten Namen ihn Spiel für Spiel wieder.
pruefe("Eine Runde ändert den Namen eines Eintrags nicht (speichere)",
  /const hiess = alt \? alt\.name : wie;/.test(lies("cloud.js")));
pruefe("Was der Server über den eigenen Namen sagt, gilt (gleicheAb, melde, Startseite)",
  /function gleicheAb[\s\S]*?uebernimmName\(/.test(miniJs) && /async function melde[\s\S]*?uebernimmName\(/.test(miniJs)
  && /uebernimmName\(ergebnisse\);/.test(miniJs));
pruefe("Ein Gerät folgt dem Umzug seiner Kennung – nur nicht mitten im Turnier oder Multiplayer",
  /function folgeUmzug[\s\S]*?inTurnierOderLive\(\)/.test(miniJs) && /function stammKennung[\s\S]*?folgeUmzug\(\)/.test(miniJs));
// Derselbe Name auf zwei Geräten ist derselbe Spieler: in der Liste, in der
// Bestmarke und in den Einträgen, in die seine Runden gehen.
pruefe("Die Bestmarke zählt alles unter dem eigenen Namen (gleicheAb, melde)",
  /function gleicheAb[\s\S]*?bestesUnterNamen\(/.test(miniJs) && /async function melde[\s\S]*?bestesUnterNamen\(/.test(miniJs));
pruefe("Die Zeile eines Namens trägt die Kennung seines besten Ergebnisses (verdichte)",
  /function verdichte[\s\S]*?bisher\.spieler = eintrag\.spieler;/.test(miniJs));
pruefe("Ein Gerät spielt unter der Kennung seines Namens – nur nicht mitten im Turnier oder Multiplayer",
  /async function melde[\s\S]*?await stammKennung\(spiel\);/.test(miniJs)
  && /function stammKennung[\s\S]*?inTurnierOderLive\(\)/.test(miniJs)
  && /p\.has\("turnier"\) \|\| p\.has\("live"\)/.test(miniJs));
// Ohne Netz: Eine Runde wartet auf dem Gerät und geht hinaus, sobald das Netz
// zurück ist – mit ihrer Uhrzeit, und die Regeln lassen das zu.
pruefe("Eine Runde ohne Netz wartet auf dem Gerät (melde, ohneNetzMerken)",
  /async function melde[\s\S]*?ohneNetzMerken\(/.test(miniJs) && /function istNetzfehler/.test(miniJs));
pruefe("Wartende Runden gehen hinaus, sobald das Netz zurück ist",
  /window\.addEventListener\("online", hinaus\)/.test(miniJs) && /function sendeWartende[\s\S]*?offline: !runde\.sofort/.test(miniJs));
// Im Turnier wartet das Spiel auf keine Datenbank: Der Versuch steht zuerst
// im Postausgang auf dem Gerät (turnier.js), und Turnier- und Spielseite
// zeichnen sofort aus dem, was das Gerät gemerkt hat.
pruefe("Ein Versuch im Turnier steht zuerst im Postausgang (turnier.js, rundeBeginnt)",
  /function rundeBeginnt[\s\S]*?postBeginne\(/.test(lies("turnier.js")) && /async function postRunde[\s\S]*?turnierVersuch[\s\S]*?turnierErgebnis/.test(lies("turnier.js")));
pruefe("Turnier- und Spielseite zeichnen aus dem Gedächtnis (gemerkterStand)",
  /function turnierSeite[\s\S]*?gemerkterStand\(id\)/.test(lies("turnier.js")) && /function ladeSpielseite[\s\S]*?gemerkterStand\(hier\.id\)/.test(lies("turnier.js")));
pruefe("Die Turnierseite hört dem Turnier zu, statt es bei jeder Runde neu zu lesen (cloud.js, turnierHoeren)",
  /function turnierHoeren[\s\S]*?onSnapshot/.test(lies("cloud.js")) && /wolke\.turnierHoeren\(id/.test(lies("turnier.js")));
pruefe("Live-Proben gehen nur hinaus, wenn jemand zuschaut (geist.js, mitschauenWecken)",
  /function mitschauenWecken/.test(lies("geist.js")) && /if \(!mitschauen\.wach\)/.test(lies("geist.js")));
pruefe("Der Service Worker holt höchstens ein paar Dateien auf einmal",
  /const GLEICHZEITIG = \d+;/.test(lies("service-worker.js")) && !/Promise\.allSettled\(\[\s*\.\.\.CORE_ASSETS/.test(lies("service-worker.js")));
pruefe("Die Listen ohne Netz zeigen, was das Gerät zuletzt gesehen hat",
  /async function alleErgebnisse[\s\S]*?gemerkteListen\([\s\S]*?mitWartenden\(/.test(miniJs)
  && /metadata\?\.fromCache/.test(lies("cloud.js")));
pruefe("Die Regeln lassen eine Runde ohne Netz bis 30 Tage zurück zu",
  /function ohneNetzGespielt[\s\S]*?2592000000/.test(lies("firestore.rules")) && /"quelle", "offline"\]/.test(lies("firestore.rules")));
// Die Gesamtwertung: Duelle statt Siege, damit mehr Spiele keinen Vorteil
// bringen – und die Zahl der Runden steht nirgends.
pruefe("Die Gesamtwertung zählt gewonnene Duelle, mit Ausgleich",
  /function gesamtwertung[\s\S]*?gewonnen: hinten \+ gleich \/ 2[\s\S]*?AUSGLEICH \/ 2/.test(miniJs));
pruefe("Die Gesamtwertung zählt die Spiele der Startseite, ohne Tiers",
  /function gesamtTafel\(alle, offen\) \{[\s\S]*?gesamtwertung\(alle, offen\)/.test(miniJs)
  && !/function gesamtTafel[\s\S]*?function spielerKarte/.exec(miniJs)?.[0].includes("tierVon"));
pruefe("Die Karte eines Spielers zeigt «am meisten gespielt» ohne Zahl",
  /function spielerKarte[\s\S]*?mini-profil-oft[\s\S]*?--wie-oft/.test(miniJs));
pruefe("Der Adminbereich führt einen Namen von mehreren Geräten zusammen",
  /async function fuehreZusammen[\s\S]*?mini\(\)\?\.stammVon\?\.\(/.test(lies("admin.js")));
// Bevor ein Eintrag verschwindet, steht fest, wohin es für sein Gerät geht.
pruefe("Zusammenführen vermerkt den Umzug, bevor es löscht",
  /async function fuehreZusammen[\s\S]*?setzeUmzuege[\s\S]*?await loesche\(andere/.test(lies("admin.js")));
pruefe("Der Adminbereich führt zwei Namen zusammen: Umzug, ein Name überall, je Spiel ein Eintrag",
  /async function fuehreNamenZusammen[\s\S]*?setzeUmzuege[\s\S]*?benenneUmUeberall[\s\S]*?fuehreZusammen\(/.test(lies("admin.js")));
pruefe("Die Regeln kennen die Umzüge (miniUmzuege, schreiben nur der Admin)",
  /match \/miniUmzuege\/\{kennung\}[\s\S]*?allow create, update: if istAdmin\(\) && istUmzug/.test(lies("firestore.rules")));
for (const s of SPIELE) {
  const seite = lies(`${s.seite}.html`);
  pruefe(`${s.seite}.html lädt kein firebase-auth`, !seite.includes("firebase-auth"));
}

// --- 14. Der Turniermodus ---------------------------------------------------
// Eine eigene Seite, eine eigene Datei, die auf allen Seiten steht – und zwar
// vor der Bühne und vor dem Spiel, denn beide fragen schon beim Aufbauen
// danach, ob gerade ein Turnier gespielt wird.
const turnierHtml = lies("turnier.html");
pruefe("turnier.html trägt data-page=\"turnier\"", turnierHtml.includes('data-page="turnier"'));
pruefe("turnier.html hat den Platz für die Seite ([data-turnier])", turnierHtml.includes("data-turnier"));
pruefe("turnier.html lädt turnier.js", turnierHtml.includes(v("turnier.js")));
pruefe("turnier.html lädt kein firebase-auth", !turnierHtml.includes("firebase-auth"));
pruefe("turnier.html bittet um kein Google-Ergebnis – ein Turnier nur mit Link soll dort nicht stehen", turnierHtml.includes('name="robots"'));
pruefe("SW kennt turnier.html", sw.includes('"./turnier.html"'));
for (const s of SPIELE) {
  const liste = seitenSkripte(s);
  const wo = liste.indexOf("turnier.js");
  pruefe(`${s.seite}.html lädt turnier.js vor game-shell.js und ${s.js}`,
    wo >= 0 && wo < liste.indexOf("game-shell.js") && wo < liste.indexOf(s.js));
}

// Wer würfelt, würfelt im Turnier mit dem Turnier: Sonst bekäme jeder eine
// andere Aufgabe, und es gewänne der mit dem freundlicheren Würfel. Ein Spiel
// mit festem Level würfelt gar nicht – es hat für alle und immer dieselbe
// Strecke, aus einer festen Saat.
const FESTES_LEVEL = new Set(["vineSwing"]);
for (const s of SPIELE) {
  const quelle = lies(s.js);
  if (FESTES_LEVEL.has(s.spiel)) {
    pruefe(`${s.js} hat ein festes Level: eine feste Saat, kein Zufall des Turniers`,
      /const SAAT = \d+;/.test(quelle) && !quelle.includes("LernappZufall"));
    continue;
  }
  pruefe(`${s.js} nimmt seinen Zufall aus LernappZufall.fuer("${s.spiel}")`, quelle.includes(`LernappZufall?.fuer?.("${s.spiel}")`));
  pruefe(`${s.js} stellt den Zufall zu Beginn jeder Runde zurück (zufall.neu())`, /zufall\.neu\(\)/.test(quelle));
}

// Entfernte Spiele bleiben entfernt: keine Seite, kein Skript, kein Eintrag in
// den Listen. Was in der Bestenliste von ihnen steht, räumt der Admin weg.
for (const weg of ["wasfehlt", "signal", "weichen", "bremsweg", "strecke", "schleuder", "takt"]) {
  pruefe(`${weg} ist ganz weg (Seite und Skript)`, !existsSync(path.join(WURZEL, `${weg}.html`)) && !existsSync(path.join(WURZEL, `${weg}.js`)));
}
// Eisstock gibt es seit November 2026 wieder – als neues Spiel (iceStock: ein
// Schub je Bahn, auf den Zentimeter gemessen). Das alte vom Oktober 2026
// (iceStone, Seite «curling»: wischen, sechs Steine) bleibt entfernt: Seine
// Kennung, seine Seite und sein Speicherplatz kommen nicht zurück – so mischt
// sich nichts Altes unter die neuen Bestwerte.
for (const datei of ["mini-games.js", "highscore.js", "firestore.rules", "scripts/seiten-bauen.mjs", "eisstock.js"]) {
  pruefe(`${datei}: das alte Eisstock (iceStone) kommt nicht zurück`, !/iceStone|"curling"|lernapp\.eisstock"/.test(lies(datei)));
}
pruefe("strand-art.js ist mit «Was fehlt?» weg", !existsSync(path.join(WURZEL, "strand-art.js")));

// Die Regeln der Turniere: anlegen nur der Admin, auflisten nur öffentliche,
// ein Versuch zählt ab seinem Beginn.
pruefe("Turniere legt nur der Admin an",
  /match \/miniTurniere\/\{turnierId\}[\s\S]*?allow create, update: if istAdmin\(\) && istTurnier\(turnierId\)/.test(regeln));
pruefe("Auflisten lassen sich nur die öffentlichen Turniere",
  /allow list: if istAdmin\(\) \|\| resource\.data\.sichtbar == "alle"/.test(regeln));
pruefe("Ein Turnier nimmt nur Spiele auf, die es gibt", /function istTurnier[\s\S]*?d\.spiele\.hasOnly\(miniSpiele\(\)\)/.test(regeln));
pruefe("Ein Versuch im Turnier zählt ab seinem Beginn, sein Ergebnis kommt einmal",
  regeln.includes("request.resource.data.versuche == resource.data.versuche + 1")
  && regeln.includes("resource.data.offen == true")
  && regeln.includes("request.resource.data.offen == false"));
pruefe("cloud.js meldet einen Versuch in einer Transaktion an",
  /async function turnierVersuch[\s\S]*?runTransaction/.test(lies("cloud.js")));
pruefe("Wer vorne liegt, wartet – das gibt es nur ohne feste Zahl von Versuchen (firestore.rules, istTurnier)",
  regeln.includes('d.get("spitzeWartet", false) is bool')
  && regeln.includes('!(d.get("spitzeWartet", false) == true && d.versuche != 0)'));
pruefe("Ob vorne liegt, wer spielen will, rechnet die Spielseite mit den eigenen wartenden Runden (turnier.js, rechne)",
  /function rechne\(\)[\s\S]*?mitPost\(hier\.id, hier\.liste\)[\s\S]*?alleinVorne\(rangliste\(alle, spiel\)\)/.test(lies("turnier.js")));
pruefe("Ohne Live (ohneLive) ist ein Ja oder Nein im Turnier",
  regeln.includes('d.get("ohneLive", false) is bool') && /"ohneLive"/.test(regeln.match(/hasOnly\(\["name", "beschreibung"[\s\S]*?\]\)/)?.[0] || ""));
// Ohne Zeitlimite: ein Ende, das nie kommt. turnier.js legt es fest, admin.js
// fällt im Notfall auf dasselbe zurück – und es muss als ganze Zahl in der
// Datenbank ankommen, sonst wiesen die Regeln es ab (d.endeMs is int).
const ohneEnde = /const OHNE_ENDE = Date\.UTC\(9999, 11, 31\);/;
pruefe("Ohne Zeitlimite heisst in turnier.js und admin.js dasselbe Ende",
  ohneEnde.test(lies("turnier.js")) && adminJs.includes("Date.UTC(9999, 11, 31)")
  && Number.isSafeInteger(Date.UTC(9999, 11, 31)));
pruefe("cloud.js fragt nur nach öffentlichen Turnieren",
  /where\("sichtbar", "==", "alle"\)/.test(lies("cloud.js")));

// --- 15. Der Weg in den Adminbereich -----------------------------------------
// Kein Anmeldeknopf in der App; nur wer im Adminbereich angemeldet ist, sieht
// auf der Startseite einen Weg zurück. Beide Dateien müssen vom selben
// Merkzeichen sprechen – sonst setzt die eine, was die andere nie liest.
const merkzeichen = /const ADMIN_KEY = "([^"]+)"/;
pruefe("admin.js und mini-games.js sprechen vom selben Merkzeichen",
  Boolean(adminJs.match(merkzeichen)) && adminJs.match(merkzeichen)?.[1] === miniJs.match(merkzeichen)?.[1]);
pruefe("admin.js setzt das Merkzeichen beim Anmelden und nimmt es beim Abmelden weg",
  /localStorage\.setItem\(ADMIN_KEY/.test(adminJs) && /localStorage\.removeItem\(ADMIN_KEY/.test(adminJs));
pruefe("Die Startseite zeigt den Admin-Knopf nur mit Merkzeichen",
  /function adminKnopf\(\) \{\s*if \(!adminAngemeldet\(\)\) return null;/.test(miniJs));
pruefe("Die Spielseiten bleiben ohne Anmeldung (kein firebase-auth auf der Startseite)",
  !lies("index.html").includes("firebase-auth"));

// --- 16. Spielen aus dem Adminbereich ------------------------------------------
// Der Admin startet ein Spiel mit ▶ über das ganze Browserfenster, ins
// Vollbild geht es erst mit dem Knopf im Spiel (vollbild.js). Die Runde zählt
// wie jede andere – unter dem Namen des Geräts. Einen Probelauf, der nirgends
// zählt, gibt es nicht mehr.
pruefe("admin.js startet die Spiele mit ?von=admin", adminJs.includes("?von=admin"));
pruefe("admin.js holt das Vollbild nicht von selbst", !/requestFullscreen/.test(adminJs));
pruefe("Das Fenster des Adminbereichs lässt das Vollbild aus dem Spiel zu", /allowfullscreen/.test(adminJs));
const vollbildJs = lies("vollbild.js");
pruefe("vollbild.js hält das Vollbild über Seitenwechsel (Rahmen)",
  vollbildJs.includes("data-vollbild-rahmen") && /navigation\?\.addEventListener/.test(vollbildJs));
pruefe("Alle Seiten laden vollbild.js",
  ["index.html", "turnier.html", "admin.html", ...SPIELE.map((s) => `${s.seite}.html`)].every((datei) => lies(datei).includes("vollbild.js")));
pruefe("Kein Probelauf mehr (?probe=1, probelauf)",
  ![adminJs, miniJs, lies("turnier.js"), lies("geist.js")].some((text) => /probe=1|probelauf/.test(text)));

// --- 17. Läufe anschauen ------------------------------------------------------
// Die Liste in mini-games.js (ANSEHBAR) sagt, welche Fassung der Aufzeichnung
// zu einem Spiel gehört; das Spiel selbst sagt es zweimal – beim Aufzeichnen
// (LernappGeist.fuer) und beim Zuschauen. Laufen sie auseinander, steht in
// der Hall of Fame ein ▶, hinter dem sich nichts abspielen lässt.
const ansehbar = miniJs.match(/const ANSEHBAR = \{([\s\S]*?)\n  \};/);
const ANSEHBAR_LISTE = Object.fromEntries([...(ansehbar?.[1] || "").matchAll(/(\w+): \{ fassung/g)].map((m) => [m[1], true]));
pruefe("mini-games.js hat eine Liste ANSEHBAR", Boolean(ansehbar));
if (ansehbar) {
  for (const [, id, fassung] of ansehbar[1].matchAll(/(\w+): \{ fassung: "([^"]+)"/g)) {
    const s = SPIELE.find((x) => x.spiel === id);
    pruefe(`ANSEHBAR: ${id} ist ein Spiel`, Boolean(s));
    if (!s) continue;
    const quelle = lies(s.js);
    const zu = quelle.match(/LernappGeist\?\.zuschauer\?\.\(\{([\s\S]*?)\}\)/);
    const auf = quelle.match(/LernappGeist\?\.fuer\?\.\(\{([\s\S]*?)\}\)/);
    const fassungIn = (treffer) => (treffer ? (treffer[1].match(/fassung: "([^"]+)"/)?.[1] || "t1") : null);
    pruefe(`${s.js} schaut mit Fassung ${fassung} zu`, fassungIn(zu) === fassung);
    pruefe(`${s.js} zeichnet mit Fassung ${fassung} auf`, fassungIn(auf) === fassung);
  }
}
// Die Spiele ohne Figur im Bild (ANSEHBAR_ZUEGE): Sie zeichnen ihre Züge auf
// (LernappGeist.zuege), geben die Aufzeichnung an die Tafel weiter (geist –
// sonst käme sie nie in die Hall of Fame) und bauen sie beim Anschauen nach.
const zugAnsehbar = miniJs.match(/const ANSEHBAR_ZUEGE = \{([\s\S]*?)\n  \};/);
pruefe("mini-games.js hat eine Liste ANSEHBAR_ZUEGE", Boolean(zugAnsehbar));
const ZUG_ANSEHBAR = [...(zugAnsehbar?.[1] || "").matchAll(/(\w+): \{ fassung: "([^"]+)"/g)].map((m) => [m[1], m[2]]);
pruefe("Jedes Spiel lässt sich anschauen (ANSEHBAR und ANSEHBAR_ZUEGE)",
  SPIELE.every((s) => ANSEHBAR_LISTE[s.spiel] || ZUG_ANSEHBAR.some(([id]) => id === s.spiel)));
for (const [id, fassung] of ZUG_ANSEHBAR) {
  const s = SPIELE.find((x) => x.spiel === id);
  pruefe(`ANSEHBAR_ZUEGE: ${id} ist ein Spiel`, Boolean(s));
  if (!s) continue;
  const quelle = lies(s.js);
  const zu = quelle.match(/LernappGeist\?\.zuschauer\?\.\(\{([\s\S]*?)\}\)/)?.[1] || "";
  const auf = quelle.match(/LernappGeist\?\.zuege\?\.\(\{([\s\S]*?)\}\)/)?.[1] || "";
  pruefe(`${s.js} schaut Zug um Zug zu (zuege: true), mit Fassung ${fassung}`,
    zu.includes("zuege: true") && zu.match(/fassung: "([^"]+)"/)?.[1] === fassung);
  pruefe(`${s.js} zeichnet seine Züge mit Fassung ${fassung} auf`, auf.match(/fassung: "([^"]+)"/)?.[1] === fassung);
  pruefe(`${s.js} gibt die Aufzeichnung an die Tafel (showResult, geist)`, /aufnahme\?\.ende\(/.test(quelle) && /\n\s+geist,\n\s+\}\);/.test(quelle));
  pruefe(`${s.js} beginnt das Anschauen, wenn der Lauf geladen ist`, /zuschauer\?\.laden\.then\(\(da\) => \{ if \(da\) zuschauenStarten\(\); \}\);/.test(quelle));
  pruefe(`${s.js} zeigt am Schluss des Laufs die Tafel (weiter)`, /zuschauer\??\.weiter\?\.\(\)/.test(quelle));
}
{
  const geistJs = lies("geist.js");
  pruefe("geist.js zeichnet Züge auf und spielt sie ab (zuege, zugAbspieler)",
    /function zuege\(/.test(geistJs) && /function zugAbspieler\(/.test(geistJs) && /\n    zuschauer, zuschauAdresse, ansehbar, zuege,/.test(geistJs));
  pruefe("geist.js sperrt beim Zuschauen die Eingaben ins Spiel", /sperreEingaben\(\);/.test(geistJs));
}
// Ein Turnier kann die Replays abschalten (ohneReplay): Die Regeln lassen das
// Feld zu, das Formular setzt es, die Turnierseite zeigt dann keinen ▶, und
// das Spiel verweigert den Lauf auch über die Adresse.
pruefe("Turniere ohne Replays: Regel, Formular, Turnierseite und Spiel kennen ohneReplay",
  /"ohneReplay"/.test(regeln) && /d\.get\("ohneReplay", false\) is bool/.test(regeln)
  && /ohneReplay: !replay\.checked/.test(lies("admin.js")) && /ohneReplay: d\.ohneReplay === true/.test(lies("cloud.js"))
  && /ansehbar: !t\.ohneReplay/.test(lies("turnier.js")) && /if \(ansehbar && !ansehen\.has\(spiel\)\)/.test(miniJs)
  && /t\.ohneReplay \|\|/.test(lies("geist.js")));
// Tier und Stand: drei Angaben je Spiel statt vierzehn Tiers (mini-games.js,
// TIERS). Gespeichert ist weiter eine Zahl – hier wird sie so gelesen und
// geschrieben, wie es die App tut: Der Ausschnitt läuft wirklich.
{
  const adminJs = lies("admin.js");
  const cloudJs = lies("cloud.js");
  const ausschnitt = miniJs.slice(miniJs.indexOf("  const TIERS = ["), miniJs.indexOf("  // Die Spiele, deren beste Läufe sich anschauen lassen"));
  const vorgabe = miniJs.match(/const TIERS_VORGABE = \{[\s\S]*?\n  \};/)?.[0] || "";
  const t = new Function(`${vorgabe}\n${ausschnitt}
    return { TIERS, TIERS_VORGABE, TIERS_FAVORITEN, TIER_STUFEN, STAENDE, STAND_NAMEN, STAND_DER_ZAHL, tierName, tierRang, tierZahl, tierStufe, standVon };`)();
  const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const liste = (werte) => JSON.stringify(werte).replace(/,/g, ", ");
  const zahlen = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  pruefe("Tiers: Vorgabe, Speicher und Regel kennen dieselben Zahlen",
    gleich([...t.TIERS].sort((a, b) => a - b), zahlen) && Object.values(t.TIERS_VORGABE).every((n) => zahlen.includes(n))
    && cloudJs.includes(`const TIER_ZAHLEN = ${liste(zahlen)};`) && regeln.includes(`d.tiers.values().hasOnly(${liste(zahlen)})`)
    && zahlen.every((n) => t.TIER_STUFEN.includes(n) !== (n in t.STAND_DER_ZAHL)));
  pruefe("Stand: mini-games.js, cloud.js und die Regeln kennen dieselben fünf, je mit Namen",
    gleich(t.STAENDE, ["neu", "testen", "arbeit", "fertig", "weg"]) && gleich(Object.keys(t.STAND_NAMEN), t.STAENDE)
    && cloudJs.includes(`const STAENDE = ${liste(t.STAENDE)};`) && regeln.includes(`d.stand.values().hasOnly(${liste(t.STAENDE)})`));
  // Was geschrieben wird, liest sich genauso wieder – für jedes Paar.
  const paare = t.TIER_STUFEN.flatMap((stufe) => t.STAENDE.map((stand) => [stufe, stand]));
  const schief = paare.filter(([stufe, stand]) => {
    const einteilung = { x: t.tierZahl(stufe, stand) };
    return t.tierStufe("x", einteilung) !== stufe || t.standVon("x", einteilung, { x: stand }) !== stand || !t.TIERS.includes(einteilung.x);
  });
  pruefe(`Tier und Stand kommen so zurück, wie sie gespeichert wurden (${paare.length} Paare${schief.length ? `, falsch: ${JSON.stringify(schief)}` : ""})`,
    paare.length === 35 && !schief.length);
  // Was bis Ende 2026 eingeteilt war, hat ohne Umzug seinen Platz.
  const frueher = { 8: [8, "fertig"], 1: [1, "fertig"], 2: [2, "fertig"], 3: [3, "fertig"], 4: [4, "fertig"], 5: [5, "fertig"],
    14: [0, "fertig"], 10: [0, "fertig"], 9: [0, "neu"], 11: [0, "testen"], 12: [0, "arbeit"], 6: [0, "arbeit"], 13: [0, "weg"], 7: [0, "weg"] };
  pruefe("Die vierzehn Tiers von früher lesen sich ohne Umzug als Tier und Stand",
    zahlen.every((n) => gleich([t.tierStufe("x", { x: n }), t.standVon("x", { x: n }, {})], frueher[n])));
  // Die Reihenfolge ist überall die der Liste, nie die der Zahl: Top ist eine 8.
  pruefe("Tiers: Top steht zuoberst, dann Tier 1 bis 5, ohne Tier zuletzt – auch in den Ersatzlisten",
    gleich(t.TIER_STUFEN.map(t.tierName), ["Tier Top", "Tier 1", "Tier 2", "Tier 3", "Tier 4", "Tier 5", "Ohne Tier"])
    && gleich(t.TIER_STUFEN.map(t.tierRang), [0, 1, 2, 3, 4, 5, 6])
    && /const TIER_LISTE = \(\) => mini\(\)\?\.TIER_STUFEN \|\| \[8, 1, 2, 3, 4, 5, 0\];/.test(adminJs)
    && /mini\(\)\?\.TIER_STUFEN \|\| \[8, 1, 2, 3, 4, 5, 0\]/.test(lies("live.js"))
    && /wert: \(z\) => \(z\.tier \? tierRang\(z\.tier\) : 99\)/.test(adminJs));
  pruefe("Die Startseite ordnet: Top, ohne Tier, Tier 1 bis 5, dann was zu überarbeiten oder zu löschen ist",
    gleich(t.TIERS, [8, 14, 9, 11, 10, 1, 2, 3, 4, 5, 12, 6, 13, 7]) && gleich(t.TIERS_FAVORITEN, [8, 14, 9, 11, 10, 1])
    && /favoriten: reihenfolge\.filter\(\(s\) => TIERS_FAVORITEN\.includes\(tierVon\(s, einteilung\)\)\)/.test(miniJs));
  pruefe("Der Wochencup schlägt von selbst nur vor, was fertig ist, und zuerst, was noch nie dabei war",
    /const moeglich = offen\.filter\(\(s\) => standVon\(s, einteilung, staende\) === "fertig"\);/.test(adminJs)
    && /const toepfe = \[\s*\.\.\.VORSCHLAG_TIERS\.map\(\(n\) => frei\.filter\(\(s\) => stufe\(s\) === n && !dabei\.has\(s\)\)\),/.test(adminJs));
  // Die Notizen gehen niemanden etwas an: nicht in das Dokument, das jede
  // Startseite liest, und nur der Admin darf sie lesen.
  pruefe("Die Notizen zu den Spielen liegen für sich, und nur der Admin liest sie",
    /match \/config\/miniNotizen \{\s*allow read: if istAdmin\(\);\s*allow write: if istAdmin\(\) && istNotizen\(\);/.test(regeln)
    && !/notizen/i.test(regeln.match(/function istSpieleListe[\s\S]*?\n    \}/)?.[0] || "") && /doc\("config\/miniNotizen"\)/.test(cloudJs));
}
// Die Aktivität klappt auf und zu wie die Bereiche darunter – zuerst zu.
pruefe("Adminbereich: Die Aktivität ist ein Bereich zum Aufklappen",
  /klappBlock\("aktivitaet", "Aktivität", "adm-aktiv"\)/.test(lies("admin.js")));
// In einer Netlify-Vorschau meldet Google über die Live-Adresse an – und das
// Token geht nur an eigene Vorschauen: die eines Pull Requests aus diesem
// Repository (kein Fork) und einen Deploy, den Netlify als Stand von main
// kennt.
{
  const adminJs = lies("admin.js");
  pruefe("Adminbereich: Google-Anmeldung in Vorschauen über die Live-Adresse, nur für main und eigene Pull Requests",
    adminJs.includes('const LIVE = "https://games.alae.app";')
    && adminJs.includes("const VORSCHAU = /^https:\\/\\/(?:deploy-preview-(\\d+)|([0-9a-f]{24}))--gamesrepo\\.netlify\\.app$/;")
    && /head\?\.repo\?\.full_name === REPO/.test(adminJs)
    && /d\?\.site_id !== NETLIFY_SEITE/.test(adminJs)
    && /d\.context === "production" && d\.branch === "main"/.test(adminJs)
    && /opener\.postMessage\(\{[^}]*\}, ziel\)/.test(adminJs)
    && /ereignis\.origin !== LIVE/.test(adminJs));
}
// Der ▶ steht bei jedem, dessen Lauf es gibt – nicht nur bei den ersten drei.
pruefe("Die Listen zeigen den ▶ bei allen, nicht nur bei den ersten drei",
  !/platz <= 3/.test(miniJs) && /function ansehenFuer\(/.test(miniJs)
  && /ansehenFuer\(spiel, \(\) => listen\.get\(spiel\) \|\| \[\]/.test(miniJs));

// ---------------------------------------------------------------------------
// --- 18. Der Multiplayer -------------------------------------------------------
// Eine eigene Seite mit der Realtime Database (live.js), und auf jeder
// Spielseite live-spiel.js vor der Bühne – sie fragt beim Aufbauen, ob die
// Seite eine Runde eines Multiplayers ist. Jedes Spiel gibt der Bühne mit, wie
// es ohne Tipp beginnt und wie es endet, wenn die Zeit des Abends um ist.
const liveHtml = lies("live.html");
pruefe("live.html trägt data-page=\"live\" und den Platz [data-live]", liveHtml.includes('data-page="live"') && liveHtml.includes("data-live"));
pruefe("live.html lädt live.js", liveHtml.includes(v("live.js")));
pruefe("live.html lädt die Realtime Database", liveHtml.includes("firebase-database-compat.js"));
pruefe("live.html bittet um kein Google-Ergebnis", liveHtml.includes('name="robots"'));
pruefe("SW kennt live.html", sw.includes('"./live.html"'));
pruefe("cloud.js kennt die Adresse der Realtime Database",
  lies("cloud.js").includes('databaseURL: "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app"'));
pruefe("Keine Spielseite lädt die Realtime Database – das tut nur die Live-Seite",
  SPIELE.every((x) => !lies(`${x.seite}.html`).includes("firebase-database")));
for (const x of SPIELE) {
  const liste = seitenSkripte(x);
  const wo = liste.indexOf("live-spiel.js");
  pruefe(`${x.seite}.html lädt live-spiel.js vor game-shell.js`, wo >= 0 && wo < liste.indexOf("game-shell.js"));
  pruefe(`${x.js} sagt der Bühne, wie eine Live-Runde beginnt und endet (live: { los, stopp })`,
    /live: \{ los: [^,]+, stopp: /.test(lies(x.js)));
}
// Zuschauen: Die Spiele mit Figur im Bild (dieselben, deren beste Läufe sich
// anschauen lassen) zeigen im Live-Modus nach dem Ausscheiden eine fremde
// Figur – und zeichnen den, dem zugeschaut wird, nicht noch als Geist dazu.
for (const id of Object.keys(ANSEHBAR_LISTE)) {
  const x = SPIELE.find((s) => s.spiel === id);
  if (!x) continue;
  const quelle = lies(x.js);
  pruefe(`${x.js} lässt im Live-Modus zuschauen (live.zuschauen)`, /zuschauen: \(quelle\) => \{ zuschauer = quelle; zuschauenStarten\(\); \}/.test(quelle));
  pruefe(`${x.js} zeichnet den, dem zugeschaut wird, nicht als Geist (ziel)`, !quelle.includes("LernappGeist?.orte") || /\.ziel\)? return;|\|\| geist\.ziel\) return;/.test(quelle)); // Ohne Bremsen zeichnet gar keine Geister
}
pruefe("planeten.js stellt die Uhr der Planeten im Live-Modus nach der Uhr des Abends",
  /live \? live\.zeit\(\) \/ 1000 : state\.uhr \+ dt/.test(lies("planeten.js")));
// Mit einem Turnier: Ein Turnier «nur live» lässt keinen Versuch beginnen,
// und der Endstand eines Abends zählt in der Gesamtwertung mit.
pruefe("Ein Turnier «nur live» lässt keinen Versuch beginnen (firestore.rules, darfBeginnen)",
  /function darfBeginnen[\s\S]*?get\("nurLive", false\) == false/.test(regeln));
pruefe("Den Endstand eines Multiplayers im Turnier schreibt nur der Admin",
  /match \/live\/\{abendId\}[\s\S]*?allow create, update: if istAdmin\(\) && istLiveErgebnis/.test(regeln));
pruefe("turnier.js zählt die Multiplayer in der Gesamtwertung", lies("turnier.js").includes("function gesamtwertung(t, eintraege, abende = [])"));
const liveJs = lies("live.js");
pruefe("live.js leitet nur mit dem Admin, der den Abend angelegt hat", /info\.host === S\.uid/.test(liveJs));
pruefe("Die Live-Regeln lassen nur den Admin anlegen und steuern",
  /"\.write": "\$code\.matches[^"]*auth\.token\.email_verified == true/.test(lies("database.rules.json")));
// Sichtbar für alle oder nur mit Link: Die Liste der offenen lesen alle (die
// Startseite fragt ohne Anmeldung), schreiben nur der Admin. Einer nur mit
// Link hat einen Code, den niemand errät – und keinen Knopf auf der
// Startseite; der steht nur da, solange einer für alle offen ist.
pruefe("Die offenen Multiplayer (liveOffen) lesen alle, schreiben nur der Admin",
  liveRegeln?.liveOffen?.[".read"] === true && /auth\.token\.email_verified == true/.test(liveRegeln?.liveOffen?.$code?.[".write"] || ""));
pruefe("Ein Multiplayer bekommt einen Code mit zehn Zeichen", /const CODE_LAENGE = 10;/.test(liveJs));
pruefe("live.js fragt nach keinem Code mehr", !liveJs.includes("lv-code-feld"));
const miniStart = lies("mini-games.js");
pruefe("Die Startseite zeigt «Multiplayer» nur, wenn einer für alle offen ist",
  miniStart.includes("offeneMultiplayer") && !/verweis\("Live"/.test(miniStart));
// Die anderen im Bild: um einen gemessenen Verzug zurück, auf einer weichen
// Kurve zwischen den Proben – nicht zur Zeit «jetzt» geraten (das ruckelte).
const liveSpielJs = lies("live-spiel.js");
// Wer nicht wirklich spielt (Bildschirm aus, Tab verdeckt), hält die Runde
// nicht auf: Das Lebenszeichen hängt am Bild, und wer zwölf Sekunden
// schweigt, ist für die Leitung weg – auf beiden Seiten dieselbe Zahl.
pruefe("live-spiel.js meldet sich am Bild (requestAnimationFrame), nicht an einer Uhr",
  /function puls\(\) \{\s*z\.puls = window\.requestAnimationFrame\(puls\);/.test(liveSpielJs));
pruefe("live.js wartet nicht auf einen, der schweigt (istWeg im Rundenende)",
  /dabei\.every\(\(k\) => [^\n]*istWeg\(z, k\)\)/.test(liveJs));
pruefe("live.js und live-spiel.js warten gleich lange (WEG_MS)",
  liveJs.match(/const WEG_MS = (\d+);/)?.[1] === liveSpielJs.match(/const WEG_MS = (\d+);/)?.[1]);
pruefe("live-spiel.js zeigt die anderen mit gemessenem Verzug auf einer Kurve",
  /function verzugVon\(/.test(liveSpielJs) && /LernappGeist\?\.kurve/.test(liveSpielJs) && /lauf\.zeitBei\(t\)/.test(liveSpielJs));
// Die Wiedergabe der besten Läufe: dreissig Proben je Sekunde, als Schritte
// in Text gepackt (v 4), abgespielt auf derselben Kurve wie im Multiplayer.
const geistJs = lies("geist.js");
pruefe("geist.js zeichnet dreissigmal je Sekunde auf (TAKT_MS 33)", /const TAKT_MS = 33;/.test(geistJs));
pruefe("geist.js packt die Aufzeichnung als Text (v 4, lang verdichtet v 5) und liest auch v 1 und v 2",
  /v: 4, dt: TAKT_MS, p: punkte\(1\)/.test(geistJs) && /v: 5, dt: TAKT_MS \* mr/.test(geistJs) && /!\[1, 2, 4, 5\]\.includes\(d\.v\)/.test(geistJs));
// Eine lange Aufzeichnung wird dünner – die Eingabe, aus der ein Spiel beim
// Zuschauen seinen Lauf neu rechnet, zuletzt (Kreidebahn, Dezember 2026).
pruefe("geist.js verdichtet die Eingabe einer langen Aufzeichnung zuletzt (ANSEHBAR, eingabe)",
  /packe\(z\.auf, zufall\?\.saat\?\.\(\) \?\? null, z\.vorlauf, eingabeVon\(spiel\)\)/.test(geistJs)
  && /chalkTrack: \{ fassung: "k\d+", eingabe: "c" \}/.test(miniJs));
pruefe("geist.js spielt auf der Kurve ab (abspieler → kurve)", /ort: \(ms\) => \(proben \? kurve\(proben, ms, \{ winkel \}\) : null\)/.test(geistJs));

// Zuschauen in den Spielen ohne Figur: Sie melden ihre Züge (zug) und bauen
// beim Zuschauen nach, was der andere tut. ZUSCHAUBAR in mini-games.js sagt,
// welche das sind; jedes davon braucht die Andockstelle live.zuschauen.
const zuschaubar = miniJs.match(/const ZUSCHAUBAR = \{([\s\S]*?)\n  \};/);
pruefe("mini-games.js hat eine Liste ZUSCHAUBAR", Boolean(zuschaubar));
const ZUG_SPIELE = [...(zuschaubar?.[1] || "").matchAll(/(\w+): \{ zug: true \}/g)].map((m) => m[1]);
pruefe("ZUSCHAUBAR nennt die Spiele, die Züge melden", ZUG_SPIELE.length >= 7);
for (const id of ZUG_SPIELE) {
  const x = SPIELE.find((s) => s.spiel === id);
  pruefe(`ZUSCHAUBAR: ${id} ist ein Spiel`, Boolean(x));
  if (!x) continue;
  const quelle = lies(x.js);
  pruefe(`${x.js} lässt im Live-Modus zuschauen (live.zuschauen)`, /zuschauen: \(quelle\) => \{ zuschauer = quelle; zuschauenStarten\(\); \}/.test(quelle));
  pruefe(`${x.js} meldet seine Züge (live.zug)`, /live\.zug\(/.test(quelle));
  pruefe(`${x.js} schreibt beim Zuschauen kein Ergebnis`, /if \((state\.phase === "zuschauen"|zuschauer)\) return;/.test(quelle));
}
pruefe("live-spiel.js schickt Züge sofort hinaus (zug)", /function zug\(wert, ort\)/.test(liveSpielJs) && /\n    zug,\n/.test(liveSpielJs));
pruefe("live-spiel.js behält alle Proben der Runde (PROBEN_MAX)", /const PROBEN_MAX = \d+;/.test(liveSpielJs) && !liveSpielJs.includes("PUFFER_MS"));
pruefe("live.js lässt allen Spielen aus ZUSCHAUBAR zuschauen", /ZUSCHAUBAR\?\.\[spiel\]/.test(liveJs));

// Nichts lässt sich markieren – ausser in Eingabefeldern.
const stilCss = lies("styles.css");
pruefe("styles.css: kein Text lässt sich markieren (html, user-select: none)", /html \{[^}]*\buser-select: none;/.test(stilCss));
pruefe("styles.css: Eingabefelder bleiben markierbar", /input,\s*textarea,\s*\[contenteditable="true"\] \{[^}]*user-select: text;/.test(stilCss));
pruefe("mini-games.js fängt Markieren, Menü und Ziehen ab", /\["selectstart", "contextmenu", "dragstart"\]/.test(miniJs));
// Die Startseite (auch im Turnier) ist genau so hoch wie das Bild. Im
// Vollbild auf einem Tablet kann die Navigationsleiste darüber stehen, ohne
// dass der Browser es weiss: Die Kachelreihe unten hält dort Abstand.
pruefe("styles.css: Im Vollbild auf Touch-Geräten bleibt unter der Kachelreihe Platz für eine Navigationsleiste (--ar-unten)",
  /@media \(display-mode: fullscreen\) and \(pointer: coarse\) \{\s*\.mini-seite\.ar-seite \{ --ar-unten: max\(var\(--safe-bottom\), 64px\); \}/.test(stilCss)
  && /\.ar-auswahl \{[^}]*padding: 10px 0 calc\(10px \+ var\(--ar-unten\)\);/.test(stilCss)
  && !/\.ar-auswahl \{[^}]*var\(--safe-bottom\)/.test(stilCss));
// Dasselbe bei den Spielen zu zweit: --vr-unten statt --safe-bottom in jeder
// Rechnung, wie gross ein Brett sein darf.
pruefe("styles.css: Die Spiele zu zweit lassen im Vollbild auf Touch-Geräten unten Platz (--vr-unten) – in jeder Brett-Rechnung",
  /\.vr-seite \{[^}]*--vr-unten: var\(--safe-bottom\);/.test(stilCss)
  && /@media \(display-mode: fullscreen\) and \(pointer: coarse\) \{\s*\.vr-seite \{ --vr-unten: max\(var\(--safe-bottom\), 64px\); \}/.test(stilCss)
  && !/--vr-breite:[^;]*var\(--safe-bottom\)/.test(stilCss));
pruefe("styles.css: Schiffe versenken quer auf Tablet und Computer: die Meere nebeneinander, Namen und Knöpfe rechts",
  /@media \(min-aspect-ratio: 5\/4\) and \(min-height: 561px\) \{\s*body\[data-page="schiffe"\] \.vr-seite \{ max-width: none; \}[\s\S]*?grid-template-areas: "feld leiste" "feld satz" "feld knoepfe";/.test(stilCss));

// Handy: Das Spiel ist das ganze Bild, die Leiste fängt nur mit ihren
// Knöpfen, und was im Spiel oben steht, rückt unter die Knöpfe.
pruefe("styles.css: Die Leiste oben lässt Tipps durch, nur ihre Knöpfe nicht",
  /\.cm-bar \{[^}]*pointer-events: none;/.test(stilCss) && /\.cm-bar a,\s*\.cm-bar button \{ pointer-events: auto; \}/.test(stilCss));
pruefe("styles.css: Auf dem Handy beginnt die Spielfläche ganz oben (--cm-oben bleibt innen frei)",
  /@media \(max-width: 760px\), \(max-height: 500px\) \{\s*\.cm-play \{ top: 0; padding-top: var\(--cm-oben\); \}/.test(stilCss));
pruefe("game-shell.js misst, was oben unter den Knöpfen liegt (frei)", /function frei\(knoten = play\)/.test(lies("game-shell.js")));
for (const datei of ["liane.js", "huegel.js", "tunnelflug.js", "drift.js", "planeten.js", "mondlandung.js", "schwerkraft.js", "drehscheibe.js",
  "slalom.js", "frosch.js", "seiltaenzer.js", "draht.js", "spuren.js", "ball.js"]) {
  pruefe(`${datei} zeigt seine Anzeige oben unter den Knöpfen (frei)`, /shell\?\.frei\?\.\(canvas\)/.test(lies(datei)));
}

// Die Turnier-App bleibt im Turnier.
const turnierJs = lies("turnier.js");
pruefe("turnier.js merkt sich das Turnier eines App-Fensters (mini.heimTurnier)", /const HEIM_KEY = "mini\.heimTurnier";/.test(turnierJs) && /window\.location\.replace\(seitenLink\(heim\)\)/.test(turnierJs));
pruefe("turnier.js führt aus einem Lauf des Turniers zurück ins Turnier (aus=)", /ausDerAdresse\("turnier"\) \|\| ausDerAdresse\("aus"\) \|\| heim/.test(turnierJs));
pruefe("live.js führt in der Turnier-App zum Turnier statt zur Startseite", /LernappTurnier\?\.heim\?\.\(\)/.test(liveJs));

// --- 19. Die Klänge ----------------------------------------------------------
// klang.js kennt jeden Platz der Klangauswahl. Eine Aufnahme, die es nennt,
// liegt unter klang/, und keine liegt dort umsonst. Jedes Spiel benutzt alle
// seine Plätze und keinen der alten Kinder-App-Klänge mehr.
const klangJs = lies("klang.js");
const plaetze = [...klangJs.matchAll(/^    "?([a-z]+(?:\.[a-z]+)?)"?: \{ ([sd]): "([a-z0-9-]+)"/gm)].map((m) => ({ id: m[1], art: m[2], name: m[3] }));
pruefe(`klang.js nennt 1397 Plätze (gefunden: ${plaetze.length})`, plaetze.length === 1397);
// Ein Platz mit erzeugtem Klang (s) nennt einen, den es gibt: einen
// Einmal-Klang in SYNTH, eine Kulisse (schleife) in SCHLEIFE. Sonst bleibt er
// still – und die Probe im Browser (check-spiele 4q) merkt das nur, solange
// nicht gerade ein fremder Zeitgeber tickt.
const klangBlock = (kopf) => { const a = klangJs.indexOf(kopf); return a < 0 ? "" : klangJs.slice(a, klangJs.indexOf("\n  };", a)); };
const klangNamen = (text) => new Set([...text.matchAll(/^    "?([a-z0-9-]+)"?(?::|,$)/gm)].map((m) => m[1]));
const einmalKlaenge = klangNamen(klangBlock("  const SYNTH = {"));
const kulissenKlaenge = klangNamen(klangBlock("  const SCHLEIFE = {"));
pruefe(`klang.js: SYNTH und SCHLEIFE gefunden (${einmalKlaenge.size}, ${kulissenKlaenge.size})`, einmalKlaenge.size > 20 && kulissenKlaenge.size > 10);
for (const m of klangJs.matchAll(/^    "([a-z]+\.[a-z]+)": \{ s: "([a-z0-9-]+)"([^}]*)\}/gm)) {
  const kulisse = /schleife: true/.test(m[3]);
  pruefe(`klang.js: «${m[1]}» spielt «${m[2]}», und den gibt es als ${kulisse ? "Kulisse" : "Einmal-Klang"}`, (kulisse ? kulissenKlaenge : einmalKlaenge).has(m[2]));
}
const klangDateien = existsSync(path.join(WURZEL, "klang")) ? readdirSync(path.join(WURZEL, "klang")) : [];
const genannt = new Set(plaetze.filter((p) => p.art === "d").map((p) => `${p.name}.mp3`));
for (const d of genannt) pruefe(`klang/${d} liegt da`, klangDateien.includes(d));
for (const d of klangDateien) pruefe(`klang/${d} wird von klang.js gebraucht`, genannt.has(d));
pruefe("netlify/build.mjs nimmt klang/ mit", /const ORDNER = \[[^\]]*"klang"/.test(lies("netlify/build.mjs")));
for (const s of SPIELE) {
  if (!existsSync(path.join(WURZEL, s.js))) continue;
  const quelle = lies(s.js);
  pruefe(`${s.js} spielt keine Kinder-App-Klänge mehr (playJingle & Co.)`,
    !/\b(playJingle|playChime|playStarSound|playWhistle|playHorn|playRattle|chuff)\b/.test(quelle));
  for (const p of plaetze.filter((x) => x.id.startsWith(`${s.seite}.`))) {
    pruefe(`${s.js} benutzt den Klang «${p.id}»`, quelle.includes(`"${p.id}"`));
  }
}
const shellJs = lies("game-shell.js");
pruefe("game-shell.js: Tafel/Rekord und Stille kommen aus klang.js, kein Ton zum Start",
  !/ton\?\.\("start"\)/.test(shellJs) && /"rekord" : "tafel"/.test(shellJs) && /stille\?\.\(\)/.test(shellJs));

// --- 20. Der eigene Link und die Vorschau eines Turnierlinks -----------------
// 404.html leitet einen eigenen Link (/hotdog) im Browser weiter; die Edge
// Function schreibt den Namen des Turniers in die Vorschau (WhatsApp & Co.)
// und leitet den eigenen Link schon auf dem Server weiter. Netlify gibt es
// hier nicht – also läuft die Function gegen ein nachgemachtes Firestore und
// ein nachgemachtes context.next().
{
  const weiter = lies("404.html");
  pruefe("404.html leitet einen eigenen Link auf die Turnierseite weiter",
    weiter.includes('ziel = "/turnier?t=" + weg') && weiter.includes('<base href="/" />'));
  pruefe("404.html ist nicht im Zwischenspeicher des Service Workers", !sw.includes("404.html"));
  pruefe("Die Vorschau eines Turniers wirbt nicht mehr mit «Dieselben Spiele»",
    !/Dieselben Spiele/.test(turnierHtml) && !/Dieselben Spiele/.test(weiter));

  const vorschau = await import(new URL("../netlify/edge-functions/turnier-vorschau.js", import.meta.url));

  // --- Der Wochencup: dieselbe Woche an drei Orten ---------------------------
  // turnier.js (wocheVon), 404.html (wocheJetzt, für /woche ohne Netlify) und
  // die Edge Function (wochenKennung, für /woche mit Netlify) rechnen die
  // Kalenderwoche nach Schweizer Zeit je für sich. Hier müssen sie für jeden
  // Tag von 2026 bis 2033 dasselbe sagen – über jeden Jahreswechsel und jede
  // Umstellung der Uhr –, und zwar dasselbe wie ISO 8601: Die Woche, in der
  // der Donnerstag liegt, gehört zu dessen Jahr.
  {
    const turnierJs = lies("turnier.js");
    const stueck = turnierJs.slice(turnierJs.indexOf("  const WOCHEN_ZONE = "), turnierJs.indexOf("  // Die Woche einer Kennung"));
    const wocheVon = new Function("TAG", "zwei", `${stueck}; return wocheVon;`)(24 * 60 * 60 * 1000, (n) => String(n).padStart(2, "0"));
    const weiterStueck = weiter.slice(weiter.indexOf("function wocheJetzt(ms) {"), weiter.indexOf("var ziel = \"\";"));
    const wocheJetzt = new Function(`${weiterStueck}; return wocheJetzt;`)();
    // Unabhängig gerechnet: der Tag in Zürich, sein Donnerstag, dessen Jahr.
    const iso = (ms) => {
      const tagIn = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
      const d = new Date(`${tagIn}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
      const kw = Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
      return `woche-${d.getUTCFullYear()}-${String(kw).padStart(2, "0")}`;
    };
    const abweichend = [];
    let montagNull = true;
    for (let ms = Date.UTC(2026, 0, 1, 0, 30); ms < Date.UTC(2033, 11, 31); ms += 7 * 60 * 60 * 1000) {
      const a = wocheVon(ms);
      const soll = iso(ms);
      if (a.id !== soll || wocheJetzt(ms) !== soll || vorschau.wochenKennung(ms) !== soll) abweichend.push(`${new Date(ms).toISOString()}: ${a.id} / ${wocheJetzt(ms)} / ${vorschau.wochenKennung(ms)} statt ${soll}`);
      // Beginn und Ende: Montag 0:00 in Zürich, sieben Tage (± eine Stunde
      // an der Umstellung) auseinander, und der Zeitpunkt liegt darin.
      const start = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(a.startMs));
      if (!/^Mon,? 00:00$/.test(start) || !(a.startMs <= ms && ms < a.endeMs) || Math.abs(a.endeMs - a.startMs - 7 * 864e5) > 3600000) montagNull = false;
    }
    pruefe(`turnier.js, 404.html und die Edge Function rechnen dieselbe Woche wie ISO 8601 (${abweichend.slice(0, 2).join(" · ")})`, abweichend.length === 0);
    pruefe("Eine Woche des Wochencups beginnt Montag 0:00 in Zürich und endet sieben Tage später", montagNull);
    // Die Startseite liest die Woche, bevor sie ihr zuhört (wochencupStart).
    // Ohne includeMetadataChanges meldete der Strom danach nie den Server –
    // die Startseite hing bei «Das Turnier wird geladen …» (Dezember 2026).
    const cloudJs = lies("cloud.js");
    const hoeren = cloudJs.slice(cloudJs.indexOf("  function turnierHoeren("), cloudJs.indexOf("  function geaendertAb("));
    pruefe("Der Strom eines Turniers hört auch auf die Metadaten (sonst meldet er den Server nach einem get() nie)",
      /const mitMetadaten = \{ includeMetadataChanges: true \}/.test(hoeren)
      && /ref\.doc\(kennung\)\.onSnapshot\(mitMetadaten,/.test(hoeren)
      && /geaendertAb\(eintraege, seit\)\.onSnapshot\(mitMetadaten,/.test(hoeren));
    pruefe("Die Startseite merkt sich die gelesene Woche, bevor sie den Wochencup zeigt (wochencupStart)",
      /async function wochencupStart[\s\S]*?if \(t\) merkeStand\(w\.id, \{ t \}\);[\s\S]*?turnierSeite\(wirt, \{ id: w\.id, start \}\)/.test(turnierJs));
    // «Alle … Spiele» unten auf dem Wochencup öffnet das Regal über der
    // Startseite – wer es schloss, landete sonst auf /?alle, der Seite mit
    // allen Spielen (Dezember 2026).
    pruefe("«Alle … Spiele» auf dem Wochencup öffnet das Regal gleich dort (startRegal), ohne auf /?alle zu wechseln",
      /T\.wochencupStart\(wirt, \{[\s\S]*?regal: startRegal\(signal\),/.test(miniJs)
      && /function startRegal\(signal\)[\s\S]*?regalBlatt\(\{/.test(miniJs)
      && /alleLink\.addEventListener\("click", \(e\) => \{[\s\S]*?e\.preventDefault\(\);[\s\S]*?start\.regal\(\{/.test(turnierJs));
    pruefe("404.html führt /woche zum Wochencup der laufenden Woche", weiter.includes('if (weg === "woche")') || weiter.includes('else if (weg === "woche") ziel = "/turnier?t=" + wocheJetzt(Date.now());'));
  }
  const TURNIERE_HIER = {
    "hotdog-party-3cuwrdn6": { name: "HotDog <Party> & \"Co\"" },
    hotdog: { name: "HotDog Party", beschreibung: "Wer am meisten Würste isst, gewinnt – und zwar nicht nur einen Preis, sondern den ewigen Ruhm im ganzen Quartier und darüber hinaus, bis nächstes Jahr." },
  };
  const echtesFetch = globalThis.fetch;
  globalThis.fetch = async (adresse) => {
    const id = decodeURIComponent(String(adresse).split("/miniTurniere/")[1]?.split("?")[0] || "");
    if (id === "kaputt-123456") return new Response("{}", { status: 500 });
    const t = TURNIERE_HIER[id];
    if (!t) return new Response("{}", { status: 404 });
    const fields = { name: { stringValue: t.name } };
    if (t.beschreibung) fields.beschreibung = { stringValue: t.beschreibung };
    return new Response(JSON.stringify({ fields }), { status: 200, headers: { "content-type": "application/json" } });
  };
  const ausgeliefert = (pfad) => {
    if (pfad === "/turnier") return new Response(turnierHtml, { status: 200, headers: { "content-type": "text/html; charset=UTF-8", etag: "x" } });
    if (pfad === "/turmbau") return new Response("Turmbau", { status: 200, headers: { "content-type": "text/html" } });
    return new Response(weiter, { status: 404, headers: { "content-type": "text/html" } });
  };
  const frage = async (adresse) => {
    const url = new URL(adresse, "https://games.alae.app");
    let weiterGefragt = 0;
    const antwort = await vorschau.default(new Request(url), { next: async () => { weiterGefragt += 1; return ausgeliefert(url.pathname); } });
    return { antwort, weiterGefragt, text: antwort ? await antwort.clone().text() : "" };
  };
  const meta = (html, art) => (html.match(new RegExp(`<meta (?:property|name)="${art}" content="([^"]*)" />`)) || [])[1];
  try {
    let r = await frage("/turnier?t=hotdog-party-3cuwrdn6");
    pruefe("Vorschau: Der Titel ist der Name des Turniers (sicher maskiert)",
      meta(r.text, "og:title") === "HotDog &lt;Party&gt; &amp; &quot;Co&quot;"
      && /<title>HotDog &lt;Party&gt; &amp; &quot;Co&quot; · Turnier · arcade<\/title>/.test(r.text)
      && r.antwort.status === 200 && !r.antwort.headers.has("etag"));
    // Ohne Beschreibung steht unter dem Namen nichts – auch kein
    // «Turnier · arcade»: Wer den Link bekommt, kennt die arcade meist nicht.
    pruefe("Vorschau: Ohne Beschreibung steht unter dem Namen nichts",
      meta(r.text, "og:description") === undefined && meta(r.text, "description") === undefined && !/Turnier · arcade"/.test(r.text)
      && r.text.split("\n").length === turnierHtml.split("\n").length - 2);
    r = await frage("/turnier?t=hotdog");
    const satz = meta(r.text, "og:description") || "";
    pruefe("Vorschau: Mit Beschreibung steht nur sie darunter, gekürzt",
      meta(r.text, "og:title") === "HotDog Party" && satz.startsWith("Wer am meisten Würste isst") && satz.endsWith(" …") && satz.length <= 141
      && meta(r.text, "description") === satz);
    r = await frage("/turnier?t=gibtsnicht-123456");
    pruefe("Vorschau: Ein Turnier, das es nicht gibt, lässt die Seite, wie sie ist", r.text === turnierHtml);
    r = await frage("/turnier?t=kaputt-123456");
    pruefe("Vorschau: Antwortet Firestore nicht, kommt die Seite unverändert", r.text === turnierHtml && r.antwort.status === 200);
    r = await frage("/turnier?t=Nicht%20so");
    pruefe("Vorschau: Eine Kennung, die keine ist, fragt Firestore gar nicht", r.text === turnierHtml);
    r = await frage("/HotDog/");
    pruefe("Eigener Link: /HotDog/ geht auf dem Server weiter zum Turnier",
      r.antwort?.status === 302 && r.antwort.headers.get("location") === "https://games.alae.app/turnier?t=hotdog");
    r = await frage("/turmbau");
    pruefe("Eigener Link: Eine Seite, die es gibt, bleibt die Seite", r.antwort?.status === 200 && r.text === "Turmbau");
    r = await frage("/gibtsnicht-123456");
    pruefe("Eigener Link: Ohne Turnier bleibt es bei 404.html", r.antwort?.status === 404 && r.text === weiter);
    r = await frage("/a/b");
    pruefe("Eigener Link: Was keine Kennung sein kann, geht unberührt weiter", r.antwort === undefined && r.weiterGefragt === 0);
  } finally {
    globalThis.fetch = echtesFetch;
  }
  pruefe("Die Edge Function läuft nicht für Skripte, Stylesheets und Bilder",
    ["/*.js", "/*.css", "/icons/*", "/bilder/*"].every((p) => vorschau.config.excludedPath.includes(p)) && vorschau.config.path === "/*");
  pruefe("Die Edge Function lässt /api/ den Functions", vorschau.config.excludedPath.includes("/api/*"));
}

// --- 20b. Die Nutzung der Datenbank (netlify/functions/nutzung.mjs) -----------
// Die Function gibt dem Admin die Lese-, Schreib- und Löschvorgänge je Tag aus
// Cloud Monitoring. Ohne Netlify und ohne Netz: Google ist nachgemacht – die
// Schlüssel von Firebase, die Anmeldung des Dienstkontos und Cloud Monitoring.
// Echt sind die Schlüssel und Unterschriften (Web Crypto), die Prüfung des
// ID-Tokens und die Rechnung nach Tagen in pazifischer Zeit.
{
  const nutzung = await import(new URL("../netlify/functions/nutzung.mjs", import.meta.url));
  const RSA = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
  const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
  const firebase = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const fremd = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const konto = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", firebase.publicKey);
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey("pkcs8", konto.privateKey)).toString("base64").match(/.{1,64}/g).join("\n")}\n-----END PRIVATE KEY-----\n`;
  const KONTO = "nutzung@games-a0cd4.iam.gserviceaccount.com";
  const signiere = async (schluessel, kopf, inhalt) => {
    const vorne = `${b64url(Buffer.from(JSON.stringify(kopf)))}.${b64url(Buffer.from(JSON.stringify(inhalt)))}`;
    return `${vorne}.${b64url(new Uint8Array(await crypto.subtle.sign(RSA.name, schluessel, Buffer.from(vorne))))}`;
  };
  const s = Math.floor(Date.now() / 1000);
  const idToken = (mehr = {}, schluessel = firebase.privateKey, kid = "k1") => signiere(schluessel, { alg: "RS256", kid, typ: "JWT" }, {
    iss: "https://securetoken.google.com/games-a0cd4", aud: "games-a0cd4", sub: "admin-uid", auth_time: s - 60, iat: s - 60, exp: s + 3000,
    email: "Alain.sc2@gmail.com", email_verified: true, ...mehr,
  });

  // Das nachgemachte Google. Cloud Monitoring zählt je volle Stunde 100
  // Lesevorgänge (der neue Messwert) und 10 Schreibvorgänge (nur der alte),
  // eine angebrochene Stunde 7; Löschen gibt es nicht. Der Speicher wächst
  // je Stunde um 1000 Bytes, von 200 MB an.
  const SPEICHER = "firestore.googleapis.com/storage/data_and_index_storage_bytes";
  const gefragt = { schluessel: 0, token: 0, monitoring: [] };
  let monitoringStatus = 200;
  let monitoringGrund = "";
  let speicherStatus = 200;
  const echtesFetch = globalThis.fetch;
  globalThis.fetch = async (adresse, optionen = {}) => {
    const url = new URL(String(adresse));
    const json = (daten, status = 200, kopf = {}) => new Response(JSON.stringify(daten), { status, headers: { "content-type": "application/json", ...kopf } });
    if (url.href === "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com") {
      gefragt.schluessel += 1;
      return json({ keys: [{ ...jwk, kid: "k1", alg: "RS256", use: "sig" }] }, 200, { "cache-control": "public, max-age=19000" });
    }
    if (url.href === "https://oauth2.googleapis.com/token") {
      gefragt.token += 1;
      const p = new URLSearchParams(String(optionen.body));
      const [k, i, u] = String(p.get("assertion")).split(".");
      const inhalt = JSON.parse(Buffer.from(i, "base64url").toString());
      const echt = await crypto.subtle.verify(RSA.name, konto.publicKey, Buffer.from(u, "base64url"), Buffer.from(`${k}.${i}`));
      const passt = echt && p.get("grant_type") === "urn:ietf:params:oauth:grant-type:jwt-bearer" && inhalt.iss === KONTO
        && inhalt.scope === "https://www.googleapis.com/auth/monitoring.read" && inhalt.aud === "https://oauth2.googleapis.com/token" && inhalt.exp - inhalt.iat === 3600;
      return passt ? json({ access_token: "zugang-123", expires_in: 3599, token_type: "Bearer" }) : json({ error: "invalid_grant" }, 400);
    }
    if (url.origin === "https://monitoring.googleapis.com") {
      const frage = Object.fromEntries(url.searchParams);
      gefragt.monitoring.push({ pfad: url.pathname, auth: new Headers(optionen.headers).get("authorization"), ...frage });
      if (monitoringStatus !== 200) return json({ error: { code: monitoringStatus, message: monitoringGrund } }, monitoringStatus);
      const typ = /metric\.type = "([^"]+)"/.exec(frage.filter)?.[1];
      if (typ === SPEICHER) {
        if (speicherStatus !== 200) return json({ error: { code: speicherStatus, message: "kaputt" } }, speicherStatus);
        const von = Date.parse(frage["interval.startTime"]);
        const bis = Date.parse(frage["interval.endTime"]);
        const stand = [];
        for (let t = von + 3600000, i = 0; t <= bis; t += 3600000, i += 1) stand.push({ interval: { startTime: new Date(t).toISOString(), endTime: new Date(t).toISOString() }, value: { int64Value: String(200000000 + i * 1000) } });
        return json({ timeSeries: [{ metric: { type: typ }, points: stand.reverse() }] });
      }
      const jeStunde = { "firestore.googleapis.com/document/read_ops_count": 100, "firestore.googleapis.com/document/write_count": 10 }[typ];
      if (!jeStunde) return json({});
      const von = Date.parse(frage["interval.startTime"]);
      const bis = Date.parse(frage["interval.endTime"]);
      const periode = Number.parseInt(frage["aggregation.alignmentPeriod"], 10) * 1000;
      const points = [];
      if (periode === 3600000) {
        for (let t = von + periode; t <= bis; t += periode) points.push({ interval: { startTime: new Date(t - periode).toISOString(), endTime: new Date(t).toISOString() }, value: { int64Value: String(jeStunde) } });
      } else points.push({ interval: { startTime: new Date(bis - periode).toISOString(), endTime: new Date(bis).toISOString() }, value: { int64Value: "7" } });
      return json({ timeSeries: [{ metric: { type: typ }, points: points.reverse() }] });
    }
    return json({}, 404);
  };
  const umgebung = { NUTZUNG_KONTO: process.env.NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL: process.env.NUTZUNG_SCHLUESSEL };
  const frage = async (token) => {
    const antwort = await nutzung.default(new Request("https://games.alae.app/api/nutzung", { headers: token ? { authorization: `Bearer ${token}` } : {} }));
    return { status: antwort.status, daten: await antwort.json(), kopf: antwort.headers };
  };
  try {
    delete process.env.NUTZUNG_KONTO;
    delete process.env.NUTZUNG_SCHLUESSEL;
    pruefe("Nutzung: Ohne Anmeldung gibt es nichts (401)", (await frage("")).status === 401);
    pruefe("Nutzung: Ein Token mit fremdem Schlüssel gilt nicht (401)", (await frage(await idToken({}, fremd.privateKey))).status === 401);
    pruefe("Nutzung: Ein Token für ein anderes Projekt gilt nicht (401)", (await frage(await idToken({ aud: "anderes-projekt" }))).status === 401);
    pruefe("Nutzung: Ein abgelaufenes Token gilt nicht (401)", (await frage(await idToken({ exp: s - 10 }))).status === 401);
    pruefe("Nutzung: Ein Token mit unbekanntem Schlüssel gilt nicht (401)", (await frage(await idToken({}, firebase.privateKey, "k9"))).status === 401);
    pruefe("Nutzung: Ein anderer Angemeldeter bekommt nichts (403)", (await frage(await idToken({ email: "jemand@example.com" }))).status === 403);
    pruefe("Nutzung: Ohne bestätigte Adresse bekommt auch der Admin nichts (403)", (await frage(await idToken({ email_verified: false }))).status === 403);
    const ohne = await frage(await idToken());
    pruefe("Nutzung: Nicht eingerichtet sagt es das dem Admin (503, einrichten)",
      ohne.status === 503 && ohne.daten.einrichten === true && /NUTZUNG_KONTO/.test(ohne.daten.fehler) && ohne.kopf.get("cache-control") === "no-store");
    pruefe("Nutzung: Die Schlüssel von Firebase werden nicht für jede Frage neu geholt", gefragt.schluessel === 1);

    process.env.NUTZUNG_KONTO = KONTO;
    process.env.NUTZUNG_SCHLUESSEL = pem.replace(/\n/g, "\\n");
    const da = await frage(await idToken());
    pruefe(`Nutzung: Der Admin bekommt 14 Tage mit heute zuletzt (${da.status} ${da.daten.fehler || ""})`,
      da.status === 200 && da.daten.tage.length === 14 && da.daten.tage[13].tag === da.daten.heute && da.daten.heute === nutzung.tagIn(Date.now())
      && da.daten.zone === "America/Los_Angeles" && JSON.stringify(da.daten.kontingent) === JSON.stringify({ lesen: 50000, schreiben: 20000, loeschen: 20000 }));
    pruefe("Nutzung: Cloud Monitoring wird mit dem Zugang des Dienstkontos und für dieses Projekt gefragt",
      gefragt.monitoring.length > 0 && gefragt.monitoring.every((m) => m.auth === "Bearer zugang-123" && m.pfad === "/v3/projects/games-a0cd4/timeSeries"
        && m["aggregation.perSeriesAligner"] === (m.filter.includes(SPEICHER) ? "ALIGN_MAX" : "ALIGN_SUM") && m["aggregation.crossSeriesReducer"] === "REDUCE_SUM"));
    pruefe("Nutzung: Der Speicher wird einmal gefragt, je Stunde der höchste Stand",
      gefragt.monitoring.filter((m) => m.filter.includes(SPEICHER)).length === 1 && da.daten.speicher?.gratis === 1024 ** 3 && da.daten.speicher.bytes > 200000000);
    const tokenVorher = gefragt.token;
    await frage(await idToken());
    pruefe("Nutzung: Der Zugang des Dienstkontos wird wiederverwendet, solange er gilt", gefragt.token === tokenVorher && tokenVorher === 1);

    // Die Rechnung nach Tagen, mit fester Uhr: Sonntag, 6. Dezember 2026,
    // 11:40 in Kalifornien. Heute: elf volle Stunden seit Mitternacht dort und
    // die angebrochene; die Tage davor je 24 Stunden.
    nutzung.vergiss();
    gefragt.monitoring = [];
    const jetzt = Date.UTC(2026, 11, 6, 19, 40);
    const r = await nutzung.nutzungJeTag({ konto: KONTO, schluessel: pem, jetzt });
    const lesen = r.tage.map((t) => t.lesen);
    pruefe(`Nutzung: Je Tag die vollen Stunden nach pazifischer Zeit, heute mit der angebrochenen (${r.tage[0].tag}…${r.heute}: ${lesen.join(",")})`,
      r.heute === "2026-12-06" && r.tage[0].tag === "2026-11-23" && lesen.slice(0, 13).every((n) => n === 2400) && lesen[13] === 11 * 100 + 7);
    const tagBytes = r.speicher?.tage?.map((t) => t.bytes) || [];
    pruefe(`Nutzung: Der Speicher ist der letzte Stand, je Tag der letzte des Tages (${r.speicher?.bytes}, ${tagBytes.join(",")})`,
      r.speicher?.standMs === Date.UTC(2026, 11, 6, 19, 0) && r.speicher.bytes === 200000000 + 337 * 1000
      && r.speicher.tage.length === 14 && r.speicher.tage.every((t, i) => t.tag === r.tage[i].tag)
      && tagBytes[13] === r.speicher.bytes && tagBytes[12] === r.speicher.bytes - 11 * 1000 && tagBytes.every((b) => b > 200000000));
    pruefe("Nutzung: Fehlt der neue Messwert, zählt der alte – und was es nicht gibt, ist null",
      r.messwerte.lesen.endsWith("read_ops_count") && r.messwerte.schreiben.endsWith("/write_count") && r.messwerte.loeschen === ""
      && r.tage[13].schreiben === 11 * 10 + 7 && r.tage[0].schreiben === 240 && r.tage.every((t) => t.loeschen === 0));
    // Der Speicher ist ein Stand und wird bis jetzt gefragt – hier geht es
    // um die Zähler.
    const zaehler = gefragt.monitoring.filter((m) => !m.filter.includes(SPEICHER));
    const voll = zaehler.filter((m) => m["aggregation.alignmentPeriod"] === "3600s");
    const angebrochen = zaehler.filter((m) => m["aggregation.alignmentPeriod"] !== "3600s");
    pruefe("Nutzung: Gefragt wird bis zur letzten vollen Stunde und die angebrochene für sich",
      voll.length > 0 && voll.every((m) => m["interval.endTime"] === "2026-12-06T19:00:00.000Z")
      && angebrochen.length > 0 && angebrochen.every((m) => m["interval.startTime"] === "2026-12-06T19:00:00.000Z" && m["aggregation.alignmentPeriod"] === "2400s"));
    // Am 1. November 2026 stellt Kalifornien die Uhr zurück: ein Tag mit 25 Stunden.
    const herbst = await nutzung.nutzungJeTag({ konto: KONTO, schluessel: pem, jetzt: Date.UTC(2026, 10, 3, 20, 0) });
    const nov1 = herbst.tage.find((t) => t.tag === "2026-11-01");
    pruefe(`Nutzung: Der Tag der Zeitumstellung hat 25 Stunden (${nov1?.lesen}), heute ohne angebrochene Stunde (${herbst.tage[13].lesen})`,
      nov1?.lesen === 2500 && herbst.tage[13].tag === "2026-11-03" && herbst.tage[13].lesen === 1200 && herbst.tage[0].tag === "2026-10-21" && herbst.tage[0].lesen === 2400);

    nutzung.vergiss();
    speicherStatus = 500;
    const ohneSpeicher = await frage(await idToken());
    pruefe("Nutzung: Geht der Speicher schief, kommen die Zahlen trotzdem – ohne ihn",
      ohneSpeicher.status === 200 && ohneSpeicher.daten.speicher === null && ohneSpeicher.daten.tage.length === 14 && ohneSpeicher.daten.tage[0].lesen === 2400);
    speicherStatus = 200;

    nutzung.vergiss();
    monitoringStatus = 403;
    monitoringGrund = "Permission monitoring.timeSeries.list denied (or the resource may not exist).";
    const verboten = await frage(await idToken());
    pruefe("Nutzung: Darf das Dienstkonto keine Messwerte lesen, sagt es das (503, einrichten)",
      verboten.status === 503 && verboten.daten.einrichten === true && /Monitoring-Betrachter/.test(verboten.daten.fehler));
    pruefe(`Nutzung: Dabei stehen das Konto, das Projekt und Googles Begründung (${verboten.daten.fehler})`,
      verboten.daten.fehler.includes(KONTO) && verboten.daten.fehler.includes("games-a0cd4")
      && verboten.daten.fehler.includes("Google sagt: «Permission monitoring.timeSeries.list denied (or the resource may not exist).»"));
    nutzung.vergiss();
    monitoringStatus = 400;
    monitoringGrund = `The provided filter doesn't refer to any known metric. ${"x".repeat(400)}`;
    const unbekannt = await frage(await idToken());
    pruefe(`Nutzung: Andere Fehler von Cloud Monitoring kommen mit Googles Begründung, gekürzt (${unbekannt.daten.fehler.length} Zeichen)`,
      unbekannt.status === 502 && unbekannt.daten.fehler.startsWith("Cloud Monitoring antwortet mit 400 («The provided filter")
      && unbekannt.daten.fehler.length < 280 && unbekannt.daten.fehler.endsWith("…»).") && !unbekannt.daten.einrichten);
    monitoringStatus = 403;
    nutzung.vergiss();
    monitoringGrund = "Cloud Monitoring API has not been used in project 123 before or it is disabled.";
    const aus = await frage(await idToken());
    pruefe("Nutzung: Ist die Cloud Monitoring API aus, steht das da statt der Rolle",
      aus.status === 503 && /API ist im Projekt ausgeschaltet/.test(aus.daten.fehler));
    monitoringGrund = "";
    monitoringStatus = 200;
    nutzung.vergiss();
    process.env.NUTZUNG_SCHLUESSEL = "kein Schlüssel";
    const kaputt = await frage(await idToken());
    pruefe("Nutzung: Ein Schlüssel, der keiner ist, wird beim Namen genannt (503)", kaputt.status === 503 && /NUTZUNG_SCHLUESSEL/.test(kaputt.daten.fehler));
    nutzung.vergiss();
    process.env.NUTZUNG_SCHLUESSEL = pem;
    process.env.NUTZUNG_KONTO = "jemand-anderes@games-a0cd4.iam.gserviceaccount.com";
    const fremdKonto = await frage(await idToken());
    pruefe("Nutzung: Nimmt Google das Dienstkonto nicht an, steht das da (503)", fremdKonto.status === 503 && /Dienstkonto/.test(fremdKonto.daten.fehler));
    pruefe("Nutzung: Die Function antwortet nur auf GET",
      (await nutzung.default(new Request("https://games.alae.app/api/nutzung", { method: "POST" }))).status === 405);
  } finally {
    globalThis.fetch = echtesFetch;
    for (const [name, wert] of Object.entries(umgebung)) {
      if (wert === undefined) delete process.env[name];
      else process.env[name] = wert;
    }
    nutzung.vergiss();
  }
  pruefe("Die Function liegt unter /api/nutzung", nutzung.config?.path === "/api/nutzung");
  pruefe("admin.js fragt die Function mit dem ID-Token des Admins",
    adminJs.includes('const NUTZUNG_ADRESSE = "/api/nutzung";') && /Authorization: `Bearer \$\{token\}`/.test(adminJs) && /nutzer\?\.getIdToken\?\.\(\)/.test(adminJs));
}

// --- 20c. Die Anti-Cheat-Analyse (scripts/anti-cheat*.mjs) --------------------
// Claude Code liest die Läufe (miniLaeufe), schreibt einen Bericht, und der
// Workflow anti-cheat.yml legt ihn nach antiCheat/bericht. Der Bericht nennt
// Namen – ins Repository darf er nie, und ins Protokoll des Workflows auch
// nicht: Beides ist öffentlich.
{
  const TAG_MS = 24 * 60 * 60 * 1000;
  const jetzt = Date.UTC(2026, 11, 13, 12);
  const gut = () => ({
    v: 1, zeitMs: jetzt - 1000, vonMs: jetzt - 7 * TAG_MS, bisMs: jetzt - 2000,
    laeufe: { anzahl: 12, zeichen: 3400, geprueft: 12, spieler: 3, jeTag: 1.7 },
    zusammenfassung: " Ein Bot. ",
    befunde: [{ stufe: "bot", name: "Robo", spieler: ["mini_abcdefgh12"], spiele: ["numberLine"], titel: "Exakt", text: "9 von 10.", belege: ["numberLine · Runde 1"] }],
    unauffaellig: "Der Rest.", grenzen: "Nur Aufzeichnungen.", quellen: ["miniLaeufe (12 Läufe)"],
  });
  const wirft = (f) => { try { f(); return ""; } catch (e) { return String(e?.message || e); } };
  const b = pruefeBericht(JSON.stringify(gut()), { jetzt });
  pruefe("Anti-Cheat: Ein gültiger Bericht geht durch – getrimmt, jeTag gerundet",
    b.zusammenfassung === "Ein Bot." && b.laeufe.jeTag === 2 && b.befunde[0].spieler[0] === "mini_abcdefgh12" && b.quellen.length === 1);
  const mit = (aendern) => { const x = gut(); aendern(x); return wirft(() => pruefeBericht(x, { jetzt })); };
  pruefe("Anti-Cheat: Ein unbekanntes Feld wird abgewiesen", /kennt «geheim»/.test(mit((x) => { x.geheim = 1; })));
  pruefe("Anti-Cheat: … auch in einem Befund", /kennt «html»/.test(mit((x) => { x.befunde[0].html = "<b>"; })));
  pruefe("Anti-Cheat: Nur bot, verdacht, hinweis und geprueft", /stufe/.test(mit((x) => { x.befunde[0].stufe = "gesperrt"; }))
    && !mit((x) => { x.befunde[0].stufe = "geprueft"; }));
  pruefe("Anti-Cheat: Eine Spielerkennung beginnt mit mini_", /Kennung/.test(mit((x) => { x.befunde[0].spieler = ["admin@example.com"]; })));
  pruefe("Anti-Cheat: Ein Name ist höchstens 40 Zeichen lang", /40/.test(mit((x) => { x.befunde[0].name = "x".repeat(41); })));
  pruefe("Anti-Cheat: Höchstens 40 Befunde", /40/.test(mit((x) => { x.befunde = Array.from({ length: 41 }, () => gut().befunde[0]); })));
  pruefe("Anti-Cheat: Ein Bericht aus der Zukunft wird abgewiesen", /zeitMs/.test(mit((x) => { x.zeitMs = jetzt + 2 * TAG_MS; })));
  pruefe("Anti-Cheat: bisMs liegt nicht vor vonMs", /bisMs/.test(mit((x) => { x.bisMs = x.vonMs - 1; })));
  pruefe("Anti-Cheat: Ohne laeufe kein Bericht", /laeufe/.test(mit((x) => { delete x.laeufe; })));
  pruefe("Anti-Cheat: Nur Fassung 1", /Fassung/.test(mit((x) => { x.v = 2; })));
  const kaputt = wirft(() => pruefeBericht('{"zusammenfassung": "Geheimer Name', { jetzt }));
  pruefe("Anti-Cheat: Kaputtes JSON nennt die Stelle, nicht den Inhalt (das Protokoll ist öffentlich)",
    /kein JSON/.test(kaputt) && !/Geheim/.test(kaputt));
  pruefe("Anti-Cheat: Ein zu langer Bericht wird abgewiesen, bevor er gelesen wird",
    /Zeichen lang/.test(wirft(() => pruefeBericht(" ".repeat(BERICHT_MAX + 1), { jetzt }))));
  pruefe("Anti-Cheat: Löschen geht nur mit leer, analyse, alle oder 1–365 Tagen",
    ["", "analyse", "alle", "14", " ALLE "].every((w) => !wirft(() => loeschWahl(w)))
    && ["0", "366", "bald", "7d", "-1", "1e3"].every((w) => wirft(() => loeschWahl(w))));
  pruefe("Anti-Cheat: Die Grenze zum Löschen",
    loeschGrenze("", { jetzt }) === null && loeschGrenze("analyse", { bericht: { bisMs: 123 }, jetzt }) === 123
    && loeschGrenze("14", { jetzt }) === jetzt - 14 * TAG_MS && loeschGrenze("alle", { jetzt }) >= jetzt
    && /bisMs/.test(wirft(() => loeschGrenze("analyse", { bericht: null, jetzt }))));

  // Die Merkmale, an Läufen aus der Werkstatt. Zahlengleis: c = Zahl × 4 + 1
  // beim Loslassen, a = wo, in Millionsteln. Wie zufall.js die Zahlen zieht,
  // rechnet anti-cheat.mjs nach – hier gegen zufall.js selbst.
  {
    const kasten = { window: { location: { search: "" } }, URLSearchParams };
    vm.createContext(kasten);
    vm.runInContext(lies("zufall.js"), kasten);
    const z = kasten.window.LernappZufall.fuer("numberLine");
    z.halte(987654321);
    z.neu();
    const quelle = lies("zahlengleis.js");
    const bis = [...(/const GLEISE = \[([^\]]+)\]/.exec(quelle)?.[1] || "").matchAll(/bis:\s*(\d+)/g)].map((m) => Number(m[1]));
    const plan = JSON.parse(/const PLAN = (\[[^\]]+\])/.exec(quelle)?.[1] || "[]");
    let vorher = null;
    const imSpiel = plan.map((g) => { const m = []; for (let n = 1; n < bis[g]; n += 1) if (n !== vorher) m.push(n); vorher = m[z.ganz(m.length)]; return vorher; });
    pruefe("Anti-Cheat: Die Zahlen des Zahlengleises rechnet das Skript nach wie zufall.js",
      imSpiel.length === 10 && JSON.stringify(zahlengleisZahlen(987654321).map((x) => x.zahl)) === JSON.stringify(imSpiel));
    pruefe("Anti-Cheat: zahlengleis.js zieht die Zahlen noch so, wie das Skript es nachrechnet",
      /function zahlFuer\(gleis, vorher = null\) \{\s*const moeglich = \[\];\s*for \(let n = 1; n < gleis\.bis; n \+= 1\) if \(n !== vorher\) moeglich\.push\(n\);\s*return moeglich\[zufall\.ganz\(moeglich\.length\)\];/.test(quelle));
  }
  const G = ladeGeist();
  const schritte = (w) => w.map((x, i) => (i ? x - w[i - 1] : x));
  const zuegeBahn = (saat, proben) => JSON.stringify({ s: saat, e: proben[proben.length - 1].t + 500, z: Object.fromEntries(["t", "a", "c", "p"].map((k) => [k, schritte(proben.map((p) => p[k] || 0))])) });
  const zahlenLauf = (spieler, saat, daneben) => {
    const proben = [];
    zahlengleisZahlen(saat).forEach(({ zahl, bis: ende }, k) => {
      const t0 = 1000 + k * 4000;
      proben.push({ t: t0, a: 300000, c: k * 4 });
      proben.push({ t: t0 + 900 + k * 37, a: Math.round((zahl / ende) * 1e6) + daneben, c: k * 4 + 1, p: (k + 1) * 90 });
    });
    return { id: `numberLine_${spieler}_1`, game: "numberLine", spieler, name: spieler, nr: 1, punkte: 900, ms: 41000, zeitMs: jetzt - 3600000, level: "", bahn: zuegeBahn(saat, proben) };
  };
  const bot = merkmale(zahlenLauf("mini_botbotbot1", 4242, 0), G);
  const mensch = merkmale(zahlenLauf("mini_menschmensch", 4243, 2500), G);
  pruefe("Anti-Cheat: Wer auf den Millionstel genau trifft, fällt auf – wer daneben liegt, nicht",
    bot.art === "zuege" && bot.exakt === 10 && bot.antworten === 10 && mensch.exakt === 0 && mensch.antworten === 10);
  // Ein Lauf mit Lage (c) je Probe: Wechsel, die nach einer Probe zurückkehren.
  // (Lage c gibt es nur mit Ort a, b – Format v2: jede Liste als Schritte.)
  const lageBahn = (c) => JSON.stringify({ v: 2, dt: 33, p: schritte(c.map((_, i) => i)), a: c.map(() => 0), b: c.map(() => 0), c: schritte(c) });
  const lageLauf = (spieler, c) => ({ id: `hillGlide_${spieler}_1`, game: "hillGlide", spieler, name: spieler, nr: 1, punkte: c.length - 1, ms: c.length * 33, zeitMs: jetzt - 7200000, level: "", bahn: lageBahn(c) });
  const ruhig = (i) => (Math.floor(i / 60) % 2);
  const laeufe = [
    ...Array.from({ length: 6 }, (_, k) => lageLauf(`mini_ruhig${k}xxxxx`, Array.from({ length: 1800 }, (_, i) => ruhig(i + k * 7)))),
    lageLauf("mini_zappelzappel", Array.from({ length: 1800 }, (_, i) => (i % 20 === 5 ? 1 - ruhig(i) : ruhig(i)))),
  ];
  const alle = [bot, mensch, ...laeufe.map((l) => merkmale(l, G))];
  const zappel = alle.find((r) => r.spieler === "mini_zappelzappel");
  pruefe("Anti-Cheat: Die Lage lässt sich lesen (das Format von geist.js)",
    zappel?.art === "bahn" && zappel.blips === 90 && alle.filter((r) => r.game === "hillGlide" && r.spieler !== "mini_zappelzappel").every((r) => r.blips === 0));
  const treffer = sieben(alle);
  pruefe("Anti-Cheat: Das Sieb findet den genauen Finger und den Zappler – und sonst niemanden",
    JSON.stringify(treffer.map((t) => `${t.merkmal}:${t.r.spieler}`).sort()) === JSON.stringify(["blipsMin:mini_zappelzappel", "exakt:mini_botbotbot1"]));
  const e = entwurf({ laeufe: [...laeufe, zahlenLauf("a", 1, 0), zahlenLauf("b", 2, 0)], scores: [] }, alle, treffer, { jetzt });
  pruefe("Anti-Cheat: Der Entwurf ist als ENTWURF markiert und hält das Schema ein",
    /^ENTWURF/.test(e.zusammenfassung) && e.befunde.every((f) => /ENTWURF/.test(f.text)) && !wirft(() => pruefeBericht(JSON.stringify(e), { jetzt }))
    && e.befunde.length === 2 && e.befunde.every((f) => f.stufe === "verdacht") && e.laeufe.anzahl === 9);
  const ac = lies("scripts/anti-cheat.mjs");
  pruefe("Anti-Cheat: Einen Entwurf sendet das Skript nicht", /ENTWURF[\s\S]*erst von Hand fertig machen/.test(ac));
  pruefe("Anti-Cheat: Das Skript schreibt im Repository nur unter anti-cheat-*.json", /anti-cheat-\[\^\/\\\\\]\*\\\.json/.test(ac));
  pruefe(".gitignore hält anti-cheat-*.json aus dem Repository (die Berichte nennen Namen)",
    lies(".gitignore").split("\n").map((z) => z.trim()).includes("anti-cheat-*.json"));
  pruefe("Kein Anti-Cheat-Bericht liegt im Repository",
    readdirSync(WURZEL).every((d) => !/^anti-cheat-.*\.json$/.test(d)) && readdirSync(path.join(WURZEL, "scripts")).every((d) => !/^anti-cheat-.*\.json$/.test(d)));

  // Der Workflow: nur von Hand, nur von main, der Schlüssel nur aus produktion
  // – und die Eingabe nie im Befehl oder in einer Umgebungsvariablen. Was
  // dort steht, zeigt das Protokoll.
  const wf = lies(".github/workflows/anti-cheat.yml");
  pruefe("anti-cheat.yml startet nur von Hand", /^on:\s*\n\s+workflow_dispatch:/m.test(wf) && !/^\s+(push|pull_request|pull_request_target|schedule|workflow_run):/m.test(wf));
  pruefe("anti-cheat.yml läuft nur auf main, mit der Umgebung produktion",
    /schreiben:[\s\S]*if: github\.ref == 'refs\/heads\/main'[\s\S]*environment: produktion/.test(wf));
  pruefe("anti-cheat.yml darf das Repository nur lesen", /^permissions:\s*\n\s+contents: read\s*$/m.test(wf) && !/: write\b/.test(wf));
  pruefe("anti-cheat.yml setzt die Eingaben nirgends ein (sie stünden sonst im Protokoll)",
    !/\$\{\{\s*(github\.event\.)?inputs\b/.test(wf) && !/\$\{\{\s*toJSON\(github\.event/.test(wf));
  pruefe("anti-cheat.yml führt scripts/anti-cheat-schreiben.mjs aus", /run: node scripts\/anti-cheat-schreiben\.mjs\s*$/m.test(wf));
  pruefe("anti-cheat.yml zeigt auf dasselbe Projekt",
    lies("scripts/anti-cheat-schreiben.mjs").includes(`export const PROJEKT = "${PROJEKT}";`) && ac.includes(`const PROJEKT = "${PROJEKT}";`));
  const schreiben = lies("scripts/anti-cheat-schreiben.mjs");
  pruefe("Das Schreibskript liest den Bericht aus GITHUB_EVENT_PATH", /GITHUB_EVENT_PATH/.test(schreiben));

  // Das Archiv (antiCheatBerichte): jeder Bericht, ohne die Löschungen, in
  // einem Zug mit dem neuesten – und der vorige, falls er dort noch fehlt.
  const imArchiv = archivFassung({ ...gut(), geloescht: [{ zeitMs: 1, bisMs: 1, anzahl: 3 }], geschriebenMs: 77, fremd: "x" }, 5);
  pruefe("Anti-Cheat: Ins Archiv kommt der Bericht ohne die Löschungen und fremde Felder",
    ARCHIV === "antiCheatBerichte" && !("geloescht" in imArchiv) && !("fremd" in imArchiv) && imArchiv.geschriebenMs === 77
    && imArchiv.zusammenfassung === gut().zusammenfassung && imArchiv.befunde.length === 1 && archivFassung(gut(), 5).geschriebenMs === 5);
  pruefe("Anti-Cheat: Die ID im Archiv ist die Zeit des Berichts", archivId(1797181188842) === "1797181188842" && archivId(12.4) === "12");
  pruefe("Anti-Cheat: Das Schreibskript legt Bericht und Archiv in einem Zug ab, den vorigen nur, wenn er fehlt",
    /const stapel = db\.batch\(\);\s*stapel\.set\(doc, \{ \.\.\.neu, geloescht, geschriebenMs: jetzt \}\);\s*stapel\.set\(db\.doc\(`\$\{ARCHIV\}\/\$\{archivId\(neu\.zeitMs\)\}`\), archivFassung\(neu, jetzt\)\);/.test(schreiben)
    && /if \(!\(await ort\.get\(\)\)\.exists\) \{\s*stapel\.set\(ort, archivFassung\(alt, alt\.zeitMs\)\);/.test(schreiben)
    && /await stapel\.commit\(\);/.test(schreiben));
  const regelnAnti = /match \/antiCheatBerichte\/\{berichtId\} \{([^}]*)\}/.exec(lies("firestore.rules"))?.[1] || "";
  pruefe("firestore.rules: Das Archiv der Berichte liest nur der Admin, schreiben niemand (nur das Dienstkonto)",
    /^\s*allow read: if istAdmin\(\);\s*$/.test(regelnAnti.replace(/\/\/.*$/gm, "")));
  const wolke = lies("cloud.js");
  pruefe("cloud.js: Das Archiv wird gezählt, der neueste zuerst, in Stücken gelesen",
    /async function antiCheatBerichte\(\{ vorMs = 0, anzahl = ANTI_STUECK \} = \{\}\) \{[\s\S]*?collection\("antiCheatBerichte"\)\.orderBy\("zeitMs", "desc"\)[\s\S]*?zaehleAbfrage\("antiCheatBerichte", await frage\.limit\(n\)\.get\(\)\)/.test(wolke)
    && /antiCheatBericht, antiCheatBerichte, merkeGeloescht/.test(wolke));
  const adminAnti = lies("admin.js");
  const oeffnenAnti = /function baueAntiCheat[\s\S]*?function oeffnen\(\) \{([\s\S]*?)\n    \}/.exec(adminAnti)?.[1] || "";
  pruefe("admin.js: Frühere Berichte werden erst auf Wunsch gelesen, nicht beim Aufklappen",
    oeffnenAnti.includes("antiLaden(") && !oeffnenAnti.includes("antiAlteLaden(")
    && /knopf\("Frühere Berichte zeigen", "adm-knopf-klein adm-anti-alte", \(\) => \{\s*antiAlteLaden\(\)/.test(adminAnti));
  pruefe("admin.js: Nachgeprüft zählt im Kopf nicht mit",
    /\["geprueft", "Nachgeprüft", "Nachgeprüft"\]/.test(adminAnti) && /ANTI_STUFEN\.filter\(\(\[stufe\]\) => stufe !== "geprueft"\)/.test(adminAnti)
    && /\.adm-anti-befund\.ist-geprueft \{/.test(lies("styles.css")));
  pruefe("Das Schreibskript gibt den Bericht nicht aus", !/console\.(log|error|warn)\([^)]*\b(roh|bericht\.zusammenfassung|befunde\[)/.test(schreiben));
}

// --- 20d. Neue Fassungen (pwa.js) ----------------------------------------------
// pwa.js in einem Fenster aus Pappe, mit einem Service Worker zum Anfassen und
// einer Uhr, die hier weiterläuft: Gefragt wird jede Minute, neu geladen nur,
// wenn es nichts zerstört.
{
  // html: was der Server jetzt als diese Seite ausliefert; hier: die Dateien,
  // die diese Seite geladen hat.
  function pwaKasten({ busy = () => false, mitController = true, session = new Map(), html = null, hier = [] } = {}) {
    let jetzt = 1_000_000;
    const lauscher = { win: {}, doc: {}, sw: {} };
    const an = (ziel) => (typ, fn) => { (ziel[typ] ||= []).push(fn); };
    const uhren = [];
    const z = { reloads: 0, updates: 0, sichtbar: "visible", tafel: false, dialog: false, fokus: null, hinweise: [], session };
    const reg = { waiting: null, update: () => { z.updates += 1; return Promise.resolve(); }, addEventListener() {} };
    const sw = { controller: mitController ? {} : null, addEventListener: an(lauscher.sw), register: () => Promise.resolve(reg) };
    const document = {
      documentElement: { classList: { toggle() {} } },
      addEventListener: an(lauscher.doc),
      get visibilityState() { return z.sichtbar; },
      readyState: "complete",
      querySelector: (sel) => (sel === '[data-phase="over"]' ? (z.tafel ? {} : null)
        : sel === "dialog[open]:not(.ar-regal)" ? (z.dialog ? {} : null) : sel === "dialog.ar-regal[open]" ? (z.regal ? {} : null) : null),
      querySelectorAll: () => hier.map((datei) => ({ getAttribute: (was) => (was === "src" ? datei : null) })),
      get activeElement() { return z.fokus; },
      body: { append: (el) => z.hinweise.push(el.textContent) },
      createElement: () => ({ setAttribute() {}, remove() {} }),
    };
    const speicher = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
    const window = {
      addEventListener: an(lauscher.win),
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      navigator: { serviceWorker: sw, maxTouchPoints: 0 },
      location: { pathname: "/turmbau", reload: () => { z.reloads += 1; } },
      scrollY: 0,
      setInterval: (fn, ms) => { uhren.push({ fn, ms, bis: jetzt + ms, wieder: true }); return uhren.length; },
      clearInterval: (id) => { if (uhren[id - 1]) uhren[id - 1].aus = true; },
      setTimeout: (fn, ms) => { uhren.push({ fn, ms, bis: jetzt + ms, wieder: false }); return uhren.length; },
      LernappBusy: busy,
    };
    const kasten = { window, document, navigator: window.navigator, sessionStorage: speicher(session), localStorage: speicher(new Map()), Date: { now: () => jetzt } };
    if (html !== null) kasten.fetch = async () => ({ ok: true, text: async () => html });
    vm.createContext(kasten);
    vm.runInContext(lies("pwa.js"), kasten);
    const ruhe = () => new Promise((r) => setImmediate(r));
    return {
      z, window, sw, reg,
      feuere: async (ziel, typ) => { (lauscher[ziel][typ] || []).forEach((fn) => fn({})); await ruhe(); await ruhe(); },
      async warte(ms) {
        const ziel = jetzt + ms;
        for (;;) {
          const naechste = uhren.filter((u) => !u.aus && u.bis <= ziel).sort((a, b) => a.bis - b.bis)[0];
          if (!naechste) break;
          jetzt = naechste.bis;
          if (naechste.wieder) naechste.bis += naechste.ms; else naechste.aus = true;
          naechste.fn();
          await ruhe();
        }
        jetzt = ziel;
        await ruhe();
      },
    };
  }

  // Gefragt wird beim Laden, dann jede Minute – aber nur, solange die Seite
  // zu sehen ist.
  {
    const k = pwaKasten();
    await k.feuere("win", "load");
    const beimLaden = k.z.updates;
    await k.warte(3 * 60 * 1000);
    const nachDreiMinuten = k.z.updates;
    k.z.sichtbar = "hidden";
    await k.feuere("doc", "visibilitychange");
    await k.warte(10 * 60 * 1000);
    const versteckt = k.z.updates;
    k.z.sichtbar = "visible";
    await k.feuere("doc", "visibilitychange");
    pruefe(`pwa.js fragt beim Laden und dann jede Minute nach einer neuen Fassung (${beimLaden}, ${nachDreiMinuten})`, beimLaden === 1 && nachDreiMinuten === 4);
    pruefe(`pwa.js fragt nicht, solange die Seite nicht zu sehen ist – und gleich, wenn sie zurück ist (${versteckt}, ${k.z.updates})`, versteckt === 4 && k.z.updates === 5);
    pruefe("pwa.js lädt nichts neu, solange keine neue Fassung da ist", k.z.reloads === 0 && k.window.LernappUpdate.wartet() === false);
  }
  // Nichts läuft: sofort – und danach ein Wort dazu.
  {
    const k = pwaKasten();
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    pruefe("pwa.js lädt eine neue Fassung sofort, wenn nichts läuft", k.z.reloads === 1 && k.z.session.get("mini.pwa.neu") === "1");
    const danach = pwaKasten({ session: k.z.session });
    pruefe("Nach dem Neuladen steht «Neue Version geladen» – einmal", danach.z.hinweise.join() === "Neue Version geladen" && !danach.z.session.has("mini.pwa.neu"));
  }
  // Die erste Installation ist keine neue Fassung.
  {
    const k = pwaKasten({ mitController: false });
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    pruefe("pwa.js lädt beim ersten Mal (noch kein Service Worker) nicht neu", k.z.reloads === 0);
  }
  // Eine Runde läuft: nicht neu laden, auch nicht im Hintergrund. Danach
  // bleibt die Tafel stehen, bis «Noch einmal» kommt.
  {
    let runde = true;
    const k = pwaKasten({ busy: () => runde });
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    await k.warte(20 * 1000);
    const inDerRunde = k.z.reloads;
    k.z.sichtbar = "hidden";
    await k.feuere("doc", "visibilitychange");
    await k.feuere("win", "pagehide");
    await k.warte(20 * 1000);
    const imHintergrund = k.z.reloads;
    k.z.sichtbar = "visible";
    runde = false;
    k.z.tafel = true;
    await k.warte(20 * 1000);
    const aufDerTafel = k.z.reloads;
    const wartet = k.window.LernappUpdate.wartet();
    const nochmal = k.window.LernappUpdate.uebernimm();
    pruefe(`pwa.js lädt nicht mitten in eine Runde – auch nicht, wenn die App kurz weg ist (${inDerRunde}, ${imHintergrund})`, inDerRunde === 0 && imHintergrund === 0);
    pruefe(`pwa.js lässt die Tafel nach der Runde stehen (${aufDerTafel})`, aufDerTafel === 0 && wartet === true);
    pruefe("«Noch einmal» holt die neue Fassung (LernappUpdate.uebernimm)", nochmal === true && k.z.reloads === 1);
  }
  // Die Tafel, aus dem Blick: dann darf sie weg.
  {
    const k = pwaKasten();
    k.z.tafel = true;
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    const sichtbar = k.z.reloads;
    k.z.sichtbar = "hidden";
    await k.feuere("doc", "visibilitychange");
    pruefe("pwa.js lädt die Tafel neu, sobald sie aus dem Blick ist", sichtbar === 0 && k.z.reloads === 1);
  }
  // Eine Meldung ist unterwegs: warten, auch bei «Noch einmal».
  {
    let unterwegs = true;
    const k = pwaKasten();
    k.window.LernappMini = { speichertGerade: () => unterwegs };
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    const nochmal = k.window.LernappUpdate.uebernimm();
    k.z.sichtbar = "hidden";
    await k.feuere("doc", "visibilitychange");
    const versteckt = k.z.reloads;
    k.z.sichtbar = "visible";
    unterwegs = false;
    await k.warte(2500);
    pruefe("pwa.js lädt nicht neu, solange eine Runde zur Datenbank unterwegs ist", nochmal === false && versteckt === 0 && k.z.reloads === 1);
  }
  {
    let unterwegs = true;
    const k = pwaKasten();
    k.window.LernappTurnier = { postUnterwegs: () => unterwegs };
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    await k.warte(5000);
    const vorher = k.z.reloads;
    unterwegs = false;
    await k.warte(2500);
    pruefe("pwa.js wartet auf den Postausgang des Turniers", vorher === 0 && k.z.reloads === 1);
  }
  // Jemand tippt, oder ein Fenster ist offen: danach.
  {
    const k = pwaKasten();
    k.z.fokus = { tagName: "INPUT" };
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    await k.warte(5000);
    const beimTippen = k.z.reloads;
    k.z.fokus = null;
    k.z.dialog = true;
    await k.warte(5000);
    const mitFenster = k.z.reloads;
    k.z.dialog = false;
    await k.warte(2500);
    pruefe("pwa.js lädt nicht neu, während jemand tippt oder ein Fenster offen ist", beimTippen === 0 && mitFenster === 0 && k.z.reloads === 1);
  }
  // Der Cursor in einem leeren Feld hält nicht ewig auf, Text darin schon.
  for (const [feld, soll] of [[{ tagName: "INPUT", value: "" }, 1], [{ tagName: "SELECT", value: "alle" }, 1], [{ tagName: "INPUT", value: "Turm" }, 0]]) {
    const k = pwaKasten();
    k.z.fokus = feld;
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    await k.warte(50 * 1000);
    const vorher = k.z.reloads;
    await k.warte(20 * 1000);
    pruefe(`pwa.js: Der Cursor in ${feld.tagName} «${feld.value}» hält ${soll ? "eine Minute" : "weiter"} auf (${vorher}, ${k.z.reloads})`, vorher === 0 && k.z.reloads === soll);
  }
  // Das offene Regal der Startseite: zwei Minuten, dann liegt das Tablet nur da.
  {
    const k = pwaKasten();
    k.z.regal = true;
    await k.feuere("win", "load");
    await k.feuere("sw", "controllerchange");
    await k.warte(110 * 1000);
    const vorher = k.z.reloads;
    await k.warte(15 * 1000);
    pruefe(`pwa.js: Das offene Regal hält zwei Minuten auf (${vorher}, ${k.z.reloads})`, vorher === 0 && k.z.reloads === 1);
  }
  // Nicht unter dem Finger weg: drei Sekunden nach der letzten Berührung –
  // ausser, niemand schaut hin.
  {
    const k = pwaKasten();
    await k.feuere("win", "load");
    await k.feuere("win", "pointerdown");
    await k.feuere("sw", "controllerchange");
    await k.warte(2000);
    await k.feuere("win", "wheel");
    await k.warte(2000);
    const beimRollen = k.z.reloads;
    k.window.scrollY = 812;
    await k.warte(4000);
    pruefe(`pwa.js wartet, bis drei Sekunden niemand tippt oder rollt (${beimRollen}, ${k.z.reloads})`, beimRollen === 0 && k.z.reloads === 1);
    pruefe("pwa.js merkt sich die Stelle auf der Seite", k.z.session.get("mini.pwa.oben") === "/turmbau 812");
    const w = pwaKasten();
    await w.feuere("win", "load");
    await w.feuere("win", "pointerdown");
    await w.feuere("sw", "controllerchange");
    w.z.sichtbar = "hidden";
    await w.feuere("doc", "visibilitychange");
    pruefe("pwa.js lädt gleich neu, wenn nach der Berührung niemand mehr hinschaut", w.z.reloads === 1);
  }
  // Die Seite kam am Service Worker vorbei (Umschalt-Neuladen): Die nächste
  // Fassung ist trotzdem eine neue – derselbe Worker, der sie nur übernimmt,
  // nicht.
  {
    const alt = {};
    const k = pwaKasten({ mitController: false });
    k.reg.active = alt;
    await k.feuere("win", "load");
    k.sw.controller = alt;
    await k.feuere("sw", "controllerchange");
    const uebernommen = k.z.reloads;
    k.sw.controller = {};
    await k.feuere("sw", "controllerchange");
    pruefe(`pwa.js: Übernimmt derselbe Service Worker die Seite, lädt nichts neu; danach die neue Fassung (${uebernommen}, ${k.z.reloads})`, uebernommen === 0 && k.z.reloads === 1);
    const d = pwaKasten({ mitController: false });
    d.reg.active = alt;
    await d.feuere("win", "load");
    d.sw.controller = {};
    await d.feuere("sw", "controllerchange");
    pruefe("pwa.js: Auch eine Seite ohne Service Worker lädt die neue Fassung, wenn es vorher schon eine gab", d.z.reloads === 1);
  }
  // Betrifft die neue Fassung diese Seite nicht, bleibt sie stehen.
  {
    const html = '<link rel="stylesheet" href="styles.css?v=aaaaaaaaaa" /><script defer src="turmbau.js?v=bbbbbbbbbb"></script>';
    const gleich = pwaKasten({ html, hier: ["styles.css?v=aaaaaaaaaa", "turmbau.js?v=bbbbbbbbbb", "extra.js"] });
    await gleich.feuere("win", "load");
    await gleich.feuere("sw", "controllerchange");
    await gleich.warte(10 * 1000);
    const anders = pwaKasten({ html, hier: ["styles.css?v=aaaaaaaaaa", "turmbau.js?v=cccccccccc"] });
    await anders.feuere("win", "load");
    await anders.feuere("sw", "controllerchange");
    pruefe(`pwa.js lädt nur neu, wenn sich an dieser Seite etwas geändert hat (${gleich.z.reloads}, ${anders.z.reloads})`,
      gleich.z.reloads === 0 && gleich.window.LernappUpdate.wartet() === false && anders.z.reloads === 1);
  }

  // Jede Datei trägt den Abdruck ihres Inhalts; der Service Worker nimmt
  // mit, was gleich blieb, und rechnet dabei nach.
  const abdruckVon = (datei) => createHash("sha256").update(readFileSync(path.join(WURZEL, datei))).digest("hex").slice(0, 10);
  pruefe("Der Stempel einer Datei ist der Abdruck ihres Inhalts", ["pwa.js", "styles.css", "mini-games.js", "turmbau.js", "app.webmanifest"].every((d) => v(d) === `${d}?v=${abdruckVon(d)}`));
  pruefe("Aufnahmen und Bilder tragen den Abdruck ihres Ordners (data-medien)",
    lies("index.html").includes(`${v("klang.js")}" data-medien="${MEDIEN.klang}"`) && lies("index.html").includes(`${v("mini-games.js")}" data-medien="${MEDIEN.bilder}"`)
    && /const FASSUNG = document\.currentScript\?\.dataset\?\.medien \|\|/.test(lies("klang.js")) && /const FASSUNG_HIER = document\.currentScript\?\.dataset\?\.medien \|\|/.test(lies("mini-games.js"))
    && sw.includes(`"/klang/":"?v=${MEDIEN.klang}","/bilder/":"?v=${MEDIEN.bilder}"`));
  {
    // Der Service Worker in einem Kasten, mit dem Speicher der alten Fassung.
    const inhalt = { "./gleich.js": "gleich", "./neu.js": "neuer Inhalt", "./verwechselt.js": "ganz neu" };
    const stempel = (t) => createHash("sha256").update(t).digest("hex").slice(0, 10);
    const adresse = (d) => `${d}?v=${stempel(inhalt[d])}`;
    const voll = (u) => new URL(typeof u === "string" ? u : u.url, "https://app.test/").href;
    const speicher = new Map();
    const antwort = (t) => ({ ok: true, status: 200, t, clone: () => antwort(t), arrayBuffer: async () => new TextEncoder().encode(t).buffer });
    const oeffne = (name) => {
      if (!speicher.has(name)) speicher.set(name, new Map());
      const m = speicher.get(name);
      return {
        match: async (u) => m.get(voll(u)),
        put: async (u, a) => { m.set(voll(u), a); },
        add: async (u) => { geholt.push(u); m.set(voll(u), antwort(inhalt[u.split("?")[0]] || "Seite")); },
        keys: async () => [...m.keys()].map((url) => ({ url })),
      };
    };
    const geholt = [];
    const caches = { open: async (n) => oeffne(n), keys: async () => [...speicher.keys()], delete: async (n) => speicher.delete(n), has: async (n) => speicher.has(n) };
    const alt = oeffne("mini-games-alt");
    await alt.put(adresse("./gleich.js"), antwort("gleich"));
    await alt.put("./neu.js?v=0123456789", antwort("alter Inhalt"));
    // Gleich nach dem Publish unter der neuen Adresse geholt – aber noch alt.
    await alt.put(adresse("./verwechselt.js"), antwort("noch die alte"));
    await alt.put(`./klang/ton.mp3?v=${MEDIEN.klang}`, antwort("Ton"));
    await alt.put("./klang/ton.mp3?v=veraltet", antwort("alter Ton"));
    await alt.put("./index.html", antwort("alte Seite"));
    const lauscher = {};
    const kasten = { caches, URL, crypto: globalThis.crypto, Uint8Array, setTimeout, clearTimeout, fetch: async () => { throw new Error("kein Netz"); },
      self: { location: { origin: "https://app.test" }, addEventListener: (t, f) => { lauscher[t] = f; }, skipWaiting: async () => {}, clients: { claim: async () => {} } } };
    vm.createContext(kasten);
    vm.runInContext(sw.replace(/const CORE_ASSETS = \[[\s\S]*?\];/, `const CORE_ASSETS = ${JSON.stringify(["./index.html", ...Object.keys(inhalt).map(adresse)])};`)
      .replace(/const FIREBASE_SDK = \[[\s\S]*?\];/, "const FIREBASE_SDK = [];").replace(/const SPIEL_DATEIEN = \{[\s\S]*?\n\};/, "const SPIEL_DATEIEN = {};"), kasten);
    let fertig = null;
    lauscher.install({ waitUntil: (p) => { fertig = p; } });
    await fertig;
    const neuer = speicher.get(`mini-games-${FASSUNG}`) || new Map();
    pruefe(`SW: Eine neue Fassung holt nur, was sich geändert hat (${geholt.join(", ")})`,
      geholt.sort().join() === ["./index.html", adresse("./neu.js"), adresse("./verwechselt.js")].sort().join()
      && neuer.get(voll(adresse("./gleich.js")))?.t === "gleich");
    pruefe("SW: Was unter der neuen Adresse noch den alten Inhalt hat, wandert nicht weiter", neuer.get(voll(adresse("./verwechselt.js")))?.t === "ganz neu");
    pruefe("SW: Klänge und Bilder, die noch gelten, kommen mit – veraltete nicht",
      neuer.get(voll(`./klang/ton.mp3?v=${MEDIEN.klang}`))?.t === "Ton" && !neuer.has(voll("./klang/ton.mp3?v=veraltet")));
    lauscher.activate({ waitUntil: (p) => { fertig = p; } });
    await fertig;
    pruefe("SW: Danach ist der Speicher der alten Fassung weg", [...speicher.keys()].join() === `mini-games-${FASSUNG}`);
  }

  // Welche Version gebaut wird (netlify/version.mjs), und wann sie für die App
  // eine neue Fassung ist.
  {
    const a = ausBetreff("Aktivität: Auch die Spiele zeigen (#446)");
    const b = ausBetreff("Merge pull request #12 from jemand/zweig\n\nMehr (#99)");
    const c = ausBetreff("Kommentar zu (#3) ergänzt");
    pruefe("version.mjs liest den Pull Request aus der Nachricht des Commits", a.pr === "446" && a.titel === "Aktivität: Auch die Spiele zeigen" && b.pr === "12" && c.pr === "" && ausBetreff("").pr === "");
    const commit = "0123456789abcdef0123456789abcdef01234567";
    const vorschau = version({ wurzel: WURZEL, env: { COMMIT_REF: commit, REVIEW_ID: "447", CONTEXT: "deploy-preview" }, jetzt: 5 });
    const live = version({ wurzel: WURZEL, env: { COMMIT_REF: commit, REVIEW_ID: "false", CONTEXT: "production" }, jetzt: 5 });
    pruefe("version.mjs nimmt den Commit von Netlify, bei einer Vorschau auch den Pull Request",
      vorschau.commit === commit && vorschau.pr === "447" && vorschau.vorschau === true && vorschau.zeitMs === 5 && live.commit === commit && live.pr === "" && live.vorschau === false);
    const ordner = mkdtempSync(path.join(tmpdir(), "abdruck-"));
    try {
      const lege = (d, t) => { mkdirSync(path.dirname(path.join(ordner, d)), { recursive: true }); writeFileSync(path.join(ordner, d), t); };
      lege("index.html", "Seite"); lege("bilder/a.webp", "Bild"); lege("admin.js", "1");
      const eins = abdruck(ordner);
      for (const d of ["admin.js", "admin.html", "admin-version.js", "downloads/app.apk", "version.json"]) lege(d, "anders");
      const zwei = abdruck(ordner);
      lege("bilder/a.webp", "neues Bild");
      const drei = abdruck(ordner);
      lege("administrator.js", "neu");
      pruefe("version.mjs: Der Adminbereich und die Downloads machen für die App keine neue Fassung, alles andere schon", eins === zwei && zwei !== drei && drei !== abdruck(ordner) && /^[0-9a-f]{8}$/.test(eins));
    } finally { rmSync(ordner, { recursive: true, force: true }); }
    const bau = lies("netlify/build.mjs");
    pruefe("build.mjs stempelt die Fassung, den Adminbereich und version.json", /const stempel = abdruck\(ZIEL\);/.test(bau) && /data-version=/.test(bau) && /"version\.json"/.test(bau));
  }

  // Der Adminbereich sieht selbst nach (admin-version.js) – in einem Kasten
  // mit einer Uhr, wie oben.
  {
    const ALT = { commit: "a".repeat(40), pr: "446", titel: "Alt", vorschau: false, zeitMs: 1 };
    const NEU = { commit: "b".repeat(40), pr: "447" };
    const bereich = (id, top) => ({ id, getBoundingClientRect: () => ({ top, bottom: top + 700 }) });
    const adminKasten = ({ diese = ALT, session = new Map(), suche = "", cloud = {}, kopfHoehe = 0 } = {}) => {
      let jetzt = 1_000_000;
      const uhren = [];
      const lauscher = { win: {}, doc: {} };
      const an = (ziel) => (typ, fn) => { (ziel[typ] ||= []).push(fn); };
      const z = { reloads: 0, fragen: 0, sichtbar: "visible", da: new Set(), fokus: null, server: { commit: diese?.commit, pr: diese?.pr }, hinweise: [], session, gerollt: [] };
      const knoten = (tag) => ({ tag, kinder: [], textContent: "", setAttribute() {}, remove() {},
        append(...k) { this.kinder.push(...k); }, replaceChildren(...k) { this.kinder = k; },
        get text() { return this.textContent + this.kinder.map((k) => (typeof k === "string" ? k : k.text)).join(""); } });
      const document = {
        body: { dataset: { page: "admin", ...(diese ? { version: JSON.stringify(diese) } : {}) }, append: (k) => z.hinweise.push(k.textContent) },
        documentElement: { scrollHeight: 5000 },
        createElement: knoten,
        addEventListener: an(lauscher.doc),
        get visibilityState() { return z.sichtbar; },
        get activeElement() { return z.fokus; },
        querySelector: (sel) => ([...z.da].some((s) => sel.includes(s)) ? {} : null),
        querySelectorAll: () => [bereich("adm-wochencup", -900), bereich("adm-spiele", -140)],
        getElementById: (id) => bereich(id, kopfHoehe),
      };
      const window = {
        MiniCloud: cloud, innerHeight: 800, scrollY: 640,
        location: { search: suche, reload: () => { z.reloads += 1; } },
        scrollTo: (wo) => z.gerollt.push(wo.top),
        addEventListener: an(lauscher.win),
        setInterval: (fn, ms) => { uhren.push({ fn, ms, bis: jetzt + ms, wieder: true }); return uhren.length; },
        clearInterval: (id) => { if (uhren[id - 1]) uhren[id - 1].aus = true; },
        setTimeout: (fn, ms) => { uhren.push({ fn, ms, bis: jetzt + ms }); return uhren.length; },
      };
      class Zeit extends Date { static now() { return jetzt; } }
      const kasten = { window, document, URLSearchParams, Date: Zeit, JSON,
        sessionStorage: { getItem: (k) => session.get(k) ?? null, setItem: (k, w) => session.set(k, String(w)) },
        fetch: async (wo) => { if (wo === "/version.json") z.fragen += 1; return { ok: true, json: async () => z.server }; } };
      vm.createContext(kasten);
      vm.runInContext(lies("admin-version.js"), kasten);
      const ruhe = () => new Promise((r) => setImmediate(r));
      return {
        z, window,
        feuere: async (ziel, typ, e = {}) => { (lauscher[ziel][typ] || []).forEach((fn) => fn(e)); await ruhe(); await ruhe(); },
        async warte(ms) {
          const ziel = jetzt + ms;
          for (;;) {
            const n = uhren.filter((u) => !u.aus && u.bis <= ziel).sort((x, y) => x.bis - y.bis)[0];
            if (!n) break;
            jetzt = n.bis;
            if (n.wieder) n.bis += n.ms; else n.aus = true;
            n.fn();
            await ruhe(); await ruhe();
          }
          jetzt = ziel;
        },
      };
    };

    const k = adminKasten();
    const zeile = k.window.AdminVersion.zeile();
    pruefe(`admin-version.js zeigt Pull Request, Commit und wann gebaut wurde («${zeile.text}»)`, /^Version #446 · aaaaaaa · gebaut /.test(zeile.text)
      && zeile.kinder[1].href === "https://github.com/vonallmenalain/games/pull/446" && zeile.kinder[3].href === `https://github.com/vonallmenalain/games/commit/${ALT.commit}`);
    pruefe("admin-version.js: Ohne Stempel (lokal) steht das da", /unbekannt/.test(adminKasten({ diese: null }).window.AdminVersion.zeile().text));
    await k.warte(5 * 60 * 1000);
    pruefe(`admin-version.js fragt jede Minute und lädt nicht neu, solange nichts Neues da ist (${k.z.fragen})`, k.z.fragen === 5 && k.z.reloads === 0);
    k.z.server = NEU;
    await k.feuere("win", "pointermove");
    k.z.sichtbar = "hidden"; await k.feuere("doc", "visibilitychange");
    k.z.sichtbar = "visible"; await k.feuere("doc", "visibilitychange");
    const gleich = k.z.reloads;
    pruefe(`admin-version.js sagt, dass eine neue Version da ist («${zeile.text}»)`, /#447 ist da/.test(zeile.text));
    await k.warte(12 * 1000);
    pruefe(`admin-version.js lädt neu, sobald zehn Sekunden Ruhe ist (${gleich}, ${k.z.reloads})`, gleich === 0 && k.z.reloads === 1);

    // Danach: ein Wort dazu, dieselbe Stelle – und keine Schleife, falls der
    // Server noch einmal die alte Seite gibt.
    // «Spiele» begann 140 Pixel über dem Bild; jetzt liegt es 300 darunter.
    const danach = adminKasten({ diese: { ...ALT, ...NEU }, session: k.z.session, kopfHoehe: 300 });
    await danach.warte(1000);
    pruefe(`Nach dem Neuladen steht im Adminbereich «Neue Version geladen: #447», an derselben Stelle (${danach.z.hinweise.join()}, ${danach.z.gerollt.join()})`,
      danach.z.hinweise.join() === "Neue Version geladen: #447" && danach.z.gerollt.join() === String(640 + 300 + 140));
    const s = new Map();
    const immerAlt = adminKasten({ session: s }); immerAlt.z.server = NEU;
    await immerAlt.warte(70 * 1000);
    const nochmal = adminKasten({ session: s }); nochmal.z.server = NEU;
    await nochmal.warte(3 * 60 * 1000);
    pruefe(`admin-version.js: Kommt nochmals die alte Seite, lädt sie nicht im Kreis (${immerAlt.z.reloads}, ${nochmal.z.reloads}, ${nochmal.z.hinweise.length})`, immerAlt.z.reloads === 1 && nochmal.z.reloads === 0 && nochmal.z.hinweise.length === 0);

    // Was offen oder angefangen ist, bleibt – auch wenn niemand hinschaut.
    for (const was of [".ist-formular", "form.adm-turnier-form", ".adm-woche-editor", ".adm-merk-leiste:not([hidden])", ".adm-sp-sammel:not([hidden])", "dialog[open]"]) {
      const f = adminKasten(); f.z.server = NEU; f.z.da.add(was);
      await f.warte(10 * 60 * 1000);
      f.z.sichtbar = "hidden"; await f.feuere("doc", "visibilitychange");
      const offen = f.z.reloads;
      f.z.da.clear();
      await f.warte(3000);
      pruefe(`admin-version.js lässt ${was} stehen und lädt danach (${offen}, ${f.z.reloads})`, offen === 0 && f.z.reloads === 1);
    }
    {
      // Ein offenes Fenster: nach zwei Minuten Ruhe, und es geht wieder auf.
      const f = adminKasten(); f.z.da.add(".adm-dash-huelle"); f.window.AdminVersion.fenster(() => ({ person: "mia", spiel: null }));
      await f.feuere("doc", "visibilitychange");
      f.z.server = NEU;
      await f.warte(65 * 1000); const frueh = f.z.reloads;
      await f.warte(70 * 1000);
      const wieder = adminKasten({ diese: { ...ALT, ...NEU }, session: f.z.session });
      pruefe(`admin-version.js: Ein offenes Fenster bleibt zwei Minuten und geht danach wieder auf (${frueh}, ${f.z.reloads})`,
        frueh === 0 && f.z.reloads === 1 && wieder.window.AdminVersion.nimmFenster().person === "mia" && !wieder.window.AdminVersion.nimmFenster().person);
      // … ist darin etwas geändert, bleibt es.
      const g = adminKasten(); g.z.da.add(".adm-dash-huelle"); g.z.server = NEU;
      const notiz = { tagName: "TEXTAREA", value: "x", isConnected: true, closest: (sel) => (sel.includes(".adm-dash-huelle") ? {} : null) };
      await g.feuere("doc", "input", { target: notiz });
      await g.warte(10 * 60 * 1000); const mitNotiz = g.z.reloads;
      notiz.isConnected = false; g.z.da.clear();
      await g.warte(3000);
      pruefe(`admin-version.js: Eine angefangene Notiz im Fenster bleibt (${mitNotiz}, ${g.z.reloads})`, mitNotiz === 0 && g.z.reloads === 1);
    }
    {
      // Solange die Datenbank schreibt, nie – auch nicht im Hintergrund.
      let fertig = null;
      const f = adminKasten({ cloud: { setzeTurnier: () => new Promise((r) => { fertig = r; }), turnier: async () => null } });
      f.z.server = NEU;
      f.window.MiniCloud.setzeTurnier("x");
      await f.warte(65 * 1000);
      f.z.sichtbar = "hidden"; await f.feuere("doc", "visibilitychange");
      await f.warte(20 * 1000); const beimSchreiben = f.z.reloads;
      fertig(); await f.warte(2000); const kurzDanach = f.z.reloads;
      await f.warte(6000);
      pruefe(`admin-version.js lädt nicht neu, solange etwas gespeichert wird (${beimSchreiben}, ${kurzDanach}, ${f.z.reloads})`, beimSchreiben === 0 && kurzDanach === 0 && f.z.reloads === 1);
      const a = adminKasten({ suche: "?vorschau=https%3A%2F%2Fx" }); a.z.server = NEU;
      await a.warte(10 * 60 * 1000);
      pruefe("admin-version.js lässt das Fenster für die Anmeldung einer Vorschau in Ruhe", a.z.fragen === 0 && a.z.reloads === 0);
    }
    const adm = lies("admin.js");
    pruefe("admin.js zeigt die Version im Kopf, sagt, welches Fenster offen ist, und schützt, was es selbst schreibt",
      /if \(window\.AdminVersion\) links\.append\(window\.AdminVersion\.zeile\(\)\);/.test(adm) && /window\.AdminVersion\?\.fenster\(\(\) => \(dashboard \? \{ person: dashboard\.schluessel, spiel: dashboard\.spiel \}/.test(adm)
      && /zeigeAdmin\(nutzer, window\.AdminVersion\?\.nimmFenster\(\) \|\| \{\}\)/.test(adm) && /await ungestoert\(arbeit\(\)\);/.test(adm) && /await ungestoert\(fuehreNamenZusammen\(/.test(adm));
  }

  // Wer «belegt» meldet: die Runde (bis zur Tafel), der Live-Abend, die
  // Partie zu zweit. Und «Noch einmal» fragt pwa.js, bevor eine Runde beginnt.
  const shell = lies("game-shell.js");
  pruefe("game-shell.js meldet die Runde von «play» bis zur Tafel als belegt, und den Live-Modus immer",
    /window\.LernappBusy = \(\) => rundeLaeuft \|\| host\.dataset\.phase === "play" \|\| Boolean\(live\(\)\);/.test(shell)
    && /if \(phase === "play"\) \{\s*rundeLaeuft = true;/.test(shell)
    && /host\.dataset\.phase = "over";\s*rundeLaeuft = false;/.test(shell));
  pruefe("game-shell.js: «Noch einmal» übernimmt eine wartende Fassung, bevor die Runde beginnt",
    /const los = \(\) => \{[\s\S]{0,200}?if \(window\.LernappUpdate\?\.uebernimm\?\.\(\)\) return;[\s\S]{0,120}?onRestart\(\);/.test(shell));
  pruefe("zwei.js meldet Partie, Warteraum und Namensfeld als belegt",
    /window\.LernappBusy = \(\) => \["computer", "duell", "lobby", "name"\]\.includes\(S\.ansicht\);/.test(lies("zwei.js")));
  pruefe("live.js meldet den Live-Abend als belegt", /window\.LernappBusy = \(\) =>/.test(lies("live.js")));
  pruefe("mini-games.js zählt die Meldungen, die unterwegs sind", /speichertGerade: \(\) => meldungenUnterwegs > 0/.test(lies("mini-games.js")));
  pruefe("turnier.js sagt, ob der Postausgang sendet", /postUnterwegs: \(\) => Boolean\(postLaeuft\)/.test(lies("turnier.js")));
  pruefe("Der Hinweis «Neue Version geladen» hat eine Regel im Stylesheet", /\n\.pwa-neu \{/.test(lies("styles.css")));
}

// --- 20e. Die Reihenfolge der Spiele (admin.js, reihenListe) ------------------
// Wie die Spiele eines Turniers und eines Wochencups dastehen, legt der Admin
// fest: t.spiele ist eine Liste, und ihre Reihenfolge gilt überall – auf der
// Turnierseite, auf der Startseite, auf /woche. Was im Browser zu prüfen ist
// (ziehen, ↑ ↓, Fokus), prüft check-spiele.mjs; hier: dass nichts unterwegs
// umsortiert.
{
  const admin = lies("admin.js");
  const css = lies("styles.css");
  const turnierJs = lies("turnier.js");
  const reihenFn = /function reihenListe\(anfang, \{ beiAenderung = \(\) => \{\} \} = \{\}\) \{([\s\S]*?)\n  \}\n/.exec(admin)?.[1] || "";
  pruefe("admin.js: reihenListe gibt die Liste, setze, dazu und weg heraus",
    /return \{\s*knoten,\s*liste: \(\) => \[\.\.\.reihe\],\s*setze\(ids\)/.test(reihenFn) && /dazu\(id\) \{ if \(!reihe\.includes\(id\)\) \{ reihe\.push\(id\)/.test(reihenFn)
    && /weg\(id\)/.test(reihenFn));
  pruefe("admin.js: Die Pfeile der Reihenfolge sagen, welches Spiel sie verschieben, und sind am Rand gesperrt",
    /aria-label", `\$\{titel\(spiel\)\} einen Platz nach oben`/.test(reihenFn) && /aria-label", `\$\{titel\(spiel\)\} einen Platz nach unten`/.test(reihenFn)
    && /hoch\.disabled = i === 0;/.test(reihenFn) && /runter\.disabled = i === reihe\.length - 1;/.test(reihenFn));
  pruefe("admin.js: Gezogen wird am Fenster, nach dem Zeiger, der angefangen hat",
    /window\.addEventListener\("pointermove", weiter\)/.test(reihenFn) && /window\.removeEventListener\("pointerup", ende\)/.test(reihenFn)
    && /ereignis\.pointerId !== start\.pointerId/.test(reihenFn) && !/setPointerCapture/.test(reihenFn));
  const formular = /function turnierFormular\([\s\S]*?\n  \}\n/.exec(admin)?.[0] || "";
  pruefe("admin.js: Das Turnierformular speichert die Spiele in der eingestellten Reihenfolge",
    /spiele: \[\.\.\.spielReihe\.liste\(\)\.filter\(\(id\) => angehakt\(\)\.includes\(id\)\), \.\.\.angehakt\(\)\.filter\(\(id\) => !spielReihe\.liste\(\)\.includes\(id\)\)\]/.test(formular)
    && /spielReihe = reihenListe\(vorlage \? \(t\.spiele \|\| \[\]\)\.filter/.test(formular));
  pruefe("admin.js: Ein Haken im Turnierformular nimmt das Spiel in die Reihenfolge auf oder heraus",
    /if \(an\) spielReihe\?\.dazu\(id\);\s*else spielReihe\?\.weg\(id\);/.test(formular));
  pruefe("admin.js: Die Reihenfolge klappt nach den Haken auf und zu – bis jemand selbst klappt",
    /reiheKopf\.addEventListener\("click", \(\) => \{ vonHand = true; \}\);/.test(formular)
    && /if \(!vonHand\) reiheTeil\.open = l\.length > 0 && l\.length <= 10;/.test(formular));
  pruefe("admin.js: Ein Preset bringt seine Reihenfolge mit",
    /spielReihe\.setze\(\[\.\.\.w\.spiele\.filter\(\(id\) => angehakt\(\)\.includes\(id\)\)/.test(formular));
  const woche = /function baueWochencup\([\s\S]*?\n  \}\n/.exec(admin)?.[0] || "";
  pruefe("admin.js: Der Wochencup hat «Reihenfolge», solange die Woche nicht vorbei ist – auch wenn schon gespielt wurde",
    /if \(lage !== "beendet"\) \{\s*if \(!gesperrt\) \{[\s\S]*?\}\s*if \(wochenSpiele\(t\)\.length > 1\) \{\s*aktionen\.append\(knopf\("Reihenfolge", "adm-knopf-hell adm-knopf-klein adm-woche-reihe-knopf"/.test(woche));
  pruefe("admin.js: Die Reihenfolge des Wochencups speichert mit Bonusspiel (das zuletzt bleibt)",
    /function reihenEditor\(x\) \{[\s\S]*?reihenListe\(wochenSpiele\(t\)\)[\s\S]*?wochenTurnier\(w, reihe\.liste\(\), \{ bonus, vorher: t \}\)/.test(woche));
  pruefe("admin.js: «Spiele ändern» im Wochencup lässt die eingestellte Reihenfolge stehen",
    /const bisher = wochenSpiele\(t\)\.filter\(\(id\) => gewaehlt\.has\(id\)\);\s*const spiele = \[\.\.\.bisher, /.test(woche));
  pruefe("turnier.js nimmt die Spiele in der Reihenfolge des Turniers",
    /reihenfolge: spiele,/.test(turnierJs) && !/t\.spiele(\.filter\([^)]*\))?\.sort\(/.test(turnierJs) && !/\[\.\.\.t\.spiele\]\.sort\(/.test(turnierJs));
  pruefe("styles.css: Der Griff der Reihenfolge lässt den Finger ziehen, statt zu scrollen",
    /\.adm-reihe-griff \{[^}]*touch-action: none;[^}]*\}/.test(css) && /\.adm-reihe-zeile\.ist-gezogen \{/.test(css)
    && /\.adm-reihe-hoch:disabled|\.adm-reihe-runter:disabled/.test(css));
}

// --- 20f. Kreidebahn: kein Kreis «Maus hier» -----------------------------------
// Die Maus zeichnet, wo auch immer sie steht; ein Kreis an einer Stelle
// führte Neue in die Irre. Mit dem Finger bleibt er (check-spiele.mjs prüft
// das Bild).
{
  const kreide = lies("kreidebahn.js");
  pruefe("kreidebahn.js zeichnet den Hinweis für Neue nur bei Berührung, nie «Maus hier»",
    /function zeichneHilfe\(stiftRel\) \{\s*if \(!state\.beruehrung\) return;/.test(kreide) && !/Maus hier/.test(kreide.replace(/\/\/.*$/gm, "")));
}

// --- 20g. Wochencup: nie in einer Woche gefangen -------------------------------
// Auf der Seite einer anderen als der laufenden Woche (eine davor, eine
// geplante) steht im Kopf der Weg zur laufenden, und im Fenster der Wertung
// steht sie vorne in der Leiste – samt den Wochen dazwischen. Bis Dezember
// 2026 zeigte die Leiste nur die Woche der Seite und die davor: In KW 49, der
// ersten, gab es gar keine, und keinen Weg zurück.
{
  const tn = lies("turnier.js");
  const css = lies("styles.css");
  const kopf = /function wochenKopf\(woche\) \{([\s\S]*?)\n  \}\n/.exec(tn)?.[1] || "";
  pruefe("turnier.js: Im Kopf einer anderen Woche steht der Weg zur laufenden",
    /const aktuell = el\("a", "wc-aktuell"\);\s*aktuell\.hidden = woche\.id === jetzt\.id;/.test(kopf) && /aktuell\.href = heimLink\(jetzt\.id\);/.test(kopf)
    && /block\.append\(zeile, aktuell, sieger, wertung, liste\);/.test(kopf));
  pruefe("turnier.js: Dort weicht der Sieger der Woche davor dem Weg zur laufenden",
    /wc\.sieger\.hidden = !wc\.aktuell\.hidden;/.test(tn));
  pruefe("turnier.js: Im Fenster steht die laufende Woche immer in der Leiste, mit den Wochen dazwischen",
    /const fremd = Boolean\(woche && jetztWoche\.id !== woche\.id\);/.test(tn)
    && /const ids = \[\.\.\.new Set\(\[\.\.\.\(fremd \? \[jetztWoche\.id\] : \[\]\), woche\.id,/.test(tn)
    && /if \(fremd && wid === jetztWoche\.id\) \{\s*const weg = el\("a", "tn-woche-knopf ist-jetzt"\);\s*weg\.href = heimLink\(wid\);/.test(tn)
    && /vergangeneWochen\(fremd \? jetztWoche : woche\)/.test(tn));
  pruefe("styles.css: Der Weg zur laufenden Woche hat seine Regeln (Kopf und Leiste)",
    /\n\.wc-aktuell \{/.test(css) && /\n\.wc-aktuell\[hidden\] \{ display: none; \}/.test(css) && /\n\.tn-woche-knopf\.ist-jetzt \{[^}]*text-decoration: none;/.test(css));
}

// --- 20h. Kreidebahn: die Tafel rechnet vor -------------------------------------
// Gleich unter den Punkten steht die Rechnung wie auf einem Kassenzettel
// (showResult, rechnung): «87 m am Boden 87 / 22 m in der Luft × 2 + 44 /
// zusammen 131» – damit man sieht, dass die Luft doppelt zählt. Sie geht
// immer auf (die Luft nie mehr als die halben Punkte). Die Spitze in km/h
// steht seit Dezember 2026 nicht mehr da (check-spiele.mjs prüft die Tafel
// im Lauf, und in allen Grössen).
{
  const kreide = lies("kreidebahn.js");
  const shellJs = lies("game-shell.js");
  const css = lies("styles.css");
  const ende = /function finish\(\) \{([\s\S]*?)\n  \}\n/.exec(kreide)?.[1] || "";
  pruefe("kreidebahn.js: Die Tafel zeigt die Rechnung Boden + Luft × 2, und sie geht auf",
    /const luft = Math\.max\(0, Math\.min\(Math\.floor\(S\.luft \+ 1e-9\), Math\.floor\(punkte \/ 2\)\)\);/.test(ende)
    && /const boden = punkte - 2 \* luft;/.test(ende)
    && ende.includes("{ was: `${boden} m am Boden`, punkte: boden },")
    && ende.includes('{ was: `${luft} m in der Luft`, mal: "× 2", punkte: 2 * luft },'));
  pruefe("kreidebahn.js: Auf der Tafel steht keine Spitze in km/h mehr",
    ende.length > 0 && !/km\/h|S\.spitze/.test(ende.replace(/\/\/.*$/gm, "")));
  pruefe("game-shell.js: showResult setzt eine Rechnung gleich unter die Zahl, mit «zusammen»",
    /function showResult\(\{[^}]*rechnung = null \}\)/.test(shellJs)
    && /const kasse = el\("div", "cm-result-rechnung"\);/.test(shellJs) && shellJs.includes('el("span", "cm-rechnung-was cm-rechnung-summe", "zusammen")')
    && shellJs.indexOf('"cm-result-rechnung"') > shellJs.indexOf('el("p", "cm-result-score"') && shellJs.indexOf('"cm-result-rechnung"') < shellJs.indexOf('el("p", "cm-result-detail")'));
  pruefe("styles.css: Die Rechnung hat ihre Regeln, auch auf der flachen Tafel",
    /\n\.cm-result-rechnung \{[^}]*display: grid;/.test(css) && /\n\.cm-rechnung-mal \{/.test(css) && /\n\.cm-rechnung-summe \{/.test(css)
    && /\.cm-panel:has\(\.cm-result-rechnung\) \{\s*grid-template-areas:[^}]*"rekord liste"\s*"rechnung liste"\s*"detail liste"/.test(css)
    && /\.cm-result-rechnung \{ grid-area: rechnung;/.test(css)
    && !/"rechnung liste"/.test(css.replace(/\.cm-panel:has\(\.cm-result-rechnung\) \{[^}]*\}/, "")));
}

// --- 20i. Blätter im Strom: die Regel in Worten ---------------------------------
// Das Startbild zeigte bis Dezember 2026 nur zwei Bilder, beide mit der
// Antwort «rechts» – Spieler meldeten, die Regel sei nicht klar. Jetzt steht
// unter jedem Beispiel, worauf es bei dieser Farbe ankommt, und ein Pfeil,
// wohin dort gewischt wird; das grüne zeigt nach links (check-spiele.mjs
// prüft das Startbild im Browser).
{
  const bl = lies("blaetter.js");
  const css = lies("styles.css");
  pruefe("blaetter.js: Das Startbild sagt die Regel in Worten, je mit Pfeil",
    bl.includes('"Die Farbe sagt dir, wohin du wischst:"')
    && bl.includes('{ sorte: "treibt", dreh: 0, wisch: 0, farbe: "Orange", regel: "wohin es schwimmt" },')
    && bl.includes('{ sorte: "zeigt", dreh: 270, wisch: 180, farbe: "Grün", regel: "wohin die Spitze zeigt" },')
    && /const pfeil = shell\.el\("span", "bs-demo-wisch"\);/.test(bl) && !bl.includes("wo die Blätter hinwollen"));
  pruefe("styles.css: Regeltext und Pfeil haben ihre Regeln, quer steht der Text neben dem Wasser",
    /\n\.bs-demo-fall \{/.test(css) && /\n\.bs-demo-wisch \{/.test(css) && /\n\.bs-demo-farbe \{/.test(css)
    && /@media \(orientation: landscape\) and \(max-height: 520px\) \{\s*\.bs-demo \{ align-items: center; \}\s*\.bs-demo-fall \{ flex-direction: row;/.test(css)
    && css.indexOf("\n.bs-demo-chip {") < css.indexOf(".bs-demo-chip { width: clamp(112px"));
}

// --- 20j. Replays: nur der Lauf zur Zahl in der Liste --------------------------
// Im Dezember 2026 stand im Wochencup 326, und das Replay daneben zeigte 223:
// Der Lauf eines Turniers ging einmal hinaus, ohne dass jemand darauf
// wartete – wer gleich nach der Runde die Seite verliess, nahm ihn mit.
// Jetzt wartet er im Postausgang der Läufe, bis er oben ist, und ein Replay
// zeigt nur den Lauf mit genau der Zahl aus der Liste (cloud.js,
// turnierLauf; test-rules.mjs spielt es im Emulator durch).
{
  const tj = lies("turnier.js");
  const cj = lies("cloud.js");
  const gj = lies("geist.js");
  const runde = tj.slice(tj.indexOf("async function postRunde()"), tj.indexOf("function mitPost("));
  pruefe("turnier.js: Der Lauf einer Runde kommt in den Postausgang der Läufe, bevor die Runde dort verschwindet",
    tj.includes('const LAEUFE_KEY = "mini.turnier.laeufe";')
    && /laufVormerken\(auftrag\);\s*postAendern\(id, \(\) => null\);\s*postMelde\(auftrag, \{ stand \}\);/.test(runde)
    && !/speichereTurnierGeist/.test(runde));
  pruefe("turnier.js: Der Postausgang schickt auch die Läufe, und ein Lauf geht erst weg, wenn er oben ist oder abgewiesen",
    /await postRunde\(\);\s*await laeufeHinaus\(\);/.test(tj)
    && /await wolke\.speichereTurnierGeist\(lauf\.turnier, \{[^}]*\}\);\s*laufErledigt\(lauf\);\s*\} catch \(fehler\) \{\s*if \(amNetz\(fehler\)\) return;/.test(tj)
    && /\(postLesen\(\)\.length \|\| wartendeLaeufe\(\)\.length\)\) postSenden\(\)/.test(tj));
  pruefe("cloud.js: turnierLauf gibt nur einen Lauf mit genau der Zahl – aus dem Turnier oder, aus seiner Zeit, aus der Hall of Fame",
    /async function turnierLauf\(t, game, spieler, \{ punkte, level = "" \} = \{\}\)/.test(cj)
    && cj.includes("if (gehoert(hier) && hier.punkte === zahl) return hier;")
    && cj.includes("if (gehoert(ewig) && ewig.punkte === zahl && ewig.ms >= vonMs && ewig.ms <= bisMs) return ewig;")
    && /turnierGeist, speichereTurnierGeist, turnierLauf,/.test(cj));
  pruefe("mini-games.js: Der ▶ in den Listen nur beim Lauf zur Zahl – im Turnier wie in der Hall of Fame",
    /cloud\(\)\.turnierLauf\(t, spiel, spieler, \{ punkte: punkte\[spieler\], level: fassungsFrage\(spiel\) \}\)/.test(miniJs)
    && miniJs.includes(".filter((g) => g && passtFassung(spiel, g.level));")
    && miniJs.includes("(level === art.fassung || Boolean(art.auch?.includes(level)))")
    && miniJs.includes("(await abspielbareLaeufe(spiel, wer, { punkte })).filter((g) => g.punkte === punkte[g.spieler])")
    && tj.includes("{ aus: t.id, turnier: t }") && /aus: t\.id,\s*turnier: t,/.test(tj));
  pruefe("geist.js: Zuschauen und Gegner nur mit dem Lauf zur Zahl (der Adminbereich darf auch einen früheren zeigen)",
    /cloud\(\)\.turnierLauf\(t, spiel, spieler, \{ punkte: eintrag\.punkte, level: frage \}\)/.test(gj)
    && gj.includes("if (geist && !passt(geist)) geist = null;")
    && gj.includes("if (eintrag && eintrag.punkte !== geist.punkte) geist = null;")
    && gj.includes("{ streng: !ausAdmin }")
    && /cloud\(\)\.turnierLauf\(t, spiel, eintrag\.spieler, \{ punkte: eintrag\.punkte, level: fassung \}\)/.test(gj));
}

// --- 20k. Anschauen: spulen, anhalten, halbes und doppeltes Tempo --------------
// Eine Uhr für den Lauf (geist.js, zuschauer): Die Spiele fragen ohnehin nur
// sie (zeit, jetzt, stand, seit). Zurück fängt das Spiel über nochmal von
// vorn an, und los() startet die Uhr am Ziel. Die Uhr oben geht mit
// (game-shell.js, laufUhr); check-spiele.mjs spult die Kreidebahn im Browser.
{
  const gj = lies("geist.js");
  const shellJs = lies("game-shell.js");
  const css = lies("styles.css");
  pruefe("geist.js: Die Uhr des Laufs kennt Tempo, Anhalten und Spulen, und los() beginnt am Ziel",
    gj.includes("const zeit = () => (!z.t0 ? 0 : z.halt ? z.basis : z.basis + (performance.now() - z.anker) * z.tempo);")
    && /los\(\) \{\s*z\.t0 = performance\.now\(\);\s*stelleUhr\(z\.ab \?\? 0\);\s*z\.ab = null;/.test(gj)
    && /z\.ab = ziel;\s*tafel\.hidden = true;\s*if \(nochmal\) nochmal\(\);/.test(gj)
    && gj.includes("const TEMPI = [0.5, 1, 2];"));
  pruefe("geist.js: Unten steht die Steuerung (anhalten, Balken, Zeit, ½× 1× 2×), und Tipps auf sie gehören nicht dem Spiel",
    /steuer\.append\(halten, balken, uhrText, tempoWahl\);/.test(gj) && gj.includes('balken.type = "range";')
    && /const FREI = "[^"]*\.gz-steuer[^"]*";/.test(gj));
  pruefe("geist.js: Der Balken springt an die gewählte Stelle – auch mit den Pfeiltasten, ohne Ziehen",
    /balken\.addEventListener\("input", \(\) => \{\s*gewollt = Number\(balken\.value\);/.test(gj)
    && /const ziel = gewollt \?\? Number\(balken\.value\);/.test(gj) && /if \(ziel !== zuletztZiel\) \{/.test(gj));
  pruefe("game-shell.js: Die Uhr oben geht beim Anschauen mit dem Lauf",
    /const rest = lauf === null \? Math\.max\(0, endsAt - Date\.now\(\)\) : Math\.max\(0, duration - lauf\);/.test(shellJs)
    && /laufUhr: \(\) => \(laufUhrHier \? laufUhrHier\(\) : null\),/.test(gj));
  pruefe("styles.css: Die Steuerung liegt unten über der Tafel, und schmal fällt nur die Zeit weg",
    /\n\.gz-steuer \{[^}]*z-index: 8;[^}]*\}/.test(css) && /\n\.gz-tempo\[aria-pressed="true"\]/.test(css)
    && /@media \(max-width: 359px\) \{\s*\.gz-steuer \{ gap: 6px; \}\s*\.gz-uhr \{ display: none; \}\s*\}/.test(css));
}

// --- 20l. Das Widget des Admins (netlify/functions/widget/widget.mjs) ----------
// Die Aktivität auf einen Blick für den Startbildschirm (android/): wer gerade
// spielt, die letzten Spieler, die Lesevorgänge und die Spitze des
// Wochencups – ohne Netlify und ohne Netz. Nachgemacht sind Google (die
// Schlüssel von Firebase, das Dienstkonto, Cloud Monitoring), Firestore und
// die Realtime Database; echt sind die Prüfung des ID-Tokens und die
// Rechnungen.
{
  const widget = await import(new URL("../netlify/functions/widget/widget.mjs", import.meta.url));
  const nutzung = await import(new URL("../netlify/functions/nutzung.mjs", import.meta.url));
  const { SPIELE: WIDGET_SPIELE } = await import(new URL("../netlify/functions/widget/spiele.mjs", import.meta.url));
  const seiten = await import(new URL("./seiten-bauen.mjs", import.meta.url));
  const RSA = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
  const b64url = (bytes) => Buffer.from(bytes).toString("base64url");
  const firebase = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const konto = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", firebase.publicKey);
  const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey("pkcs8", konto.privateKey)).toString("base64").match(/.{1,64}/g).join("\n")}\n-----END PRIVATE KEY-----\n`;
  const signiere = async (kopf, inhalt) => {
    const vorne = `${b64url(Buffer.from(JSON.stringify(kopf)))}.${b64url(Buffer.from(JSON.stringify(inhalt)))}`;
    return `${vorne}.${b64url(new Uint8Array(await crypto.subtle.sign(RSA.name, firebase.privateKey, Buffer.from(vorne))))}`;
  };
  const s = Math.floor(Date.now() / 1000);
  const idToken = (mehr = {}) => signiere({ alg: "RS256", kid: "w1", typ: "JWT" }, {
    iss: "https://securetoken.google.com/games-a0cd4", aud: "games-a0cd4", sub: "admin-uid", auth_time: s - 60, iat: s - 60, exp: s + 3000,
    email: "alain.sc2@gmail.com", email_verified: true, ...mehr,
  });
  const MIN = 60 * 1000;
  const jetzt = Date.now();
  const FS = "https://firestore.googleapis.com/v1/projects/games-a0cd4/databases/(default)/documents";
  const RTDB = "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app";
  const woche = seiten && (await import(new URL("../netlify/edge-functions/turnier-vorschau.js", import.meta.url))).wochenKennung(jetzt);
  // Firestore-Werte, wie REST sie schickt.
  const fsWert = (v) => (typeof v === "string" ? { stringValue: v } : typeof v === "boolean" ? { booleanValue: v }
    : Array.isArray(v) ? { arrayValue: { values: v.map(fsWert) } }
    : v && typeof v === "object" ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, w]) => [k, fsWert(w)])) } }
    : Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v });
  const fsDoc = (pfad, daten) => ({ name: `projects/games-a0cd4/databases/(default)/documents${pfad}`, fields: Object.fromEntries(Object.entries(daten).map(([k, v]) => [k, fsWert(v)])) });

  // Die Runden: Eva zuletzt (zweimal, einmal klein geschrieben), dann Tom im
  // Turnier, dann Lea, dann Max – drei Namen zeigt das Widget.
  const runden = [
    { game: "chalkTrack", name: "Eva", punkte: 326, zeitMs: jetzt - 2 * MIN, quelle: "" },
    { game: "towerStack", name: "eva ", punkte: 12, zeitMs: jetzt - 4 * MIN, quelle: "" },
    { game: "towerStack", name: "Tom", punkte: 22, zeitMs: jetzt - 9 * MIN, quelle: "turnier" },
    { game: "tileMemory", name: "Lea", punkte: 31, zeitMs: jetzt - 60 * MIN, quelle: "live" },
    { game: "tileMemory", name: "Max", punkte: 5, zeitMs: jetzt - 90 * MIN, quelle: "" },
  ];
  // Der Wochencup: zwei Spiele, Wochenpunkte. Kreidebahn: Ana 200 (100),
  // Ben 150 (75), Cleo 100 (50); Turmbau: Ben 40 (100), Ana 10 (25), Dora
  // 30 (75); ein alter offener Versuch ohne Ergebnis zählt nicht.
  const eintraege = [
    { game: "chalkTrack", name: "Ana", punkte: 200, updatedAtMs: jetzt - 50 * MIN, offen: false },
    { game: "chalkTrack", name: "ben", punkte: 120, updatedAtMs: jetzt - 40 * MIN, offen: false },
    { game: "chalkTrack", name: "Ben", punkte: 150, updatedAtMs: jetzt - 30 * MIN, offen: false },
    { game: "chalkTrack", name: "Cleo", punkte: 100, updatedAtMs: jetzt - 20 * MIN, offen: false },
    { game: "towerStack", name: "Ben", punkte: 40, updatedAtMs: jetzt - 20 * MIN, offen: false },
    { game: "towerStack", name: "Ana", punkte: 10, updatedAtMs: jetzt - 20 * MIN, offen: false },
    { game: "towerStack", name: "Dora", punkte: 30, updatedAtMs: jetzt - 10 * MIN, offen: false },
    { game: "towerStack", name: "Emil", punkte: 0, updatedAtMs: jetzt - 90 * MIN, offen: true },
  ];
  const gefragt = { firestore: [], rtdb: [] };
  let cupDa = true;
  let rtdbStatus = 200;
  const echtesFetch = globalThis.fetch;
  globalThis.fetch = async (adresse, optionen = {}) => {
    const url = new URL(String(adresse));
    const json = (daten, status = 200, kopf = {}) => new Response(JSON.stringify(daten), { status, headers: { "content-type": "application/json", ...kopf } });
    if (url.href === "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com") {
      return json({ keys: [{ ...jwk, kid: "w1", alg: "RS256", use: "sig" }] }, 200, { "cache-control": "public, max-age=19000" });
    }
    if (url.href === "https://oauth2.googleapis.com/token") return json({ access_token: "zugang-w", expires_in: 3599 });
    if (url.origin === "https://monitoring.googleapis.com") {
      const frage = Object.fromEntries(url.searchParams);
      if (!/read_ops_count/.test(frage.filter)) return json({});
      const von = Date.parse(frage["interval.startTime"]);
      const bis = Date.parse(frage["interval.endTime"]);
      const periode = Number.parseInt(frage["aggregation.alignmentPeriod"], 10) * 1000;
      const points = [];
      if (periode === 3600000) for (let t = von + periode; t <= bis; t += periode) points.push({ interval: { endTime: new Date(t).toISOString() }, value: { int64Value: "100" } });
      else points.push({ interval: { endTime: new Date(bis).toISOString() }, value: { int64Value: "7" } });
      return json({ timeSeries: [{ points }] });
    }
    if (url.origin === RTDB) {
      gefragt.rtdb.push(url.pathname);
      if (rtdbStatus !== 200) return json({ error: "kaputt" }, rtdbStatus);
      if (url.pathname === "/amSpielen.json") {
        return json({
          mini_aaaaaaaaaa: { name: "Eva", spiel: "chalkTrack", lebt: jetzt - 10000, p: 120 },
          mini_bbbbbbbbbb: { name: "Alt", spiel: "chalkTrack", lebt: jetzt - 5 * MIN },
          mini_cccccccccc: { name: "Lea", spiel: "tileMemory", lebt: jetzt - 70000, fertig: true, p: 31 },
          mini_dddddddddd: { name: "Fremd", spiel: "gibtEsNicht", lebt: jetzt },
          mini_eeeeeeeeee: { name: "eva", spiel: "chalkTrack", lebt: jetzt - 5000 },
        });
      }
      if (url.pathname === `/turnierAmSpielen/${woche}.json`) return json({ mini_ffffffffff: { name: "Tom", spiel: "towerStack", lebt: jetzt + 20000 } });
      return json(null);
    }
    if (url.href.startsWith(FS)) {
      const pfad = decodeURIComponent(url.pathname).replace("/v1/projects/games-a0cd4/databases/(default)/documents", "");
      const koerper = optionen.body ? JSON.parse(optionen.body) : null;
      gefragt.firestore.push({ pfad, auth: new Headers(optionen.headers).get("authorization"), koerper, suche: url.search });
      if (pfad === ":runQuery") {
        const bis = Number(koerper.structuredQuery.where.fieldFilter.value.integerValue);
        return json(runden.filter((r) => r.zeitMs <= bis).sort((a, b) => b.zeitMs - a.zeitMs)
          .slice(0, koerper.structuredQuery.limit).map((r, i) => ({ document: fsDoc(`/miniRunden/r${i}`, r), readTime: "x" })));
      }
      if (pfad === ":runAggregationQuery") return json([{ result: { aggregateFields: { runden: { integerValue: "42" } } }, readTime: "x" }]);
      if (pfad === `/miniTurniere/${woche}`) {
        return cupDa ? json(fsDoc(pfad, { name: "Wochencup KW 51", spiele: ["chalkTrack", "towerStack"], wertung: "punkte", endeMs: jetzt + 3 * 24 * 60 * MIN })) : json({ error: { code: 404 } }, 404);
      }
      if (pfad === `/miniTurniere/${woche}/eintraege`) return json({ documents: eintraege.map((e, i) => fsDoc(`${pfad}/e${i}`, e)) });
      if (pfad === `/miniTurniere/${woche}/live`) return json({});
      return json({ error: { code: 404 } }, 404);
    }
    return json({}, 404);
  };
  const umgebung = { NUTZUNG_KONTO: process.env.NUTZUNG_KONTO, NUTZUNG_SCHLUESSEL: process.env.NUTZUNG_SCHLUESSEL };
  const frage = async (token, methode = "GET") => {
    const antwort = await widget.default(new Request("https://games.alae.app/api/widget", { method: methode, headers: token ? { authorization: `Bearer ${token}` } : {} }));
    return { status: antwort.status, daten: await antwort.json(), kopf: antwort.headers };
  };
  try {
    nutzung.vergiss();
    delete process.env.NUTZUNG_KONTO;
    delete process.env.NUTZUNG_SCHLUESSEL;
    pruefe("Widget: Ohne Anmeldung gibt es nichts (401)", (await frage("")).status === 401);
    pruefe("Widget: Ein anderer Angemeldeter bekommt nichts (403)", (await frage(await idToken({ email: "jemand@example.com" }))).status === 403);
    pruefe("Widget: Nur GET (405)", (await frage(await idToken(), "POST")).status === 405);
    pruefe("Widget: Vor der Anmeldung wird nichts gelesen", gefragt.firestore.length === 0 && gefragt.rtdb.length === 0);

    const token = await idToken();
    const da = await frage(token);
    const d = da.daten;
    pruefe(`Widget: Der Admin bekommt alle vier Teile (${da.status} ${JSON.stringify(d).slice(0, 200)})`,
      da.status === 200 && d.stand > 0 && d.live && d.zuletzt && d.datenbank && d.wochencup && da.kopf.get("cache-control") === "no-store");
    pruefe("Widget: Firestore liest mit dem Token des Admins – die Function hat keine eigenen Rechte",
      gefragt.firestore.length >= 4 && gefragt.firestore.every((f) => f.auth === `Bearer ${token}`));
    const q = gefragt.firestore.find((f) => f.pfad === ":runQuery")?.koerper?.structuredQuery;
    pruefe("Widget: Die letzten 20 Runden, die jüngste zuerst, keine aus der Zukunft (miniRunden)",
      q?.from?.[0]?.collectionId === "miniRunden" && q.limit === 20 && q.orderBy?.[0]?.direction === "DESCENDING" && q.orderBy[0].field.fieldPath === "zeitMs"
      && q.where.fieldFilter.op === "LESS_THAN_OR_EQUAL" && Math.abs(Number(q.where.fieldFilter.value.integerValue) - (jetzt + 5 * MIN)) < 5000);
    pruefe(`Widget: Drei Namen, je mit ihrer letzten Runde – «eva» ist Eva (${JSON.stringify(d.zuletzt)})`,
      JSON.stringify(d.zuletzt.spieler.map((p) => [p.name, p.spiel, p.punkte, p.einheit, p.wo])) === JSON.stringify([
        ["Eva", "Kreidebahn", 326, "Punkte", ""], ["Tom", "Turmbau", 22, "Blöcke", "Turnier"], ["Lea", "Kacheln-Knobeln", 31, "Kacheln", "Multiplayer"],
      ]) && d.zuletzt.spieler[0].zeitMs === jetzt - 2 * MIN);
    const zaehlung = gefragt.firestore.find((f) => f.pfad === ":runAggregationQuery")?.koerper?.structuredAggregationQuery;
    const ab = Number(zaehlung?.structuredQuery?.where?.compositeFilter?.filters?.[0]?.fieldFilter?.value?.integerValue);
    pruefe("Widget: Die Runden von heute gezählt, nicht gelesen – ab Mitternacht in Zürich",
      d.zuletzt.rundenHeute === 42 && zaehlung?.aggregations?.[0]?.count && ab === widget.mitternacht("Europe/Zurich", jetzt) && ab <= jetzt && jetzt - ab < 24 * 60 * MIN);
    pruefe(`Widget: Live – wer spielt, wer eben fertig ist, im Wochencup; kein Alter, kein fremdes Spiel, kein Name doppelt (${JSON.stringify(d.live)})`,
      JSON.stringify(d.live.spielen.map((p) => [p.name, p.spiel, p.punkte, p.pause, p.wo])) === JSON.stringify([
        ["Eva", "Kreidebahn", 120, false, ""], ["Tom", "Turmbau", null, false, "Wochencup"], ["Lea", "Kacheln-Knobeln", 31, true, ""],
      ]) && gefragt.rtdb.includes("/amSpielen.json") && gefragt.rtdb.includes(`/turnierAmSpielen/${woche}.json`));
    pruefe(`Widget: Der Wochencup – Wochenpunkte, ein Name eine Person, ein alter Versuch ohne Ergebnis zählt nicht (${JSON.stringify(d.wochencup)})`,
      d.wochencup.id === woche && d.wochencup.name === "Wochencup KW 51" && d.wochencup.kurz === `KW ${Number(woche.slice(-2))}` && d.wochencup.personen === 4
      && JSON.stringify(d.wochencup.spitze) === JSON.stringify([{ platz: 1, name: "Ben", wert: "175" }, { platz: 2, name: "Ana", wert: "125" }, { platz: 3, name: "Dora", wert: "75" }]));
    const eintragsFrage = gefragt.firestore.find((f) => f.pfad === `/miniTurniere/${woche}/eintraege`);
    pruefe("Widget: Von den Einträgen nur die Felder, die die Wertung braucht",
      /mask\.fieldPaths=game/.test(eintragsFrage?.suche || "") && /mask\.fieldPaths=punkte/.test(eintragsFrage.suche) && !/fieldPaths=spieler/.test(eintragsFrage.suche));
    pruefe(`Widget: Ohne Dienstkonto sagt der Teil Datenbank, was fehlt – die anderen sind trotzdem da (${JSON.stringify(d.datenbank)})`,
      /NUTZUNG_KONTO/.test(d.datenbank.fehler || "") && !d.zuletzt.fehler && !d.wochencup.fehler && !d.live.fehler);

    process.env.NUTZUNG_KONTO = "nutzung@games-a0cd4.iam.gserviceaccount.com";
    process.env.NUTZUNG_SCHLUESSEL = pem;
    nutzung.vergiss();
    const mitDb = (await frage(token)).daten.datenbank;
    pruefe(`Widget: Die Lesevorgänge von heute und gestern, mit dem Kontingent und seit wann (${JSON.stringify(mitDb)})`,
      mitDb.heute?.lesen > 0 && [2300, 2400, 2500].includes(mitDb.gestern?.lesen) && mitDb.kontingent?.lesen === 50000
      && mitDb.tag === nutzung.tagIn(Date.now()) && mitDb.abMs === widget.mitternacht("America/Los_Angeles", Date.now()));

    rtdbStatus = 500;
    cupDa = false;
    const halb = (await frage(token)).daten;
    pruefe(`Widget: Geht ein Teil schief, sagt er es – ohne Wochencup steht «fehlt» (${JSON.stringify({ live: halb.live, cup: halb.wochencup })})`,
      /500/.test(halb.live.fehler || "") && halb.wochencup.fehlt === true && halb.zuletzt.spieler.length === 3);
  } finally {
    globalThis.fetch = echtesFetch;
    for (const [name, wert] of Object.entries(umgebung)) {
      if (wert === undefined) delete process.env[name];
      else process.env[name] = wert;
    }
    nutzung.vergiss();
  }

  // Die Rechnungen für sich.
  const zh = (iso) => widget.mitternacht("Europe/Zurich", Date.parse(iso));
  pruefe("Widget: Mitternacht in Zürich, auch an den Tagen der Umstellung",
    zh("2026-03-29T12:00:00Z") === Date.parse("2026-03-28T23:00:00Z") && zh("2026-03-30T12:00:00Z") === Date.parse("2026-03-29T22:00:00Z")
    && zh("2026-10-25T20:00:00Z") === Date.parse("2026-10-24T22:00:00Z") && zh("2026-12-15T22:59:00Z") === Date.parse("2026-12-14T23:00:00Z")
    && widget.mitternacht("America/Los_Angeles", Date.parse("2026-11-01T12:00:00Z")) === Date.parse("2026-11-01T07:00:00Z"));
  const zwei = [
    { game: "a", name: "Ana", punkte: 10, updatedAtMs: 1 }, { game: "a", name: "Ben", punkte: 10, updatedAtMs: 2 }, { game: "a", name: "Cleo", punkte: 5, updatedAtMs: 3 },
    { game: "b", name: "Cleo", punkte: 8, updatedAtMs: 1 }, { game: "b", name: "Ana", punkte: 4, updatedAtMs: 2 },
  ];
  const platz = widget.gesamtwertung({ spiele: ["a", "b"], wertung: "platz" }, zwei, []);
  const prozent = widget.gesamtwertung({ spiele: ["a", "b"], wertung: "prozent" }, zwei, []);
  const mitNullen = [...zwei, { game: "a", name: "Dora", punkte: 0, updatedAtMs: Date.now() }, { game: "b", name: "Ben", punkte: 0, updatedAtMs: 3 }];
  pruefe("Widget: Wer nur begonnen oder 0 Punkte hat, steht in keiner Wertung (wie mini-games.js, ohneErgebnis)",
    JSON.stringify(widget.rangliste(mitNullen.filter((e) => e.game === "b")).map((e) => e.name)) === JSON.stringify(["Cleo", "Ana"])
    && JSON.stringify(widget.gesamtwertung({ spiele: ["a", "b"], wertung: "platz" }, mitNullen, [])) === JSON.stringify(platz));
  // Platz: Ana (1 und 2) 1,5; Ben (1) 1; Cleo (3 und 1) 2. Prozent: Ana
  // (100, 50) 75; Ben (100) 100; Cleo (50, 100) 75 – bei Gleichstand vorne,
  // wer mehr gespielt hat, gleicher Platz.
  pruefe(`Widget: Platz im Schnitt und Prozent wie die Turnierseite (${JSON.stringify({ platz, prozent })})`,
    JSON.stringify(platz.map((p) => [p.platz, p.name, p.wertText])) === JSON.stringify([[1, "Ben", "1"], [2, "Ana", "1,5"], [3, "Cleo", "2"]])
    && JSON.stringify(prozent.map((p) => [p.platz, p.name, p.wertText])) === JSON.stringify([[1, "Ben", "100"], [2, "Ana", "75"], [2, "Cleo", "75"]]));
  const mitAbend = widget.gesamtwertung({ spiele: ["a"], wertung: "punkte" }, zwei.filter((e) => e.game === "a"),
    [{ id: "m1", gewicht: 2, endstand: [{ name: "Cleo", punkte: 30, platz: 1 }, { name: "Ana", punkte: 15, platz: 2 }] }, { id: "m2", gewicht: 0, endstand: [{ name: "Ben", punkte: 99, platz: 1 }] }]);
  pruefe(`Widget: Ein Multiplayer zählt mit seinem Gewicht, einer mit 0 gar nicht (${JSON.stringify(mitAbend)})`,
    JSON.stringify(mitAbend.map((p) => [p.platz, p.name, p.wertText])) === JSON.stringify([[1, "Cleo", "250"], [2, "Ana", "200"], [3, "Ben", "100"]]));

  pruefe("Widget: Die Liste der Spiele hat jedes Spiel, auch die aus dem Archiv, mit Titel und Einheit (aus seiten-bauen.mjs und highscore.js)",
    [...seiten.SPIELE, ...seiten.ARCHIV].every((sp) => WIDGET_SPIELE[sp.spiel]?.[0] === sp.titel) && Object.keys(WIDGET_SPIELE).length === seiten.SPIELE.length + seiten.ARCHIV.length
    && WIDGET_SPIELE.towerStack?.[1] === "Blöcke" && WIDGET_SPIELE.chalkTrack?.[1] === "Punkte");
  const quelle = lies("netlify/functions/widget/widget.mjs");
  pruefe("Widget: Die Function liegt unter /api/widget und fragt nach dem Projekt und der Realtime Database aus cloud.js",
    widget.config?.path === "/api/widget" && quelle.includes(`const PROJEKT = "${PROJEKT}";`)
    && quelle.includes(`const DATENBANK = "${/databaseURL: "([^"]+)"/.exec(lies("cloud.js"))?.[1]}";`));

  // Die App mit dem Widget (android/) und der Adminbereich gehören zusammen:
  // Gebaut und getestet wird sie in der CI (android.yml), hier nur, dass
  // beide Seiten dasselbe meinen.
  const APP = "android/app/src/main";
  const kontoJava = lies(`${APP}/java/app/alae/games/admin/Konto.java`);
  const manifest = lies(`${APP}/AndroidManifest.xml`);
  const verbinden = lies(`${APP}/java/app/alae/games/admin/VerbindenActivity.java`);
  const startTest = lies("android/app/src/test/java/app/alae/games/admin/StartTest.java");
  const adminQuelle = lies("admin.js");
  const webSchluessel = lies("cloud.js").match(/apiKey: "([^"]+)"/)?.[1] || "";
  pruefe("Widget-App: Der Web-Schlüssel ist der aus cloud.js",
    Boolean(webSchluessel) && kontoJava.includes(`static final String SCHLUESSEL = "${webSchluessel}";`));
  pruefe("Widget-App: fragt /api/widget auf games.alae.app und schickt zum Anmelden nach /admin?widget=verbinden – das der Adminbereich versteht",
    kontoJava.includes('static final String SEITE = "https://games.alae.app";') && kontoJava.includes('ZUSAMMENZUG = SEITE + "/api/widget";')
    && kontoJava.includes('ANMELDEN = SEITE + "/admin?widget=verbinden";') && adminQuelle.includes('new URLSearchParams(window.location.search).get("widget")')
    && adminQuelle.includes('wunsch === "fehlt"') && adminQuelle.includes("/admin?widget=fehlt"));
  const linkAdmin = /intent:\/\/verbinden#Intent;scheme=alaegamesadmin;package=\$\{WIDGET_PAKET\};`\s*\+ `S\.token=\$\{encodeURIComponent\(token\)\};S\.browser_fallback_url=/.test(adminQuelle);
  pruefe("Widget-App: Der Link von «Widget verbinden» passt zum Manifest, zur App und zu ihrem Test",
    linkAdmin && adminQuelle.includes('const WIDGET_PAKET = "app.alae.games.admin";')
    && lies("android/app/build.gradle").includes("applicationId = 'app.alae.games.admin'")
    && manifest.includes('android:host="verbinden"') && manifest.includes('android:scheme="alaegamesadmin"')
    && verbinden.includes('EXTRA_TOKEN = "token";') && startTest.includes('"intent://verbinden#Intent;scheme=alaegamesadmin;package=app.alae.games.admin;S.token="'));
  const apk = path.join(WURZEL, "downloads", "games-admin.apk");
  const apkDaten = existsSync(apk) ? readFileSync(apk) : Buffer.alloc(0);
  pruefe("Widget-App: liegt als downloads/games-admin.apk bereit, kommt mit auf die Site und nie aus dem Zwischenspeicher",
    apkDaten.length > 50000 && apkDaten[0] === 0x50 && apkDaten[1] === 0x4b
    && adminQuelle.includes('const WIDGET_APP = "/downloads/games-admin.apk";')
    && /const ORDNER = \[[^\]]*"downloads"/.test(lies("netlify/build.mjs"))
    && lies("service-worker.js").includes('wo.pathname.startsWith("/downloads/")'));
  pruefe("Widget-App: Der Schlüssel zum Signieren liegt nie im Repo",
    !readdirSync(path.join(WURZEL, "android"), { recursive: true }).some((d) => /\.(keystore|jks)$/i.test(String(d)))
    && /\*\.keystore/.test(lies("android/.gitignore")) && /\*\.jks/.test(lies("android/.gitignore")));
}

// --- 21. Die Spiele zu zweit (zwei.js) -----------------------------------------
// Eigene Seiten wie der Multiplayer, keine Spiele der Tabelle: keine
// Bestenliste, keine Bühne. Alle im selben Rahmen (zwei.js); gegen den
// Computer geht es ohne Netz, das Duell läuft über die Realtime Database
// (partie, partieCode, partieOffen).
{
  const zweiJs = lies("zwei.js");
  const ZWEI_IN_MINI = [...(miniJs.match(/const ZWEI_SPIELER = \[([\s\S]*?)\];/)?.[1] || "").matchAll(/\{ id: "([a-z]+)", seite: "([a-z]+)"/g)].map((m) => ({ id: m[1], seite: m[2] }));
  const ZWEI_IN_REGELN = [...(regeln.match(/function zweiSpielerSpiele\(\) \{\s*return \[([^\]]*)\];/)?.[1] || "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
  const EIGENE_IN_MINI = [...(miniJs.match(/const EIGENE_SPIELE = \[([\s\S]*?)\];/)?.[1] || "").matchAll(/\{ id: "([a-z]+)", seite: "([a-z]+)", titel: "([^"]+)"(?:, zwei: "([a-z]+)")?/g)].map((m) => ({ id: m[1], seite: m[2], titel: m[3], zwei: m[4] }));
  pruefe(`Die Spiele zu zweit und die eigenen sind überall dieselben: seiten-bauen.mjs (${ZWEI.length} + ${EIGENE.length}), mini-games.js (${ZWEI_IN_MINI.length} + ${EIGENE_IN_MINI.length}), firestore.rules (${ZWEI_IN_REGELN.length})`,
    ZWEI.length > 0 && ZWEI.length === ZWEI_IN_MINI.length && EIGENE.length === EIGENE_IN_MINI.length && ZWEI.length + EIGENE.length === ZWEI_IN_REGELN.length
    && [...ZWEI, ...EIGENE].every((z, i) => { const m = [...ZWEI_IN_MINI, ...EIGENE_IN_MINI][i]; return m?.seite === z.seite && ZWEI_IN_REGELN.includes(m.id); }));
  // Die eigenen Spiele: allein gespielt, ohne Bestenliste, nur dort, wo der
  // Admin sie anhakt – und der Weg hinaus führt ins Turnier zurück.
  for (const e of EIGENE) {
    const id = EIGENE_IN_MINI.find((m) => m.seite === e.seite)?.id;
    pruefe(`${e.seite} ist kein Spiel mit Bestenliste (nicht in SPIELE, nicht in miniSpiele)`, !SPIELE.some((x) => x.seite === e.seite) && !inRegeln.includes(id));
    pruefe(`${e.seite}: Die Kachel hat ein Bild (mini-games.js, ZWEI_KUNST), und es liegt da`,
      new RegExp(`\\n    ${id}\\(bild\\) \\{[\\s\\S]*?${e.gross}/kachel\\.webp`).test(miniJs) && existsSync(path.join(WURZEL, e.gross, "kachel.webp")));
    pruefe(`${e.seite}.html steht in keiner Suchmaschine`, /name="robots" content="noindex/.test(lies(`${e.seite}.html`)));
    const quelle = lies(e.js[e.js.length - 1]);
    pruefe(`${e.seite}: hinaus geht es ins Turnier oder in den Adminbereich, aus denen man kam`,
      /function hinaus\(\)/.test(quelle) && /`\/turnier\?t=\$\{encodeURIComponent\(turnier\)\}`/.test(quelle) && /miniAdmin: "zu"/.test(quelle));
  }
  // Ein eigenes Spiel, das man auch zu zweit spielt – nur an zwei Tablets, auf
  // seiner eigenen Seite im Rahmen von zwei.js, mit derselben Kennung.
  pruefe("Welches eigene Spiel eine Seite zu zweit hat, steht in seiten-bauen.mjs (zwei) und mini-games.js gleich",
    EIGENE_ZWEI.length > 0 && EIGENE.map((e) => `${e.seite}:${e.titel}:${e.zwei?.seite || ""}`).join() === EIGENE_IN_MINI.map((m) => `${m.seite}:${m.titel}:${m.zwei || ""}`).join());
  for (const z of EIGENE_ZWEI) {
    const html = lies(`${z.seite}.html`);
    pruefe(`${z.seite}.html steht in keiner Suchmaschine und trägt den Titel des Spiels`, /name="robots" content="noindex/.test(html) && html.includes(`data-titel="${z.titel}"`) && html.includes(`<title>${z.titel} `));
  }
  for (const z of [...ZWEI, ...EIGENE_ZWEI]) {
    const html = lies(`${z.seite}.html`);
    pruefe(`${z.seite}.html trägt data-page="${z.seite}" und den Platz [data-zwei]`, html.includes(`data-page="${z.seite}"`) && html.includes("data-zwei"));
    pruefe(`${z.seite}.html lädt den Rahmen vor dem Spiel, und die Realtime Database`,
      html.includes(v("zwei.js")) && z.js.every((d) => html.includes(v(d)))
      && html.indexOf("zwei.js?") < html.indexOf(`${z.js[0]}?`) && html.includes("firebase-database-compat.js"));
    pruefe(`${z.seite}.html lädt kein firebase-auth – wer spielt, meldet sich nicht an`, !html.includes("firebase-auth"));
    pruefe(`SW kennt ${z.seite}.html`, sw.includes(`"./${z.seite}.html"`));
    pruefe(`${z.seite} ist kein Spiel mit Bestenliste (nicht in SPIELE, nicht in miniSpiele)`,
      !SPIELE.some((x) => x.seite === z.seite) && !inRegeln.includes([...ZWEI_IN_MINI, ...EIGENE_IN_MINI].find((m) => m.seite === z.seite || m.zwei === z.seite)?.id));
    const quelle = lies(z.js[z.js.length - 1]);
    pruefe(`${z.js[z.js.length - 1]} meldet sich beim Rahmen an (LernappZwei.starte) und baut nur auf seiner Seite`,
      /\.starte\(\{/.test(quelle) && new RegExp(`dataset\\?\\.page !== "${z.seite}"`).test(quelle));
  }
  pruefe("zwei.js zieht mit einer Transaktion (duellZug, duellNochmal)",
    /async function duellZug[\s\S]*?\/stand`\)\.transaction\(/.test(zweiJs) && /async function duellNochmal[\s\S]*?\/stand`\)\.transaction\(/.test(zweiJs));
  pruefe("zwei.js: ein Raum hat zehn Zeichen, der Code vier Ziffern",
    /const RAUM_LAENGE = 10;/.test(zweiJs) && /const CODE_MUSTER = \/\^\[0-9\]\{4\}\$\/;/.test(zweiJs));
  pruefe("zwei.js behält Turnier und «von=admin» in jeder Adresse",
    /if \(TURNIER\) p\.set\("turnier", TURNIER\);/.test(zweiJs) && /if \(VON_ADMIN\) p\.set\("von", "admin"\);/.test(zweiJs));
  pruefe("Im Turnier meldet sich, wer wartet – und die Datenbank nimmt es weg, wenn die Verbindung abreisst",
    /function offenMelden[\s\S]*?onDisconnect\(\)\.remove\(\)/.test(zweiJs) && /function offenWeg/.test(zweiJs));
  // Auf der Startseite nur, was der Admin für die Hall of Fame angehakt hat
  // (config/miniGames, zweiSpieler) – im Turnier, was er dazunimmt.
  const baueStart = miniJs.match(/async function baueUebersicht[\s\S]*?\n  \}\n/)?.[0] || "";
  pruefe("Die Startseite zeigt die Spiele zu zweit nur, wenn sie für die Hall of Fame angehakt sind (zweiSpieler)",
    /const zweiVersprechen = zweiSpielerOffen\(\);/.test(baueStart) && /\(await zweiVersprechen\)\.forEach\(\(id\) => \{ const k = zweiKachel\(id\);/.test(baueStart)
    && /async function offeneZweiSpieler/.test(lies("cloud.js")) && /async function setzeZweiSpieler/.test(lies("cloud.js")));
  pruefe("Die Regeln kennen die Spiele zu zweit auf der Startseite (zweiSpieler, nicht in miniSpiele)",
    /"zweiSpieler"/.test(regeln.match(/function istSpieleListe[\s\S]*?hasOnly\(\[[^\]]*\]\)/)?.[0] || "")
    && /d\.zweiSpieler\.hasOnly\(zweiSpielerSpiele\(\)\)/.test(regeln));
  const adminVr = lies("admin.js");
  pruefe("Der Adminbereich hat unter den Spielen «Eigene Spiele» und «2 Spieler» – bei den Spielen (Startseite) und im Turnierformular, für jedes Spiel ohne Bestenliste",
    /function zweiZeile\(/.test(adminVr) && /bereich\.inhalt\.append\(kopf, ansichtLeiste, filter, mehr, summe, inhalt, zwei\);/.test(adminVr)
    && /spieleGruppe\.append\(zweiTitel\(/.test(adminVr) && (adminVr.match(/ohneListe\(zweiSpieler\(\), "2 Spieler", "zu zweit"\);/g) || []).length === 2
    && (adminVr.match(/ohneListe\(eigeneSpiele\(\), "Eigene Spiele", "selbst erfunden"\);/g) || []).length === 2
    && /bild: \(\) => \[\.\.\.stand\.zweiOffen\],[\s\S]{0,120}?setzeZweiSpieler\(b, /.test(adminVr) && /zweiSpieler: zweiGewaehlt\(\),/.test(adminVr));
  pruefe("Der Adminbereich zeigt die Spiele zu viert für sich, unter denen zu zweit («4 Spieler») – und keines doppelt",
    (adminVr.match(/ohneListe\(vierSpieler\(\), "4 Spieler", "zu viert an zwei Tablets"\);/g) || []).length === 2
    && /const zweiSpieler = \(\) => [^;]*\.filter\(\(s\) => !s\.vier\)/.test(adminVr) && /const vierSpieler = \(\) => [^;]*\.filter\(\(s\) => s\.vier\)/.test(adminVr));
  pruefe("Welche Spiele zu viert sind, steht in seiten-bauen.mjs und mini-games.js gleich",
    ZWEI.filter((z) => z.vier).map((z) => z.seite).join() === [...miniJs.matchAll(/\{ id: "[a-z]+", seite: "([a-z]+)"[^}]*\bvier: true/g)].map((x) => x[1]).join());
  pruefe("cloud.js nimmt die Spiele zu zweit und die eigenen aus mini-games.js (zweiSpielerIds)",
    /function zweiSpielerIds\(\)[\s\S]*?LernappMini\?\.ZWEI_SPIELER[\s\S]*?LernappMini\?\.EIGENE_SPIELE/.test(lies("cloud.js")) && !/ZWEI_SPIELER_IDS/.test(lies("cloud.js")));
  const turnierJsVr = lies("turnier.js");
  pruefe("Die Turnierseite stellt die Spiele zu zweit hin: ein Register «Allein» / «Zu zweit», darunter grosse Karten statt der Bühne",
    /href = turnierId \? `\/\$\{spiel\.seite\}\?turnier=\$\{encodeURIComponent\(turnierId\)\}`/.test(miniJs)
    && /reiterZeichnen\(spiele\.length && spiele\.length \+ eigene\.length, zwei\.length\);/.test(turnierJsVr)
    && /const karten = !spiele\.length \? \[\.\.\.eigene, \.\.\.zwei\] : reiterWahl === "zwei" \? zwei : \[\];/.test(turnierJsVr)
    && /vorne: eigeneZeile,/.test(turnierJsVr)
    && /m\.zweiKachel\?\.\(id, t\.id, \{ gross: true, zuZweit: i >= allein, daneben: ids\.lastIndexOf\(id\) !== i \}\)/.test(turnierJsVr) && !/\n\s+vorne,\n/.test(turnierJsVr));
  pruefe("Ein eigenes Spiel mit einer Seite für zwei Tablets steht im Turnier auch unter «Zu zweit», und wer dort wartet, wird gefunden",
    /const zweiSpiel = \(id\) => ZWEI_NACH_ID\.get\(id\) \|\| null;/.test(miniJs) && /EIGENE_SPIELE\.filter\(\(s\) => s\.zwei\)\.map\(\(s\) => \(\{ \.\.\.s, seite: s\.zwei/.test(miniJs)
    && /liste\.filter\(\(id\) => m\.zweiSpiel\?\.\(id\)\)/.test(turnierJsVr) && /const spiel = m\.zweiSpiel\?\.\(d\.spiel\);/.test(turnierJsVr)
    && /zweiBauen\(t, karten, karten\.length - zwei\.length\)/.test(turnierJsVr) && (zweiJs.match(/mini\(\)\?\.zweiSpiel\?\./g) || []).length === 3);
  pruefe("Die Karten zu zweit im Turnier: ein Raster, Zeilen so hoch wie die Karten, oben beginnt es mit dem ersten Spiel",
    /\.tn-zwei-karten \{[^}]*grid-auto-rows: max-content;[^}]*align-content: safe center;/.test(css));
  pruefe("Die Turnierseite fragt, wer wartet – bei welchem Spiel (cloud.js, offeneDuelle, partieOffen)",
    /async function offeneDuelle\(turnierId\)[\s\S]*?partieOffen\//.test(lies("cloud.js")) && /offeneDuelle\?\.\(t\.id\)/.test(turnierJsVr)
    && /wartet bei \$\{spiel\.titel\}/.test(turnierJsVr));
  pruefe("Die Turnier-App lässt ein Spiel zu zweit aus dem Turnier zu, und der Weg zurück führt ins Turnier",
    /\(zweiHier\(\) && p\.has\("turnier"\)\)/.test(turnierJsVr) && /if \(!spielHier\(\) && !zweiHier\(\)\) return null;/.test(turnierJsVr));
  pruefe("Turniere mit Spielen zu zweit: Regel, Formular und cloud.js kennen zweiSpieler (und viererreihe von vorher)",
    /d\.get\("viererreihe", false\) is bool/.test(regeln) && /d\.get\("zweiSpieler", \[\]\)\.hasOnly\(zweiSpielerSpiele\(\)\)/.test(regeln)
    && /"zweiSpieler"/.test(regeln.match(/hasOnly\(\["name", "beschreibung"[\s\S]*?\]\)/)?.[0] || "")
    && /\(d\.spiele\.size\(\) > 0 \|\| d\.get\("viererreihe", false\) == true \|\| d\.get\("zweiSpieler", \[\]\)\.size\(\) > 0\)/.test(regeln)
    && /if \(zwei\.length\) doc\.zweiSpieler = zwei;/.test(lies("cloud.js")));
  const partie = liveRegeln?.partie?.$raum;
  pruefe("Die Regeln kennen die Partie: lesen mit dem Raum, kein Auflisten, nichts Fremdes",
    Boolean(partie) && /\{10\}/.test(partie[".read"] || "") && liveRegeln?.partie?.[".read"] === undefined && partie.$anderes?.[".validate"] === false);
  pruefe("Die Regeln lassen am Stand nur mehr Züge oder eine neue Partie zu",
    /beginsWith\(data\.child\('zuege'\)\.val\(\)\)/.test(partie?.stand?.[".validate"] || "") && /newData\.exists\(\)/.test(partie?.stand?.[".write"] || ""));
  pruefe("Die Regeln: Ist b besetzt, kommt niemand mehr dazu",
    /data\.child\('kennung'\)\.val\(\) == newData\.child\('kennung'\)\.val\(\)/.test(partie?.b?.[".write"] || ""));
  pruefe("Die Regeln: Ein Code gilt höchstens drei Stunden und führt zu einem Raum, den es gibt, mit seinem Spiel",
    /now \+ 10800000/.test(liveRegeln?.partieCode?.$code?.bis?.[".validate"] || "") && /child\('a'\)\.exists\(\)/.test(liveRegeln?.partieCode?.$code?.raum?.[".validate"] || "")
    && /child\('info'\)\.child\('spiel'\)/.test(liveRegeln?.partieCode?.$code?.spiel?.[".validate"] || ""));
  const offenRegel = liveRegeln?.partieOffen?.$turnier;
  pruefe("Die Regeln der Wartenden: lesen je Turnier, eintragen nur für den eigenen Raum, solange er nicht voll ist",
    /\{6,48\}/.test(offenRegel?.[".read"] || "") && liveRegeln?.partieOffen?.[".read"] === undefined
    && /child\('b'\)\.exists\(\)/.test(offenRegel?.$raum?.[".write"] || "") && /child\('kennung'\)\.val\(\)/.test(offenRegel?.$raum?.[".validate"] || ""));
  pruefe("Die alten Pfade des Duells (duell, duellCode, duellOffen) sind weg", !liveRegeln?.duell && !liveRegeln?.duellCode && !liveRegeln?.duellOffen);

  // Jedes Spiel zu zweit, ohne Browser: Sein Skript meldet sich beim Rahmen
  // an (LernappZwei.starte) – mit allem, was zwei.js von ihm braucht. Und die
  // Kachel auf der Startseite hat ein Bild.
  const angemeldet = {};
  let eiKasten = null;
  // Mühle gehört seit dem 26.11.2026 dazu: Ihr Computer würfelt, und acht
  // Partien mit der Schwelle sechs fielen ohne festen Zufall etwa jedes
  // zehnte Mal durch (in der CI gesehen: 5 von 8). Käsekästchen seit dem
  // 16.12.2026: «Schwer schlägt Mittel» kam mit echtem Zufall einmal auf 9 von
  // 16 (Schwelle 10) – mit festem Zufall sind es 15.
  const FESTER_ZUFALL = ["kaesekaestchen", "muehle", "bohnen", "wolf", "ratetier", "brueckenschlag", "kippen", "rechnen", "leiter", "baumeister", "echo", "kanu", "weichensteller", "raumschiff", "garten", "einhorninsel"];
  const kunst = miniJs.match(/const ZWEI_KUNST = \{([\s\S]*?)\n  \};/)?.[1] || "";
  for (const z of ZWEI) {
    const id = ZWEI_IN_MINI.find((m) => m.seite === z.seite)?.id;
    const kasten = { window: {}, document: { body: { dataset: { page: z.seite } } } };
    // Malen merkt sich die Wörter der letzten Partien: dafür ein Speicher.
    if (z.seite === "malen") { const m = new Map(); kasten.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; }
    kasten.window.LernappZwei = { starte: (spiel) => { angemeldet[z.seite] = spiel; }, el: () => ({}), anderer: (s) => (s === "a" ? "b" : "a") };
    // Die neueren Spiele lassen unten den Computer gegen den Computer spielen
    // und zählen Siege: mit festem Zufall, damit jeder Lauf gleich ausgeht.
    if (FESTER_ZUFALL.includes(z.seite)) vm.runInNewContext("Math.random = (() => { let t = 20261125; return () => { t = (Math.imul(t, 1103515245) + 12345) >>> 0; return t / 4294967296; }; })();", kasten);
    // Ein Spiel zu viert meldet sich über seinen eigenen Rahmen an (vier.js).
    if (z.vier) kasten.Image = class {};
    try { for (const d of [...(z.vier ? VIER : []), ...z.js]) vm.runInNewContext(lies(d), kasten); } catch { /* fehlt dann unten */ }
    const sp = angemeldet[z.seite];
    if (z.seite === "einhorninsel") eiKasten = kasten.window;
    pruefe(`${z.seite}: meldet sich mit Id, Seite, Regeln (lage, darf), Brett und Bild an – und mit einem Computer, wenn es Stufen gibt`,
      Boolean(sp) && sp.id === id && sp.seite === z.seite && sp.titel === z.titel
      && ["lage", "darf", "brett", "held"].every((k) => typeof sp[k] === "function")
      && (!sp.stufen || (typeof sp.computer === "function" && Object.keys(sp.stufen).length > 0)));
    pruefe(`${z.seite}: die Kachel auf der Startseite hat ein Bild (mini-games.js, ZWEI_KUNST)`, new RegExp(`\\n    ${id}\\(bild\\) \\{`).test(`\n${kunst}`));
  }

  // --- Himmelmagie an zwei Tablets (himmelzweit.js, himmelszauber-flug.js) ---
  // Zwei Flüge nebeneinander, durch eine träge Leitung verbunden (himmel-probe.mjs).
  for (const [satz, stimmt] of [...himmelRegeln(), ...himmelLeitung()]) pruefe(`Himmelmagie zu zweit: ${satz}`, stimmt);
  for (const [satz, stimmt] of himmelFelsen()) pruefe(`Himmelmagie, der Felsen: ${satz}`, stimmt);
  pruefe("Himmelmagie: An einem Tablet fliegt nur eines – zu zweit führt der Knopf auf die Seite für zwei Tablets",
    /karte\("ist-zweit", "Zu zweit", "an zwei Tablets", \(\) => zuSeite\("himmelzweit"\)\)/.test(lies("himmelszauber.js")) && !/hmz-haelfte|Z\.paar\b/.test(lies("himmelszauber.js")) && !/\.hmz-haelfte\b/.test(css));

  // --- Die Spiele zu viert (vier.js, vier-kern.js) ---
  {
    const { K } = vierLogik("vier");
    const lage = (zuege, etappen = 8, allein = false) => K.lageVon(zuege, { etappen, allein });
    const sitzen = ["P0:0,1", "P1:1,0", "P2:2,1", "P3:4,0", "Fa", "Fb"];
    pruefe("Zu viert: Erst wenn alle vier bereit sind, beginnt die Runde",
      lage([...sitzen, "E0", "B0", "B1", "B2"]).phase === "bereit" && lage([...sitzen, "E0", "B0", "B1", "B2", "B3"]).phase === "runde");
    pruefe("Zu viert: Auf leeren Plätzen spielt Robi, und niemand wartet auf ihn",
      lage(["P0:0,1", "P2:2,1", "Fa", "Fb", "E0", "B0", "B2"]).phase === "runde" && lage(["P1:3,0", "Fa", "E0", "B1"], 8, true).phase === "runde");
    const paare = new Set();
    const zuege = [...sitzen];
    let kinderJeTablet = true;
    for (let i = 0; i < 6; i += 1) {
      zuege.push("E0", "B0", "B1", "B2", "B3");
      const l = lage(zuege);
      paare.add([l.sitz[0], l.sitz[1]].sort().join(""));
      paare.add([l.sitz[2], l.sitz[3]].sort().join(""));
      zuege.push(`R${l.nr}:2,10`);
    }
    // Zwei Kinder an zwei Tablets: Der Tausch lässt keines leer.
    const zwei = ["P0:0,1", "P2:2,1", "Fa", "Fb"];
    for (let i = 0; i < 8; i += 1) {
      zwei.push("E0", "B0", "B1", "B2", "B3");
      const l = lage(zwei);
      const kind = (p) => K.amPlatz(l, p).art === "kind";
      if (!((kind(0) || kind(1)) && (kind(2) || kind(3)))) kinderJeTablet = false;
      zwei.push(`R${l.nr}:2,10`);
    }
    pruefe(`Zu viert: Nach sechs Runden sass jede neben jeder (${paare.size} von 6 Paaren)`, paare.size === 6);
    pruefe("Zu viert: Der Platztausch lässt nie ein Tablet ohne Kind", kinderJeTablet);
    pruefe("Zu viert: Eine Etappe geht erst auf, wenn die davor einen Stern hat",
      !K.darf(lage(sitzen), "E1", "a") && K.darf(lage([...sitzen, "Ka:1"]), "E1", "a") && !K.darf(lage([...sitzen, "Ka:1"]), "E2", "a"));
    pruefe("Zu viert: Jedes Tablet wählt nur für seine eigenen zwei Plätze, und kein Tier zweimal",
      !K.darf(lage([]), "P2:1,0", "a") && !K.darf(lage(["P0:1,0"]), "P2:1,0", "b") && K.darf(lage(["P0:1,0"]), "P2:2,0", "b"));
    const etwas = { t: 12.3456, a: [1, -2, [3.5]], s: "Bär \u{1F984}", n: null, j: true, o: { x: 0 } };
    pruefe("Zu viert: Was über die Leitung geht, kommt so an, wie es hinausging – mit den Zeichen, die die Regeln zulassen",
      /^[0-9,;|]+$/.test(K.packe(etwas)) && JSON.stringify(K.entpacke(K.packe(etwas))) === JSON.stringify({ ...etwas, t: 12.346 }));
    for (const seite of VIER_SEITEN) {
      const st = vierStimme(seite);
      pruefe(`${seite}: Jeder der ${st.zahl} Sätze ist aufgenommen, so wie er dasteht (sonst: node scripts/vier-stimme.mjs ${seite})${st.fehlt.length ? ` – fehlt: ${st.fehlt.slice(0, 6).join(", ")}` : ""}`, !st.fehlt.length && !st.zuviel.length);
      if (seite === "vier") continue;
      const r = vierProbe(seite, { saaten: [1], stufen: [[0, 0, 0, 0], [1, 1, 1, 1]] });
      pruefe(`${r.L.titel}: ${r.L.etappen.length} Etappen – vier, die mitmachen, schaffen jede; fehlt eine, gelingt es nicht${r.befunde.length ? ` – ${r.befunde.slice(0, 4).join(" · ")}` : ""}`, r.befunde.length === 0);
      pruefe(`${r.L.titel}: Jede Etappe hat einen Namen, ein Zeichen und (wenn sie spricht) einen Satz, den es gibt`,
        r.L.etappen.every((e) => e.name && e.symbol && (!e.satz || r.L.saetze?.[e.satz])));
      pruefe(`${r.L.titel}: Kachel und Hintergrund liegen da`, ["kachel", "karte"].every((b) => existsSync(path.join(WURZEL, "bilder", seite, `${b}.webp`))));
      pruefe(`${r.L.titel}: Die Logik kommt ohne Bildschirm und ohne echten Zufall aus`, !/\bdocument\b|Math\.random|localStorage/.test(lies(`${seite}-logik.js`).replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")));
    }
  }

  // Tic Tac Toe: die Regeln, und der Computer auf «schwer» verliert nie.
  const T = angemeldet.tictactoe;
  if (T) {
    const lage = (roh, beginnt = "a") => T.lage([...roh], { roh, beginnt, saat: 1 });
    pruefe("Tic Tac Toe: drei waagrecht, senkrecht und in beiden Schrägen gewinnen",
      lage("03142").ende === "a" && lage("012437").ende === "b" && lage("01428").ende === "a" && lage("20416", "b").ende === "b");
    pruefe("Tic Tac Toe: Die Siegerreihe steht in der Lage", JSON.stringify(lage("01428").reihe) === "[0,4,8]");
    pruefe("Tic Tac Toe: Ein volles Brett ohne Reihe ist unentschieden, vorher ist jemand dran",
      lage("012436758").ende === "u" && lage("0314").ende === null && lage("0314").dran === "a" && lage("031", "b").dran === "a");
    pruefe("Tic Tac Toe: nur ein freies Feld, nur wer dran ist, nicht nach dem Ende",
      T.darf(lage("0"), "1", "b") && !T.darf(lage("0"), "0", "b") && !T.darf(lage("0"), "1", "a")
      && !T.darf(lage("03142"), "5", "b") && !T.darf(lage(""), "9", "a") && !T.darf(lage(""), "", "a"));
    pruefe("Tic Tac Toe: Ein Zug auf ein besetztes Feld macht die Partie nicht weiter", lage("00").dran === null);
    pruefe("Tic Tac Toe: Mittel und Schwer nehmen den Sieg vor dem Aufhalten",
      T.computer(lage("03148"), "b", "mittel") === "5" && T.computer(lage("03148"), "b", "schwer") === "5");
    pruefe("Tic Tac Toe: Mittel und Schwer halten eine Drohung auf",
      T.computer(lage("041"), "b", "mittel") === "2" && T.computer(lage("041"), "b", "schwer") === "2");
    let partien = 0;
    let verloren = 0;
    let falsch = 0;
    const spiele = (roh, beginnt) => {
      const l = lage(roh, beginnt);
      if (l.ende) { partien += 1; if (l.ende === "a") verloren += 1; return; }
      if (l.dran === "b") {
        const zuege = roh === "" ? ["0", "2", "4", "6", "8"] : [T.computer(l, "b", "schwer")];
        for (const z of zuege) { if (!T.darf(l, z, "b")) { falsch += 1; return; } spiele(roh + z, beginnt); }
        return;
      }
      for (let f = 0; f < 9; f += 1) if (!l.brett[f]) spiele(roh + f, beginnt);
    };
    spiele("", "a");
    spiele("", "b");
    pruefe(`Tic Tac Toe: Schwer verliert keine einzige von ${partien} möglichen Partien, ob er beginnt oder nicht (${verloren} verloren, ${falsch} falsche Züge)`,
      partien > 500 && verloren === 0 && falsch === 0);
    let legal = true;
    for (const stufe of Object.keys(T.stufen)) {
      for (let p = 0; p < 40 && legal; p += 1) {
        let roh = "";
        const beginnt = p % 2 ? "a" : "b";
        for (let l = lage(roh, beginnt); !l.ende; l = lage(roh, beginnt)) {
          const z = l.dran === "b" ? T.computer(l, "b", stufe) : String(l.brett.findIndex((x) => !x));
          if (!T.darf(l, z, l.dran)) { legal = false; break; }
          roh += z;
        }
      }
    }
    pruefe("Tic Tac Toe: Jede Stufe setzt in 40 Partien nur auf freie Felder", legal);
  }

  // Schiffe versenken: die Regeln an einer kleinen Partie, und ganze Partien
  // Computer gegen Computer – mit Antworten aus einer Flotte, die nur das
  // Gerät kennt (auto). Ohne Speicher (hier gibt es kein localStorage) legt
  // sich das Gerät bei jeder Antwort eine Flotte hin, die zu allen bisherigen
  // passt: Auch so muss jede Antwort erlaubt sein.
  const SV = angemeldet.schiffe;
  if (SV) {
    const lage = (zuege, beginnt = "a") => SV.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const l0 = lage([]);
    pruefe("Schiffe versenken: Zuerst verstecken beide ihre Schiffe – jede meldet sich selbst bereit",
      l0.phase === "aufstellen" && l0.dran === "beide" && SV.darf(l0, "Ba", "a") && !SV.darf(l0, "Bb", "a")
      && !SV.darf(lage(["Ba"]), "Ba", "a") && SV.darf(lage(["Ba"]), "Bb", "b") && lage(["Bb", "Ba"], "b").dran === "b");
    const l1 = lage(["Ba", "Bb"]);
    pruefe("Schiffe versenken: Sind beide bereit, schiesst, wer beginnt – nur aufs Meer, nur einmal je Feld",
      l1.phase === "schiessen" && l1.dran === "a" && SV.darf(l1, "S0", "a") && SV.darf(l1, "S63", "a")
      && !SV.darf(l1, "S64", "a") && !SV.darf(l1, "S0", "b") && !SV.darf(l1, "S07", "a")
      && !SV.darf(lage(["Ba", "Bb", "S5", "T"]), "S5", "a"));
    const l2 = lage(["Ba", "Bb", "S0", "W"]);
    const l3 = lage(["Ba", "Bb", "S0", "W", "S9", "T"]);
    pruefe("Schiffe versenken: Wasser – der andere ist dran; Treffer – nochmal",
      l2.dran === "b" && l2.schuesse.a[0] === "W" && l3.dran === "b" && l3.schuesse.b[9] === "T" && l3.letzter?.ergebnis === "T");
    const l4 = lage(["Ba", "Bb", "S0", "W", "S9", "T", "S10"]);
    pruefe("Schiffe versenken: Auf einen Schuss antwortet, wer beschossen wird – versenkt nur ein ganzes, gerades Schiff aus Treffern",
      l4.phase === "antwort" && l4.dran === "a" && SV.darf(l4, "W", "a") && !SV.darf(l4, "W", "b")
      && SV.darf(l4, "V9,10", "a") && !SV.darf(l4, "V10,11", "a") && !SV.darf(l4, "V2,10", "a") && !SV.darf(l4, "V10", "a"));
    const l5 = lage(["Ba", "Bb", "S0", "W", "S9", "T", "S10", "V9,10", "S20", "T", "S21"]);
    pruefe("Schiffe versenken: Ein versenktes Schiff zählt, und eines, das es nicht mehr gibt, lässt sich nicht noch einmal versenken",
      l5.versenkt.b.length === 1 && JSON.stringify(l5.versenkt.b[0]) === "[9,10]" && l5.schuesse.b[9] === "V"
      && !SV.darf(l5, "V20,21", "a") && SV.darf(l5, "T", "a"));
    pruefe("Schiffe versenken: Ein Zug, der nicht passt, macht die Partie nicht weiter",
      lage(["Ba", "Ba"]).dran === null && lage(["Ba", "Bb", "S0", "X"]).dran === null && lage(["S0"]).dran === null);
    // Ganze Partien: Computer gegen Computer, a antwortet von selbst.
    let gut = 0;
    let siegeSchwer = 0;
    let fehler = "";
    const STUFEN_SV = Object.keys(SV.stufen || {});
    for (let p = 0; p < 24 && !fehler; p += 1) {
      const sa = p < 4 ? STUFEN_SV[p] : "leicht";
      const sb = p < 4 ? STUFEN_SV[3 - p] : "schwer";
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      let l = lage(zuege, beginnt);
      for (let i = 0; i < 1500 && !l.ende && !fehler; i += 1) {
        const wer = l.dran === "beide" ? (l.bereit.a ? "b" : "a") : l.dran;
        let zug;
        if (l.phase === "aufstellen") zug = `B${wer}`;
        else if (wer === "a") zug = SV.auto(l, "a", { raum: `p${p}`, nr: 0 }) || SV.computer(l, "a", sa, { saat: 7 + p });
        else zug = SV.computer(l, "b", sb, { saat: 1000 + p });
        if (zug && typeof zug === "object") zug = zug.zug;
        if (!SV.darf(l, zug, wer)) fehler = `${zug} von ${wer} (${l.phase}) nach ${zuege.slice(-4).join(".")}`;
        zuege.push(zug);
        l = lage(zuege, beginnt);
      }
      if (l.ende && l.flotte[l.ende] && zuege.join(".").length < 2000) gut += 1;
      if (p >= 4 && l.ende === "b") siegeSchwer += 1;
    }
    pruefe(`Schiffe versenken: 24 Partien Computer gegen Computer, jede Stufe – jeder Zug erlaubt, jede Partie zu Ende, der Sieger zeigt seine Flotte (${gut}/24${fehler ? `, ${fehler}` : ""})`,
      gut === 24 && !fehler);
    pruefe(`Schiffe versenken: «Schwer» schlägt «Ganz leicht» fast immer (${siegeSchwer} von 20)`, siegeSchwer >= 15);
  }

  // Käsekästchen: wer die vierte Seite zieht, bekommt das Kästchen und zieht
  // nochmal; am Ende zählen die Kästchen. Und der Computer zieht auf jeder
  // Stufe nur, was erlaubt ist.
  const KK = angemeldet.kaesekaestchen;
  if (KK) {
    const lage = (zuege, beginnt = "a") => KK.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    // Kästchen 0: oben 0, unten 4, links 20, rechts 21.
    const k1 = lage(["0", "20", "4"]);
    const k2 = lage(["0", "20", "4", "21"]);
    pruefe("Käsekästchen: Wer die vierte Seite zieht, bekommt das Kästchen und zieht nochmal",
      k1.dran === "b" && k1.besitz[0] === "" && k2.besitz[0] === "b" && k2.punkte.b === 1 && k2.dran === "b" && k2.nochmal === true);
    pruefe("Käsekästchen: Ein Strich zwischen zwei Kästchen kann beide schliessen",
      (() => { const l = lage(["0", "20", "4", "1", "22", "5", "21"]); return l.besitz[0] === "a" && l.besitz[1] === "a" && l.punkte.a === 2 && l.dran === "a"; })());
    pruefe("Käsekästchen: nur ein freier Strich, nur wer dran ist",
      KK.darf(lage([]), "0", "a") && KK.darf(lage([]), "39", "a") && !KK.darf(lage([]), "40", "a") && !KK.darf(lage([]), "05", "a")
      && !KK.darf(lage([]), "0", "b") && !KK.darf(lage(["0"]), "0", "b") && lage(["0", "0"]).dran === null);
    // Ganze Partien: zufällig (mit Saat), bis ein Unentschieden dabei ist –
    // und Computer gegen Computer auf jeder Stufe.
    let zufall = 4242;
    const wuerfel = () => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return zufall / 4294967296; };
    let remis = null;
    let ausgang = true;
    for (let p = 0; p < 400 && !remis; p += 1) {
      const zuege = [...Array(40).keys()].map(String).sort(() => wuerfel() - 0.5);
      const l = lage(zuege);
      if (!l.ende || l.punkte.a + l.punkte.b !== 16 || l.ende !== (l.punkte.a > l.punkte.b ? "a" : l.punkte.b > l.punkte.a ? "b" : "u")) ausgang = false;
      if (l.ende === "u") remis = l;
    }
    pruefe("Käsekästchen: Sind alle 40 Striche gezogen, ist die Partie aus – 16 Kästchen verteilt, wer mehr hat, gewinnt", ausgang);
    pruefe("Käsekästchen: Acht zu acht ist unentschieden", remis?.punkte.a === 8 && remis?.punkte.b === 8);
    let legal = true;
    let schwerSiegt = 0;
    const STUFEN_KK = Object.keys(KK.stufen || {});
    for (let p = 0; p < 24 && legal; p += 1) {
      const sa = p < 8 ? STUFEN_KK[p % 4] : "mittel";
      const sb = p < 8 ? STUFEN_KK[3 - (p % 4)] : "schwer";
      const zuege = [];
      const beginnt = p % 2 ? "b" : "a";
      for (let l = lage(zuege, beginnt); !l.ende; l = lage(zuege, beginnt)) {
        const z = KK.computer(l, l.dran, l.dran === "a" ? sa : sb);
        if (!KK.darf(l, z, l.dran)) { legal = false; break; }
        zuege.push(z);
      }
      if (p >= 8 && lage(zuege, beginnt).ende === "b") schwerSiegt += 1;
    }
    pruefe("Käsekästchen: Jede Stufe zieht nur freie Striche, bis die Partie aus ist", legal);
    pruefe(`Käsekästchen: «Schwer» schlägt «Mittel» meistens (${schwerSiegt} von 16)`, schwerSiegt >= 10);
  }

  // Mühle: setzen, Mühle schliessen und nehmen (nicht aus einer Mühle),
  // ziehen, springen, verlieren – an kurzen Folgen und ganzen Partien.
  const MH = angemeldet.muehle;
  if (MH) {
    const lage = (zuege, beginnt = "a") => MH.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const m1 = lage(["0", "8", "1", "9"]);
    pruefe("Mühle: Wer eine Mühle schliesst, muss einen Stein nehmen",
      m1.dran === "a" && !MH.darf(m1, "2", "a") && MH.darf(m1, "2x8", "a") && MH.darf(m1, "2x9", "a") && MH.darf(m1, "3", "a") && !MH.darf(m1, "3x8", "a"));
    const m2 = lage(["0", "8", "1", "9", "2x8"]);
    pruefe("Mühle: Der genommene Stein ist weg, die Hand zählt mit",
      m2.brett[8] === "" && m2.brett[2] === "a" && m2.hand.a === 6 && m2.hand.b === 7 && m2.dran === "b");
    const m3 = lage(["0", "8", "1", "9", "16", "10x16", "3", "20"]);
    pruefe("Mühle: Aus einer Mühle darf man nicht nehmen – ausser alle stehen in Mühlen",
      MH.darf(m3, "2x20", "a") && !MH.darf(m3, "2x8", "a") && !MH.darf(m3, "2x9", "a")
      && MH.darf(lage(["0", "8", "1", "9", "16", "10x16"]), "2x8", "a"));
    pruefe("Mühle: Gesetzt wird nur auf freie Punkte, nur wer dran ist",
      !MH.darf(lage(["0"]), "0", "b") && MH.darf(lage(["0"]), "8", "b") && !MH.darf(lage(["0"]), "8", "a") && !MH.darf(lage([]), "24", "a")
      && !MH.darf(lage([]), "3-4", "a") && lage(["0", "0"]).dran === null);
    // Ganze Partien: jede Stufe gegen jede leichtere – alles erlaubt, jede
    // Partie zu Ende (verloren mit zwei Steinen, ohne Zug, oder 60 Züge
    // ohne Nehmen), und unterwegs wird gezogen und gesprungen.
    let legal = true;
    let zuEnde = 0;
    let gezogen = 0;
    let gesprungen = 0;
    let siegeEinfach = 0;
    for (let p = 0; p < 12 && legal; p += 1) {
      const sa = p < 8 ? "einfach" : "leicht";
      const sb = p < 8 ? "leicht" : "leicht";
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      let l = lage(zuege, beginnt);
      while (!l.ende && zuege.length < 500) {
        const z = MH.computer(l, l.dran, l.dran === "a" ? sa : sb);
        if (!MH.darf(l, z, l.dran)) { legal = false; break; }
        if (z.includes("-")) {
          gezogen += 1;
          const [von, nach] = z.split("x")[0].split("-").map(Number);
          const nah = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0]].some(([x, y]) => [x, y].every((q) => [von % 8, nach % 8].includes(q)) && Math.floor(von / 8) === Math.floor(nach / 8))
            || (von % 8 === nach % 8 && von % 2 === 1 && Math.abs(Math.floor(von / 8) - Math.floor(nach / 8)) === 1);
          if (!nah) gesprungen += 1;
        }
        zuege.push(z);
        l = lage(zuege, beginnt);
      }
      if (l.ende) zuEnde += 1;
      if (p < 8 && l.ende === "a") siegeEinfach += 1;
    }
    pruefe(`Mühle: 12 Partien Computer gegen Computer – jeder Zug erlaubt, jede zu Ende, gezogen und gesprungen (${zuEnde}/12, ${gezogen} gezogen, ${gesprungen} gesprungen)`,
      legal && zuEnde === 12 && gezogen > 0 && gesprungen > 0);
    pruefe(`Mühle: «Einfach» schlägt «Ganz leicht» meistens (${siegeEinfach} von 8)`, siegeEinfach >= 6);
  }

  // Schach: der Zuggenerator gegen die bekannten Zahlen (Perft), und die
  // Regeln an kurzen Partien – Matt, Patt, Rochade, en passant,
  // Umwandlung, Wiederholung, zu wenig Material.
  const SC = angemeldet.schach;
  if (SC?.fuerPruefung) {
    const I = SC.fuerPruefung;
    const perft = (st, d) => {
      if (d === 0) return 1;
      let n = 0;
      for (const z of I.legaleZuege(st)) { const v = I.ziehe(st, z); n += perft(st, d - 1); I.zurueck(st, z, v); }
      return n;
    };
    pruefe("Schach: Perft – vom Start 20, 400, 8902 Stellungen",
      perft(I.neueStellung(), 1) === 20 && perft(I.neueStellung(), 2) === 400 && perft(I.neueStellung(), 3) === 8902);
    pruefe("Schach: Perft – «Kiwipete» (Rochaden, en passant, Umwandlungen) 48 und 2039",
      perft(I.ausFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"), 1) === 48
      && perft(I.ausFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1"), 2) === 2039);
    pruefe("Schach: Perft – Stellung 3 (en passant mit Fesselung) 14, 191, 2812",
      perft(I.ausFen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1"), 3) === 2812);
    const lage = (zuege, beginnt = "a") => SC.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const schaefer = ["e2e4", "e7e5", "d1h5", "b8c6", "f1c4", "g8f6", "h5f7"];
    const matt = lage(schaefer);
    pruefe("Schach: Schäfermatt – Weiss (wer beginnt) gewinnt, der König steht im Schach",
      matt.ende === "a" && matt.grund === "matt" && matt.schach === true && lage(schaefer, "b").ende === "b");
    const loyd = ["e2e3", "a7a5", "d1h5", "a8a6", "h5a5", "h7h5", "h2h4", "a6h6", "a5c7", "f7f6", "c7d7", "e8f7", "d7b7", "d8d3", "b7b8", "d3h7", "b8c8", "f7g6", "c8e6"];
    const patt = lage(loyd);
    pruefe("Schach: Patt nach zehn Zügen (Sam Loyd) – unentschieden", patt.ende === "u" && patt.grund === "patt");
    const roch = lage(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"]);
    const nachRoch = lage(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6", "e1g1"]);
    pruefe("Schach: Rochade – König zwei Felder, der Turm springt über",
      roch.legal.includes("e1g1") && nachRoch.brett[62] === 6 && nachRoch.brett[61] === 4 && nachRoch.brett[63] === 0 && nachRoch.brett[60] === 0);
    pruefe("Schach: Keine Rochade durch ein angegriffenes Feld",
      !lage(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "d2d3", "c5g1"]).legal.includes("e1g1"));
    const ep = lage(["e2e4", "a7a6", "e4e5", "d7d5"]);
    const nachEp = lage(["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"]);
    pruefe("Schach: en passant – nur gleich danach, und der Bauer ist weg",
      ep.legal.includes("e5d6") && nachEp.brett[27] === 0 && nachEp.brett[19] === 1
      && !lage(["e2e4", "a7a6", "e4e5", "d7d5", "a2a3", "h7h6"]).legal.includes("e5d6"));
    const um = lage(["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "b8c6"]);
    pruefe("Schach: Umwandlung – in Dame, Turm, Läufer oder Springer",
      ["b7a8q", "b7a8r", "b7a8b", "b7a8n", "b7b8q"].every((z) => um.legal.includes(z)) && !um.legal.includes("b7a8")
      && lage(["a2a4", "b7b5", "a4b5", "a7a6", "b5a6", "c8b7", "a6b7", "b8c6", "b7a8n"]).brett[0] === 2);
    const wieder = lage(["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]);
    pruefe("Schach: Dreimal dieselbe Stellung – unentschieden", wieder.ende === "u" && wieder.grund === "wiederholung"
      && !lage(["g1f3", "g8f6", "f3g1", "f6g8"]).ende);
    pruefe("Schach: Zu wenig Material für ein Matt",
      I.zuWenig(I.ausFen("8/8/8/4k3/8/8/8/4K3 w - - 0 1").b) && I.zuWenig(I.ausFen("8/8/8/4k3/8/8/8/4KN2 w - - 0 1").b)
      && !I.zuWenig(I.ausFen("8/8/8/4k3/8/8/8/4KR2 w - - 0 1").b) && !I.zuWenig(I.ausFen("8/8/8/4k3/8/8/4P3/4K3 w - - 0 1").b));
    pruefe("Schach: Nur wer am Zug ist, nur erlaubte Züge",
      SC.darf(lage([]), "e2e4", "a") && !SC.darf(lage([]), "e2e4", "b") && !SC.darf(lage([]), "e2e5", "a")
      && !SC.darf(lage(["e2e4"]), "e7e5", "a") && SC.darf(lage(["e2e4"]), "e7e5", "b") && lage(["e2e5"]).dran === null);
    const vorMatt = lage(schaefer.slice(0, 6));
    pruefe("Schach: «Mittel» und «Schwer» sehen ein Matt in einem Zug",
      SC.computer(vorMatt, "a", "mittel") === "h5f7" && SC.computer(vorMatt, "a", "schwer") === "h5f7");
    let legal = true;
    for (const stufe of ["leicht", "einfach"]) {
      const zuege = [];
      for (let l = lage(zuege); !l.ende && zuege.length < 40; l = lage(zuege)) {
        const z = SC.computer(l, l.dran, stufe);
        if (!SC.darf(l, z, l.dran)) { legal = false; break; }
        zuege.push(z);
      }
    }
    pruefe("Schach: «Ganz leicht» und «Einfach» ziehen nur Erlaubtes", legal);
  }

  // Paare finden: dieselbe Saat, dieselbe Auslage; ein Paar bleibt und
  // heisst nochmal; ein Fehlversuch gibt den Zug ab; sechs zu sechs ist
  // unentschieden.
  const PA = angemeldet.paare;
  if (PA) {
    const lage = (zuege, beginnt = "a", saat = 4711) => PA.lage(zuege, { roh: zuege.join("."), beginnt, saat });
    const k1 = lage([]).karten;
    const zaehl = new Map();
    k1.forEach((t) => zaehl.set(t, (zaehl.get(t) || 0) + 1));
    pruefe("Paare finden: 24 Karten, zwölf Paare – und dieselbe Saat mischt gleich, eine andere anders",
      k1.length === 24 && zaehl.size === 12 && [...zaehl.values()].every((n) => n === 2)
      && JSON.stringify(lage([], "a", 4711).karten) === JSON.stringify(k1) && JSON.stringify(lage([], "a", 4712).karten) !== JSON.stringify(k1));
    const paarVon = (karten, k) => karten.findIndex((t, i) => i !== k && t === karten[k]);
    const nicht = (karten, k) => karten.findIndex((t, i) => i !== k && t !== karten[k]);
    const p0 = paarVon(k1, 0);
    const l1 = lage(["0", String(p0)]);
    const l2 = lage(["0", String(nicht(k1, 0))]);
    pruefe("Paare finden: Ein Paar gehört dem, der es findet, und er darf nochmal; ein Fehlversuch gibt den Zug ab",
      l1.besitz[0] === "a" && l1.besitz[p0] === "a" && l1.punkte.a === 1 && l1.dran === "a" && l2.dran === "b" && l2.punkte.a === 0);
    pruefe("Paare finden: Eine gefundene oder schon offene Karte lässt sich nicht noch einmal aufdecken",
      !PA.darf(l1, "0", "a") && !PA.darf(lage(["3"]), "3", "a") && PA.darf(lage(["3"]), "4", "a") && !PA.darf(lage([]), "24", "a") && !PA.darf(lage([]), "0", "b"));
    // Sechs Paare für a, ein Fehlversuch, sechs für b: unentschieden.
    const zuege = [];
    const frei = new Set(k1.keys());
    const paarNehmen = () => { const k = Math.min(...frei); const p = paarVon(k1, k); frei.delete(k); frei.delete(p); zuege.push(String(k), String(p)); };
    for (let i = 0; i < 6; i += 1) paarNehmen();
    const k = Math.min(...frei);
    zuege.push(String(k), String([...frei].find((x) => k1[x] !== k1[k])));
    for (let i = 0; i < 6; i += 1) paarNehmen();
    const remis = lage(zuege);
    pruefe("Paare finden: Sechs zu sechs ist unentschieden", remis.ende === "u" && remis.punkte.a === 6 && remis.punkte.b === 6);
    let legal = true;
    let siegeSchwer = 0;
    for (let p = 0; p < 20 && legal; p += 1) {
      const z = [];
      const beginnt = p % 2 ? "a" : "b";
      for (let l = lage(z, beginnt, 900 + p); !l.ende; l = lage(z, beginnt, 900 + p)) {
        const r = PA.computer(l, l.dran, l.dran === "a" ? "leicht" : "schwer");
        const zug = typeof r === "object" ? r.zug : r;
        if (!PA.darf(l, zug, l.dran) || z.length > 400) { legal = false; break; }
        z.push(zug);
      }
      if (lage(z, beginnt, 900 + p).ende === "b") siegeSchwer += 1;
    }
    pruefe("Paare finden: Der Computer deckt nur auf, was erlaubt ist, bis alles gefunden ist", legal);
    pruefe(`Paare finden: «Schwer» (vergisst nichts) schlägt «Ganz leicht» fast immer (${siegeSchwer} von 20)`, siegeSchwer >= 16);
  }

  // Farbcode knacken: Code verstecken, raten, antworten; wer zuerst knackt –
  // aber erst nach der ganzen Runde; die Codes am Ende.
  const FC = angemeldet.farbcode;
  if (FC) {
    const lage = (zuege, beginnt = "a") => FC.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const f0 = lage([]);
    pruefe("Farbcode knacken: Zuerst verstecken beide ihren Code",
      f0.phase === "verstecken" && FC.darf(f0, "Ca", "a") && !FC.darf(f0, "Cb", "a") && lage(["Cb", "Ca"]).dran === "a" && lage(["Ca", "Cb"], "b").dran === "b");
    const f1 = lage(["Ca", "Cb"]);
    pruefe("Farbcode knacken: Geraten werden vier Farben von sechs – auch doppelt, auch viermal dieselbe",
      FC.darf(f1, "R1234", "a") && FC.darf(f1, "R1123", "a") && FC.darf(f1, "R6666", "a") && !FC.darf(f1, "R1237", "a") && !FC.darf(f1, "R1230", "a") && !FC.darf(f1, "R123", "a") && !FC.darf(f1, "R1234", "b"));
    if (FC.fuerPruefung) {
      const { antwort, ALLE, gueltig } = FC.fuerPruefung;
      pruefe(`Farbcode knacken: Es gibt 6 × 6 × 6 × 6 = 1296 Codes (${ALLE.length}), alle gültig`, ALLE.length === 1296 && new Set(ALLE).size === 1296 && ALLE.every(gueltig));
      // [Code, Versuch, am Platz, anderswo]
      const faelle = [
        ["1234", "1234", 4, 0], ["1234", "4321", 0, 4], ["1234", "1111", 1, 0], ["1111", "1222", 1, 0],
        ["1122", "2211", 0, 4], ["1122", "1111", 2, 0], ["1123", "3111", 1, 2], ["5264", "2244", 2, 0],
        ["1122", "1213", 1, 2], ["6666", "1234", 0, 0], ["3311", "1133", 0, 4], ["2215", "5222", 1, 2],
      ];
      const falsch = faelle.filter(([c, v, p, d]) => { const [ap, ad] = antwort(c, v); return ap !== p || ad !== d; });
      pruefe(`Farbcode knacken: Die Antwort zählt doppelte Farben richtig – jede höchstens so oft, wie sie im Code steht (${falsch.map((f) => f.join("/")).join(", ") || "alle richtig"})`, !falsch.length);
      // Kein Code und kein Versuch ergibt «drei am Platz, einer anderswo»,
      // und die Antworten passen immer zusammen (gleich in beide Richtungen).
      let stimmig = true;
      for (let i = 0; i < ALLE.length && stimmig; i += 7) for (let j = 0; j < ALLE.length; j += 11) {
        const [p, d] = antwort(ALLE[i], ALLE[j]);
        const [p2, d2] = antwort(ALLE[j], ALLE[i]);
        if (p + d > 4 || (p === 3 && d === 1) || p !== p2 || d !== d2) { stimmig = false; break; }
      }
      pruefe("Farbcode knacken: Jede Antwort ist möglich und gleich, egal wer rät", stimmig);
      // «Schwer» knackt jeden Code in höchstens acht Versuchen (drüben rät
      // jemand immer 1111 auf einen Code ohne Rot).
      let laengste = 0;
      let alleGeknackt = true;
      for (let k = 0; k < 24; k += 1) {
        const code = ALLE[(k * 211 + 17) % ALLE.length];
        const z = ["Ca", "Cb"];
        let l = lage(z);
        while (!l.ende && l.phase !== "zeigen" && z.length < 60) {
          const r = FC.computer(l, "a", "schwer", { saat: 5 });
          const versuch = (r?.zug || r).slice(1);
          const [p, d] = antwort(code, versuch);
          z.push(`R${versuch}`, `A${p}${d}`, "R1111", "A00");
          l = lage(z);
        }
        if (!l.geknackt.a) alleGeknackt = false;
        laengste = Math.max(laengste, l.geknackt.a || 99);
      }
      pruefe(`Farbcode knacken: «Schwer» knackt jeden Code in höchstens acht Versuchen (24 Codes, längstens ${laengste})`, alleGeknackt && laengste <= 8);
    }
    const f2 = lage(["Ca", "Cb", "R1234"]);
    pruefe("Farbcode knacken: Antworten darf, wessen Code es ist – und nur, was sein kann",
      f2.phase === "antworten" && f2.dran === "b" && FC.darf(f2, "A12", "b") && !FC.darf(f2, "A12", "a") && !FC.darf(f2, "A31", "b") && !FC.darf(f2, "A23", "b"));
    const f3 = lage(["Ca", "Cb", "R1234", "A40"]);
    pruefe("Farbcode knacken: Wer als Erster knackt, wartet – die andere darf in derselben Runde noch",
      !f3.ende && f3.dran === "b" && f3.geknackt.a === 1 && f3.phase === "raten");
    const f4 = lage(["Ca", "Cb", "R1234", "A40", "R5612", "A21"]);
    pruefe("Farbcode knacken: Knackt sie nicht, hat die Erste gewonnen – und zeigt ihren Code",
      f4.phase === "zeigen" && f4.dran === "a" && FC.darf(f4, "Z3456", "a") && lage(["Ca", "Cb", "R1234", "A40", "R5612", "A21", "Z3456"]).ende === "a");
    const f5 = lage(["Ca", "Cb", "R1234", "A40", "R5612", "A40"]);
    pruefe("Farbcode knacken: Knacken beide in derselben Runde, ist es unentschieden (und nichts mehr zu zeigen)",
      f5.ende === "u" && f5.phase === "ende");
    const lang = ["Ca", "Cb"];
    for (let i = 0; i < 8; i += 1) lang.push("R1234", "A12", "R5612", "A03");
    const f6 = lage(lang);
    pruefe("Farbcode knacken: Nach acht Versuchen ohne Treffer – beide zeigen, dann unentschieden",
      f6.phase === "zeigen" && f6.zeigen.length === 2 && lage([...lang, "Z1243", "Z2156"]).ende === "u");
    // Ganze Partien: Computer gegen Computer, a antwortet von selbst (ohne
    // Speicher: aus einem Code, der zu allen Antworten passt).
    let legal = true;
    let zuEnde = 0;
    for (let p = 0; p < 16 && legal; p += 1) {
      const stufen = Object.keys(FC.stufen);
      const sa = stufen[p % 4];
      const sb = stufen[(p + 1) % 4];
      const beginnt = p % 2 ? "b" : "a";
      const z = [];
      let l = lage(z, beginnt);
      for (let i = 0; i < 200 && !l.ende; i += 1) {
        const wer = l.dran === "beide" ? (l.bereit.a ? "b" : "a") : l.dran;
        let zug;
        if (l.phase === "verstecken") zug = `C${wer}`;
        else if (wer === "a") zug = FC.auto(l, "a", { raum: `p${p}`, nr: 0 }) || FC.computer(l, "a", sa, { saat: 31 + p });
        else zug = FC.computer(l, "b", sb, { saat: 3100 + p });
        if (zug && typeof zug === "object") zug = zug.zug;
        if (!FC.darf(l, zug, wer)) { legal = false; break; }
        z.push(zug);
        l = lage(z, beginnt);
      }
      if (l.ende) zuEnde += 1;
    }
    pruefe(`Farbcode knacken: 16 Partien Computer gegen Computer – jeder Zug erlaubt, jede zu Ende (${zuEnde}/16)`, legal && zuEnde === 16);
  }

  // Blitzpaar: Runden aus der Saat, der erste passende Tipp holt den Punkt,
  // daneben heisst aussetzen, beide daneben heisst nächste Runde.
  const BP = angemeldet.blitzpaar;
  if (BP) {
    const lage = (zuege, saat = 99) => BP.lage(zuege, { roh: zuege.join("."), beginnt: "a", saat });
    const l0 = lage([]);
    const zaehl = new Map();
    l0.runde.bilder.forEach((b) => zaehl.set(b, (zaehl.get(b) || 0) + 1));
    pruefe("Blitzpaar: Zwölf Bilder, genau eines doppelt – dieselbe Saat, dieselbe Runde",
      l0.runde.bilder.length === 12 && zaehl.size === 11 && l0.runde.paar.length === 2
      && l0.runde.bilder[l0.runde.paar[0]] === l0.runde.bilder[l0.runde.paar[1]]
      && JSON.stringify(lage([], 99).runde) === JSON.stringify(l0.runde) && JSON.stringify(lage([], 98).runde) !== JSON.stringify(l0.runde)
      && l0.dran === "beide");
    const [p0] = l0.runde.paar;
    const falsch = [...Array(12).keys()].find((i) => !l0.runde.paar.includes(i));
    const l1 = lage([`b0:${p0}`]);
    pruefe("Blitzpaar: Wer zuerst richtig tippt, holt den Punkt – dann kommt die nächste Runde",
      l1.punkte.b === 1 && l1.nr === 1 && !BP.darf(l1, `a0:${p0}`, "a") && BP.darf(l1, `a1:${p0}`, "a"));
    const l2 = lage([`a0:${falsch}`]);
    pruefe("Blitzpaar: Wer danebentippt, setzt den Rest der Runde aus",
      l2.gesperrt.a === falsch && l2.nr === 0 && !BP.darf(l2, `a0:${p0}`, "a") && BP.darf(l2, `b0:${p0}`, "b"));
    const l3 = lage([`a0:${falsch}`, `b0:${falsch}`]);
    pruefe("Blitzpaar: Tippen beide daneben, zählt die Runde nicht", l3.nr === 1 && l3.punkte.a === 0 && l3.punkte.b === 0);
    pruefe("Blitzpaar: Nur für sich selbst, nur in der laufenden Runde",
      !BP.darf(l0, `b0:${p0}`, "a") && !BP.darf(l0, `a1:${p0}`, "a") && !BP.darf(l0, "a0:12", "a") && lage(["a1:0"]).dran === null);
    const sieg = [];
    for (let i = 0; i < 5; i += 1) sieg.push(`a${i}:${lage(sieg).runde.paar[1]}`);
    pruefe("Blitzpaar: Fünf Punkte gewinnen", lage(sieg).ende === "a" && lage(sieg).dran === null);
    let legal = true;
    for (const stufe of Object.keys(BP.stufen)) {
      const z = [];
      for (let l = lage(z); !l.ende && z.length < 200; l = lage(z)) {
        // Wer danebengetippt hat, setzt aus – dann tippt der andere.
        const r = BP.computer(l, z.length % 3 ? "b" : "a", stufe) || BP.computer(l, z.length % 3 ? "a" : "b", stufe);
        if (!r || !BP.darf(l, r.zug, r.zug[0]) || !(r.warte > 0)) { legal = false; break; }
        z.push(r.zug);
      }
    }
    pruefe("Blitzpaar: Der Computer tippt auf jeder Stufe nur Erlaubtes und lässt sich Zeit", legal);
  }

  // Miteinander (gemeinsam): Der Rahmen kennt «g» und «v» – Texte, Bilanz,
  // Feiern, die Zahl in der Leiste.
  pruefe("zwei.js kennt Spiele miteinander: geschafft (g) und verpasst (v)",
    /ende === "g"\) standard = \{ text: texte\.geschafft/.test(zweiJs) && /st\.ende === "v"\) standard = \{ text: texte\.verpasst/.test(zweiJs)
    && /\["a", "g"\]\.includes\(lage\.ende\) \? "s"/.test(zweiJs) && /S\.spiel\?\.gemeinsam\) return `\$\{x\.s\} geschafft/.test(zweiJs)
    && /S\.spiel\.lage\(teile\(roh\), \{ roh: String\(roh \|\| ""\), beginnt, saat: Number\(saat\) \|\| 0, stufe: stufeJetzt\(\) \}\)/.test(zweiJs));

  // Schatzkarte & Kompass: Hinweis und Schritt im Wechsel, Felsen halten
  // auf, eine Grube führt zurück zum Start, Graben findet den Schatz oder
  // kostet einen Schritt – und ein Partner, der jedem Hinweis folgt, kommt
  // immer an.
  const SK = angemeldet.schatzkarte;
  if (SK) {
    const lage = (zuege, beginnt = "a", saat = 77, stufe = null) => SK.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const s0 = lage([]);
    const i = s0.insel;
    pruefe("Schatzkarte: Wer beginnt, hat die Karte – erst Hinweis, dann Schritt",
      s0.leser === "a" && s0.sucher === "b" && s0.dran === "a" && SK.darf(s0, "HN", "a") && !SK.darf(s0, "SN", "a") && !SK.darf(s0, "HN", "b")
      && lage(["HO"]).dran === "b" && SK.darf(lage(["HO"]), "SO", "b") && SK.darf(lage(["HO"]), "SG", "b") && lage([], "b").leser === "b");
    pruefe("Schatzkarte: Dieselbe Saat, dieselbe Insel – und es gibt immer einen sicheren Weg",
      JSON.stringify([...lage([], "a", 77).insel.fels]) === JSON.stringify([...i.fels]) && i.schritte > i.kurz
      && !i.fels.has(i.start) && !i.grube.has(i.start) && !i.fels.has(i.schatz) && !i.grube.has(i.schatz));
    // Vom Start ein Schritt in jede Richtung: was passiert?
    const n = i.n;
    const nach = (f, d) => { const r = Math.floor(f / n) + { N: -1, S: 1, O: 0, W: 0 }[d]; const c = (f % n) + { N: 0, S: 0, O: 1, W: -1 }[d]; return r >= 0 && c >= 0 && r < n && c < n ? r * n + c : -1; };
    let ok = true;
    for (const d of ["N", "O", "S", "W"]) {
      const l = lage(["H" + d, "S" + d]);
      const ziel = nach(i.start, d);
      const soll = ziel < 0 ? ["wasser", i.start] : i.fels.has(ziel) ? ["fels", i.start] : i.grube.has(ziel) ? ["grube", i.start] : ["schritt", ziel];
      if (l.ereignis !== soll[0] || l.pos !== soll[1] || l.uebrig !== i.schritte - 1) ok = false;
    }
    pruefe("Schatzkarte: Wasser und Felsen halten auf, eine Grube führt zurück zum Start, jeder Schritt zählt", ok);
    const leer = lage(["HG", "SG"]);
    pruefe("Schatzkarte: Graben, wo nichts ist, kostet einen Schritt", !leer.ende && leer.ereignis === "leer" && leer.uebrig === i.schritte - 1);
    const zuWenig = [];
    for (let k = 0; k < i.schritte; k += 1) zuWenig.push("HG", "SG");
    pruefe("Schatzkarte: Sind die Schritte aus, ist es nicht geschafft (v)", lage(zuWenig).ende === "v" && lage(zuWenig).dran === null);
    let immer = true;
    let gruben = 0;
    for (const stufe of [null, ...Object.keys(SK.stufen)]) {
      for (let p = 0; p < 10; p += 1) {
        const z = [];
        const beginnt = p % 2 ? "b" : "a";
        let l = lage(z, beginnt, 300 + p, stufe);
        gruben += l.insel.grube.size;
        while (!l.ende && z.length < 400) {
          const r = SK.computer(l, l.dran);
          if (!SK.darf(l, r.zug, l.dran)) { immer = false; break; }
          z.push(r.zug);
          l = lage(z, beginnt, 300 + p, stufe);
        }
        if (l.ende !== "g") immer = false;
      }
    }
    pruefe(`Schatzkarte: Zwei, die sich verstehen (der Computer in beiden Rollen), finden den Schatz auf jeder Insel (50 Partien, ${gruben} Gruben)`, immer);
    pruefe("Schatzkarte: Die Stufen machen die Insel grösser, mit mehr Gruben und weniger Luft",
      lage([], "a", 5, "leicht").insel.n < lage([], "a", 5, "schwer").insel.n
      && lage([], "a", 5, "leicht").insel.grube.size < lage([], "a", 5, "schwer").insel.grube.size);
  }

  // Malen und Raten: sechs Runden, die Rollen wechseln; richtig heisst
  // nächste Runde, drei Fehler auch; vier erraten ist geschafft. Die Striche
  // gehen über partie/<raum>/live – erst wenn beide da sind, nur Ziffern.
  const liveRegel = liveRegeln?.partie?.$raum?.live?.$stueck;
  pruefe("Die Regeln kennen den Live-Ort einer Partie: erst zu zweit, nur Ziffern und Trenner, höchstens 40 000 Zeichen",
    /child\('b'\)\.exists\(\)/.test(liveRegel?.[".write"] || "") && /\$stueck\.matches/.test(liveRegel?.[".write"] || "")
    && /length <= 40000/.test(liveRegel?.[".validate"] || "") && /\^\[0-9,;\|\]\*\$/.test(liveRegel?.[".validate"] || ""));
  pruefe("zwei.js bietet den Spielen den Live-Ort an (LernappZwei.live), nur im Duell",
    /function live\(raum\)[\s\S]*?partie\/\$\{raum\}\/live\//.test(zweiJs) && /\n    live,\n/.test(zweiJs));
  const MR = angemeldet.malen;
  if (MR) {
    const lage = (zuege, beginnt = "a", saat = 5, stufe = null) => MR.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const m0 = lage([]);
    const woerter = new Set(m0.runden.map((r) => r.wort));
    pruefe("Malen und Raten: sechs verschiedene Wörter, je sechs Antworten mit der richtigen – dieselbe Saat, dieselben Runden",
      m0.runden.length === 6 && woerter.size === 6 && m0.runden.every((r) => r.wahl.length === 6 && r.wahl[r.richtig] === r.wort && new Set(r.wahl).size === 6)
      && JSON.stringify(lage([], "a", 5).runden) === JSON.stringify(m0.runden));
    const c0 = lage([], "a", 5, "leicht");
    pruefe("Malen und Raten: Wer beginnt, malt zuerst – dann wechselt es jede Runde, auch gegen den Computer",
      m0.maler === "a" && m0.dran === "b" && lage([`R0:${m0.runden[0].richtig}`]).maler === "b" && lage([], "b").maler === "b"
      && c0.maler === "a" && c0.dran === "b" && lage([`R0:${c0.runden[0].richtig}`], "a", 5, "leicht").maler === "b"
      && lage([], "b", 5, "leicht").maler === "b");
    pruefe("Malen und Raten: Malt der Computer, macht er keinen Zug (man rät selbst)",
      MR.computer(lage([], "b", 5, "leicht"), "b", "leicht", { nr: 0 }) === null && MR.computer(c0, "a", "leicht", { nr: 0 }) === null);
    if (MR.fuerPruefung) {
      // Der Computer errät, was man malt: Er vergleicht die Zeichnung mit
      // seinen Bildern. Seine eigenen Bilder – verschoben, kleiner, schief
      // und ohne den letzten Strich – erkennt er unter allen zwanzig.
      const { WOERTER, erkenne } = MR.fuerPruefung;
      const alleWoerter = WOERTER.map((_, i) => i);
      const verschoben = (st, k) => st.map((strich) => strich.map(([x, y]) => [300 + (x - 500) * 0.55 + k * 9, 420 + (y - 500) * 0.6 + (x - 500) * 0.05]));
      const nichtErkannt = alleWoerter.filter((w) => erkenne(verschoben(WOERTER[w].malen(), w), alleWoerter)[0] !== w);
      pruefe(`Malen und Raten: Der Computer erkennt alle ${WOERTER.length} Bilder beim ersten Versuch, auch verschoben und schief (${nichtErkannt.map((w) => WOERTER[w].wort).join(", ") || "alle"})`, !nichtErkannt.length);
      // Unfertig (ohne den letzten Strich) ist manches mehrdeutig – ein
      // Ballon ohne Schnur ist auch ein Apfel. In drei Versuchen klappt es
      // trotzdem fast immer.
      const unfertig = alleWoerter.filter((w) => { const st = WOERTER[w].malen(); return erkenne(verschoben(st.length > 2 ? st.slice(0, -1) : st, w), alleWoerter).slice(0, 3).includes(w); });
      pruefe(`Malen und Raten: Unfertige Bilder errät er in drei Versuchen unter allen fast immer (${unfertig.length} von ${WOERTER.length})`, unfertig.length >= WOERTER.length * 0.9);
      // Viele Wörter, jedes einmal, jedes mit eigenem Bild, jede Zeichnung auf
      // dem Blatt.
      const namen = WOERTER.map((w) => w.wort);
      const bilder = WOERTER.map((w) => w.bild);
      const ausserhalb = WOERTER.filter((w) => w.malen().some((st) => st.length < 2 || st.some(([x, y]) => !(x >= 0 && x <= 1000 && y >= 0 && y <= 1000))));
      pruefe(`Malen und Raten: ${WOERTER.length} Wörter (mindestens 80), keines doppelt, jedes mit eigenem Bild, jede Zeichnung ganz auf dem Blatt (${ausserhalb.map((w) => w.wort).join(", ") || "alle"})`,
        WOERTER.length >= 80 && new Set(namen).size === namen.length && new Set(bilder).size === bilder.length && !ausserhalb.length);
      // Weniger Wiederholungen: Eine neue Partie meidet die Wörter der
      // letzten Partien (auf diesem Gerät).
      if (MR.fuerPruefung.neuePartie && MR.fuerPruefung.zuletztMerken) {
        const { neuePartie, zuletztMerken, runden: rundenVon } = MR.fuerPruefung;
        const verlauf = [];
        let wieder = 0;
        for (let p = 0; p < 15; p += 1) {
          const woerter = rundenVon(neuePartie("mittel").saat, "mittel").map((r) => WOERTER[r.wort].wort);
          const letzte = new Set(verlauf.slice(-5).flat());
          wieder += woerter.filter((w) => letzte.has(w)).length;
          verlauf.push(woerter);
          zuletztMerken(woerter);
        }
        pruefe(`Malen und Raten: In 15 Partien kommt kein Wort aus den fünf Partien davor wieder (${wieder})`, wieder === 0);
      }
      pruefe("Malen und Raten: Ohne Zeichnung rät der Computer nicht drauflos", erkenne([], [3, 1, 2]).join() === "3,1,2");
    }
    const falsch0 = [0, 1, 2, 3, 4, 5].filter((i) => i !== m0.runden[0].richtig);
    const m1 = lage([`R0:${falsch0[0]}`]);
    const m2 = lage(falsch0.slice(0, 3).map((i) => `R0:${i}`));
    pruefe("Malen und Raten: Ein Fehler kostet einen Versuch, drei beenden die Runde",
      m1.runde === 0 && m1.falsch.length === 1 && !MR.darf(m1, `R0:${falsch0[0]}`, "b") && MR.darf(m1, `R0:${m0.runden[0].richtig}`, "b")
      && m2.runde === 1 && m2.erraten === 0);
    pruefe("Malen und Raten: Raten darf nur, wer nicht malt, und nur in der laufenden Runde",
      !MR.darf(m0, "R0:0", "a") && MR.darf(m0, "R0:0", "b") && !MR.darf(m0, "R1:0", "b") && !MR.darf(m0, "R0:6", "b") && lage(["R1:0"]).dran === null);
    const alle = [];
    for (let r = 0; r < 6; r += 1) alle.push(`R${r}:${lage(alle).runden[r].richtig}`);
    const vier = [];
    for (let r = 0; r < 6; r += 1) {
      const l = lage(vier);
      if (r < 4) vier.push(`R${r}:${l.runden[r].richtig}`);
      else [0, 1, 2, 3, 4, 5].filter((i) => i !== l.runden[r].richtig).slice(0, 3).forEach((i) => vier.push(`R${r}:${i}`));
    }
    const drei = [];
    for (let r = 0; r < 6; r += 1) {
      const l = lage(drei);
      if (r < 3) drei.push(`R${r}:${l.runden[r].richtig}`);
      else [0, 1, 2, 3, 4, 5].filter((i) => i !== l.runden[r].richtig).slice(0, 3).forEach((i) => drei.push(`R${r}:${i}`));
    }
    pruefe("Malen und Raten: Vier von sechs erraten ist geschafft, drei nicht", lage(alle).ende === "g" && lage(vier).ende === "g" && lage(drei).ende === "v");
    pruefe("Malen und Raten: Die Stufen: drei, vier, sechs, acht Antworten",
      ["leicht", "einfach", "mittel", "schwer"].map((st) => lage([], "a", 9, st).runden[0].wahl.length).join() === "3,4,6,8");
  }

  // Wackelturm: Ob der Turm hält, ist reine Rechnung (Schwerpunkt über der
  // Auflage, jeder Klotz berührt den darunter) – gleich auf jedem Gerät.
  const WT = angemeldet.wackelturm;
  if (WT?.fuerPruefung) {
    const { haelt } = WT.fuerPruefung;
    const lage = (zuege, beginnt = "a", saat = 3, stufe = null) => WT.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    pruefe("Wackelturm: Klötze genau übereinander halten; ein Klotz ohne Berührung, oder einer über der Kante, nicht",
      haelt([{ x: 500, b: 300 }, { x: 500, b: 200 }, { x: 500, b: 300 }]).haelt
      && !haelt([{ x: 500, b: 300 }, { x: 760, b: 200 }]).haelt
      && haelt([{ x: 500, b: 300 }, { x: 620, b: 200 }]).haelt
      && !haelt([{ x: 500, b: 300 }, { x: 620, b: 200 }, { x: 740, b: 200 }]).haelt);
    pruefe("Wackelturm: Auch der ganze Turm muss über der Platte stehen",
      !haelt([{ x: 720, b: 200 }]).haelt && haelt([{ x: 690, b: 200 }]).haelt && haelt([{ x: 500, b: 300 }]).knapp === 0);
    const l0 = lage([]);
    pruefe("Wackelturm: Wer beginnt, lässt den ersten Klotz fallen – dann abwechselnd",
      l0.dran === "a" && WT.darf(l0, "D500", "a") && !WT.darf(l0, "D500", "b") && !WT.darf(l0, "D1001", "a")
      && lage(["D500"]).dran === "b" && lage(["D500", "D500"]).dran === "a");
    const hoch = [];
    for (let i = 0; i < l0.art.ziel; i += 1) hoch.push("D500");
    pruefe("Wackelturm: Bis zur Zielhöhe genau übereinander – geschafft", lage(hoch).ende === "g" && lage(hoch.slice(0, -1)).ende === null);
    pruefe("Wackelturm: Ein Klotz daneben – umgekippt", lage(["D500", "D900"]).ende === "v" && lage(["D500", "D900"]).dran === null);
    pruefe("Wackelturm: Dieselbe Saat, dieselben Klötze; die Stufen machen den Turm höher und die Klötze schmaler",
      JSON.stringify(lage(hoch, "a", 3).kloetze.map((k) => k.b)) === JSON.stringify(lage(hoch, "a", 3).kloetze.map((k) => k.b))
      && lage([], "a", 3, "leicht").art.ziel < lage([], "a", 3, "schwer").art.ziel
      && Math.max(...lage([], "a", 3, "schwer").art.breiten) < Math.max(...lage([], "a", 3, "leicht").art.breiten) + 1);
    let geschafft = 0;
    for (let p = 0; p < 20; p += 1) {
      const z = [];
      let l = lage(z, "a", 500 + p, "schwer");
      while (!l.ende) { z.push(WT.computer(l, l.dran).zug); l = lage(z, "a", 500 + p, "schwer"); }
      if (l.ende === "g") geschafft += 1;
    }
    pruefe(`Wackelturm: Zwei Computer schaffen auch den schwersten Turm (${geschafft} von 20)`, geschafft >= 18);
  }

  // Zwillings-Labyrinth: Türen öffnen nur, solange jemand auf der Platte
  // steht (oder in der Tür); in die andere hinein geht es nicht; jedes
  // Labyrinth ist lösbar – und braucht beide.
  const ZL = angemeldet.zwillinge;
  if (ZL?.fuerPruefung) {
    const { plan, LABYRINTHE, labyrinth, lageAuf, welches, allein } = ZL.fuerPruefung;
    // Die Regeln an den gezeichneten Labyrinthen (lageAuf), die Partien an
    // erzeugten (lage mit Saat und Stufe).
    const lage = (zuege, name = "leicht") => lageAuf(labyrinth(name), zuege);
    const l0 = lage([]);
    pruefe("Zwillings-Labyrinth: Beide sind zugleich dran, jede nur mit ihrer Figur",
      l0.dran === "beide" && ZL.darf(l0, "aO", "a") && !ZL.darf(l0, "aO", "b") && ZL.darf(l0, "bO", "b") && !ZL.darf(l0, "aN", "a"));
    // leicht: a kommt nur durch die Tür «!», wenn b auf Platte 1 steht.
    pruefe("Zwillings-Labyrinth: Eine Tür ist zu – bis jemand auf ihrer Platte steht",
      !ZL.darf(lage(["aO", "aO"]), "aO", "a") && ZL.darf(lage(["aO", "aO", "bO", "bO"]), "aO", "a"));
    pruefe("Zwillings-Labyrinth: Wer in der Tür steht, hält sie offen",
      ZL.darf(lage(["aO", "aO", "bO", "bO", "aO", "bW"]), "aO", "a") && !ZL.darf(lage(["aO", "aO", "bO", "bO", "aO", "aO", "bW"]), "aW", "a"));
    const viele = Array(labyrinth("leicht").schritte).fill(0).map((_, i) => (i % 2 ? "aW" : "aO"));
    pruefe("Zwillings-Labyrinth: Sind die Schritte aus, ist es nicht geschafft", lage(viele).ende === "v" && lage(viele.slice(0, -1)).ende === null);

    // Erzeugte Labyrinthe: aus jedem Grad zwölf. Jedes ist lösbar in den
    // Schritten, die es gibt, keine kommt allein zur Fahne, und zwei Computer
    // als Zwillinge kommen ans Ziel.
    let alleLoesbar = true;
    let brauchtBeide = true;
    let partner = true;
    const nichtGut = [];
    for (let grad = 0; grad < 8; grad += 1) {
      for (let k = 0; k < 12; k += 1) {
        const name = `g${grad}-${(k * 2654435761 + grad * 97) % 0x10000000}`;
        const lab = labyrinth(name);
        if (lab.grad !== grad || !/^g/.test(lab.name)) { nichtGut.push(name); continue; }
        const weg = plan({ lab: name, pos: { a: lab.a, b: lab.b } });
        const z = [];
        let l = lage(z, name);
        for (const zug of weg) { if (!ZL.darf(l, zug, zug[0])) { alleLoesbar = false; break; } z.push(zug); l = lage(z, name); }
        if (l.ende !== "g" || !weg.length || weg.length > lab.schritte) { alleLoesbar = false; nichtGut.push(name); }
        if (allein(lab, "a") || allein(lab, "b") || new Set(weg.map((x) => x[0])).size < 2) { brauchtBeide = false; nichtGut.push(name); }
        if (k < 4) {
          const zz = [];
          let ll = lage(zz, name);
          for (let i = 0; i < 600 && !ll.ende; i += 1) {
            const r = ZL.computer(ll, i % 2 ? "b" : "a") || ZL.computer(ll, i % 2 ? "a" : "b");
            if (!r) break;
            zz.push(r.zug);
            ll = lage(zz, name);
          }
          if (ll.ende !== "g") { partner = false; nichtGut.push(name); }
        }
      }
    }
    // Die vier gezeichneten (Ersatz): lösbar, und der Weg braucht beide (in
    // «einfach» braucht nur a Hilfe – das war schon immer so).
    for (const name of Object.keys(LABYRINTHE)) {
      const lab = labyrinth(name);
      const weg = plan({ lab: name, pos: { a: lab.a, b: lab.b } });
      if (!weg.length || weg.length > lab.schritte || new Set(weg.map((x) => x[0])).size < 2) { alleLoesbar = false; nichtGut.push(name); }
    }
    pruefe(`Zwillings-Labyrinth: Jedes erzeugte Labyrinth (8 Grade × 12) und jedes gezeichnete ist lösbar, in den Schritten, die es gibt${nichtGut.length ? ` (${[...new Set(nichtGut)].join(", ")})` : ""}`, alleLoesbar);
    pruefe("Zwillings-Labyrinth: In keinem erzeugten kommt eine allein zu ihrer Fahne – beide brauchen Hilfe", brauchtBeide);
    pruefe("Zwillings-Labyrinth: Zwei Computer als Zwillinge kommen in den erzeugten Labyrinthen ans Ziel", partner);
    // Dieselbe Saat, dasselbe Labyrinth (im Duell sehen es beide gleich);
    // jede neue Partie ein anderes; alle zwei Partien in Folge ein Grad mehr.
    pruefe("Zwillings-Labyrinth: Dieselbe Saat gibt dasselbe Labyrinth",
      labyrinth("g3-424242").karte.join() === ZL.fuerPruefung.erzeuge(424242, 3).join() && welches(0x20000123, "leicht") === "g2-291");
    const karten = new Set();
    for (let i = 0; i < 30; i += 1) karten.add(labyrinth(welches(ZL.neuePartie("leicht", { nr: 0 }).saat, "leicht")).karte.join("/"));
    pruefe(`Zwillings-Labyrinth: Jede neue Partie bringt ein anderes Labyrinth (${karten.size} verschiedene in 30)`, karten.size >= 29);
    const grade = [0, 1, 2, 3, 4, 8, 20].map((nr) => labyrinth(welches(ZL.neuePartie("leicht", { nr }).saat, "leicht")).grad);
    const gradeDuell = [0, 2, 20].map((nr) => labyrinth(welches(ZL.neuePartie(null, { nr }).saat, null)).grad);
    pruefe(`Zwillings-Labyrinth: Alle zwei Partien in Folge wird es schwerer, höchstens vier Grade (${grade.join(",")}; Duell ${gradeDuell.join(",")})`,
      grade.join(",") === "0,0,1,1,2,4,4" && gradeDuell.join(",") === "1,2,5"
      && labyrinth(welches(ZL.neuePartie("schwer", { nr: 30 }).saat, "schwer")).grad === 7);
    const gross = [0, 3, 7].map((grad) => { const l = labyrinth(`g${grad}-777`); return l.w * l.h; });
    pruefe(`Zwillings-Labyrinth: Höhere Grade sind grösser (${gross.join(" < ")} Felder)`, gross[0] < gross[1] && gross[1] < gross[2]);
  }

  // Bohnen säen: säen, den Topf des Gegenübers überspringen, nochmal,
  // rauben, das Ende – an kurzen Folgen und gebauten Mulden; dann ganze
  // Partien Computer gegen Computer.
  const BS = angemeldet.bohnen;
  if (BS?.fuerPruefung) {
    const { schritt, anfang, TOPF, REIHE } = BS.fuerPruefung;
    const lage = (zuege, beginnt = "a") => BS.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const l0 = lage([]);
    pruefe("Bohnen säen: Zu Beginn liegen in jeder Mulde vier Bohnen, die Töpfe sind leer, wer beginnt, ist dran",
      [...REIHE.a, ...REIHE.b].every((i) => l0.mulden[i] === 4) && l0.mulden[TOPF.a] === 0 && l0.mulden[TOPF.b] === 0 && l0.dran === "a" && lage([], "b").dran === "b");
    const l1 = lage(["2"]);
    pruefe("Bohnen säen: Vier Bohnen aus Mulde 3 – die letzte liegt im Topf, und a darf nochmal",
      l1.mulden.join(",") === "4,4,0,5,5,5,1,4,4,4,4,4,4,0" && l1.dran === "a" && l1.nochmal === true);
    const l2 = lage(["0"]);
    pruefe("Bohnen säen: Sonst ist das Gegenüber dran", l2.mulden.join(",") === "0,5,5,5,5,4,0,4,4,4,4,4,4,0" && l2.dran === "b" && !l2.nochmal);
    const viele = anfang(); viele[5] = 9;
    const s1 = schritt(viele, 5, "a");
    pruefe("Bohnen säen: Den Topf des Gegenübers überspringt man",
      s1.m[TOPF.b] === 0 && s1.weg.join(",") === "6,7,8,9,10,11,12,0,1" && s1.m[0] === 5 && s1.m[1] === 5);
    const raub = anfang(); raub[0] = 1; raub[1] = 0; raub[11] = 5;
    const s2 = schritt(raub, 0, "a");
    pruefe("Bohnen säen: Landet die letzte in einer eigenen leeren Mulde, raubt man, was gegenüber liegt",
      s2.raub?.zahl === 6 && s2.m[TOPF.a] === 6 && s2.m[1] === 0 && s2.m[11] === 0 && !s2.nochmal);
    const leer = anfang(); leer[0] = 1; leer[1] = 0; leer[11] = 0;
    pruefe("Bohnen säen: Liegt gegenüber nichts, wird nicht geraubt", (() => { const s = schritt(leer, 0, "a"); return !s.raub && s.m[1] === 1; })());
    const schluss = Array(14).fill(0); schluss[5] = 1; schluss[TOPF.a] = 20; schluss[7] = 3; schluss[TOPF.b] = 24;
    const s3 = schritt(schluss, 5, "a");
    pruefe("Bohnen säen: Ist eine Reihe leer, ist es aus – was noch liegt, kommt in den Topf dessen, dem die Mulde gehört",
      s3.ende === "b" && s3.m[TOPF.a] === 21 && s3.m[TOPF.b] === 27 && s3.rest?.b === 3 && [...REIHE.a, ...REIHE.b].every((i) => s3.m[i] === 0));
    pruefe("Bohnen säen: nur eine eigene Mulde mit Bohnen, nur wer dran ist",
      BS.darf(l0, "0", "a") && BS.darf(l0, "5", "a") && !BS.darf(l0, "6", "a") && !BS.darf(l0, "7", "a") && !BS.darf(l0, "0", "b")
      && !BS.darf(lage(["0"]), "0", "b") && BS.darf(lage(["0"]), "7", "b") && !BS.darf(lage(["0", "7"]), "0", "a") && !BS.darf(l0, "05", "a")
      && lage(["0", "0"]).dran === null);
    // Ganze Partien: zufällig (mit Saat) – die Bohnen bleiben 48, und es
    // gibt auch ein Unentschieden; dann Computer gegen Computer.
    let zufall = 4242;
    const wuerfel = () => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return zufall / 4294967296; };
    let immer48 = true;
    let ausgang = true;
    let remis = null;
    for (let p = 0; p < 300; p += 1) {
      const zuege = [];
      for (let l = lage(zuege); !l.ende; l = lage(zuege)) {
        const offen = REIHE[l.dran].filter((i) => l.mulden[i] > 0);
        zuege.push(String(offen[Math.floor(wuerfel() * offen.length)]));
        if (lage(zuege).mulden.reduce((a, b) => a + b, 0) !== 48) immer48 = false;
      }
      const l = lage(zuege);
      if (l.punkte.a + l.punkte.b !== 48 || l.ende !== (l.punkte.a > l.punkte.b ? "a" : l.punkte.b > l.punkte.a ? "b" : "u")) ausgang = false;
      if (l.ende === "u") remis = l;
    }
    pruefe("Bohnen säen: Es bleiben immer 48 Bohnen", immer48);
    pruefe("Bohnen säen: Am Ende liegen alle 48 in den Töpfen, wer mehr hat, gewinnt", ausgang);
    pruefe("Bohnen säen: 24 zu 24 ist unentschieden", remis?.punkte.a === 24 && remis?.punkte.b === 24);
    let legal = true;
    let schwerSiegt = 0;
    let einfachSiegt = 0;
    let langsam = 0;
    const STUFEN_BS = Object.keys(BS.stufen || {});
    for (let p = 0; p < 32 && legal; p += 1) {
      const [sa, sb] = p < 8 ? [STUFEN_BS[p % 4], STUFEN_BS[3 - (p % 4)]] : p < 24 ? ["mittel", "schwer"] : ["leicht", "einfach"];
      const zuege = [];
      const beginnt = p % 2 ? "b" : "a";
      for (let l = lage(zuege, beginnt); !l.ende; l = lage(zuege, beginnt)) {
        const t = performance.now();
        const antwort = BS.computer(l, l.dran, l.dran === "a" ? sa : sb);
        langsam = Math.max(langsam, performance.now() - t);
        if (!BS.darf(l, antwort?.zug, l.dran) || !(antwort.warte > 0)) { legal = false; break; }
        zuege.push(antwort.zug);
      }
      const ende = lage(zuege, beginnt).ende;
      if (p >= 8 && p < 24 && ende === "b") schwerSiegt += 1;
      if (p >= 24 && ende === "b") einfachSiegt += 1;
    }
    pruefe("Bohnen säen: Jede Stufe nimmt nur eigene Mulden mit Bohnen, bis die Partie aus ist – und wartet, bis das Säen zu sehen war", legal);
    pruefe(`Bohnen säen: «Schwer» schlägt «Mittel» fast immer (${schwerSiegt} von 16)`, schwerSiegt >= 13);
    pruefe(`Bohnen säen: «Einfach» schlägt «Ganz leicht» meistens (${einfachSiegt} von 8)`, einfachSiegt >= 5);
    pruefe(`Bohnen säen: «Schwer» rechnet schnell (längstens ${langsam.toFixed(0)} ms)`, langsam < 600);
  }

  // Wolf und Schafe: wer welche Rolle hat, wie die Figuren ziehen, wann es
  // aus ist – und ganze Partien Computer gegen Computer.
  const WS = angemeldet.wolf;
  if (WS?.fuerPruefung) {
    const { zuegeVon, SCHAFE_START, WOLF_START } = WS.fuerPruefung;
    const lage = (zuege, beginnt = "a") => WS.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const l0 = lage([]);
    const l0b = lage([], "b");
    pruefe("Wolf und Schafe: Wer beginnt, hat die Schafe und zieht zuerst; das Gegenüber ist der Wolf",
      l0.rollen.schafe === "a" && l0.rollen.wolf === "b" && l0.dran === "a" && l0.art === "schafe"
      && l0b.rollen.schafe === "b" && l0b.dran === "b" && l0.schafe.join(",") === SCHAFE_START.join(",") && l0.wolf === WOLF_START);
    pruefe("Wolf und Schafe: Ein Schaf geht einen Schritt schräg nach vorn – nicht gerade, nicht zurück, nicht weiter",
      WS.darf(l0, "56-49", "a") && WS.darf(l0, "58-51", "a") && WS.darf(l0, "58-49", "a") && !WS.darf(l0, "56-48", "a")
      && !WS.darf(l0, "56-42", "a") && !WS.darf(lage(["58-49", "3-10"]), "49-58", "a"));
    const l1 = lage(["58-49"]);
    pruefe("Wolf und Schafe: Der Wolf geht schräg in jede Richtung, nur der Wolf, nur wer dran ist",
      l1.dran === "b" && WS.darf(l1, "3-10", "b") && WS.darf(l1, "3-12", "b") && !WS.darf(l1, "3-11", "b") && !WS.darf(l1, "56-47", "b")
      && !WS.darf(l1, "3-10", "a") && WS.darf(lage(["58-49", "3-10"]), "60-51", "a") && WS.darf(lage(["58-49", "3-10", "60-51"]), "10-3", "b"));
    pruefe("Wolf und Schafe: Kein Feld doppelt, kein heller Platz, keine schiefe Schreibweise",
      !WS.darf(lage(["58-49", "3-10"]), "56-49", "a") && WS.darf(lage(["58-49", "3-10"]), "60-51", "a") && !WS.darf(l0, "056-49", "a") && !WS.darf(l0, "56-49x", "a")
      && zuegeVon(l0, "schafe").every(([, b]) => (Math.floor(b / 8) + (b % 8)) % 2 === 1) && lage(["56-48"]).dran === null);
    // Ganze Partien: die Schafe «Schwer» sperren den Wolf ein; zufällige
    // Schafe lassen ihn durch.
    let legal = true;
    let langsam = 0;
    let eingesperrt = 0;
    let durchgebrochen = 0;
    const PAARE = [["schwer", "mittel"], ["schwer", "einfach"], ["leicht", "mittel"], ["leicht", "einfach"], ["einfach", "leicht"], ["mittel", "leicht"], ["einfach", "einfach"], ["leicht", "leicht"]];
    for (let p = 0; p < PAARE.length && legal; p += 1) {
      const [schafe, wolf] = PAARE[p];
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      for (let l = lage(zuege, beginnt); !l.ende; l = lage(zuege, beginnt)) {
        if (zuege.length > 200) { legal = false; break; }
        const art = l.rollen.schafe === l.dran ? "schafe" : "wolf";
        const t = performance.now();
        const z = WS.computer(l, l.dran, art === "schafe" ? schafe : wolf);
        langsam = Math.max(langsam, performance.now() - t);
        if (!WS.darf(l, z, l.dran)) { legal = false; break; }
        zuege.push(z);
      }
      const l = lage(zuege, beginnt);
      if (p < 2 && l.sieger === "schafe" && l.ende === l.rollen.schafe) eingesperrt += 1;
      if (p >= 2 && p < 4 && l.sieger === "wolf" && l.durch && l.ende === l.rollen.wolf) durchgebrochen += 1;
    }
    pruefe("Wolf und Schafe: Jede Stufe zieht als Schafe und als Wolf nur, was erlaubt ist, bis die Partie aus ist", legal);
    pruefe(`Wolf und Schafe: Die Schafe auf «Schwer» sperren den Wolf ein (${eingesperrt} von 2)`, eingesperrt === 2);
    pruefe(`Wolf und Schafe: Zufällige Schafe lassen den Wolf durch – er gewinnt (${durchgebrochen} von 2)`, durchgebrochen === 2);
    pruefe(`Wolf und Schafe: «Schwer» rechnet schnell genug (längstens ${langsam.toFixed(0)} ms)`, langsam < 1500);
  }

  // Rate-Tier: Tiere und Fragen, die geheimen Tiere aus der Saat, fragen,
  // ausschliessen, raten – und ganze Partien Computer gegen Computer.
  const RT = angemeldet.ratetier;
  if (RT?.fuerPruefung) {
    const { FRAGEN, TIERE, geheimeTiere } = RT.fuerPruefung;
    pruefe("Rate-Tier: 16 Tiere, acht Fragen, jedes Tier mit eigener Antwort auf jede Frage, und jedes ist anders",
      TIERE.length === 16 && FRAGEN.length === 8 && TIERE.every((t) => /^[01]{8}$/.test(t.ant) && t.bild && t.wort && ["der", "die", "das"].includes(t.art))
      && new Set(TIERE.map((t) => t.ant)).size === 16 && new Set(TIERE.map((t) => t.wort)).size === 16);
    pruefe("Rate-Tier: Jede Frage teilt die Tiere (es gibt Ja und Nein)",
      FRAGEN.every((_, q) => TIERE.some((t) => t.ant[q] === "1") && TIERE.some((t) => t.ant[q] === "0")));
    const gezogen = { a: new Set(), b: new Set() };
    let verschieden = true;
    for (let s = 1; s <= 3000; s += 1) { const g = geheimeTiere(s); gezogen.a.add(g.a); gezogen.b.add(g.b); if (g.a === g.b) verschieden = false; }
    pruefe("Rate-Tier: Die geheimen Tiere kommen aus der Saat, sind verschieden, und jedes kommt vor",
      verschieden && gezogen.a.size === 16 && gezogen.b.size === 16 && JSON.stringify(geheimeTiere(42)) === JSON.stringify(geheimeTiere(42)));
    const saat = 4242;
    const g = geheimeTiere(saat);
    const lage = (zuege, beginnt = "a") => RT.lage(zuege, { roh: zuege.join("."), beginnt, saat });
    const l0 = lage([]);
    pruefe("Rate-Tier: Zu Beginn ist jedes Tier möglich, wer beginnt, ist dran", l0.moeglich.a.length === 16 && l0.dran === "a" && lage([], "b").dran === "b");
    const l1 = lage(["F2"]);
    pruefe("Rate-Tier: Eine Frage – die Antwort kommt vom Tier der anderen, was nicht passt, fällt weg, die andere ist dran",
      l1.fragen.a[0]?.ja === (TIERE[g.b].ant[2] === "1") && l1.moeglich.a.includes(g.b) && l1.moeglich.a.every((t) => TIERE[t].ant[2] === TIERE[g.b].ant[2])
      && l1.moeglich.a.length < 16 && l1.dran === "b" && l1.moeglich.b.length === 16);
    const falsch = TIERE.map((_, t) => t).find((t) => t !== g.b);
    const l2 = lage([`T${falsch}`]);
    pruefe("Rate-Tier: Falsch geraten – das Tier fällt weg, die andere ist dran", l2.dran === "b" && !l2.ende && !l2.moeglich.a.includes(falsch) && l2.moeglich.a.length === 15);
    const l3 = lage(["F0", "F1", `T${g.b}`]);
    pruefe("Rate-Tier: Richtig geraten – gewonnen", l3.ende === "a" && l3.dran === null);
    pruefe("Rate-Tier: Jede Frage nur einmal, raten nur, was noch möglich ist, nur wer dran ist",
      RT.darf(l0, "F0", "a") && RT.darf(l0, "F7", "a") && !RT.darf(l0, "F8", "a") && !RT.darf(l0, "F0", "b") && !RT.darf(lage(["F0", "F1"]), "F0", "a")
      && RT.darf(lage(["F0", "F1"]), "F1", "a") && !RT.darf(lage(["F0", "F1"]), `T${TIERE.findIndex((t) => t.ant[0] !== TIERE[g.b].ant[0])}`, "a")
      && !RT.darf(l0, "F01", "a") && !RT.darf(l0, "X1", "a") && lage(["F0", "F1", "F0"]).dran === null);
    // Ganze Partien: Computer gegen Computer auf allen Stufen, mit vielen Saaten.
    let legal = true;
    let laenge = 0;
    let schwerSiegt = 0;
    const STUFEN_RT = Object.keys(RT.stufen || {});
    for (let p = 0; p < 200 && legal; p += 1) {
      const [sa, sb] = p < 100 ? [STUFEN_RT[p % 4], STUFEN_RT[(p >> 2) % 4]] : ["schwer", "leicht"];
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      const la = (z) => RT.lage(z, { roh: z.join("."), beginnt, saat: 1000 + p });
      for (let l = la(zuege); !l.ende; l = la(zuege)) {
        if (zuege.length > 48) { legal = false; break; }
        const antwort = RT.computer(l, l.dran, l.dran === "a" ? sa : sb);
        if (!RT.darf(l, antwort?.zug, l.dran)) { legal = false; break; }
        zuege.push(antwort.zug);
      }
      laenge = Math.max(laenge, zuege.length);
      if (p >= 100 && la(zuege).ende === "a") schwerSiegt += 1;
    }
    pruefe(`Rate-Tier: Jede Stufe fragt und rät nur, was erlaubt ist, und jede Partie endet (längstens ${laenge} Züge)`, legal && laenge <= 48);
    pruefe(`Rate-Tier: «Schwer» schlägt «Ganz leicht» meistens (${schwerSiegt} von 100)`, schwerSiegt >= 70);
  }

  // Brückenschlag: die Nachbarn der Sechsecke, Ketten von Rand zu Rand,
  // kein Unentschieden – und ganze Partien Computer gegen Computer.
  const BK = angemeldet.brueckenschlag;
  if (BK?.fuerPruefung) {
    const { N, FELDER, NACHBARN, kette } = BK.fuerPruefung;
    const lage = (zuege, beginnt = "a") => BK.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    pruefe("Brückenschlag: 7 × 7 Sechsecke, innen sechs Nachbarn, in den Ecken zwei oder drei, und jeder Nachbar kennt den anderen",
      N === 7 && FELDER === 49 && NACHBARN[24].length === 6 && NACHBARN[0].length === 2 && NACHBARN[6].length === 3 && NACHBARN[42].length === 3 && NACHBARN[48].length === 2
      && NACHBARN.every((ns, f) => ns.every((n) => NACHBARN[n].includes(f))));
    const quer = [];
    for (let c = 0; c < 7; c += 1) { quer.push(String(21 + c)); if (c < 6) quer.push(String(c)); }
    const lq = lage(quer);
    pruefe("Brückenschlag: Koralle verbindet links und rechts – die Kette steht fest", lq.ende === "a" && lq.weg?.length === 7 && lage(quer.slice(0, -1)).ende === null);
    // Gold: die rechte Spalte hinunter – (r, 6) und (r + 1, 6) sind Nachbarn.
    // Koralle legt die linke Spalte, das verbindet nichts.
    const runter = [];
    for (let r = 0; r < 7; r += 1) { runter.push(String(r * 7)); runter.push(String(r * 7 + 6)); }
    pruefe("Brückenschlag: Gold verbindet oben und unten", lage(runter, "a").ende === "b" && lage(runter.slice(0, -1), "a").ende === null);
    pruefe("Brückenschlag: Steine, die sich nur über Eck berühren, sind keine Kette", !kette((() => { const b = Array(49).fill(""); [0, 8, 16, 24, 32, 40, 48].forEach((f) => { b[f] = "b"; }); return b; })(), "b"));
    let zufall = 777;
    const wuerfel = () => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return zufall / 4294967296; };
    let immer = true;
    for (let p = 0; p < 200; p += 1) {
      const z = [...Array(49).keys()].map(String).sort(() => wuerfel() - 0.5);
      const voll = Array(49).fill("");
      z.forEach((f, i) => { voll[Number(f)] = i % 2 ? "b" : "a"; });
      if (Boolean(kette(voll, "a")) === Boolean(kette(voll, "b"))) immer = false;
    }
    pruefe("Brückenschlag: Ist das Feld voll, hat genau einer eine Kette – nie unentschieden", immer);
    pruefe("Brückenschlag: nur ein freies Feld, nur wer dran ist",
      BK.darf(lage([]), "0", "a") && BK.darf(lage([]), "48", "a") && !BK.darf(lage([]), "49", "a") && !BK.darf(lage([]), "0", "b")
      && !BK.darf(lage(["24"]), "24", "b") && !BK.darf(lage([]), "024", "a") && lage(["24", "24"]).dran === null);
    let legal = true;
    let langsam = 0;
    let schwerSiegt = 0;
    const STUFEN_BK = Object.keys(BK.stufen || {});
    for (let p = 0; p < 14 && legal; p += 1) {
      const [sa, sb] = p < 8 ? [STUFEN_BK[p % 4], STUFEN_BK[3 - (p % 4)]] : ["mittel", "schwer"];
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      for (let l = lage(zuege, beginnt); !l.ende; l = lage(zuege, beginnt)) {
        if (zuege.length > 49) { legal = false; break; }
        const t = performance.now();
        const z = BK.computer(l, l.dran, l.dran === "a" ? sa : sb);
        langsam = Math.max(langsam, performance.now() - t);
        if (!BK.darf(l, z, l.dran)) { legal = false; break; }
        zuege.push(z);
      }
      if (p >= 8 && lage(zuege, beginnt).ende === "b") schwerSiegt += 1;
    }
    pruefe("Brückenschlag: Jede Stufe setzt nur auf freie Felder, bis jemand verbunden hat", legal);
    pruefe(`Brückenschlag: «Schwer» schlägt «Mittel» meistens (${schwerSiegt} von 6)`, schwerSiegt >= 4);
    pruefe(`Brückenschlag: «Schwer» rechnet schnell (längstens ${langsam.toFixed(0)} ms)`, langsam < 800);
  }

  // Steine kippen: einklemmen in alle acht Richtungen, aussetzen, das Ende –
  // und ganze Partien Computer gegen Computer.
  const KP = angemeldet.kippen;
  if (KP?.fuerPruefung) {
    const { kippt, anfang } = KP.fuerPruefung;
    const lage = (zuege, beginnt = "a") => KP.lage(zuege, { roh: zuege.join("."), beginnt, saat: 1 });
    const l0 = lage([]);
    pruefe("Steine kippen: Vier Steine über Kreuz, wer beginnt, hat vier Möglichkeiten",
      l0.punkte.a === 2 && l0.punkte.b === 2 && l0.moeglich.join(",") === "19,26,37,44" && lage([], "b").moeglich.join(",") === "20,29,34,43");
    const l1 = lage(["19"]);
    pruefe("Steine kippen: Ein Stein klemmt ein – der eingeklemmte kippt, die andere ist dran",
      l1.brett[19] === "a" && l1.brett[27] === "a" && l1.punkte.a === 4 && l1.punkte.b === 1 && l1.dran === "b" && l1.letzter.gekippt.join() === "27");
    // In mehrere Richtungen zugleich: b auf 0 klemmt waagrecht, senkrecht und schräg ein.
    const stern = Array(64).fill("");
    [1, 8, 9].forEach((f) => { stern[f] = "a"; });
    [2, 16, 18].forEach((f) => { stern[f] = "b"; });
    pruefe("Steine kippen: In mehrere Richtungen zugleich, nur was eingeklemmt ist", kippt(stern, 0, "b").sort((x, y) => x - y).join() === "1,8,9" && kippt(stern, 0, "a").length === 0 && kippt(anfang(), 0, "a").length === 0);
    pruefe("Steine kippen: nur wo etwas kippt, nur wer dran ist",
      KP.darf(l0, "19", "a") && !KP.darf(l0, "18", "a") && !KP.darf(l0, "27", "a") && !KP.darf(l0, "19", "b") && !KP.darf(l0, "019", "a")
      && lage(["18"]).dran === null);
    // Ganze Partien: zufällig (mit Saat) – die Zahl stimmt, Aussetzen kommt
    // vor, es gibt Unentschieden; dann Computer gegen Computer.
    let zufall = 4242;
    const wuerfel = () => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return zufall / 4294967296; };
    let stimmt = true;
    let ausgesetzt = false;
    let remis = null;
    for (let p = 0; p < 400; p += 1) {
      const zuege = [];
      for (let l = lage(zuege); !l.ende; l = lage(zuege)) {
        zuege.push(String(l.moeglich[Math.floor(wuerfel() * l.moeglich.length)]));
        const n = lage(zuege);
        if (n.aussetzen) ausgesetzt = true;
        if (n.punkte.a + n.punkte.b !== zuege.length + 4) stimmt = false;
      }
      const l = lage(zuege);
      if (l.ende !== (l.punkte.a > l.punkte.b ? "a" : l.punkte.b > l.punkte.a ? "b" : "u") || KP.fuerPruefung.moeglich(l.brett, "a").length || KP.fuerPruefung.moeglich(l.brett, "b").length) stimmt = false;
      if (l.ende === "u") remis = l;
    }
    pruefe("Steine kippen: Jeder Zug legt einen Stein dazu; aus ist es erst, wenn niemand mehr setzen kann – wer mehr hat, gewinnt", stimmt);
    pruefe("Steine kippen: Wer nicht setzen kann, setzt aus", ausgesetzt);
    pruefe("Steine kippen: Gleich viele ist unentschieden", remis?.punkte.a === remis?.punkte.b && Boolean(remis));
    let legal = true;
    let langsam = 0;
    let schwerSiegt = 0;
    const STUFEN_KP = Object.keys(KP.stufen || {});
    for (let p = 0; p < 12 && legal; p += 1) {
      const [sa, sb] = p < 8 ? [STUFEN_KP[p % 4], STUFEN_KP[3 - (p % 4)]] : ["mittel", "schwer"];
      const beginnt = p % 2 ? "b" : "a";
      const zuege = [];
      for (let l = lage(zuege, beginnt); !l.ende; l = lage(zuege, beginnt)) {
        const t = performance.now();
        const antwort = KP.computer(l, l.dran, l.dran === "a" ? sa : sb);
        langsam = Math.max(langsam, performance.now() - t);
        if (!KP.darf(l, antwort?.zug, l.dran)) { legal = false; break; }
        zuege.push(antwort.zug);
      }
      if (p >= 8 && lage(zuege, beginnt).ende === "b") schwerSiegt += 1;
    }
    pruefe("Steine kippen: Jede Stufe setzt nur, wo etwas kippt, bis die Partie aus ist", legal);
    pruefe(`Steine kippen: «Schwer» schlägt «Mittel» (${schwerSiegt} von 4)`, schwerSiegt >= 3);
    pruefe(`Steine kippen: «Schwer» rechnet schnell (längstens ${langsam.toFixed(0)} ms)`, langsam < 1500);
  }

  // Rechenduell: die Aufgaben jeder Stufe, richtig und falsch, das Seil, und
  // der Computer, der seine Zeit nicht neu beginnt, wenn die andere antwortet.
  const RD = angemeldet.rechnen;
  if (RD?.fuerPruefung) {
    const { aufgabe, STUFEN, ZIEL } = RD.fuerPruefung;
    const rechne = (t) => { const m = /^(\d+) ([+−×:]) (\d+)$/.exec(t); const x = Number(m[1]); const y = Number(m[3]); return { "+": x + y, "−": x - y, "×": x * y, ":": x / y }[m[2]]; };
    const grenzen = [10, 20, 100, 100, 100];
    let stimmt = true;
    for (let st = 0; st < STUFEN.length && stimmt; st += 1) {
      for (let i = 0; i < 400; i += 1) {
        const a = aufgabe(100 + i, i % 2 ? "b" : "a", i % 31, st);
        if (a.wahl.length !== 4 || new Set(a.wahl).size !== 4 || a.wahl[a.richtig] !== a.ergebnis || a.wahl.some((w) => w < 0)
          || rechne(a.text) !== a.ergebnis || !Number.isInteger(a.ergebnis) || a.ergebnis > grenzen[st]) { stimmt = false; break; }
      }
    }
    pruefe("Rechenduell: Jede Stufe stellt richtige Aufgaben in ihrem Zahlenraum, mit vier verschiedenen Antworten, eine davon richtig, keine negativ", stimmt);
    pruefe("Rechenduell: Fünf Stufen von «bis 10» bis «alles», das Einmaleins rechnet mal",
      STUFEN.length === 5 && /×/.test(aufgabe(7, "a", 0, 3).text) && JSON.stringify(aufgabe(7, "a", 3, 2)) === JSON.stringify(aufgabe(7, "a", 3, 2))
      && JSON.stringify(aufgabe(7, "a", 3, 2)) !== JSON.stringify(aufgabe(7, "b", 3, 2)));
    const saat = 77;
    const lage = (zuege) => RD.lage(zuege, { roh: zuege.join("."), beginnt: "a", saat });
    const r = (sitz, nr, st = 0) => `${sitz}${nr}:${st}:${aufgabe(saat, sitz, nr, st).richtig}`;
    const f = (sitz, nr, st = 0) => `${sitz}${nr}:${st}:${[0, 1, 2, 3].find((k) => k !== aufgabe(saat, sitz, nr, st).richtig)}`;
    const l1 = lage([f("a", 0)]);
    pruefe("Rechenduell: Beide sind zugleich dran; falsch zieht nicht und sperrt nur diese Antwort",
      lage([]).dran === "beide" && l1.seil === 0 && l1.nr.a === 0 && !RD.darf(l1, f("a", 0), "a") && RD.darf(l1, r("a", 0), "a"));
    const l2 = lage([f("a", 0), r("a", 0), r("b", 0, 3)]);
    pruefe("Rechenduell: Richtig zieht das Seil einen Schritt zu sich – jede auf ihrer Stufe",
      l2.seil === 0 && l2.nr.a === 1 && l2.nr.b === 1 && l2.stufe.b === 3 && lage([r("a", 0)]).seil === 1 && lage([r("b", 0, 4)]).seil === -1);
    const fuenf = [0, 1, 2, 3, 4].map((i) => r("a", i, i % 5));
    pruefe(`Rechenduell: Wer das Seil ${ZIEL} Schritte zu sich zieht, gewinnt`, lage(fuenf).ende === "a" && lage(fuenf.slice(0, 4)).ende === null && lage([...fuenf.slice(0, 4), r("b", 0)]).seil === 3);
    pruefe("Rechenduell: nur die eigene, laufende Aufgabe",
      !RD.darf(lage([]), r("a", 1), "a") && !RD.darf(lage([]), r("a", 0), "b") && !RD.darf(lage([]), "a0:5:1", "a") && !RD.darf(lage([]), "a0:0:4", "a") && lage([r("a", 1)]).dran === null);
    // Der Computer: nur erlaubte Antworten, und seine Zeit läuft weiter, auch
    // wenn er dazwischen neu gefragt wird.
    let legal = true;
    for (const st of Object.keys(RD.stufen)) {
      let l = lage([]);
      const zuege = [];
      for (let i = 0; i < 30 && !l.ende; i += 1) {
        const a = RD.computer(l, "b", st, { saat });
        if (!RD.darf(l, a?.zug, "b") || !(a.warte >= 0)) { legal = false; break; }
        zuege.push(a.zug);
        l = lage(zuege);
      }
      if (l.ende !== "b") legal = false;
    }
    const erst = RD.computer(lage([]), "b", "leicht", { saat: 9 }).warte;
    const wieder = RD.computer(lage([r("a", 0)]), "b", "leicht", { saat: 9 }).warte;
    pruefe("Rechenduell: Der Computer antwortet nur, was erlaubt ist, und kommt allein ans Ziel", legal);
    pruefe(`Rechenduell: Antwortet die andere, beginnt die Zeit des Computers nicht von vorn (${Math.round(erst)} ms, dann ${Math.round(wieder)} ms)`, erst > 900 && wieder <= erst);
  }

  // Leiterspiel: die Bretter, die Würfel aus der Saat, würfeln und wählen,
  // Leitern und Rutschen, die Sechs, das Ziel – und ganze Partien.
  const LT = angemeldet.leiter;
  if (LT?.fuerPruefung) {
    const { BRETTER, ZIEL, wurf, ziel } = LT.fuerPruefung;
    pruefe("Leiterspiel: Drei Bretter mit je fünf Leitern und fünf Rutschen; keine beginnt dort, wo eine andere endet, keine auf 1 oder 50",
      BRETTER.length === 3 && BRETTER.every((b) => {
        const von = Object.keys(b).map(Number);
        const nach = Object.values(b);
        return von.filter((v) => b[v] > v).length === 5 && von.filter((v) => b[v] < v).length === 5
          && von.every((v) => v > 1 && v < ZIEL && !nach.includes(v)) && nach.every((n) => n >= 1 && n <= ZIEL);
      }));
    let wuerfeOk = true;
    const gezaehlt = Array(7).fill(0);
    for (let n = 0; n < 600; n += 1) { const w = wurf(42, n); if (w.length !== 2 || w.some((x) => !(x >= 1 && x <= 6))) wuerfeOk = false; w.forEach((x) => { gezaehlt[x] += 1; }); }
    pruefe("Leiterspiel: Zwei Würfel von 1 bis 6, aus der Saat (jedes Gerät würfelt dasselbe), jede Zahl kommt vor",
      wuerfeOk && gezaehlt.slice(1).every((n) => n > 120) && JSON.stringify(wurf(42, 7)) === JSON.stringify(wurf(42, 7)));
    const b0 = BRETTER[0];
    pruefe("Leiterspiel: Eine Leiter führt hinauf, eine Rutsche hinunter, über 50 hinaus bleibt man auf 50",
      ziel(b0, 0, 3).nach === b0[3] && ziel(b0, 0, 3).art === "leiter" && ziel(b0, 13, 6).nach === b0[19] && ziel(b0, 13, 6).art === "rutsche" && ziel(b0, 48, 5).nach === ZIEL);
    // Eine Partie mit Saat 0 (Brett 0): erst würfeln, dann wählen.
    const saat = 3;
    const lage = (zuege, beginnt = "a") => LT.lage(zuege, { roh: zuege.join("."), beginnt, saat });
    const l1 = lage(["W"]);
    const w0 = wurf(saat, 0);
    const l2 = lage(["W", "Z1"]);
    pruefe("Leiterspiel: Erst würfeln, dann einen der zwei Würfel wählen – nur wer dran ist",
      LT.darf(lage([]), "W", "a") && !LT.darf(lage([]), "Z0", "a") && !LT.darf(lage([]), "W", "b") && l1.phase === "waehlen" && JSON.stringify(l1.liegt) === JSON.stringify(w0)
      && LT.darf(l1, "Z0", "a") && !LT.darf(l1, "W", "a") && l2.ort.a === ziel(BRETTER[l2.brettNr], 0, w0[1]).nach && l2.dran === (w0[1] === 6 ? "a" : "b") && lage(["Z0"]).dran === null);
    // Ganze Partien: Computer gegen Computer, jede Stufe.
    let legal = true;
    let langsam = 0;
    let gutSiegt = 0;
    let sechs = false;
    const STUFEN_LT = Object.keys(LT.stufen || {});
    for (let p = 0; p < 60 && legal; p += 1) {
      const [sa, sb] = p < 20 ? [STUFEN_LT[p % 4], STUFEN_LT[3 - (p % 4)]] : ["mittel", "leicht"];
      const zuege = [];
      const la = (z) => LT.lage(z, { roh: z.join("."), beginnt: p % 2 ? "b" : "a", saat: 500 + p });
      for (let l = la(zuege); !l.ende; l = la(zuege)) {
        if (zuege.length > 400) { legal = false; break; }
        const t = performance.now();
        const antwort = LT.computer(l, l.dran, l.dran === "a" ? sa : sb);
        langsam = Math.max(langsam, performance.now() - t);
        if (!LT.darf(l, antwort?.zug, l.dran)) { legal = false; break; }
        zuege.push(antwort.zug);
        if (la(zuege).letzter?.nochmal) sechs = true;
      }
      const l = la(zuege);
      if (l.ende && l.ort[l.ende] < ZIEL) legal = false;
      if (p >= 20 && l.ende === "a") gutSiegt += 1;
    }
    pruefe("Leiterspiel: Jede Stufe würfelt und wählt nur, was erlaubt ist, und wer gewinnt, steht auf 50", legal);
    pruefe("Leiterspiel: Mit einer Sechs ist man nochmal dran", sechs);
    pruefe(`Leiterspiel: Wer klug wählt («Mittel»), gewinnt gegen «Ganz leicht» meistens (${gutSiegt} von 40)`, gutSiegt >= 28);
  }

  // Baumeister: die Pläne, merken – fragen – antworten – setzen – fertig,
  // die Rollen im Wechsel, drei von vier Runden.
  const BM = angemeldet.baumeister;
  if (BM?.fuerPruefung) {
    const { plan, GRADE, gradVon, RUNDEN, GESCHAFFT_AB } = BM.fuerPruefung;
    let plaeneOk = true;
    for (let g = 0; g < GRADE.length; g += 1) for (let s = 1; s < 60; s += 1) {
      const p = plan(s, s % 4, g);
      const farben = new Set(p.felder.filter(Boolean));
      if (p.n !== GRADE[g].n || p.felder.length !== p.n * p.n || p.felder.filter(Boolean).length !== GRADE[g].kloetze
        || p.felder.some((f) => f < 0 || f > GRADE[g].farben) || farben.size !== Math.min(GRADE[g].farben, GRADE[g].kloetze)) plaeneOk = false;
    }
    pruefe("Baumeister: Jeder Plan hat so viele Klötze und Farben, wie sein Grad sagt – jede Farbe kommt vor, und er kommt aus der Saat",
      plaeneOk && JSON.stringify(plan(9, 2, 1)) === JSON.stringify(plan(9, 2, 1)) && JSON.stringify(plan(9, 2, 1)) !== JSON.stringify(plan(9, 3, 1)));
    const saat = 4321;
    const lage = (zuege, beginnt = "a", stufe = "einfach") => BM.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const p0 = plan(saat, 0, gradVon(saat, "einfach"));
    const rundeRichtig = (p) => { const z = ["M"]; p.felder.forEach((f, i) => { if (f) z.push(`Q${i}`, `A${f}`, `B${f}`); }); z.push("X"); return z; };
    const l0 = lage([]);
    pruefe("Baumeister: Wer beginnt, ist zuerst die Planerin und merkt sich den Plan", l0.phase === "merken" && l0.dran === "a" && l0.rollen.planerin === "a" && BM.darf(l0, "M", "a") && !BM.darf(l0, "Q0", "b"));
    const l1 = lage(["M", "Q4"]);
    pruefe("Baumeister: Die Baumeisterin fragt ein Feld, die Planerin antwortet, die Baumeisterin setzt",
      lage(["M"]).dran === "b" && l1.phase === "antworten" && l1.dran === "a" && BM.darf(l1, "A0", "a") && !BM.darf(l1, "B1", "b")
      && lage(["M", "Q4", "A2"]).dran === "b" && lage(["M", "Q4", "A2", "B2"]).bau[4] === 2 && lage(["M", "Q4", "A2", "B2"]).phase === "bauen");
    const r1 = lage(rundeRichtig(p0));
    const p1 = plan(saat, 1, gradVon(saat, "einfach"));
    pruefe("Baumeister: Stimmt der Bau, ist die Runde geschafft – dann wird getauscht",
      r1.ergebnisse[0]?.richtig === true && r1.runde === 1 && r1.rollen.planerin === "b" && r1.dran === "b" && r1.phase === "merken");
    const r2 = lage([...rundeRichtig(p0), "M", "X"]);
    pruefe("Baumeister: Stimmt er nicht, ist sie nicht geschafft", r2.ergebnisse[1]?.richtig === false && r2.ergebnisse[1].falsch === p1.felder.filter(Boolean).length);
    // Ganze Partien: der Computer als beide (verlässlich) – immer geschafft;
    // wer nur «Fertig» tippt, schafft es nicht.
    let immer = true;
    for (const st of Object.keys(BM.stufen)) {
      const z = [];
      const la = () => lage(z, "a", st);
      for (let l = la(); !l.ende && z.length < 600; l = la()) { const m = BM.computer(l, l.dran, st); if (!BM.darf(l, m?.zug, l.dran)) { immer = false; break; } z.push(m.zug); }
      if (la().ende !== "g" || la().ergebnisse.length !== RUNDEN) immer = false;
    }
    const faul = lage(Array(RUNDEN).fill(["M", "X"]).flat());
    pruefe(`Baumeister: Der Computer ist ein verlässlicher Partner – auf jeder Stufe geschafft; ${GESCHAFFT_AB} von ${RUNDEN} Runden müssen stimmen`, immer && faul.ende === "v");
    const grade = [0, 1, 2, 3, 4, 8].map((nr) => gradVon(BM.neuePartie(null, { nr }).saat, null));
    pruefe(`Baumeister: Zu zweit wird es mit jeder zweiten Partie schwerer (${grade.join(",")}), gegen den Computer sagt es die Stufe`,
      grade.join(",") === "1,1,2,2,3,3" && gradVon(123, "leicht") === 0 && gradVon(123, "schwer") === 3);
  }

  // Echo-Duett: die Melodie wächst, falsch kostet ein Herz, das Ziel.
  const EC = angemeldet.echo;
  if (EC?.fuerPruefung) {
    const { FELDER, ZIELE, HERZEN, zielVon } = EC.fuerPruefung;
    pruefe("Echo-Duett: Vier Felder mit eigenem Ton und eigenem Zeichen, die Ziele wachsen mit der Stufe",
      FELDER.length === 4 && new Set(FELDER.map((f) => f.ton)).size === 4 && new Set(FELDER.map((f) => f.zeichen)).size === 4
      && ZIELE.leicht < ZIELE.einfach && ZIELE.einfach < ZIELE.mittel && ZIELE.mittel < ZIELE.schwer && HERZEN === 3);
    const lage = (zuege, stufe = "leicht") => EC.lage(zuege, { roh: zuege.join("."), beginnt: "a", saat: 1, stufe });
    const l1 = lage(["T2"]);
    const l3 = lage(["T2", "T2", "T0"]);
    pruefe("Echo-Duett: Wer beginnt, tippt den ersten Ton; dann spielt die andere nach und hängt einen an",
      l1.melodie.join() === "2" && l1.dran === "b" && l1.phase === "nachspielen" && lage(["T2", "T2"]).phase === "neu" && lage(["T2", "T2"]).dran === "b"
      && l3.melodie.join() === "2,0" && l3.dran === "a");
    const f1 = lage(["T2", "T1"]);
    pruefe("Echo-Duett: Ein falscher Ton kostet ein Herz – von vorn, dieselbe ist nochmal dran; ohne Herzen ist es nicht geschafft",
      f1.herzen === 2 && f1.pos === 0 && f1.dran === "b" && f1.melodie.length === 1 && lage(["T2", "T1", "T1", "T1"]).ende === "v");
    const voll = [];
    for (let n = 0; n < ZIELE.leicht; n += 1) { for (let i = 0; i < n; i += 1) voll.push(`T${i % 4}`); voll.push(`T${n % 4}`); }
    pruefe(`Echo-Duett: Hat die Melodie ihre Länge (${ZIELE.leicht} Töne), ist es geschafft`, lage(voll).ende === "g" && lage(voll.slice(0, -1)).ende === null);
    pruefe("Echo-Duett: nur ein Ton, nur wer dran ist", EC.darf(lage([]), "T0", "a") && !EC.darf(lage([]), "T0", "b") && !EC.darf(lage([]), "T4", "a") && !EC.darf(lage([]), "X", "a") && lage(["T7"]).dran === null);
    let immer = true;
    for (const st of Object.keys(EC.stufen)) {
      const z = [];
      for (let l = lage(z, st); !l.ende && z.length < 400; l = lage(z, st)) { const m = EC.computer(l, l.dran, st); if (!EC.darf(l, m?.zug, l.dran)) { immer = false; break; } z.push(m.zug); }
      if (lage(z, st).ende !== "g" || lage(z, st).melodie.length !== ZIELE[st]) immer = false;
    }
    pruefe("Echo-Duett: Der Computer ist ein verlässlicher Partner – auf jeder Stufe geschafft", immer);
    const ziele = [0, 1, 2, 4, 30].map((nr) => zielVon(EC.neuePartie(null, { nr }).saat, null));
    pruefe(`Echo-Duett: Zu zweit wird die Melodie mit jeder zweiten Partie länger (${ziele.join(",")})`, ziele.join(",") === "6,6,7,8,12");
  }

  // Kanu zu zweit (Echtzeit, echtzeit.js): der Fluss, die Schläge mit
  // Zeitstempel, das Ende als Zug – und dass jedes Gerät dasselbe rechnet.
  const KA = angemeldet.kanu;
  if (KA?.fuerPruefung) {
    const { flussVon, fahrt, HERZEN } = KA.fuerPruefung;
    let fluesseOk = true;
    const laengen = [];
    for (const st of ["leicht", "einfach", "mittel", "schwer"]) {
      const f = flussVon(77, st);
      laengen.push(f.laenge);
      if (f.felsen.some((x) => x.x - x.r < 15 || x.x + x.r > 85) || f.felsen.some((x, i) => i && x.y - f.felsen[i - 1].y < 26) || f.tore.some((t) => t.x - t.w / 2 < 9 || t.x + t.w / 2 > 91)) fluesseOk = false;
    }
    pruefe(`Kanu: Felsen und Tore liegen im Fluss, mit Platz dazwischen; je Stufe ein längerer Fluss (${laengen.join(" < ")})`, fluesseOk && laengen.every((x, i) => !i || x > laengen[i - 1]));
    const lage = (zuege, stufe = "leicht", saat = 42) => KA.lage(zuege, { roh: zuege.join("."), beginnt: "a", saat, stufe });
    const l0 = lage([]);
    pruefe("Kanu: Erst «Los!», dann paddeln beide zugleich – a links, b rechts, die eigenen Ticks nur vorwärts",
      l0.phase === "bereit" && KA.darf(l0, "S", "a") && KA.darf(l0, "S", "b") && !KA.darf(l0, "a3:L", "a")
      && KA.darf(lage(["S"]), "a3:L", "a") && !KA.darf(lage(["S"]), "a3:R", "a") && KA.darf(lage(["S"]), "b3:R", "b") && !KA.darf(lage(["S"]), "b3:R", "a")
      && !KA.darf(lage(["S", "a9:L"]), "a5:L", "a") && KA.darf(lage(["S", "a9:L"]), "b5:R", "b") && lage(["S", "a9:L", "a5:L"]).dran === null);
    // Zwei gute Partner schaffen jeden leichten Fluss; wer auf die Felsen
    // zusteuert, nicht.
    let gut = 0;
    let boese = 0;
    for (let s = 1; s <= 30; s += 1) { const f = flussVon(s * 7919, "leicht"); if (fahrt(f).ende === "g") gut += 1; if (fahrt(f, { boese: true }).ende === "v") boese += 1; }
    pruefe(`Kanu: Zwei gute Partner kommen auf jedem leichten Fluss ins Ziel (${gut} von 30), wer die Felsen sucht, verliert die ${HERZEN} Herzen (${boese} von 30)`, gut === 30 && boese === 30);
    const f = flussVon(42, "leicht");
    const r = fahrt(f);
    const schlaege = r.aktionen.map((a) => `${a.wer}${a.tick}:${a.art}`);
    const zuege = ["S", ...schlaege, `E${r.endTick}`];
    const ende = lage(zuege);
    // Kommen die Schläge der beiden in anderer Reihenfolge an (jede für sich
    // in ihrer), rechnet die Simulation dasselbe.
    const nurA = schlaege.filter((z) => z[0] === "a");
    const nurB = schlaege.filter((z) => z[0] === "b");
    const gemischt = lage(["S", ...nurB, ...nurA, `E${r.endTick}`]);
    pruefe("Kanu: Das Ende ist ein Zug – erst, wenn die Simulation wirklich aus ist; jedes Gerät rechnet dasselbe, auch wenn Schläge anders ankommen",
      ende.ende === "g" && !KA.darf(lage(["S", ...schlaege]), `E${r.endTick - 30}`, "a") && KA.darf(lage(["S", ...schlaege]), `E${r.endTick}`, "b")
      && gemischt.ende === ende.ende && gemischt.stand.y === ende.stand.y && gemischt.stand.herzen === ende.stand.herzen && zuege.join(".").length < 20000);
    const grade = [0, 1, 2, 4, 9].map((nr) => KA.fuerPruefung.gradVon(KA.neuePartie(null, { nr }).saat, null));
    pruefe(`Kanu: Zu zweit wird der Fluss mit jeder zweiten Partie länger (Grad ${grade.join(",")})`, grade.join(",") === "0,0,1,2,3");
  }

  // Weichensteller (weichensteller.js, Echtzeit): der Fahrplan, wer welche Weiche
  // stellt, wann eine Weiche zählt, das Ende als Zug.
  const WEI = angemeldet.weichensteller;
  if (WEI?.fuerPruefung) {
    const { planVon, fahrt, besitzer, simuliere, L0, HERZEN } = WEI.fuerPruefung;
    const zahlen = ["leicht", "einfach", "mittel", "schwer"].map((st) => planVon(77, st).loks.length);
    let farbenOk = true;
    for (let s = 1; s <= 40; s += 1) {
      const f = planVon(s * 31, "schwer").loks.map((l) => l.farbe);
      if ([0, 1, 2, 3].some((x) => !f.includes(x)) || f.some((x, i) => i >= 2 && x === f[i - 1] && x === f[i - 2])) farbenOk = false;
    }
    pruefe(`Weichensteller: Je Stufe mehr Loks (${zahlen.join(" < ")}), jede Farbe kommt dran, keine dreimal hintereinander`, farbenOk && zahlen.every((x, i) => !i || x > zahlen[i - 1]));
    const lage = (zuege, beginnt = "a", stufe = "leicht", saat = 42) => WEI.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const l1 = lage(["S"]);
    const l1b = lage(["S"], "b");
    pruefe("Weichensteller: Wer beginnt, stellt die obere Weiche, die andere die beiden unteren – nur die eigenen, die Ticks nur vorwärts",
      lage([]).phase === "bereit" && WEI.darf(lage([]), "S", "b") && !WEI.darf(lage([]), "a3:W0", "a")
      && WEI.darf(l1, "a3:W0", "a") && !WEI.darf(l1, "a3:W1", "a") && WEI.darf(l1, "b3:W1", "b") && WEI.darf(l1, "b3:W2", "b") && !WEI.darf(l1, "b3:W0", "b") && !WEI.darf(l1, "a3:W3", "a")
      && WEI.darf(l1b, "b3:W0", "b") && WEI.darf(l1b, "a3:W2", "a") && !WEI.darf(l1b, "a3:W0", "a")
      && !WEI.darf(lage(["S", "a9:W0"]), "a5:W0", "a") && besitzer(0, "b") === "b" && besitzer(2, "b") === "a");
    // Eine Weiche zählt, wie sie steht, wenn die Lok sie erreicht – wer zu
    // spät stellt, schickt die Lok falsch.
    const p = planVon(42, "leicht");
    const vorbei = p.loks[0].start + Math.ceil(L0 / p.tempo) - 1;
    const frueh = simuliere(p, [{ wer: "a", tick: vorbei - 3, art: "W0", i: 0 }], vorbei + 5);
    const spaet = simuliere(p, [{ wer: "a", tick: vorbei + 1, art: "W0", i: 0 }], vorbei + 5);
    pruefe(`Weichensteller: Die Weiche zählt, wie sie steht, wenn die Lok sie erreicht (Tick ${vorbei})`, frueh.loks[0].oben === 1 && spaet.loks[0].oben === 0 && frueh.weichen[0] === 1 && spaet.weichen[0] === 1);
    let alleRichtig = 0;
    let boese = 0;
    for (let s = 1; s <= 30; s += 1) {
      const plan = planVon(s * 7919, s % 3 ? "leicht" : "schwer");
      const r = fahrt(plan, { beginnt: s % 2 ? "a" : "b" });
      if (r.ende === "g" && r.stand.richtig === plan.loks.length) alleRichtig += 1;
      if (fahrt(plan, { boese: true }).ende === "v") boese += 1;
    }
    pruefe(`Weichensteller: Zwei gute Partnerinnen bringen jede Lok in ihren Bahnhof (${alleRichtig} von 30); wer nichts stellt, verliert die ${HERZEN} Herzen (${boese} von 30)`, alleRichtig === 30 && boese === 30);
    const r = fahrt(p);
    const stellungen = r.aktionen.map((a) => `${a.wer}${a.tick}:${a.art}`);
    const ende = lage(["S", ...stellungen, `E${r.endTick}`]);
    const gemischt = lage(["S", ...stellungen.filter((z) => z[0] === "b"), ...stellungen.filter((z) => z[0] === "a"), `E${r.endTick}`]);
    pruefe("Weichensteller: Das Ende ist ein Zug – erst, wenn alle Loks da sind; jedes Gerät rechnet dasselbe, auch wenn Stellungen anders ankommen",
      ende.ende === "g" && ende.stand.richtig === p.loks.length && !WEI.darf(lage(["S", ...stellungen]), `E${r.endTick - 5}`, "a") && WEI.darf(lage(["S", ...stellungen]), `E${r.endTick}`, "b")
      && gemischt.ende === "g" && gemischt.stand.richtig === ende.stand.richtig && gemischt.stand.herzen === ende.stand.herzen);
    const grade = [0, 1, 2, 4, 9].map((nr) => WEI.fuerPruefung.gradVon(WEI.neuePartie(null, { nr }).saat, null));
    pruefe(`Weichensteller: Zu zweit kommen mit jeder zweiten Partie mehr Loks (Grad ${grade.join(",")})`, grade.join(",") === "0,0,1,2,3");
  }

  // Raumschiff-Crew (raumschiff.js, Echtzeit): der Flugplan, wer steuert und
  // wer den Schild hat, der Schild lädt, das Ende als Zug.
  const RSC = angemeldet.raumschiff;
  if (RSC?.fuerPruefung) {
    const { planVon, fahrt, simuliere, DAUER, LADEN, HERZEN } = RSC.fuerPruefung;
    const laengen = ["leicht", "einfach", "mittel", "schwer"].map((st) => planVon(77, st).laenge);
    let planOk = true;
    for (let s = 1; s <= 40; s += 1) {
      const p = planVon(s * 31, s % 2 ? "leicht" : "schwer");
      const hart = p.objekte.filter((o) => o.art === "M" || (o.art === "A" && o.bahnen.includes(1))).length;
      if (!p.objekte.some((o) => o.art === "M") || p.objekte.some((o) => o.art === "A" && (o.bahnen.length < 1 || o.bahnen.length > 2)) || hart < 3) planOk = false;
    }
    pruefe(`Raumschiff-Crew: Je Stufe ein längerer Flug (${laengen.join(" < ")}); Asteroiden lassen immer eine Bahn frei, jeder Flug hat Meteorschauer`, planOk && laengen.every((x, i) => !i || x > laengen[i - 1]));
    const lage = (zuege, beginnt = "a", stufe = "leicht", saat = 42) => RSC.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const l1 = lage(["S"]);
    const l1b = lage(["S"], "b");
    pruefe("Raumschiff-Crew: Wer beginnt, steuert (▲ ▼), die andere hat den Schild – nur die eigenen Knöpfe, die Ticks nur vorwärts",
      lage([]).phase === "bereit" && RSC.darf(lage([]), "S", "b") && !RSC.darf(lage([]), "a3:U", "a")
      && RSC.darf(l1, "a3:U", "a") && RSC.darf(l1, "a3:D", "a") && !RSC.darf(l1, "a3:S", "a") && RSC.darf(l1, "b3:S", "b") && !RSC.darf(l1, "b3:U", "b") && !RSC.darf(l1, "b3:X", "b")
      && RSC.darf(l1b, "b3:D", "b") && RSC.darf(l1b, "a3:S", "a") && !RSC.darf(l1b, "a3:U", "a")
      && !RSC.darf(lage(["S", "a9:U"]), "a5:D", "a"));
    const p = planVon(42, "leicht");
    const schild = (ticks) => simuliere(p, ticks.map((tick, i) => ({ wer: "b", tick, art: "S", i })), 120).schild.an;
    pruefe(`Raumschiff-Crew: Der Schild hält ${DAUER} Ticks und lädt dann ${LADEN} – solange tut der Knopf nichts`,
      schild([10]) === 10 && schild([10, 20]) === 10 && schild([10, 10 + DAUER + LADEN - 1]) === 10 && schild([10, 10 + DAUER + LADEN]) === 10 + DAUER + LADEN);
    let gut = 0;
    let boese = 0;
    for (let s = 1; s <= 30; s += 1) {
      const plan = planVon(s * 7919, s % 3 ? "leicht" : "schwer");
      const r = fahrt(plan, { beginnt: s % 2 ? "a" : "b" });
      if (r.ende === "g" && r.stand.herzen === HERZEN) gut += 1;
      if (fahrt(plan, { boese: true }).ende === "v") boese += 1;
    }
    pruefe(`Raumschiff-Crew: Eine gute Crew kommt ohne Treffer zum Planeten (${gut} von 30); tut niemand etwas, sind die ${HERZEN} Herzen weg (${boese} von 30)`, gut === 30 && boese === 30);
    const r = fahrt(p);
    const zuege = r.aktionen.map((a) => `${a.wer}${a.tick}:${a.art}`);
    const ende = lage(["S", ...zuege, `E${r.endTick}`]);
    const gemischt = lage(["S", ...zuege.filter((z) => z[0] === "b"), ...zuege.filter((z) => z[0] === "a"), `E${r.endTick}`]);
    pruefe("Raumschiff-Crew: Das Ende ist ein Zug – erst beim Planeten; jedes Gerät rechnet dasselbe, auch wenn Züge anders ankommen",
      ende.ende === "g" && !RSC.darf(lage(["S", ...zuege]), `E${r.endTick - 5}`, "a") && RSC.darf(lage(["S", ...zuege]), `E${r.endTick}`, "b")
      && gemischt.ende === "g" && gemischt.stand.herzen === ende.stand.herzen && gemischt.stand.sterne === ende.stand.sterne);
    const grade = [0, 1, 2, 4, 9].map((nr) => RSC.fuerPruefung.gradVon(RSC.neuePartie(null, { nr }).saat, null));
    pruefe(`Raumschiff-Crew: Zu zweit wird der Flug mit jeder zweiten Partie länger (Grad ${grade.join(",")})`, grade.join(",") === "0,0,1,2,3");
  }

  // Gemüsegarten (garten.js, Zug um Zug): was ein Tipp tut, die Nacht,
  // Schnecken, gute und schlechte Gärtnerinnen.
  const GG = angemeldet.garten;
  if (GG?.fuerPruefung) {
    const { planVon, partie } = GG.fuerPruefung;
    const lage = (zuege, beginnt = "a", stufe = "einfach", saat = 42) => GG.lage(zuege, { roh: zuege.join("."), beginnt, saat, stufe });
    const l0 = lage([]);
    pruefe("Gemüsegarten: Abwechselnd ein Zug, dann die Nacht; ein Tipp tut, was das Beet braucht (leer: säen, wächst: giessen)",
      l0.dran === "a" && GG.darf(l0, "P4", "a") && !GG.darf(l0, "G4", "a") && !GG.darf(l0, "P4", "b") && !GG.darf(l0, "E4", "a") && !GG.darf(l0, "P9", "a")
      && lage(["P4"]).dran === "b" && GG.darf(lage(["P4"]), "G4", "b") && !GG.darf(lage(["P4"]), "P4", "b")
      && lage(["P4", "P0"]).dran === "a" && lage(["P4", "P0"]).tag === 1 && lage(["P4", "P0"], "b").dran === "b" && lage(["G4"]).kaputt === true);
    let saat = 1;
    while (planVon(saat, "leicht").regen.slice(0, 3).some(Boolean)) saat += 1;
    const folge = ["P0", "P1", "G0", "P2", "G0", "G2", "E0"];
    const nach = (n) => lage(folge.slice(0, n), "a", "leicht", saat);
    pruefe(`Gemüsegarten: In der Nacht wächst, was Wasser hat; zwei Nächte ohne Wasser, und es welkt; reif wird geerntet (Saat ${saat})`,
      nach(2).beete[0].stufe === 2 && nach(4).beete[0].stufe === 3 && nach(4).beete[1].stufe === 2 && nach(4).beete[1].durst === 1
      && nach(6).beete[0].stufe === 4 && nach(6).beete[1].stufe === 0 && nach(6).nacht.gewelkt.includes(1) && nach(7).korb === 1 && nach(7).beete[0].stufe === 0);
    let gefressen = 0;
    let weggetragen = 0;
    for (let s = 1; s <= 10; s += 1) {
      const schlecht = partie(s * 131, "schwer", { gut: false });
      for (let n = 1; n <= schlecht.zuege.length; n += 1) if (lage(schlecht.zuege.slice(0, n), "a", "schwer", s * 131).nacht?.gefressen?.length) gefressen += 1;
      weggetragen += partie(s * 131, "schwer").zuege.filter((z) => z[0] === "S").length;
    }
    pruefe(`Gemüsegarten: Ab «Einfach» kommen Schnecken – liegen gelassen, fressen sie (${gefressen}), gute Gärtnerinnen tragen sie weg (${weggetragen})`,
      gefressen > 0 && weggetragen > 0 && planVon(5, "leicht").schnecken.length === 0 && planVon(5, "schwer").schnecken.length === 4);
    let gut = 0;
    let schlecht = 0;
    for (let s = 1; s <= 30; s += 1) {
      const stufe = ["leicht", "einfach", "mittel"][s % 3];
      if (partie(s * 7919, stufe, { beginnt: s % 2 ? "a" : "b" }).lage.ende === "g") gut += 1;
      if (partie(s * 7919, stufe, { gut: false }).lage.ende === "v") schlecht += 1;
    }
    pruefe(`Gemüsegarten: Gute Gärtnerinnen füllen den Korb fast immer (${gut} von 30), wer nie erntet, nie (${schlecht} von 30)`, gut >= 28 && schlecht === 30);
    const grade = [0, 1, 2, 4, 9].map((nr) => GG.fuerPruefung.gradVon(GG.neuePartie(null, { nr }).saat, null));
    pruefe(`Gemüsegarten: Zu zweit wird es mit jeder zweiten Partie mehr Gemüse (Grad ${grade.join(",")})`, grade.join(",") === "0,0,1,2,3");
  }

  // Einhorninsel (einhorninsel*.js, zwei Inseln mit 25 Orten): Ein Automat
  // spielt das ganze Abenteuer vom Prolog bis zum Sternenschloss, ein anderer
  // läuft durch jede Karte. Nichts geht allein, nichts hängt, jeder Satz ist
  // aufgenommen.
  const EI = angemeldet.einhorninsel;
  // Ein Gerät mit einer älteren Fassung schickt nur V… (ohne O…): Name, Mähne,
  // Magien und alle Sterne der ersten Insel kommen an, die zweite bleibt zu.
  const roheProfile = (L) => {
    const alt = L.leerFort().map((l, n) => l.map((_, e) => (L.WELTEN[n]?.land === 1 ? 1 + ((n + e) % 3) : 0)));
    const text = L.profilText({ name: 4, maehne: 6, magien: [1, 3, 5], fort: alt, aus: [3, 2, 1, 0, 8, 5, 4, 3, 1, 5] });
    const p = L.profilLesen(text);
    const s = L.anfang(3, null);
    return text.length === 50 && p.name === 4 && p.maehne === 6 && p.magien.join() === "1,3,5" && JSON.stringify(p.fort) === JSON.stringify(alt)
      && L.anwenden(s, `a${text}`) && L.anwenden(s, `b${text}`) && s.phase === "insel" && s.land === 1 && L.alleSterne(s.fort, 1) === L.alleSterne(alt, 1) && !L.drueben(s.fort);
  };
  pruefe("Einhorninsel: gibt Logik und Texte zum Prüfen her", Boolean(EI?.fuerPruefung?.L && EI.fuerPruefung.T));
  if (EI?.fuerPruefung) {
    const { L, T } = EI.fuerPruefung;
    const frisch = (saat, stufe, fort = null, land = 1) => {
      const s = L.anfang(saat, stufe);
      const p = { s, zuege: [], geht(z) { if (!z || !/^[ab][A-Za-z0-9_-]{1,59}$/.test(z) || !L.geht(s, z) || !L.anwenden(s, z)) return false; s.lang += z.length + 1; p.zuege.push(z); return true; } };
      const wer = fort ? { name: 1, maehne: 3, magien: [0, 2, 4], fort } : {};
      const zwei = fort && L.drueben(fort) ? { land, fort } : {};
      p.gut = p.geht(`a${L.insel2Text(zwei)}`) && p.geht(`b${L.insel2Text(zwei)}`) && p.geht(`a${L.profilText(wer)}`) && p.geht(`b${L.profilText({ ...wer, name: fort ? 3 : 0, magien: [] })}`);
      return p;
    };
    // Vom ersten Satz bis zum letzten Stern. Zuerst je einen Stern je Etappe;
    // für den Regenbogen braucht es auf der ersten Insel dann zwei je Etappe,
    // drüben reicht wieder einer.
    let bruecke = 0;
    let ganz = 0;
    let gleich = 0;
    let laengste = 0;
    const LAEUFE = 6;
    for (let saat = 1; saat <= LAEUFE; saat += 1) {
      const stufe = saat % 3 === 0 ? "zusammen" : null;
      let p = frisch(saat * 7919, stufe);
      let vorher = p.s.fort;
      for (let i = 0; p.gut && i < 4000; i += 1) {
        laengste = Math.max(laengste, p.zuege.join(".").length);
        if (p.s.ende) { p = frisch(saat * 7919 + i, stufe, p.s.fort, p.s.land); continue; }
        const ziel = naechstesZiel(L, p.s.fort, p.s.land);
        if (p.s.phase === "insel" && !ziel) break;
        const erstrunde = p.s.land === 2 || L.orte(1).some((n) => !L.fertig(p.s.fort, n));
        const da = p.s.land;
        if (ziel?.[0] === L.BRUECKE && p.s.phase === "insel" && L.offen(p.s.fort, L.BRUECKE) && !L.offen(vorher, L.BRUECKE) && L.naechster(p.s.fort, 1) === L.BRUECKE && L.alleSterne(p.s.fort, 1) < 135) bruecke += Number(!p.s.ruft);
        if (p.s.phase === "insel" && !p.s.ruft && ziel?.[0] !== L.BRUECKE) vorher = p.s.fort.map((l) => [...l]);
        let z = partieZug(L, p.s, { ziel: ziel || undefined, sterne: erstrunde ? 1 : 2, magien: [[0, 1, 2], [1, 3, 5], [0, 2, 4]][saat % 3] });
        if (!z && L.WELTEN[p.s.w]?.id === "flug") {
          const plan = flugPlan(L, p.s.k);
          p.gut = plan.zuege.every(([figur, code]) => p.geht(L.sitzVon(p.s, figur) + code));
          z = `aE${plan.ende}`;
        }
        p.gut = p.gut && p.geht(z);
        if (da === 1 && p.s.land === 2 && !L.drueben(p.s.fort)) p.gut = false;
      }
      if (p.gut && p.s.land === 2 && !naechstesZiel(L, p.s.fort, 2) && L.glanz(p.s.fort) === 8 && L.siebte(p.s.fort) && L.WELTEN.every((w, n) => !w || L.fertig(p.s.fort, n))) ganz += 1;
      const l = EI.lage(p.zuege, { roh: p.zuege.join("."), beginnt: "b", saat: p.s.saat, stufe });
      if (JSON.stringify([l.s.fort, l.s.phase, l.s.magien]) === JSON.stringify([p.s.fort, p.s.phase, p.s.magien])) gleich += 1;
    }
    pruefe(`Einhorninsel: Das ganze Abenteuer geht auf, auch mit nur einem Stern je Etappe (${ganz} von ${LAEUFE}), und jedes Gerät rechnet dasselbe (${gleich})`, ganz === LAEUFE && gleich === LAEUFE);
    pruefe(`Einhorninsel: Der Regenbogen führt hinüber, sobald auf der ersten Insel jede Etappe genug Sterne hat (${bruecke} von ${LAEUFE})`, bruecke === LAEUFE && L.sterneMoeglich(1) === 135 && L.sterneMoeglich(2) === 150);
    // Zwei von drei Sternen je Etappe reichen für die nächste Insel – aber in
    // jeder: Eine einzige mit nur einem Stern hält den Regenbogen grau, egal
    // wie viele Sterne es sonst gibt. Nur in der letzten Etappe des Murrturms
    // reicht einer.
    const mitSternen = (wie) => L.leerFort().map((l, n) => l.map((_, e) => (L.WELTEN[n]?.land === 1 && n !== L.BRUECKE ? wie(n, e) : 0)));
    const ueberallZwei = mitSternen(() => 2);
    const nurEine = L.orte(1).flatMap((n) => Array.from({ length: L.etappen(n) }, (_, e) => mitSternen((x, y) => (x === n && y === e ? L.sterneNoetig(n, e) - 1 : 3))));
    const turmEiner = mitSternen((n, e) => (n === L.TURM && e === 2 ? 1 : 2));
    const mitEinem = L.orte(1).flatMap((n) => Array.from({ length: L.etappen(n) }, (_, e) => [n, e])).filter(([n, e]) => L.sterneNoetig(n, e) !== 2);
    const summe = (fort, von) => L.orte(1).reduce((x, n) => x + von(n, fort), 0);
    pruefe(`Einhorninsel: Zwei Sterne in jeder der ${nurEine.length} Etappen öffnen den Regenbogen, und Funkel schickt einen hin; erst drüben geht es um die übrigen Sterne`,
      L.offen(ueberallZwei, L.BRUECKE) && L.alleSterne(ueberallZwei, 1) === 90 && L.naechster(ueberallZwei, 1) === L.BRUECKE && !L.offen(ueberallZwei, 14)
      && L.naechster(ueberallZwei.map((l, n) => (n === L.BRUECKE ? [3] : l)), 1) === 1 && summe(ueberallZwei, (n, f) => L.bogenSterne(f, n)) === 89 && summe(null, (n) => L.bogenBraucht(n)) === 89);
    pruefe("Einhorninsel: Im Murrturm reicht in der dritten Etappe ein Stern für den Regenbogen – nur dort, und ganz ohne geht es auch da nicht",
      JSON.stringify(mitEinem) === JSON.stringify([[L.TURM, 2]]) && L.offen(turmEiner, L.BRUECKE) && L.alleSterne(turmEiner, 1) === 89 && L.naechster(turmEiner, 1) === L.BRUECKE && L.genug(turmEiner, L.TURM)
      && !L.offen(turmEiner.map((l, n) => (n === L.TURM ? [2, 2, 0] : l)), L.BRUECKE) && !L.offen(turmEiner.map((l, n) => (n === L.TURM ? [2, 1, 1] : l)), L.BRUECKE) && !L.offen(turmEiner.map((l, n) => (n === L.TURM ? [1, 2, 1] : l)), L.BRUECKE));
    pruefe("Einhorninsel: Eine einzige Etappe mit einem Stern zu wenig hält den Regenbogen grau, die Tafel zeigt genau den einen, der fehlt, und Funkel schickt einen dorthin; ein Spielstand von früher gilt unverändert",
      nurEine.length === 45 && nurEine.every((f) => { const ort = L.orte(1).find((n) => !L.genug(f, n)); return !L.offen(f, L.BRUECKE) && !L.offen(f, 14) && summe(f, (n, x) => L.bogenBraucht(n) - L.bogenSterne(x, n)) === 1 && L.naechster(f, 1) === ort; }) && roheProfile(L));
    pruefe(`Einhorninsel: Eine Partie passt in die Datenbank (längste ${laengste} von 20000 Zeichen)`, laengste > 1000 && laengste < 9000);

    // Die Knobel-Orte: mit jeder Saat zu lösen, bei Tag und bei Mondlicht,
    // und nie von einer allein – der Weg braucht beide, oder die eine sieht
    // nicht, was sie wissen müsste.
    const MAGIEN = [[[0, 2, 4], [1, 3, 5]], [[3, 4, 5], [0, 1, 2]], [[1, 2, 5], [0, 3, 4]]];
    L.WELTEN.forEach((w, n) => {
      if (w?.art !== "aufgabe" || w.id === "flug") return;
      let gut = 0;
      let alle = 0;
      let einer = 0;
      for (let e = 0; e < L.etappen(n); e += 1) for (const schwer of [false, true]) for (let saat = 1; saat <= 12; saat += 1) {
        alle += 1;
        const k = w.regeln.start(e, L.zufall(saat * 7919 + e), { magien: MAGIEN[saat % 3], schwer });
        const wer = new Set();
        for (let i = 0; i < 400 && !k.geschafft; i += 1) { const z = aufgabeZug(L, w.id, k); if (!z || !w.regeln.zug(k, ...z)) break; wer.add(z[0]); }
        if (k.geschafft && k.fehler === 0) gut += 1;
        // Beim Zahlenschloss dreht nur die eine – die Sterne dazu sieht die
        // andere, und die kann nicht drehen.
        if (wer.size < 2 && !(k.art === "zahlen" && !wer.has(k.sieht))) einer += 1;
      }
      pruefe(`Einhorninsel, ${T.satz(`titel${n}`)}: mit jeder Saat fehlerlos zu lösen (${gut} von ${alle}), und beide haben zu tun (${einer} ohne)`, gut === alle && einer === 0);
    });
    let fliegt = 0;
    for (let i = 0; i < 12; i += 1) { const k = { ...L.WELTEN[7].regeln.start(i % 3, L.zufall(i * 7919 + 1), { magien: MAGIEN[i % 3], schwer: i > 8 }), los: true }; const p = flugPlan(L, k); if (p.ende !== null && p.stand.getroffen.length <= 1 && p.stand.offen.length > 3) fliegt += 1; }
    pruefe(`Einhorninsel: Der Flug gelingt mit Zaubern und Zielen fast ohne Rempler (${fliegt} von 12)`, fliegt >= 11);
    // Verlieren kann man nie: Auch wer im Flug gar nicht steuert, kommt an –
    // nach jedem verpassten Dorf zählt es grosszügiger, es dauert nur länger.
    let ankommen = 0;
    for (let n = 1; n <= 15; n += 1) {
      const k = { ...L.WELTEN[7].regeln.start(n % 3, L.zufall(n * 7919), { magien: MAGIEN[n % 3] }), los: true };
      const st = L.flug.start(k);
      while (st.ende === null && st.tick < L.FLUG_MAX) L.flug.schritt(st, k);
      if (st.ende !== null && st.ende < 4000) ankommen += 1;
    }
    pruefe(`Einhorninsel: Auch ohne einen einzigen Tipp kommt der Flug an (${ankommen} von 15)`, ankommen === 15);

    // Die Magien: sechs Steine, jede drei; zaubern kann nur, wer sie hat.
    const s0 = frisch(7919, null, L.leerFort().map((l) => l.map(() => 3))).s;
    pruefe("Einhorninsel: Jedes Einhorn hat drei Magien, zusammen haben sie alle sechs", s0.phase === "insel" && s0.magien.a.length === 3 && [...s0.magien.a, ...s0.magien.b].sort().join("") === "012345");
    for (const z of ["aR3-0-0", "bJ"]) L.anwenden(s0, z);
    const arzt = L.sitzVon(s0, s0.k?.arzt);
    const helfer = arzt === "a" ? "b" : "a";
    const zutat = aufgabeZug(L, "klinik", s0.k)[1];
    pruefe("Einhorninsel: In der Klinik legt nur die Ärztin in den Kessel; wer im Buch liest, sagt es ihr",
      s0.phase === "kapitel" && L.geht(s0, arzt + zutat) && !L.geht(s0, helfer + zutat) && !L.geht(s0, `${arzt}Z99`));
    const verboten = ["", "a", "x1", "aQ9", "aW99999", "aG-1", "aG999", "bE5", "aT1_99", "aR9-0", "aE0-3-10", "aR3-0-0", "bJ"];
    let gekippt = 0;
    for (const z of verboten) { try { if (L.geht(structuredClone(s0), z)) gekippt += 1; } catch { gekippt += 1; } }
    pruefe(`Einhorninsel: Unsinnige Züge gelten nicht und werfen nichts um (${gekippt} von ${verboten.length})`, gekippt === 0);

    // Fehlt die andere, sitzt niemand fest: An jeder Stelle einer Partie hat
    // jede für sich einen Zug, der weiterführt – bis auf die Insel, ohne dass
    // die andere je etwas tut. Einmal ganz am Anfang, einmal mitten drin.
    const weiterAllein = (p, sitz) => {
      const s = p.s;
      const f = s.figuren[sitz];
      if (s.phase === "profil") return s.profil[sitz] ? `${sitz}K` : `${sitz}${L.profilText({})}`;
      if (s.phase === "geschichte") return `${sitz}W${s.takt}`;
      if (s.phase === "wahl") return s.bereit[sitz] ? `${sitz}K` : !f.name ? `${sitz}N2` : !f.maehne ? `${sitz}F3` : `${sitz}X`;
      if (s.phase === "magie") { const frei = [0, 1, 2, 3, 4, 5].find((m) => !s.magien.a.includes(m) && !s.magien.b.includes(m)); return s.bereit[sitz] ? `${sitz}K` : s.magien[sitz].length < 3 ? `${sitz}T${frei}` : `${sitz}X`; }
      return s.ergebnis ? `${sitz}I${s.takt}` : `${sitz}U${s.takt}`;
    };
    const roh = (saat) => { const s = L.anfang(saat, null); return { s, geht: (z) => L.geht(s, z) && L.anwenden(s, z) }; };
    const fest = [];
    let stellen = 0;
    const hinaus = (p, sitz, wo) => { stellen += 1; for (let i = 0; i < 60 && p.s.phase !== "insel"; i += 1) if (!p.geht(weiterAllein(p, sitz))) break; if (p.s.phase !== "insel") fest.push(`${wo} (${sitz})`); };
    for (const sitz of ["a", "b"]) {
      hinaus(roh(11), sitz, "vor der Vorstellung");
      const gross = L.leerFort().map((l) => l.map(() => 3));
      for (let n = 1; n < L.WELTEN.length; n += 1) for (let e = 0; e < L.etappen(n); e += 1) { const p = frisch(n * 31 + e, null, gross, L.WELTEN[n].land || 1); p.geht(`aR${n}-${e}-0`); p.geht("bJ"); hinaus(p, sitz, L.WELTEN[n].id); }
      const m = frisch(17, null, gross);
      m.geht("aP");
      hinaus(m, sitz, "Magien neu verteilen");
      const erst = frisch(23, null);
      erst.geht(`aW${erst.s.takt}`);
      hinaus(erst, sitz, "mitten im Prolog");
    }
    pruefe(`Einhorninsel: Fehlt die andere, führt von jeder Stelle ein Weg auf die Insel (${stellen} Stellen)${fest.length ? ` – fest: ${[...new Set(fest)].join(", ")}` : ""}`, stellen > 150 && fest.length === 0);
    const vertreten = roh(29);
    const papa = L.profilText({ name: 1, maehne: 3, magien: [0, 2, 4], fort: L.leerFort() });
    const spaeter = L.leerFort().map((l, n) => l.map((_, e) => (n === 2 && e === 0 ? 2 : 0)));
    const lena = L.profilText({ name: 5, maehne: 6, magien: [], fort: spaeter });
    vertreten.geht(`a${papa}`);
    const vorEilig = L.geht(vertreten.s, "bK");
    vertreten.geht("aK");
    const ohneSie = vertreten.s.phase === "insel" && vertreten.s.ersatz.b && vertreten.s.magien.b.join() === "1,3,5";
    vertreten.geht(`b${lena}`);
    pruefe("Einhorninsel: Wer später kommt, ist wieder sie selbst und bringt ihre Sterne mit – einmal",
      !vorEilig && ohneSie && !vertreten.s.ersatz.b && vertreten.s.figuren.b.name === 5 && vertreten.s.figuren.b.maehne === 6 && vertreten.s.fort[2][0] === 2 && !L.geht(vertreten.s, `b${lena}`) && !L.geht(vertreten.s, "aK"));
    const zu = frisch(5, null, L.leerFort()).s;
    pruefe("Einhorninsel: Am Anfang sind nur Zauberwald und Heckenlabyrinth offen", [...Array(L.ANZAHL)].map((_, i) => i + 1).filter((n) => L.geht(zu, `aR${n}-0-0`)).join() === "1,2" && !L.geht(zu, "aR1-0-1"));

    // Der Parcours: Wer rechtzeitig springt, reisst nichts; wer nie tippt,
    // kommt trotzdem ins Ziel.
    const R = eiKasten?.EinhornRitt;
    pruefe("Einhorninsel: Der Reitplatz gibt seine Regeln zum Prüfen her", typeof R?.parcours === "function");
    if (R?.parcours) {
      let sauber = 0;
      let imZiel = 0;
      let verirrt = "";
      for (let i = 0; i < 60; i += 1) for (const reiten of [true, false]) {
        const P = R.parcours({ e: i % 3, saat: i * 7919 + 1, schwer: i % 4 === 3, magien: MAGIEN[i % 3] });
        const p = R.pferd();
        let t = 0;
        while (!p.fertig && t < 300) {
          const h = P.spruenge[p.naechster];
          if (reiten && h && p.luft < 0 && p.x >= h.x + h.h.breit / 2 - (P.tempo * R.LUFT) / 2) p.wunsch = 0.1;
          R.schritt(p, P, 0.02, () => true);
          t += 0.02;
          if (!/^[0-9,]+$/.test(R.packePferd(p, 0))) verirrt = R.packePferd(p, 0);
        }
        if (reiten && p.fertig && p.fehler === 0) sauber += 1;
        if (!reiten && p.fertig && p.fehler > 3) imZiel += 1;
      }
      pruefe(`Einhorninsel: Jeder Parcours ist fehlerfrei zu reiten (${sauber} von 60), und wer nie springt, kommt mit Fehlern an (${imZiel})`, sauber === 60 && imZiel === 60);
      pruefe(`Einhorninsel: Vom Reitplatz gehen nur Ziffern über die Leitung, wie es die Regeln der Datenbank verlangen${verirrt ? ` (${verirrt})` : ""}`, !verirrt
        && [...Array(3000)].every((_, i) => { const n = R.parcours({ e: 2, saat: i * 104729 + 3, schwer: false, magien: MAGIEN[0] }); return n.eisen.length <= 30 && n.spruenge.length <= 30; }));
    }

    // Lorenfahrt, Schatzsee und Drachenflug: Jede Strecke geht auf, und jede
    // Figur hat auf jeder Strecke etwas zu tun.
    const F = eiKasten?.EinhornFahrt?.regeln;
    pruefe("Einhorninsel: Die Fahrten geben ihre Regeln zum Prüfen her", typeof F?.seeSchritt === "function");
    if (F) {
      const schlecht = [];
      let strecken = 0;
      for (let saat = 1; saat <= 40; saat += 1) for (const e of [0, 1, 2]) for (const schwer of [false, true]) {
        strecken += 2;
        const m = F.mineStrecke({ e, saat: saat * 7919, schwer });
        const h = m.hindernisse;
        // Wer rechtzeitig drückt, kommt durch; und bis zum nächsten ist man wieder unten.
        const geht = h.every((t) => F.klappt(t, F.LUFT / 2, F.DUCKT / 2) && !F.klappt(t, 99, -1));
        const platz = h.every((t, i) => !i || (t.x - h[i - 1].x) / m.tempo > Math.max(F.LUFT, F.DUCKT) + 0.35);
        if (!geht || !platz || ![0, 1].every((f) => h.filter((t) => t.fuer === f || t.fuer === 2).length > 2)) schlecht.push(`Mine ${e} ${saat}`);
        const d = F.drachenStrecke({ e, saat: saat * 7919, schwer, magien: MAGIEN[saat % 3] });
        const ringe = [0, 1].map((f) => d.ringe.filter((t) => t.fuer === f));
        const eng = ringe.some((l) => l.some((t, i) => i && Math.hypot(t.x - l[i - 1].x, t.y - l[i - 1].y) / ((t.d - l[i - 1].d) / d.tempo) > 2.2));
        if (eng || ringe.some((l) => l.length < 4 || l.some((t) => Math.abs(t.x) > 0.95 || Math.abs(t.y) > 0.75)) || d.mauern.some((t) => !MAGIEN[saat % 3][t.fuer].includes(t.m))) schlecht.push(`Drachen ${e} ${saat}`);
      }
      pruefe(`Einhorninsel: Jede Lorenfahrt und jeder Drachenflug geht auf, und beide haben zu tun (${strecken} Strecken)${schlecht.length ? ` – nicht: ${schlecht.slice(0, 5).join(", ")}` : ""}`, schlecht.length === 0);
      const zeiten = [];
      const gestrandet = [];
      for (let e = 0; e < 4; e += 1) for (const schwer of [false, true]) for (let saat = 1; saat <= 10; saat += 1) {
        const W = F.seeBauen({ e, saat: saat * 7919, schwer });
        let zeit = 0;
        while (!W.fertig && zeit < 300) { zeit += 0.05; F.seeSchritt(W, { ...seeKurs(F, W), feuer: true }, 0.05); W.ereignisse.length = 0; }
        if (W.fertig) zeiten.push(zeit); else gestrandet.push(`${F.BUCHT[e].art} ${saat}`);
      }
      pruefe(`Einhorninsel: Jeder Schatzsee ist zu schaffen (längste Fahrt ${Math.round(Math.max(...zeiten))} s)${gestrandet.length ? ` – nicht: ${gestrandet.join(", ")}` : ""}`, gestrandet.length === 0 && zeiten.length === 80);
    }

    // Die Sattlerei: Jede Ware passt zur Tracht und ist irgendwann zu haben.
    const GR = eiKasten?.EinhornStall?.GRUPPEN || [];
    const waren = GR.flatMap((g) => g.waren.map(([preis, ab], i) => ({ g: g.id, nr: i + 1, preis, ab })));
    const [max1, max2] = [L.sterneMoeglich(1), L.sterneMoeglich(2)];
    const unfair = waren.filter((w) => !(w.preis >= 0 && w.preis <= 150) || !(typeof w.ab === "number" ? w.ab <= max1 * 0.6 : w.ab?.neu !== undefined ? w.ab.neu <= max2 * 0.6 : L.WELTEN[w.ab?.ort]));
    pruefe(`Einhorninsel: ${waren.length} Waren in der Sattlerei, alle zu haben${unfair.length ? ` – nicht: ${unfair.map((w) => w.g + w.nr).join(", ")}` : ""}`, waren.length > 180 && unfair.length === 0);
    const geschenke = Object.entries(eiKasten?.EinhornStall?.GESCHENK || {});
    pruefe(`Einhorninsel: Jeder Ort der Geheimen Insel schenkt etwas, das es in der Sattlerei gibt (${geschenke.length})`, geschenke.length === L.orte(2).length && geschenke.every(([n, w]) => L.WELTEN[n].land === 2 && waren.some((x) => x.g + x.nr === w)));
    const falschViele = GR.filter((g) => g.teil >= 0 && (L.TRACHT[g.teil] !== g.id || g.waren.length !== L.TRACHT_BIS[g.teil]));
    pruefe(`Einhorninsel: Jede Ware hat ihren Platz im Aussehen, das über die Leitung geht${falschViele.length ? ` (${falschViele.map((g) => g.id).join(", ")})` : ""}`, falschViele.length === 0);

    // Die Karten der freien Welt, von zwei geduldigen Automaten durchlaufen.
    const lauf = await EI_AUTOMAT;
    const kartenDa = new Set(L.WELTEN.flatMap((w) => w?.karten || []));
    pruefe(`Einhorninsel: Auf jeder Karte ist alles zu erreichen${lauf?.fehlt.length ? ` – nicht: ${lauf.fehlt.slice(0, 5).join(", ")}` : ""}`, lauf && lauf.karten === kartenDa.size + 2 && lauf.fehlt.length === 0);
    pruefe(`Einhorninsel: Jede Karte geht auf, bei Tag und bei Mondlicht, wie auch immer die Magien verteilt sind (${lauf?.laeufe} Läufe)${lauf?.haengt.length ? ` – hängt: ${lauf.haengt.slice(0, 5).join(", ")}` : ""}`, lauf && lauf.laeufe >= kartenDa.size * 2 && lauf.haengt.length === 0);

    pruefe(`Einhorninsel: Auch aus der freien Welt gehen nur Ziffern und Trenner über die Leitung${lauf?.leitung.length ? ` – falsch: ${lauf.leitung[0]}` : ""}`, lauf?.leitung.length === 0);

    // Jeder Satz, den das Spiel aus Teilen zusammensetzt, ist da.
    const MN = ["licht", "pflanzen", "eis", "wasser", "feuer", "sturm", "regenbogen"];
    const braucht = [...MN.flatMap((m, i) => [`t_${m}`, `t_du${m}`, `magie${i}`, `zauber${i}`]), ...[...kartenDa].map((x) => `z_${x}`), "z_ritt0", "z_ritt1", "z_ritt2",
      ...[...Array(L.NAMEN)].map((_, i) => `name${i + 1}`), ...[...Array(L.ANZAHL)].map((_, i) => `titel${i + 1}`), ...[...Array(L.ANZAHL)].map((_, i) => `zu${i + 1}`).filter((x) => x !== `zu${L.REITPLATZ}`), ...[1, 2, 3].flatMap((x) => [`sterne${x}`, `ritt${x}`]), ...[1, 2, 3, 4, 5, 6, 7, 8].map((x) => `glanz${x}`), ...[...Array(L.ZUTATEN)].map((_, i) => `zutat${i}`),
      ...L.WELTEN.flatMap((w, n) => (w?.land === 2 && !w.karten ? [...Array(L.etappen(n))].map((_, e) => `z_${w.id}${e}`) : [])), ...GR.map((g) => `p_${g.id}`).filter((x) => x !== "p_deko"),
      "tf_mine", "tf_bucht", "tf_drachen", "blume0", "blume1", "blume2", "zusterne", "zufertig2", "sternzu", "bruecke0", "brueckezu", "brueckeda", "brueckeauf", "brueckeheim", "begleiterda", "t_sprung", "t_ring", "t_netz", "t_kerker", "t_gefangen"];
    const stumm = braucht.filter((id) => !T.TEXTE[id]);
    pruefe(`Einhorninsel: Kein zusammengesetzter Satz fehlt${stumm.length ? ` (${stumm.join(", ")})` : ""}`, stumm.length === 0);

    // Die Stimme: jeder Satz ist aufgenommen, und zwar der, der dasteht.
    const texte = eiTexteLesen();
    const liste = JSON.parse(lies("bilder/einhorninsel/stimme.json"));
    const ids = Object.keys(texte.TEXTE);
    const ohneStimme = ids.filter((id) => liste[id] !== eiKennung(texte, id) || !existsSync(path.join(WURZEL, "bilder", "einhorninsel", `s-${id}.mp3`)));
    pruefe(`Einhorninsel: Jeder der ${ids.length} Sätze ist aufgenommen, so wie er dasteht (sonst: node scripts/einhorninsel-stimme.mjs)${ohneStimme.length ? ` – fehlt: ${ohneStimme.slice(0, 8).join(", ")}` : ""}`, ids.length > 300 && ohneStimme.length === 0);
    const zuviel = readdirSync(path.join(WURZEL, "bilder", "einhorninsel")).filter((f) => /^s-.*\.mp3$/.test(f) && !ids.includes(f.slice(2, -4)));
    pruefe(`Einhorninsel: keine Aufnahme zu viel${zuviel.length ? ` (${zuviel.join(", ")})` : ""}`, zuviel.length === 0);
    const inGeschichten = Object.values(T.GESCHICHTEN).flat().map((x) => x.text);
    pruefe("Einhorninsel: Jede Geschichte erzählt nur Sätze, die es gibt", inGeschichten.length > 40 && inGeschichten.every((id) => T.TEXTE[id]));
  }

  // Der Computer, ohne Browser: Er erkennt vier in jeder Richtung, setzt nur
  // in freie Spalten, nimmt auf «schwer» jeden Sieg und hält jede Drohung auf.
  const kasten = { window: {} };
  vm.runInNewContext(lies("viererreihe-ki.js"), kasten);
  const V = kasten.window.LernappVierer;
  pruefe("viererreihe-ki.js setzt window.LernappVierer", Boolean(V?.computerZug && V?.ausZuegen));
  if (V) {
    const sieger = (zuege) => V.ausZuegen(zuege, 1).sieger;
    pruefe("Viererreihe: waagrecht, senkrecht und beide Schrägen gewinnen",
      sieger("0011223") === 1 && sieger("0101010") === 1 && sieger("01122323363") === 1 && sieger("65544343303") === 1);
    pruefe("Viererreihe: drei in einer Reihe sind noch nichts, ein volles Brett ohne Reihe ist unentschieden",
      sieger("001122") === null && sieger("350551066612006344650023554224613143421312") === 0);
    pruefe("Viererreihe: ein Zug nach dem Ende oder in eine volle Spalte ist ungültig",
      V.ausZuegen("00112233", 1).gueltig === false && V.ausZuegen("0000000", 1).gueltig === false);
    let zufall = 12345;
    const wuerfel = () => { zufall = (Math.imul(zufall, 1103515245) + 12345) >>> 0; return zufall / 4294967296; };
    let legal = true;
    for (let partie = 0; partie < 30 && legal; partie += 1) {
      const b = V.neuesBrett();
      let p = 1;
      for (let zug = 0; zug < 42; zug += 1) {
        const c = V.computerZug(b, p, V.STUFEN[partie % 3], { zufall: wuerfel, zeit: 30 });
        if (!V.frei(b, c)) { legal = false; break; }
        const r = V.setze(b, c, p);
        if (V.viererBei(b, c, r)) break;
        p = 3 - p;
      }
    }
    pruefe("Viererreihe: Ganz leicht, Einfach und Mittel setzen in 30 Partien nur in freie Spalten", legal);
    pruefe("Viererreihe: vier Stufen, von ganz leicht bis schwer", JSON.stringify([...V.STUFEN]) === JSON.stringify(["leicht", "einfach", "mittel", "schwer"]));
    const schwer = (zuege) => { const l = V.ausZuegen(zuege, 1); return V.computerZug(l.brett, l.amZug, "schwer", { zufall: wuerfel, zeit: 150 }); };
    // 061626: Rot hat unten 0, 1, 2 – und Gold dreimal in Spalte 6. Rot ist
    // dran und gewinnt mit 3. Einen Stein vorher (06162) ist Gold dran und
    // muss 3 zumachen.
    pruefe("Viererreihe: Schwer nimmt den Sieg", schwer("061626") === 3);
    pruefe("Viererreihe: Schwer hält die Drohung auf", schwer("06162") === 3);
  }
}

if (fehler.length) {
  console.error(`✗ ${fehler.length} von ${geprueft} Prüfungen fehlgeschlagen:\n`);
  for (const f of fehler) console.error(`   · ${f}`);
  console.error("\nErinnerung: Ein neues Spiel braucht auch seinen Namen in firestore.rules (miniSpiele).");
  process.exit(1);
}
console.log(`✓ ${geprueft} Prüfungen – ${SPIELE.length} Spiele, Fassung ${FASSUNG}.`);
