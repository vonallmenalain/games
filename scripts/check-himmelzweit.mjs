/*
 * Himmelmagie zu zweit im Browser – an zwei Tablets, mit echten Fingern.
 * ---------------------------------------------------------------------------
 * /himmelzweit (himmelzweit.js) hat eine eigene Bühne statt eines Bretts, darum
 * prüft es nicht check-zwei.mjs, sondern diese Datei. Gegen den Emulator der
 * Realtime Database mit den echten Regeln (database.rules.json); die Leitung ist
 * dabei absichtlich langsam (LEITUNG: so viele ms, mit Zittern):
 *
 *   1. Im Turnier: Unter «Zu zweit» steht die Karte. Ein Kind eröffnet, das
 *      andere tippt auf «Mit … spielen». Auswählen, Stufe, ändern, bereit.
 *   2. Im Flug haben beide denselben Himmel und dieselben Punkte – auch wenn das
 *      eine Tablet quer und das andere hochkant liegt. Schutz, Zauber und
 *      Knallwolken kommen drüben an; Blase und Befreien; der Felsen, der schiesst.
 *   3. Ziel, weiterfliegen, eine Stufe höher, Ende, nochmal, neu aussuchen.
 *   4. Neu laden mitten im Flug (beide Rollen), das andere Tablet fehlt und
 *      kommt zurück – und fehlt es, gibt es immer einen Ausweg.
 *   5. Mit dem Code, ohne Turnier – auch auf der Seite eines anderen Spiels
 *      eingegeben. Ein drittes Gerät sieht, dass schon zwei fliegen.
 *   6. Allein (/himmelszauber): Die Knöpfe zu zweit führen hierher.
 *
 * Aufruf:  node scripts/check-himmelzweit.mjs [flug ziel fehlt code allein]
 *          (npm run pruefen:himmelzweit)
 * Nötig:   wie bei check-zwei.mjs. BILDER=<ordner> legt Bilder dort ab.
 */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const PROJEKT = "demo-mini-himmel";
const NAMENSRAUM = "games-a0cd4-default-rtdb";

// --- Aussen: den Emulator starten und sich selbst darin noch einmal aufrufen ---
if (!process.env.FIREBASE_DATABASE_EMULATOR_HOST) {
  const firebase = path.join(WURZEL, "node_modules", ".bin", "firebase");
  if (!existsSync(firebase)) { console.error("firebase-tools fehlt – einmalig `npm install` im Wurzelverzeichnis."); process.exit(2); }
  const java = spawnSync("java", ["-version"], { stdio: "ignore" });
  if (java.error || java.status !== 0) { console.error("Java fehlt – ohne Java startet der Emulator nicht."); process.exit(2); }
  const ordner = mkdtempSync(path.join(os.tmpdir(), "mini-himmel-"));
  const konfig = path.join(ordner, "firebase.json");
  writeFileSync(konfig, JSON.stringify({ emulators: { database: { host: "127.0.0.1", port: 9000 }, ui: { enabled: false } } }));
  const innen = [process.execPath, fileURLToPath(import.meta.url), ...process.argv.slice(2)].map((t) => JSON.stringify(t)).join(" ");
  const lauf = spawnSync(firebase, ["emulators:exec", "--config", konfig, "--only", "database", "--project", PROJEKT, innen], { cwd: WURZEL, stdio: "inherit" });
  rmSync(ordner, { recursive: true, force: true });
  process.exit(lauf.status ?? 1);
}

// --- Innen ------------------------------------------------------------------------
const EMULATOR = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const PORT = Number(process.env.PORT || 4298);
const BASIS = `http://127.0.0.1:${PORT}`;
const BILDER = process.env.BILDER || "";
if (BILDER) mkdirSync(BILDER, { recursive: true });
const LEITUNG = Number(process.env.LEITUNG ?? 90);

const befunde = [];
let geprueft = 0;
const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) { befunde.push(was); if (process.env.LAUT) console.log(`✗ ${was}`); } return Boolean(bedingung); };

let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { console.error("Playwright fehlt – einmalig `npm i`."); process.exit(2); }

const db = (pfad, optionen = {}) => fetch(`http://${EMULATOR}/${pfad}.json?ns=${NAMENSRAUM}`, { headers: { Authorization: "Bearer owner" }, ...optionen });
{
  const antwort = await fetch(`http://${EMULATOR}/.settings/rules.json?ns=${NAMENSRAUM}`, {
    method: "PUT", headers: { Authorization: "Bearer owner" }, body: readFileSync(path.join(WURZEL, "database.rules.json"), "utf8"),
  });
  if (!antwort.ok) { console.error(`Die Regeln liessen sich nicht laden: ${antwort.status} ${await antwort.text()}`); process.exit(2); }
  for (const p of ["partie", "partieCode", "partieOffen", "spielzeit"]) await db(p, { method: "DELETE" });
}

