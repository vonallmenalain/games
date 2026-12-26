/*
 * Die Einhorninsel im Browser – zu zweit, mit echten Klicks.
 * ---------------------------------------------------------------------------
 * Das Abenteuer hat eine eigene Bühne statt eines Bretts, darum prüft es
 * nicht check-zwei.mjs, sondern diese Datei. Gegen den Emulator der Realtime
 * Database mit den echten Regeln (database.rules.json), mehrere Paare
 * nebeneinander:
 *
 *   1. Papa eröffnet, Lena kommt mit dem Code: Prolog, Stall (jede Person
 *      richtet ihr Einhorn auf ihrem Gerät ein), Karte und Kapitel 1 ganz.
 *      Danach wissen beide Geräte, dass es geschafft ist. Neuladen, weggehen.
 *   2. Kapitel 2, 3 und 5 zu zweit: Jedes Gerät zeigt nur seine Hälfte.
 *   3. Kapitel 4: Beide fliegen gleichzeitig, jede Person mit ihrem Finger.
 *   4. Alles auf einem Gerät (die Köpfe wechseln die Seite), auf dem kleinsten
 *      Handy.
 *   5. Die Kachel auf der Startseite und im Turnier.
 *
 * Wer was sieht und welcher Zug richtig ist, weiss einhorninsel-loesung.mjs.
 *
 * Aufruf:  node scripts/check-einhorninsel.mjs [1 2 3 4 5]
 *          (npm run pruefen:einhorninsel)
 * Nötig:   wie bei check-zwei.mjs. BILDER=<ordner> legt Bilder dort ab.
 */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { ZWEI } from "./seiten-bauen.mjs";
import { partieZug, flugWunsch } from "./einhorninsel-loesung.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const PROJEKT = "demo-mini-einhorn";
const NAMENSRAUM = "games-a0cd4-default-rtdb";

// --- Aussen: den Emulator starten und sich selbst darin noch einmal aufrufen ---
if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
  const firebase = path.join(WURZEL, "node_modules", ".bin", "firebase");
  if (!existsSync(firebase)) { console.error("firebase-tools fehlt – einmalig `npm install` im Wurzelverzeichnis."); process.exit(2); }
  const java = spawnSync("java", ["-version"], { stdio: "ignore" });
  if (java.error || java.status !== 0) { console.error("Java fehlt – ohne Java startet der Emulator nicht."); process.exit(2); }
  const ordner = mkdtempSync(path.join(os.tmpdir(), "mini-einhorn-"));
  const konfig = path.join(ordner, "firebase.json");
  writeFileSync(konfig, JSON.stringify({ emulators: { database: { host: "127.0.0.1", port: 9000 }, ui: { enabled: false } } }));
  const innen = [process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)].map((t) => JSON.stringify(t)).join(" ");
  const lauf = spawnSync(firebase, ["emulators:exec", "--config", konfig, "--only", "database", "--project", PROJEKT, innen], { cwd: WURZEL, stdio: "inherit" });
  rmSync(ordner, { recursive: true, force: true });
  process.exit(lauf.status ?? 1);
}

// --- Innen ------------------------------------------------------------------------
const EMULATOR = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const PORT = Number(process.env.PORT || 4297);
const BASIS = `http://127.0.0.1:${PORT}`;
const BILDER = process.env.BILDER || "";
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TEILE = process.argv.slice(2).length ? process.argv.slice(2) : ["1", "2", "3", "4", "5"];

const befunde = [];
let geprueft = 0;
const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) { befunde.push(was); if (process.env.LAUT) console.log(`✗ ${was}`); } return Boolean(bedingung); };

let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { console.error("Playwright fehlt – einmalig `npm i`."); process.exit(2); }

const kasten = vm.createContext({ window: {} });
for (const datei of ["einhorninsel-texte.js", "einhorninsel-logik.js"]) vm.runInContext(readFileSync(path.join(WURZEL, datei), "utf8"), kasten);
const L = kasten.window.EinhornLogik;