const server = spawn(process.execPath, [path.join(HIER, "local-pwa-server.cjs"), String(PORT)], { cwd: WURZEL, stdio: "ignore" });
const halt = () => { if (!server.killed) server.kill(); };
process.on("exit", halt);
for (let versuch = 0; versuch < 50; versuch += 1) {
  try { if ((await fetch(`${BASIS}/index.html`)).ok) break; } catch { /* noch nicht da */ }
  await new Promise((weiter) => setTimeout(weiter, 100));
}

const SDK = new Map(["app", "firestore", "auth", "database"].map((teil) => [teil, readFileSync(path.join(WURZEL, "node_modules", "firebase", `firebase-${teil}-compat.js`), "utf8")]));
const TURNIER_ID = "himmel-k3m9x2p7";
// Firestore wird nicht angefasst: cloud.js ist eine Attrappe.
const ATTRAPPE = `
(() => {
  let app = null;
  const TURNIER = {
    id: "${TURNIER_ID}", name: "Familienturnier", beschreibung: "", spiele: ["towerStack"],
    startMs: Date.now() - 3600000, endeMs: Date.now() + 86400000, versuche: 0, zaehlt: "bester", wertung: "platz",
    aufgaben: "gleich", sichtbar: "link", verdeckt: false, ohneGeist: false, ohneReplay: false, ohneLive: false,
    nurLive: false, viererreihe: false, zweiSpieler: ["schach", "himmelszauber"], aktiv: true, spitzeWartet: false,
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

async function geraet(name, { viewport = { width: 1180, height: 820 }, stand = null, pfad = "/himmelzweit", warteAuf = ".vr-eroeffnen" } = {}) {
  const kontext = await browser.newContext({ viewport, serviceWorkers: "block", deviceScaleFactor: 1, hasTouch: true });
  await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => {
    const teil = (route.request().url().match(/firebase-(\w+)-compat\.js/) || [])[1];
    route.fulfill({ contentType: "text/javascript; charset=utf-8", body: SDK.get(teil) || "/* unbekannt */" });
  });
  await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
  await kontext.addInitScript(({ name, emulator, stand, leitung, raum }) => {
    window.__zweiTest = { emulator };
    window.__spielzeitTest = { datenbank: `http://${emulator}`, frage: `&ns=${raum}` };
    // Die Leitung trödelt: Jede Nachricht kommt später, und nicht immer gleich viel.
    window.addEventListener("DOMContentLoaded", () => {
      const Z = window.LernappZwei; if (!Z || !leitung) return; const live = Z.live;
      Z.live = (raum) => { const k = live(raum); return k && { ...k, hoere: (stueck, cb) => { let zuletzt = 0; return k.hoere(stueck, (t) => { const wann = Math.max(zuletzt, performance.now() + leitung * (0.6 + Math.random() * 0.8)); zuletzt = wann; setTimeout(() => cb(t), wann - performance.now()); }); } }; };
    });
    try {
      if (!localStorage.getItem("mini.name")) localStorage.setItem("mini.name", name);
      if (stand && !localStorage.getItem("himmelszauber-v1")) localStorage.setItem("himmelszauber-v1", JSON.stringify(stand));
    } catch { /* egal */ }
  }, { name, emulator: EMULATOR, stand, leitung: LEITUNG, raum: NAMENSRAUM });
  const seite = await kontext.newPage();
  seite.on("pageerror", (fehler) => fehlerAufSeite.push(`${name}: ${fehler.stack || fehler}`));
  seite.on("console", (n) => { if (n.type() === "error" && !/emulator|Failed to load resource/i.test(n.text())) fehlerAufSeite.push(`${name}: ${n.text()}`); });
  await seite.goto(`${BASIS}${pfad}`);
  if (warteAuf) await seite.locator(warteAuf).first().waitFor({ timeout: 15000 });
  const g = {
    name, seite, kontext,
    tipp: (was) => seite.locator(was).first().click({ force: true, timeout: 8000 }),
    knopf: (wort) => seite.locator(".hmz .hmz-knopf", { hasText: wort }).first().click({ force: true, timeout: 8000 }),
    ansicht: () => seite.evaluate(() => document.querySelector(".hmz")?.dataset.ansicht || ""),
    lage: () => seite.evaluate(() => window.LernappZwei.test.lage()),
    text: () => seite.evaluate(() => document.querySelector(".hmz")?.innerText || ""),
    // Was im Flug gilt – und eingreifen (f bekommt den Flug und das eigene Tier).
    flug: (f, arg) => seite.evaluate(({ f, arg }) => { const w = document.querySelector(".hmz").himmel; const flug = w.spiel()?.flug; return flug ? new Function("flug", "p", "arg", `return (${f})(flug, p, arg)`)(flug, flug.R.P.find((q) => !q.fern), arg) : null; }, { f: String(f), arg }),
    foto: async (n) => { if (BILDER) await seite.screenshot({ path: path.join(BILDER, `${n}.png`) }); },
  };
  return g;
}
const fliegt = (g) => bis(async () => (await g.ansicht()) === "flug" && await g.flug((f) => f.kontakt()), { ms: 20000 });
const beide = async (a, b, f, arg) => Promise.all([a.flug(f, arg), b.flug(f, arg)]);

// Ein Paar bis in den Flug: eröffnen, dazukommen, aussuchen, bereit.
async function dazu(a, b, imTurnier) {
  await a.tipp(".vr-eroeffnen");
  if (imTurnier) {
    const ruf = b.seite.locator(".tn-vr-ruf", { hasText: a.name });
    pruefe(await bis(() => ruf.count(), { ms: 12000 }), "Turnier: Wer wartet, steht oben auf der Turnierseite");
    pruefe(/himmelzweit\?turnier=.*raum=/.test(await ruf.getAttribute("href")), "Turnier: Der Knopf «Mit … spielen» führt auf die Seite zu zweit, in den richtigen Raum");
    await b.foto("turnier-ruf");
    await ruf.click({ force: true });
  } else {
    await bis(async () => /^[0-9]{4}$/.test(await a.seite.locator("[data-zwei]").getAttribute("data-code")));
    // Im Turnier ist das Feld für den Code eingeklappt.
    await b.seite.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
    await b.seite.locator(".vr-code-feld").fill(await a.seite.locator("[data-zwei]").getAttribute("data-code"));
    await b.tipp(".vr-code-ok");
  }
  const da = await Promise.all([a, b].map((g) => bis(async () => (await g.ansicht()) === "wahl")));
  return pruefe(da.every(Boolean), `${a.name} und ${b.name} stehen vor der Tierwahl (${await a.ansicht()}, ${await b.ansicht()})`);
}
async function waehlen(g, tier, magien) {
  await g.tipp(`.hmz-tier.ist-${tier}`);
  await bis(async () => (await g.ansicht()) === "magie");
  const an = () => g.seite.evaluate(() => [...document.querySelectorAll(".hmz-kugel.ist-an:not(.ist-immer)")].map((k) => k.getAttribute("aria-label")));
  for (const m of magien) if (!(await an()).includes(m)) await g.tipp(`.hmz-kugel[aria-label="${m}"]`);
  pruefe(JSON.stringify((await an()).sort()) === JSON.stringify([...magien].sort()), `${g.name}: Die zwei Magien sind gewählt`);
}

const fertig = { geschafft: 3, gelernt: { steuern: 1, zauber: 1, wand: 1, fels: 1, schuetze: 1, knall: 1, abgeprallt: 1, schutz2: 1, blase: 1, "blase-ich": 1 } };
const T = { a: `/himmelzweit?turnier=${TURNIER_ID}`, b: `/turnier?t=${TURNIER_ID}` };