const db = (pfad, optionen = {}) => fetch(`http://${EMULATOR}/${pfad}.json?ns=${NAMENSRAUM}`, { headers: { Authorization: "Bearer owner" }, ...optionen });
{
  const antwort = await fetch(`http://${EMULATOR}/.settings/rules.json?ns=${NAMENSRAUM}`, {
    method: "PUT", headers: { Authorization: "Bearer owner" }, body: readFileSync(path.join(WURZEL, "database.rules.json"), "utf8"),
  });
  if (!antwort.ok) { console.error(`Die Regeln liessen sich nicht laden: ${antwort.status} ${await antwort.text()}`); process.exit(2); }
  for (const p of ["partie", "partieCode", "partieOffen"]) await db(p, { method: "DELETE" });
}

const server = spawn(process.execPath, [path.join(HIER, "local-pwa-server.cjs"), String(PORT)], { cwd: WURZEL, stdio: "ignore" });
const halt = () => { if (!server.killed) server.kill(); };
process.on("exit", halt);
for (let versuch = 0; versuch < 50; versuch += 1) {
  try { if ((await fetch(`${BASIS}/index.html`)).ok) break; } catch { /* noch nicht da */ }
  await new Promise((weiter) => setTimeout(weiter, 100));
}

const SDK = new Map(["app", "firestore", "auth", "database"].map((teil) => [teil, readFileSync(path.join(WURZEL, "node_modules", "firebase", `firebase-${teil}-compat.js`), "utf8")]));
const TURNIER_ID = "einhorn-k3m9x2p7";
const ALLE_ZWEI = ZWEI.map((z) => z.seite);
// Firestore wird nicht angefasst: cloud.js ist eine Attrappe.
const ATTRAPPE = `
(() => {
  let app = null;
  const TURNIER = {
    id: "${TURNIER_ID}", name: "Familienturnier", beschreibung: "", spiele: ["towerStack"],
    startMs: Date.now() - 3600000, endeMs: Date.now() + 86400000, versuche: 0, zaehlt: "bester", wertung: "platz",
    aufgaben: "gleich", sichtbar: "link", verdeckt: false, ohneGeist: false, ohneReplay: false, ohneLive: false,
    nurLive: false, viererreihe: true, zweiSpieler: ${JSON.stringify(ALLE_ZWEI)}, aktiv: true, spitzeWartet: false,
  };
  const basis = {
    async turnier(id) { return id === TURNIER.id ? TURNIER : null; },
    turnierHoeren(id, { beiTurnier = () => {}, beiEintraegen = () => {} } = {}) { setTimeout(() => { beiTurnier(id === TURNIER.id ? TURNIER : null); beiEintraegen([]); }, 30); return () => {}; },
    async turnierErgebnisse() { return []; },
    async offeneZweiSpieler() { return window.__zweiSpieler || []; },
    async turnierLive() { return []; },
    async liveZeiger() { return null; },
    async offeneDuelle(id) {
      const d = (await (await fetch("http://${EMULATOR}/partieOffen/" + id + ".json?ns=${NAMENSRAUM}")).json()) || {};
      return Object.entries(d).map(([raum, o]) => ({ raum, name: o.name, kennung: o.kennung, spiel: o.spiel, seit: o.seit }));
    },
    app() {
      if (app) return app;
      app = firebase.apps.length ? firebase.app() : firebase.initializeApp({ apiKey: "demo", projectId: "games-a0cd4", databaseURL: "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app" });
      return app;
    },
    projektId: "games-a0cd4", NAME_MAX: 24,
    async alleTurniere() { return []; }, async offeneMultiplayer() { return []; }, async ergebnisse() { return []; },
    async geister() { return []; }, async offeneSpiele() { return null; }, async tiers() { return null; },
  };
  window.MiniCloud = new Proxy(basis, { get: (t, k) => (k in t ? t[k] : async () => null) });
})();
`;

const browser = await playwright.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const fehlerAufSeite = [];
const warte = (ms) => new Promise((weiter) => setTimeout(weiter, ms));
async function bis(frage, { ms = 15000, schritt = 100 } = {}) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) {
    try { if (await frage()) return true; } catch { /* gleich noch einmal */ }
    await warte(schritt);
  }
  return false;
}