async function hauptpaar() {
  // Das eine Tablet liegt quer, das andere hochkant.
  const a = await geraet("Ava", { pfad: T.a });
  const b = await geraet("Bo", { pfad: T.b, viewport: { width: 800, height: 1180 }, stand: { ...fertig, geschafft: 2, tier: "einhorn" }, warteAuf: ".tn-bereich-knopf" });

  // --- 1. Turnier, Auswahl ---
  await b.tipp('.tn-bereich-knopf[data-reiter="zwei"]');
  const karte = b.seite.locator(".tn-zwei-karten .zw-kachel-himmelszauber");
  await karte.waitFor();
  pruefe(await karte.getAttribute("href") === T.a && /zu zweit/.test(await karte.innerText()), "Turnier: Unter «Zu zweit» steht die Karte, mit dem Schild «zu zweit», und führt auf die Seite dafür");
  await b.foto("turnier-karte");
  await a.foto("menue");
  if (!await dazu(a, b, true)) return;
  pruefe(await bis(async () => (await a.lage()).offen === 3 && (await b.lage()).offen === 3), "Offen ist jede Stufe, die eines der beiden schon fliegen darf");
  pruefe(/Bo sucht aus/.test(await a.text()), "Oben steht, was das andere Kind gerade macht");
  await a.foto("wahl-quer"); await b.foto("wahl-hoch");
  await waehlen(a, "einhorn", ["Feuer", "Regenbogen"]);
  await a.foto("magie-quer");
  await a.tipp('.hmz-stufe[aria-label^="Stufe 2"]');
  pruefe(await bis(async () => (await b.lage()).stufe === 2), "Die Stufe gilt auf beiden Tablets");
  await a.tipp('.hmz-stufe[aria-label^="Stufe 4"]');
  pruefe((await a.lage()).stufe === 2, "Eine Stufe, die noch zu ist, lässt sich nicht wählen");
  await a.tipp(".hmz-los");
  pruefe(await bis(async () => (await a.ansicht()) === "warten"), "Wer bereit ist, sieht: Gleich geht's los");
  pruefe(await bis(async () => /Ava ist bereit/.test(await b.text())), "Das andere Tablet zeigt, dass Ava bereit ist");
  await warte(400); await a.foto("warten-quer");
  await a.knopf("Ändern");
  pruefe(await bis(async () => (await a.ansicht()) === "magie") && await bis(async () => !(await b.lage()).bereit.a), "«Ändern» führt zurück zu den Magien");
  await a.tipp(".hmz-los");
  await waehlen(b, "einhorn", ["Wasser", "Eis"]);
  await b.foto("magie-hoch");
  await b.tipp(".hmz-los");
  if (!pruefe((await Promise.all([fliegt(a), fliegt(b)])).every(Boolean), "Sind beide bereit, fliegen beide")) return;

  // --- 2. Derselbe Himmel ---
  const g = await beide(a, b, (f) => ({ ...f.groesse(), stufe: f.R.gefeiert }));
  pruefe(g[0].H === 1000 && g[1].H === 1000 && g[0].W === g[1].W && g[0].K === g[1].K && g[1].O > 0, `Beide rechnen denselben Himmel, quer wie hoch (${JSON.stringify(g)})`);
  const haar = await beide(a, b, (f) => f.R.P.map((p) => p.look.maehne).join());
  pruefe(haar[0] === haar[1] && new Set(haar[0].split(",")).size === 2, "Zwei gleiche Tiere haben verschiedenes Haar – auf beiden Tablets dasselbe");
  // Der Finger zieht das eigene Tier; drüben fliegt es mit.
  const vorher = await a.flug((f, p) => p.y);
  await a.seite.mouse.move(800, 300); await a.seite.mouse.down(); await a.seite.mouse.move(820, 480, { steps: 12 }); await a.seite.mouse.up();
  await warte(700);
  const y = await Promise.all([a.flug((f, p) => p.y), b.flug((f) => f.R.P[0].y)]);
  pruefe(y[0] > vorher + 90 && Math.abs(y[0] - y[1]) < 40, `Zieht der Finger, fliegt das Tier auf beiden Tablets (${y.map(Math.round)})`);
  await a.foto("flug-quer"); await b.foto("flug-hoch");
  // Eine Weile fliegen (niemand passt auf, aber die Herzen bleiben voll) und
  // immer wieder vergleichen: Was wo ist, und wie viele Punkte es sind.
  // Sterne, die ein Tier gerade anzieht oder die am Schutz abrutschten, rechnet jedes
  // Tablet für sich: Die zählen hier nicht, bis drüben steht, wem sie gehören.
  const schau = (f) => ({ weg: f.R.weg, punkte: f.R.punkte, dinge: f.R.dinge.filter((o) => !o.geloest && !o.flug && !o.ab && !o.haengt && !o.klein && o.x > 100 && o.x < 1500).map((o) => [o.nr, o.art, Math.round(o.x + f.R.weg), Math.round(o.y)]) });
  let gleich = 0; let verschieden = []; let wegWeit = 0; let punkteWeit = 0;
  for (let i = 0; i < 14; i += 1) {
    await beide(a, b, (f, p, i) => { p.heil = 3; p.herzen = 3; p.ty = 250 + ((i * 37 + p.nr * 50) % 60) * 9; f.R.lehre = 0; }, i);
    if (i === 3) await a.tipp(".hmz-magieknopf.ist-schutz");
    if (i === 4) { pruefe(await b.flug((f) => f.R.P[0].schutz?.art) === "magie", "Die Schutz-Magie ist drüben zu sehen"); await b.foto("schutz-drueben"); }
    if (i === 6) { await b.tipp('.hmz-magieknopf[aria-label="Magie Wasser"]'); await warte(500); pruefe(await a.flug((f) => f.R.dort) < 0.5 && await a.flug((f) => f.R.zeit) < 0.7, "Sucht das eine Kind ein Zauberbild aus, steht die Zeit auf beiden Tablets fast still"); await b.foto("zauberbilder-hoch"); await b.tipp(".hmz-zaubertafel .hmz-zauberbild"); await warte(300); pruefe(await a.flug((f) => f.R.effekte.some((e) => e.spiegel)), "Der Zauber ist drüben zu sehen"); await a.foto("zauber-drueben"); }
    await warte(650);
    const [x, z] = await beide(a, b, schau);
    wegWeit = Math.max(wegWeit, Math.abs(x.weg - z.weg)); punkteWeit = Math.max(punkteWeit, Math.abs(x.punkte - z.punkte));
    const dort = new Map(z.dinge.map((o) => [o[0], o]));
    x.dinge.forEach((o) => { const q = dort.get(o[0]); if (!q) return; if (q[1] === o[1] && Math.abs(q[2] - o[2]) < 90 && Math.abs(q[3] - o[3]) < 60) gleich += 1; else verschieden.push([o, q]); });
  }
  pruefe(gleich > 40 && verschieden.length <= gleich * 0.06, `Was da fliegt, liegt auf beiden Tablets am selben Ort (${gleich} gleich, ${verschieden.length} verschieden ${JSON.stringify(verschieden.slice(0, 3))})`);
  pruefe(wegWeit < 260, `Beide sind fast gleich weit (höchstens ${Math.round(wegWeit)} auseinander)`);
  await beide(a, b, (f, p) => { p.heil = 99; f.R.P.forEach((q) => { q.schutz = null; }); f.R.dinge.forEach((o) => { o.x = -9999; }); });
  await a.flug((f) => { f.R.naechstes = 1e9; });
  await warte(900);
  const punkte = await beide(a, b, (f) => [f.R.punkte, f.R.meine, f.R.deine]);
  pruefe(punkte[0][0] === punkte[1][0] && punkte[0][1] === punkte[1][2] && punkte[0][0] > 0, `Die Punkte zählen zusammen und stimmen überein (${JSON.stringify(punkte)}, unterwegs höchstens ${punkteWeit} verschieden)`);
  // Für den Adminbereich zählt es als das Spiel selbst, nicht als eine Seite.
  const zeiten = Object.values((await (await db("spielzeit")).json()) || {}).filter((z) => ["Ava", "Bo"].includes(z.name)).map((z) => `${z.name} mit ${z.mit}: ${z.spiel}, ${z.art}`).sort().join(" / ");
  pruefe(zeiten === "Ava mit Bo: himmelszauber, duell / Bo mit Ava: himmelszauber, duell", `Zu zweit geflogen, steht es im Adminbereich bei beiden (${zeiten})`);

  // Die Blase: Ava verliert das letzte Herz, Bo fliegt hin.
  await a.flug((f, p) => { p.heil = 0; p.herzen = 1; p.tx = 400; p.ty = 300; });
  await b.flug((f, p) => { p.tx = 400; p.ty = 800; });
  await warte(700);
  await a.flug((f, p) => { f.R.dinge.push({ bild: "stein-1", art: "stein", nr: 990001, x: p.x + 20, y: p.y, w: 200, h: 200, rx: 80, ry: 80, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0 }); });
  pruefe(await bis(() => a.flug((f, p) => Boolean(p.blase))) && await bis(() => b.flug((f) => Boolean(f.R.P[0].blase))), "Ohne Herzen schwebt das Tier in der Blase – auf beiden Tablets");
  pruefe(/Ava schwebt in einer Blase/.test(await b.text()) && /Bo kann dich befreien/.test(await a.text()), "Beide lesen, was jetzt hilft");
  await a.foto("blase-quer");
  await warte(3200);
  pruefe(await a.flug((f, p) => Boolean(p.blase) && !f.R.ende), "Solange das andere Tier fliegt, geht es weiter");
  await b.flug((f, p) => { const q = f.R.P[0]; p.tx = q.x; p.ty = q.y; });
  pruefe(await bis(() => a.flug((f, p) => !p.blase && p.herzen > 0)) && await bis(() => b.flug((f) => !f.R.P[0].blase && f.R.P[0].herzen > 0)), "Berührt das andere Tier die Blase, ist es wieder frei");
  // Eine Knallwolke, die Bo auslöst, trifft auch Ava daneben.
  await a.flug((f, p) => { p.heil = 0; p.herzen = 3; }); await b.flug((f, p) => { p.heil = 9; });
  const nr = await a.flug((f, p) => { f.R.naechstes = 0; return p.herzen; });
  pruefe(nr === 3 && await bis(() => a.flug((f) => f.R.dinge.some((o) => !o.geloest)), { ms: 6000 }), "Es kommen wieder neue Dinge");

  // Der Felsen schiesst auf Bo, Bo hält die Schutz-Magie offen: Die kleine Knallwolke
  // kommt über die Leitung, prallt ab und zerlegt den Felsen – auf beiden Tablets.
  await a.flug((f, p) => { f.R.naechstes = 1e9; p.ty = 820; p.heil = 99; }); await b.flug((f, p) => { p.ty = 420; p.heil = 0; p.herzen = 3; });
  const leer = () => beide(a, b, (f) => { f.R.warnungen = []; f.R.dinge.forEach((o) => { o.x = -9999; }); });
  await leer(); await warte(700); await leer(); // was noch über die Leitung kam, auch weg
  await beide(a, b, (f) => { f.R.dinge.push({ bild: "schuetze", art: "schuetze", nr: 990006, x: 1250, y: 420, y0: 420, w: 290, h: 234, rx: 110, ry: 84, vx: 0, vy: 0, dreh: 0, vd: 0, t: 0, welle: 30, schuesse: 2, takt: -0.3 }); });
  const klein = (x) => x.flug((f) => f.R.dinge.some((o) => o.klein && !o.geloest));
  const [sahA, sahB] = await Promise.all([bis(() => klein(a)), bis(() => klein(b))]);
  await Promise.all([a.foto("felsen-quer"), b.foto("felsen-hoch")]);
  const weg = (x) => x.flug((f) => { const o = f.R.dinge.find((q) => q.nr === 990006); return !o || o.geloest === "platzt"; });
  const zerfiel = bis(async () => { await b.flug((f, p) => { if (!p.schutz || p.schutz.t > 2) f.schuetzen(); }); return await weg(a) && await weg(b); }, { ms: 5000 });
  pruefe(sahA && sahB && await zerfiel && await b.flug((f, p) => p.herzen) === 3, "Der Felsen schiesst eine kleine Knallwolke; am Schutz prallt sie ab, und der Felsen zerfällt auf beiden Tablets");

  await Promise.all([a.kontext.close(), b.kontext.close()]);
}