// fort: welche Kapitel schon geschafft sind (als Bits).
async function geraet(name, { viewport = { width: 1180, height: 820 }, fort = null, maehne = 3, magie = 1 } = {}) {
  const kontext = await browser.newContext({ viewport, serviceWorkers: "block", deviceScaleFactor: 1, hasTouch: true });
  await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => {
    const teil = (route.request().url().match(/firebase-(\w+)-compat\.js/) || [])[1];
    route.fulfill({ contentType: "text/javascript; charset=utf-8", body: SDK.get(teil) || "/* unbekannt */" });
  });
  await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
  await kontext.addInitScript(({ name, emulator, stand }) => {
    window.__zweiTest = { emulator };
    try {
      if (!localStorage.getItem("mini.name")) localStorage.setItem("mini.name", name);
      localStorage.setItem("lernapp.audioFeedback", "0");
      if (stand && !localStorage.getItem("einhorninsel.stand")) localStorage.setItem("einhorninsel.stand", JSON.stringify(stand));
    } catch { /* egal */ }
  }, { name, emulator: EMULATOR, stand: fort === null ? null : { ich: { name: maehne, maehne, magie }, partner: { name: 0, maehne: 0 }, fort, lager: "00000", gezeigt: fort } });
  const seite = await kontext.newPage();
  seite.on("pageerror", (fehler) => fehlerAufSeite.push(`${name}: ${fehler.message || fehler}`));
  seite.on("console", (n) => { if (n.type() === "error" && !/emulator/i.test(n.text())) fehlerAufSeite.push(`${name}: ${n.text()}`); });
  return { name, kontext, seite, sitz: null };
}
const bild = async (g, name) => { if (BILDER) await g.seite.screenshot({ path: path.join(BILDER, `${name}.png`) }); };
const lage = (g) => g.seite.evaluate(() => { const t = window.LernappZwei.test; return { s: t.lage()?.s || null, z: t.zuege().length, sitz: t.sitz() }; });
const gemerkt = (g) => g.seite.evaluate(() => JSON.parse(localStorage.getItem("einhorninsel.stand") || "{}"));

// Ein echter Klick auf die Mitte – nur, wenn dort nichts darüber liegt.
async function klick(g, wahl) {
  let m = null;
  for (let i = 0; i < 120; i += 1) {
    m = await g.seite.evaluate((w) => {
      const e = document.querySelector(w);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      const x = b.left + b.width / 2;
      const y = b.top + b.height / 2;
      const o = document.elementFromPoint(x, y);
      return { x, y, frei: Boolean(o) && (e.contains(o) || o.contains(e)) && !e.disabled, darueber: String(o?.className?.baseVal ?? o?.className) };
    }, wahl);
    if (m?.frei) { await g.seite.mouse.click(m.x, m.y); return true; }
    await warte(100);
  }
  throw new Error(`${g.name}: ${wahl} lässt sich nicht antippen (${JSON.stringify(m)})`);
}

// Welcher Zug ist welcher Knopf? Ein Zug kann zwei Tipps brauchen.
function knoepfe(s, zug) {
  const sitz = zug[0];
  const c = zug.slice(1);
  if (c[0] === "W") return [".ei-weiter"];
  if (s.phase === "stall") return [{ N: `.ei-wahl.ist-1 .ei-name-knopf:nth-child(${c[1]})`, F: `[data-farbe="${c[1]}"]`, M: `.ei-magie.ist-${c[1] === "1" ? "blumen" : "eis"}`, X: ".ei-los" }[c[0]]];
  if (c[0] === "H") return [`.ei-horn.ist-${L.figurVon(s, sitz) ? "blumen" : "eis"}`];
  if (s.kap === 2) return [c === "R" ? ".ei-kessel" : `.ei-zutat[data-zutat="${c.slice(1)}"]`];
  if (s.kap === 3) return [/^[PF]/.test(c) ? `.ei-platz[data-ort="${c.slice(1)}"]` : c[0] === "T" ? `.ei-taste[data-x="${c.slice(1)}"]` : `.ei-steuer[data-code="${c}"]`];
  if (s.kap === 4) return [".ei-flug-los"];
  const art = s.k.art;
  if (art === "laternen") return [`.ei-hebel[data-x="${c.slice(1)}"]`];
  if (art === "post") return [c === "N" ? ".ei-spiegel" : `.ei-zutat[data-x="${c.slice(1)}"]`];
  if (art === "zahlen") return [c === "O" ? ".ei-tuer.ist-knopf" : `[data-rad="${c[1]}"] .ei-rad-pfeil.ist-oben`];
  if (art === "fenster") { const [t, o] = c.slice(1).split("_"); return [`.ei-scherbe[data-teil="${t}"]`, `.ei-fensterplatz[data-ort="${o}"]`]; }
  return [`.ei-farbtropfen[data-x="${c.slice(1)}"]`];
}
async function feldTippen(g, i) {
  const m = await g.seite.evaluate((n) => { const r = document.querySelector(".ei-lab-flaeche").getBoundingClientRect(); const c = r.width / 9; return { x: r.left + ((n % 9) + 0.5) * c, y: r.top + (Math.floor(n / 9) + 0.5) * c }; }, i);
  await g.seite.mouse.click(m.x, m.y);
}

// Spielen, bis fertig(s) stimmt. geraete: { a, b } – auf einem Gerät beide
// dasselbe. Jeder Zug wird auf dem Gerät getippt, dem er gehört; danach
// müssen beide Geräte ihn kennen.
async function spiele(was, geraete, fertig, { kapitel = 1, ms = 90000, beiEtappe = null } = {}) {
  const allein = geraete.a === geraete.b;
  const bisWann = Date.now() + ms;
  let klicks = 0;
  let letzteEtappe = "";
  while (Date.now() < bisWann) {
    const { s, z } = await lage(geraete.a);
    if (fertig(s)) return klicks;
    const etappe = `${s.kap}/${s.e}/${s.phase}`;
    if (etappe !== letzteEtappe) { letzteEtappe = etappe; if (s.phase === "kapitel") { await bis(async () => (await lage(geraete.b)).z === z); await beiEtappe?.(s); } }
    if (s.phase === "karte" || (s.phase === "kapitel" && s.kap === 4 && s.k.los)) throw new Error(`${was}: unerwartet ${etappe}`);
    if (s.phase === "kapitel" && s.k.geschafft) { await klick(geraete.a, ".ei-weiter"); klicks += 1; await bis(async () => (await lage(geraete.a)).z > z, { ms: 5000, schritt: 40 }); continue; }
    const zug = partieZug(L, s, { kapitel });
    if (!zug) throw new Error(`${was}: kein Zug bei ${etappe}`);
    const g = geraete[zug[0]];
    if (allein && s.phase === "kapitel" && s.kap !== 4 && zug[1] !== "H") {
      const da = await g.seite.locator(".ei-rolle.ist-da").getAttribute("data-sitz");
      if (da !== zug[0]) { await klick(g, `.ei-rolle[data-sitz="${zug[0]}"]`); klicks += 1; }
    }
    if (!allein) await bis(async () => (await lage(g)).z === z, { ms: 5000, schritt: 30 });
    if (s.phase === "kapitel" && s.kap === 1) { await feldTippen(g, Number(zug.slice(2))); klicks += 1; }
    else if (zug[1] === "H" && !allein) {
      // Zwei Finger auf zwei Geräten: beide halten zusammen.
      for (const x of [geraete.a, geraete.b]) {
        const sitz = x === geraete.a ? "a" : "b";
        const b = await x.seite.locator(`.ei-horn.ist-${L.figurVon(s, sitz) ? "blumen" : "eis"}`).boundingBox();
        await x.seite.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await x.seite.mouse.down();
        klicks += 1;
        await warte(250);
      }
      const ok = await bis(async () => (await lage(geraete.a)).s.k?.geschafft, { ms: 6000 });
      for (const x of [geraete.a, geraete.b]) await x.seite.mouse.up();
      if (!ok) throw new Error(`${was}: Beide halten, und es geschieht nichts`);
      continue;
    } else for (const w of knoepfe(s, zug)) { await klick(g, w); klicks += 1; }
    if (!await bis(async () => (await lage(geraete.a)).z > z, { ms: 5000, schritt: 40 })) throw new Error(`${was}: ${g.name} tippt ${zug}, und nichts geschieht (${etappe})`);
  }
  throw new Error(`${was}: nicht fertig in ${ms / 1000} s (${letzteEtappe})`);
}