// Ein Paar, das gleich fliegt (Teile 3 und 4).
const zu = (x) => bis(() => x.seite.evaluate(() => !document.querySelector(".hmz-tafel")));
const tafel = (x, wort) => bis(async () => new RegExp(wort).test(await x.seite.evaluate(() => document.querySelector(".hmz-tafel")?.innerText || "")), { ms: 12000 });
async function flugpaar(name1, name2) {
  const mass = { viewport: { width: 900, height: 620 } };
  const a = await geraet(name1, { pfad: T.a, ...mass }); const b = await geraet(name2, { pfad: T.a, ...mass, stand: { ...fertig, geschafft: 2 } });
  if (!await dazu(a, b, false)) return null;
  await Promise.all([waehlen(a, "pegasus", ["Feuer", "Regenbogen"]), waehlen(b, "alihorn", ["Wasser", "Eis"])]);
  await a.tipp('.hmz-stufe[aria-label^="Stufe 2"]'); await bis(async () => (await a.lage()).stufe === 2);
  await a.tipp(".hmz-los"); await b.tipp(".hmz-los");
  return pruefe(await fliegt(a) && await fliegt(b), `${name1} und ${name2} fliegen`) ? [a, b] : null;
}

// --- 3. Ziel, weiter, höher, Ende ---
async function zielpaar() {
  const paar = await flugpaar("Mia", "Ben"); if (!paar) return; const [a, b] = paar;
  await b.flug((f, p) => { p.heil = 99; f.R.meine += 200 - f.R.punkte; }); await a.flug((f, p) => { p.heil = 99; });
  pruefe(await tafel(a, "Stufe 2 zusammen geschafft") && await tafel(b, "Stufe 2 zusammen geschafft"), "Bei 200 Punkten feiern beide");
  await warte(500); await a.foto("ziel"); await b.foto("ziel-ohne-neues");
  pruefe(await a.flug(() => JSON.parse(localStorage.getItem("himmelszauber-v1")).geschafft) === 2, "Die Stufe gilt jetzt auch auf Mias Tablet als geschafft");
  await b.knopf("Hier weiterfliegen");
  pruefe(await zu(a) && await zu(b), "Tippt eines auf «Hier weiterfliegen», fliegen beide weiter");
  const w1 = await a.flug((f) => f.R.weg); await warte(700);
  pruefe(await a.flug((f) => f.R.weg) > w1 + 60 && await a.seite.locator(".hmz-hinauf:not([hidden])").count() === 1, "Der Himmel bewegt sich wieder, und der Knopf zur nächsten Stufe steht da");
  await a.tipp(".hmz-hinauf");
  pruefe(await bis(async () => (await b.lage()).nr === 2 && (await b.lage()).flug.stufe === 3) && await fliegt(a) && await fliegt(b), "Eine Stufe höher geht es zusammen");
  await a.flug((f) => { f.R.meine = 12; }); await b.flug((f) => { f.R.meine = 11; });
  await beide(a, b, (f, p) => { p.herzen = 0; p.blase = { t: 0 }; });
  pruefe(await tafel(a, "23") && await tafel(b, "23"), "Sitzen beide in der Blase, ist der Flug vorbei – mit denselben Punkten");
  await a.foto("ende-quer");
  pruefe((await beide(a, b, () => JSON.parse(localStorage.getItem("himmelszauber-v1")).rekorde2[3])).every((n) => n === 23), "Der Rekord zu zweit steht auf beiden Tablets");
  await a.knopf("Nochmal!");
  pruefe(await bis(async () => (await b.lage()).nr === 3) && await fliegt(a) && await fliegt(b), "«Nochmal!» startet auf beiden Tablets");
  await Promise.all([a.kontext.close(), b.kontext.close()]);
}