async function paar(namen, { fort = null, viewports = [undefined, undefined], admin = false } = {}) {
  const [papa, lena] = await Promise.all([
    geraet(namen[0], { fort, viewport: viewports[0], maehne: 3, magie: 1 }), geraet(namen[1], { fort, viewport: viewports[1], maehne: 1, magie: 2 }),
  ]);
  await papa.seite.goto(`${BASIS}/einhorninsel${admin ? "?von=admin" : ""}`);
  await papa.seite.locator(".vr-eroeffnen").click();
  await papa.seite.locator(".vr-grosscode .vr-ziffer").first().waitFor();
  const code = (await papa.seite.locator(".vr-grosscode").textContent()).trim();
  const raum = new URL(papa.seite.url()).searchParams.get("raum") || "";
  await lena.seite.goto(`${BASIS}/einhorninsel`);
  await lena.seite.locator(".vr-code-feld").fill(code);
  await lena.seite.locator(".vr-code-ok").click();
  for (const g of [papa, lena]) pruefe(await bis(() => g.seite.locator(".ei").count().then((n) => n === 1)), `${namen.join(" & ")}: Bei ${g.name} steht die Insel`);
  pruefe(await bis(async () => { const [a, b] = await Promise.all([lage(papa), lage(lena)]); return a.s && b.s && a.s.phase !== "profil" && b.s.phase === a.s.phase; }), `${namen.join(" & ")}: Beide Geräte stellen sich vor und sind am selben Ort`);
  return { a: papa, b: lena, raum };
}
const karteWaehlen = async (g, n) => { await klick(g, `[data-kapitel="${n}"]`); await klick(g, ".ei-kartei-los"); };
const sichtbar = (g, wahl) => g.seite.locator(wahl).count().then((n) => n > 0);

// --- 1. Von Anfang an: Prolog, Stall, Karte, Kapitel 1 -------------------------------
async function teil1() {
  const p = await paar(["Papa", "Lena"]);
  pruefe((await lage(p.a)).s.phase === "geschichte", "Beim ersten Mal beginnt es mit der Geschichte");
  await spiele("Prolog und Stall", p, (s) => s.phase === "karte");
  const { s } = await lage(p.b);
  pruefe(s.figuren.a.magie !== s.figuren.b.magie, "Im Stall bekommt jede Person eine andere Magie");
  pruefe((await gemerkt(p.a)).ich.name === s.figuren.a.name && (await gemerkt(p.b)).ich.name === s.figuren.b.name, "Jedes Gerät merkt sich sein eigenes Einhorn");
  await karteWaehlen(p.b, 1);
  await bild(p.a, "1-karte");
  await spiele("Kapitel 1", p, (x) => x.phase === "kapitel" && x.e === 2);
  // Neuladen mitten im Kapitel: Es geht dort weiter.
  const vorher = (await lage(p.b)).z;
  await p.b.seite.reload();
  pruefe(await bis(async () => { const x = await lage(p.b); return x.z === vorher && x.s.phase === "kapitel" && x.sitz === "b"; }), "Nach dem Neuladen steht Lena wieder im selben Labyrinth");
  // Weggehen: Das andere Gerät sagt es.
  await p.b.seite.goto("about:blank");
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da"), { ms: 20000 }), "Geht Lena weg, steht es bei Papa");
  await p.b.seite.goto(`${BASIS}/einhorninsel?raum=${p.raum}`);
  pruefe(await bis(async () => !(await sichtbar(p.a, ".ei-weg.ist-da")) && (await lage(p.b)).z === vorher), "Kommt sie zurück, geht es weiter");
  await bild(p.b, "1-labyrinth");
  await spiele("Kapitel 1", p, (x) => x.phase === "ende");
  for (const g of [p.a, p.b]) {
    pruefe(await bis(async () => ((await gemerkt(g)).fort & 1) === 1), `Kapitel 1 geschafft – das Gerät von ${g.name} merkt es sich`);
    pruefe(await bis(() => sichtbar(g, ".ei-zur-insel")), `Am Ende führt bei ${g.name} ein Knopf zurück zur Karte`);
  }
  await bild(p.a, "1-ende");
  await klick(p.a, ".ei-zur-insel");
  pruefe(await bis(async () => { const [a, b] = await Promise.all([lage(p.a), lage(p.b)]); return a.s.phase === "karte" && b.s.phase === "karte" && L.offen(b.s.fort, 2) && !L.offen(b.s.fort, 3); }), "Danach stehen beide auf der Karte, und Kapitel 2 ist offen (3 noch nicht)");
  pruefe((await (await db(`partie/${p.raum}/stand`)).json())?.nr === 1, "Jedes Kapitel ist eine neue Partie im selben Raum");
  await Promise.all([p.a, p.b].map((g) => g.kontext.close()));
}

// --- 2. Die Kapitel, in denen jede Person etwas anderes sieht -------------------------
async function kapitel(n, namen, viewports) {
  const p = await paar(namen, { fort: (1 << (n - 1)) - 1, viewports });
  pruefe((await lage(p.a)).s.phase === "karte", `Kapitel ${n}: Wer schon Einhörner hat, beginnt auf der Karte`);
  await karteWaehlen(p.a, n);
  await spiele(`Kapitel ${n}`, p, (s) => s.phase === "ende", {
    kapitel: n,
    async beiEtappe(s) {
      await warte(250);
      const [a, b] = await Promise.all([p.a, p.b].map((g) => g.seite.evaluate(() => ({ bild: document.querySelector(".ei-feld").innerText.length + document.querySelector(".ei-feld").querySelectorAll("*").length, rollen: [...document.querySelectorAll(".ei-rollen")].some((x) => !x.hidden && x.offsetParent) }))));
      pruefe(!a.rollen && !b.rollen, `Kapitel ${n}, Etappe ${s.e + 1}: Auf zwei Geräten gibt es keine Köpfe zum Wechseln`);
      if (n === 2) {
        const [arzt, buch] = s.k.arzt === L.figurVon(s, "a") ? [p.a, p.b] : [p.b, p.a];
        pruefe(await sichtbar(arzt, ".ei-kessel") && !await sichtbar(arzt, ".ei-rezept") && await sichtbar(buch, ".ei-rezept") && !await sichtbar(buch, ".ei-kessel"), `Kapitel 2, Etappe ${s.e + 1}: Eine Person hat das kranke Einhorn, die andere das Buch`);
      }
      if (n === 3 && s.k.art === "samen") {
        const [tag, nacht] = s.k.tag === L.figurVon(s, "a") ? [p.a, p.b] : [p.b, p.a];
        pruefe(await sichtbar(nacht, ".ei-platz.ist-stern") && !await sichtbar(tag, ".ei-platz.ist-stern"), `Kapitel 3, Etappe ${s.e + 1}: Den Stern sieht nur die Nacht`);
      }
      if (n === 5 && s.k.art === "laternen") pruefe(await sichtbar(p.a, ".ei-hebel") !== await sichtbar(p.b, ".ei-hebel"), `Kapitel 5, Etappe ${s.e + 1}: Nur eine Person hat die Hebel`);
      await Promise.all([bild(p.a, `k${n}e${s.e + 1}-a`), bild(p.b, `k${n}e${s.e + 1}-b`)]);
    },
  });
  for (const g of [p.a, p.b]) pruefe(await bis(async () => ((await gemerkt(g)).fort & (1 << (n - 1))) !== 0), `Kapitel ${n} geschafft – das Gerät von ${g.name} merkt es sich`);
  await Promise.all([p.a, p.b].map((g) => g.kontext.close()));
}
const teil2 = () => Promise.all([
  kapitel(2, ["Anna", "Beat"], [{ width: 1180, height: 820 }, { width: 390, height: 664 }]),
  kapitel(3, ["Cleo", "Dario"], [{ width: 820, height: 1180 }, { width: 844, height: 390 }]),
  kapitel(5, ["Elin", "Finn"], [{ width: 1024, height: 768 }, { width: 1180, height: 820 }]),
]);