// --- 4. Neu laden, fehlen, zurückkommen ---
async function fehltpaar() {
  const paar = await flugpaar("Eva", "Tim"); if (!paar) return; const [a, b] = paar;
  for (const [wer, der, rolle] of [[b, a, "wer dazukam"], [a, b, "wer eröffnet hat"]]) {
    await beide(a, b, (f, p) => { p.heil = 99; f.R.lehre = 0; }); await wer.flug((f) => { f.R.meine = 17; });
    await warte(1500);
    const alt = await der.flug((f) => [f.R.weg, f.R.punkte]);
    await wer.seite.reload();
    pruefe(await fliegt(wer) && await bis(() => der.flug((f) => f.kontakt())), `Neu laden (${rolle}): Der Flug geht weiter`);
    await beide(a, b, (f, p) => { p.heil = 99; });
    await warte(1200);
    const neu = await beide(wer, der, (f) => ({ weg: f.R.weg, punkte: f.R.punkte, meine: f.R.meine, zeit: f.R.zeit }));
    pruefe(neu[0].weg >= alt[0] - 50 && Math.abs(neu[0].weg - neu[1].weg) < 300 && neu[0].meine >= 17 && neu[0].punkte >= alt[1] && Math.abs(neu[0].punkte - neu[1].punkte) <= 2 && neu[0].zeit > 0.1, `Neu laden (${rolle}): Weg und Punkte sind wieder da (${JSON.stringify({ alt, neu })})`);
  }
  const link = b.seite.url();
  await b.seite.goto("about:blank");
  pruefe(await bis(async () => /Wir warten auf Tim/.test(await a.text()), { ms: 5000 }), "Ist das andere Tablet still, wartet der Himmel");
  const steht = await a.flug((f) => f.R.weg);
  pruefe(await tafel(a, "Wo ist das andere Tablet"), "Bleibt es weg, steht da, wie es weitergeht");
  await a.foto("fehlt-quer");
  pruefe(Math.abs(await a.flug((f) => f.R.weg) - steht) < 1, "Solange bleibt der Himmel stehen");
  await b.seite.goto(link);
  pruefe(await fliegt(b) && await zu(a), "Kommt es zurück, geht es von selbst weiter");
  // Der Pfeil oben links: zuerst zurück zur Auswahl, auf beiden Tablets.
  await b.tipp(".vr-kopf-links a");
  pruefe(await bis(async () => (await a.ansicht()) === "wahl") && await bis(async () => (await b.ansicht()) === "wahl"), "Der Pfeil führt beide zurück zur Auswahl");
  await b.seite.goto("about:blank");
  pruefe(await bis(async () => /Tim ist gerade weg/.test(await a.text()), { ms: 12000 }), "In der Auswahl steht, wenn das andere Kind weg ist");
  await waehlen(a, "pegasus", ["Feuer", "Regenbogen"]); await a.tipp(".hmz-los");
  pruefe(await bis(() => a.seite.locator(".hmz-warte-knoepfe .hmz-knopf:visible", { hasText: "Allein fliegen" }).count()), "Wartet man auf jemanden, der weg ist, geht es auch allein");
  await a.knopf("Allein fliegen");
  pruefe(await bis(() => a.seite.url().includes(`/himmelszauber?turnier=${TURNIER_ID}`)) && await bis(async () => (await a.ansicht()) === "start"), `«Allein fliegen» führt zu Himmelmagie, und das Turnier geht mit (${a.seite.url()}, ${await a.ansicht()})`);
  await Promise.all([a.kontext.close(), b.kontext.close()]);
}