// --- 3. Der Flug: zwei Finger auf zwei Geräten, in echter Zeit --------------------------
async function teil3() {
  const p = await paar(["Gino", "Hanna"], { fort: 7, viewports: [{ width: 1180, height: 820 }, { width: 844, height: 390 }] });
  await karteWaehlen(p.a, 4);
  // Die Geschichte davor.
  while ((await lage(p.a)).s.phase === "geschichte") { const { z } = await lage(p.a); await klick(p.a, ".ei-weiter"); await bis(async () => (await lage(p.a)).z > z); }
  await klick(p.b, ".ei-flug-los");
  pruefe(await bis(async () => (await lage(p.a)).s.k.los && (await lage(p.b)).s.k.los), "Flug: Ein Tipp auf Los, und beide fliegen");
  const ort = (g) => g.seite.evaluate(() => { const r = document.querySelector(".ei-flug-bild").getBoundingClientRect(); return { l: r.left, t: r.top, b: r.width, h: r.height }; });
  const kaesten = { a: await ort(p.a), b: await ort(p.b) };
  // Die Höhe: ganz unten bei 88 %, ganz oben unter der Sprechblase.
  const y = (r, h) => { const oben = Math.min(0.4, ((r.h < 480 ? 54 : 82) + Math.min(r.b * 0.27, r.h * 0.3) * 0.42) / r.h); return r.t + (0.88 - (h / L.HOEHEN) * (0.88 - oben)) * r.h; };
  const zuletzt = { a: null, b: null };
  let versatz = null;
  const start = Date.now();
  for (const sitz of ["a", "b"]) await p[sitz].seite.mouse.click(kaesten[sitz].l + kaesten[sitz].b * 0.5, y(kaesten[sitz], 5));
  let k = null;
  let fotos = 0;
  while (Date.now() - start < 80000) {
    const { s } = await lage(p.a);
    k = s.k;
    if (k.geschafft) break;
    if (versatz === null && k.aktionen.length) versatz = k.aktionen.at(-1).tick * 100 - Date.now() + 200;
    if (versatz !== null) {
      const st = L.flug.bis(k, Math.max(0, Math.floor((Date.now() + versatz) / 100)));
      for (const sitz of ["a", "b"]) {
        const h = flugWunsch(L, k, st, L.figurVon(s, sitz));
        if (h === null || h === zuletzt[sitz]) continue;
        zuletzt[sitz] = h;
        await p[sitz].seite.mouse.click(kaesten[sitz].l + kaesten[sitz].b * 0.5, y(kaesten[sitz], h));
      }
    }
    if (Date.now() - start > 9000 * (fotos + 1) && fotos < 3) { fotos += 1; await Promise.all([bild(p.a, `k4-${fotos}-a`), bild(p.b, `k4-${fotos}-b`)]); }
    await warte(100);
  }
  pruefe(k?.geschafft, `Flug: In ${Math.round((Date.now() - start) / 1000)} s leuchten alle Dörfer (${JSON.stringify(k?.hell ?? null)})`);
  pruefe(await bis(async () => (await lage(p.b)).s.k?.geschafft), "Flug: Auch auf dem anderen Gerät ist es geschafft");
  pruefe(await bis(() => sichtbar(p.b, ".ei-weiter")), "Flug: Danach geht es weiter");
  await Promise.all([p.a, p.b].map((g) => g.kontext.close()));
}

// --- 4. Alles auf einem Gerät ------------------------------------------------------------
async function teil4() {
  await Promise.all([[1, { width: 320, height: 568 }], [5, { width: 390, height: 664 }]].map(async ([n, viewport]) => {
    const g = await geraet(`Allein ${n}`, { viewport, fort: (1 << (n - 1)) - 1 });
    await g.seite.goto(`${BASIS}/einhorninsel`);
    pruefe(await bis(() => g.seite.locator(".vr-stufe").count().then((x) => x === 1)), "Im Menü steht «Auf einem Gerät»");
    await g.seite.locator(".vr-stufe").click();
    pruefe(await bis(async () => ["karte", "stall", "geschichte"].includes((await lage(g)).s?.phase)), "Auf einem Gerät geht es gleich los");
    await spiele(`Allein ${n}`, { a: g, b: g }, (s) => s.phase === "karte", { kapitel: n });
    await karteWaehlen(g, n);
    await spiele(`Allein ${n}`, { a: g, b: g }, (s) => s.phase === "ende", { kapitel: n });
    pruefe(((await gemerkt(g)).fort & (1 << (n - 1))) !== 0, `Auf einem Gerät: Kapitel ${n} ist geschafft und gemerkt`);
    const m = await g.seite.evaluate(() => ({ breite: document.documentElement.scrollWidth, fenster: innerWidth }));
    pruefe(m.breite <= m.fenster, `${viewport.width} px breit: Nichts ragt seitlich hinaus (${m.breite})`);
    await g.kontext.close();
  }));
}