// --- 5. Mit dem Code, ein Handy quer, eines hochkant, und ein drittes Gerät schaut zu ---
async function codepaar() {
  const handy = { width: 740, height: 360 };
  const a = await geraet("Ida", { viewport: handy, stand: { ...fertig, himmel: 7 } }); const b = await geraet("Jo", { viewport: { width: 360, height: 700 }, pfad: "/schach" });
  if (!await dazu(a, b, false)) return;
  pruefe(new URL(b.seite.url()).pathname === "/himmelzweit", "Ein Code von Himmelmagie, auf der Seite eines anderen Spiels eingegeben, führt hierher");
  const c = await geraet("Kim", { pfad: new URL(a.seite.url()).pathname + new URL(a.seite.url()).search, warteAuf: ".hmz" });
  pruefe(/Hier fliegen schon zwei/.test(await c.text()), "Ein drittes Gerät liest, dass hier schon zwei fliegen");
  await c.kontext.close();
  await a.foto("wahl-handy"); await b.foto("wahl-handy-hoch");
  await Promise.all([waehlen(a, "alihorn", ["Sturm", "Eis"]), waehlen(b, "pegasus", ["Feuer", "Wasser"])]);
  await b.foto("magie-handy");
  await b.tipp(".hmz-los"); await bis(async () => (await b.ansicht()) === "warten"); await warte(500); await b.foto("warten-handy");
  await a.tipp(".hmz-los");
  pruefe(await fliegt(a) && await fliegt(b), "Auch mit dem Code fliegen beide");
  pruefe((await a.lage()).flug.himmel === 7, "Wer den Himmel aussuchen darf, bringt seinen mit");
  pruefe(await bis(async () => /Zieh mit dem Finger/.test(await b.text())), "Wer zum ersten Mal fliegt, bekommt es erklärt");
  await warte(1500); await a.foto("flug-handy"); await b.foto("flug-handy-hoch");
  await b.tipp('.hmz-magieknopf[aria-label="Magie Feuer"]'); await warte(400); await b.foto("zauberbilder-handy-hoch");
  // Nichts liegt übereinander: Zurück, eigene Herzen, Punkte, die Herzen drüben, Vollbild, Vorlesen.
  for (const g of [a, b]) {
    const zuviel = await g.seite.evaluate(() => {
      const k = [".vr-kopf-links a", ".hmz-herzen.ist-meins", ".hmz-punkte", ".hmz-herzen.ist-dort", ".vr-kopf-rechts button", ".hmz-stumm, .vl-knopf"].map((s) => [s, document.querySelector(s)?.getBoundingClientRect()]).filter(([, r]) => r?.width);
      const paare = [];
      k.forEach(([s, r], i) => k.slice(i + 1).forEach(([t, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) paare.push(`${s} auf ${t}`); }));
      return k.length < 5 ? [`nur ${k.length} Teile`] : [...paare, ...k.filter(([, r]) => r.right > window.innerWidth || r.left < 0).map(([s]) => `${s} ragt hinaus`)];
    });
    pruefe(!zuviel.length, `Handy (${g.name}): In der Kopfzeile liegt nichts übereinander (${zuviel.join(", ")})`);
  }
  await Promise.all([a.kontext.close(), b.kontext.close()]);
}

// --- 6. Allein ---
async function allein() {
  const g = await geraet("Uma", { pfad: `/himmelszauber?turnier=${TURNIER_ID}`, warteAuf: ".hmz-startwahl" });
  pruefe(/Allein[\s\S]*an diesem Tablet[\s\S]*Zu zweit[\s\S]*an zwei Tablets/.test(await g.text()), "Allein: Der Start sagt, dass man zu zweit zwei Tablets braucht");
  await warte(500); await g.foto("start-allein");
  await g.tipp(".hmz-tier.ist-zweit");
  pruefe(await bis(() => g.seite.url().endsWith(T.a)) && await bis(() => g.seite.locator(".vr-eroeffnen").count()), "Allein: Zwei Einhörner führen auf die Seite zu zweit, das Turnier geht mit");
  await g.seite.goto(`${BASIS}/himmelszauber`); await g.seite.locator(".hmz-startwahl").waitFor();
  await g.tipp(".hmz-zurueck"); await g.tipp(".hmz-abflug .ist-zweit");
  pruefe(await bis(() => g.seite.url().endsWith("/himmelzweit")), "Allein: Auch «Zu zweit!» im Stall führt dorthin");
  await g.kontext.close();
}

const los = Date.now();
const ALLE = { flug: hauptpaar, ziel: zielpaar, fehlt: fehltpaar, code: codepaar, allein };
const TEILE = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ALLE);
// Zwei Teile nebeneinander: Vier Flüge auf einmal rechnen sonst zu langsam.
const offen = [...TEILE];
await Promise.all([0, 1].map(async () => {
  while (offen.length) {
    const teil = offen.shift();
    try { await ALLE[teil](); } catch (e) { befunde.push(`Teil «${teil}» abgebrochen: ${e?.stack || e}`); }
  }
}));
await browser.close(); halt();
pruefe(!fehlerAufSeite.length, `Keine Fehler in der Konsole: ${[...new Set(fehlerAufSeite)].slice(0, 6).join(" · ")}`);
console.log(`${geprueft} Prüfungen in ${Math.round((Date.now() - los) / 1000)} s, ${befunde.length} Befunde`);
befunde.forEach((b) => console.log(`✗ ${b}`));
process.exit(befunde.length ? 1 : 0);