// --- 5. Die Kachel: auf der Startseite und im Turnier --------------------------------------
async function teil5() {
  const zoe = await geraet("Zoe", { viewport: { width: 400, height: 820 } });
  await zoe.seite.addInitScript(() => { window.__zweiSpieler = ["einhorninsel"]; });
  await zoe.seite.goto(`${BASIS}/`);
  pruefe(await bis(() => zoe.seite.locator('a.ar-vr-kachel[href="/einhorninsel"]').count().then((n) => n === 1)), "Angehakt steht die Kachel auf der Startseite");
  pruefe(await sichtbar(zoe, 'a.ar-vr-kachel[href="/einhorninsel"] .ar-vr-bild > *'), "Die Kachel hat ein Bild");
  await warte(700);
  await bild(zoe, "5-startseite");
  const mia = await geraet("Mia");
  await mia.seite.goto(`${BASIS}/turnier?t=${TURNIER_ID}`);
  await mia.seite.locator('.tn-bereich-knopf[data-reiter="zwei"]').click();
  await mia.seite.locator(`a.ar-vr-kachel[href="/einhorninsel?turnier=${TURNIER_ID}"]`).click();
  await mia.seite.locator(".vr-eroeffnen").click();
  await mia.seite.locator(".vr-vorschau-knopf").waitFor();
  const raum = new URL(mia.seite.url()).searchParams.get("raum") || "";
  pruefe(await bis(async () => (await (await db(`partieOffen/${TURNIER_ID}/${raum}`)).json())?.spiel === "einhorninsel"), "Im Turnier wartet Mia bei der Einhorninsel");
  const noa = await geraet("Noa");
  await noa.seite.goto(`${BASIS}/turnier?t=${TURNIER_ID}`);
  await noa.seite.locator('.tn-bereich-knopf[data-reiter="zwei"]').click();
  await noa.seite.locator("a.tn-vr-ruf").click();
  for (const g of [mia, noa]) pruefe(await bis(() => sichtbar(g, ".ei")), `Im Turnier: ${g.name} ist auf der Insel`);
  // Der Code, eingegeben auf der Seite eines anderen Spiels.
  const max = await geraet("Max");
  await max.seite.goto(`${BASIS}/einhorninsel`);
  await max.seite.locator(".vr-eroeffnen").click();
  await max.seite.locator(".vr-grosscode .vr-ziffer").first().waitFor();
  const code = (await max.seite.locator(".vr-grosscode").textContent()).trim();
  const ben = await geraet("Ben");
  await ben.seite.goto(`${BASIS}/zwillinge`);
  await ben.seite.locator(".vr-code-feld").fill(code);
  await ben.seite.locator(".vr-code-ok").click();
  pruefe(await bis(() => sichtbar(ben, ".ei")) && new URL(ben.seite.url()).pathname === "/einhorninsel", "Der Code, eingegeben beim Zwillings-Labyrinth, führt auf die Insel");
  await Promise.all([zoe, mia, noa, max, ben].map((g) => g.kontext.close()));
}

const ALLE = { 1: teil1, 2: teil2, 3: teil3, 4: teil4, 5: teil5 };
const lauf = async (t) => { const t0 = Date.now(); try { await ALLE[t](); console.log(`Teil ${t} fertig (${Math.round((Date.now() - t0) / 1000)} s)`); } catch (fehler) { befunde.push(`Teil ${t} abgebrochen: ${fehler?.stack || fehler}`); } };
try {
  // Teil 2 hat sechs Geräte; der Flug braucht die Uhr für sich.
  await Promise.all(TEILE.filter((t) => ["1", "4", "5"].includes(t)).map(lauf));
  for (const t of TEILE.filter((x) => ["2", "3"].includes(x))) await lauf(t);
} finally {
  await browser.close();
  halt();
}

for (const f of fehlerAufSeite) befunde.push(`Fehler auf der Seite – ${f}`);
console.log(`${geprueft} Prüfungen an der Einhorninsel.`);
if (befunde.length) {
  console.error(`\n${befunde.length} Befund${befunde.length === 1 ? "" : "e"}:`);
  befunde.forEach((b) => console.error(`  - ${b}`));
  process.exit(1);
}
console.log("Die Einhorninsel spielt sich, zu zweit und auf einem Gerät.");
