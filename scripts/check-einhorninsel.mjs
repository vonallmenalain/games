/*
 * Die Einhorninsel im Browser – zu zweit, mit echten Klicks.
 * ---------------------------------------------------------------------------
 * Das Abenteuer hat eine eigene Bühne statt eines Bretts, darum prüft es
 * nicht check-zwei.mjs, sondern diese Datei. Gegen den Emulator der Realtime
 * Database mit den echten Regeln (database.rules.json), mehrere Paare
 * nebeneinander:
 *
 *   1. Papa eröffnet, Lena kommt mit dem Code: Prolog, Namen, Magien, über
 *      die Insel laufen (die andere sieht es), rufen und annehmen, die erste
 *      Karte ganz. Neuladen, weggehen, zurückkommen.
 *   2. Klinik, Tal und Schloss zu zweit: Jedes Gerät zeigt nur seine Hälfte.
 *   3. Flug und Reitplatz: beide gleichzeitig, jede Person mit ihrem Finger.
 *   4. Alles auf einem Gerät, auf dem kleinsten Handy.
 *   5. Die Kachel auf der Startseite und im Turnier.
 *   6. und 7. Freie Welten auf zwei Geräten: Tore, Lawine, getrennte Wege,
 *      ein grosses Tier – beide Geräte müssen dieselbe Welt haben.
 *   8. Die andere fehlt: In jedem Ort und an jeder Stelle, an der sonst beide
 *      fertig sein müssen, führt ein Tipp weiter – und kommt sie zurück,
 *      geht es zusammen weiter.
 *   9. Die Tafel dazu verdeckt nirgends etwas, auf keinem Bildschirm: kein
 *      Knopf, keine Anzeige und keine Sprechblase liegt darunter.
 *  10. Der Regenbogen: grau, solange eine Etappe keine zwei Sterne hat
 *      (in der letzten des Murrturms reicht einer);
 *      dann halten beide den Finger und laufen auf die Geheime Insel – und
 *      wieder heim.
 *  11. Klanggrotte, Zauberbäckerei und Spiegelpalast zu zweit.
 *  12. Lorenfahrt, Schatzsee und Drachenflug: beide Geräte fahren dasselbe.
 *  13. bis 15. Die freien Welten der Geheimen Insel auf zwei Geräten.
 *  16. Die andere fehlt – auch auf der Geheimen Insel führt überall ein Tipp
 *      weiter, und die Tafel verdeckt nichts.
 *
 * Wer was sieht und welcher Zug richtig ist, weiss einhorninsel-loesung.mjs;
 * durch die freie Welt führt auf jedem Gerät ein Automat das eigene Einhorn
 * (einhorninsel-automat.mjs).
 *
 * Aufruf:  node scripts/check-einhorninsel.mjs [1 2 … 16]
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
import { partieZug, flugWunsch, flugZauber, seeKurs } from "./einhorninsel-loesung.mjs";
import { automat } from "./einhorninsel-automat.mjs";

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
const TEILE = process.argv.slice(2).length ? process.argv.slice(2) : Array.from({ length: 16 }, (_, i) => String(i + 1));

const befunde = [];
let geprueft = 0;
const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) { befunde.push(was); if (process.env.LAUT) console.log(`✗ ${was}`); } return Boolean(bedingung); };

let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { console.error("Playwright fehlt – einmalig `npm i`."); process.exit(2); }

const kasten = vm.createContext({ window: {} });
for (const datei of ["einhorninsel-texte.js", "einhorninsel-geheim.js", "einhorninsel-logik.js"]) vm.runInContext(readFileSync(path.join(WURZEL, datei), "utf8"), kasten);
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

// Ein Spielstand, wie ihn das Gerät speichert. sterne: Orte bis zu dieser
// Nummer sind ganz geschafft.
const fortBis = (n) => L.leerFort().map((l, i) => l.map(() => (i && i <= n ? 3 : 0)));
// Ab dem Regenbogen (13) beginnt man auf der Geheimen Insel.
const landVon = (n) => (n >= L.BRUECKE ? 2 : 1);
const standBis = (n, { maehne = 3, magien = [0, 2, 4], name = maehne } = {}) => ({
  ich: { name, maehne, magien, taler: 60, besitz: ["sattel1"], aus: Array(10).fill(0), deko: [], geholt: [], schmutz: 1 },
  partner: { name: 7, maehne: 5, magien: [0, 1, 2, 3, 4, 5].filter((m) => !magien.includes(m)), taler: 0, besitz: [], aus: Array(10).fill(0), deko: [], geholt: [], schmutz: 0 },
  fort: fortBis(n), mond: L.leerMond(), glanz: 0, gutschrift: [], erklaert: { insel0: 1 }, ort: "stall", land: landVon(n),
});
async function geraet(name, { viewport = { width: 1180, height: 820 }, stand = null } = {}) {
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
      if (stand && !localStorage.getItem("einhorninsel.stand2")) localStorage.setItem("einhorninsel.stand2", JSON.stringify(stand));
    } catch { /* egal */ }
  }, { name, emulator: EMULATOR, stand });
  const seite = await kontext.newPage();
  seite.on("pageerror", (fehler) => fehlerAufSeite.push(`${name}: ${fehler.message || fehler}`));
  // Fehlte das Netz, nimmt Firebase kurz den langsamen Weg (.lp), und dessen
  // Hilfsrahmen meldet in Chromium ein veraltetes «unload» – nicht unseres.
  seite.on("console", (n) => { if (n.type() === "error" && !/emulator/i.test(n.text()) && !/\/\.lp\?dframe=t/.test(n.location().url)) fehlerAufSeite.push(`${name}: ${n.text()} (${n.location().url})`); });
  return { name, kontext, seite, sitz: null };
}
const bild = async (g, name) => { if (BILDER) await g.seite.screenshot({ path: path.join(BILDER, `${name}.png`) }); };
const lage = (g) => g.seite.evaluate(() => { const t = window.LernappZwei.test; return { s: t.lage()?.s || null, z: t.zuege().length, sitz: t.sitz() }; });
const gemerkt = (g) => g.seite.evaluate(() => JSON.parse(localStorage.getItem("einhorninsel.stand2") || "{}"));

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
  throw new Error(`${g.name}: ${wahl} lässt sich nicht antippen (${JSON.stringify(m)}) – ${await g.seite.evaluate(() => JSON.stringify({ ...document.querySelector(".ei")?.dataset }))}`);
}

// Welcher Zug ist welcher Knopf? Ein Zug kann zwei Tipps brauchen.
function knoepfe(s, zug) {
  const c = zug.slice(1);
  const n = c.slice(1);
  if (c[0] === "W") return [".ei-weiter"];
  if (s.phase === "wahl") return [{ N: `.ei-wahl.ist-1 .ei-name-knopf:nth-child(${n})`, F: `[data-farbe="${n}"]`, X: ".ei-tafel .ei-los" }[c[0]]];
  if (s.phase === "magie") return [c[0] === "X" ? ".ei-magielos" : `.ei-magiestein.ist-m${n}`];
  const { id } = L.WELTEN[s.w];
  if (id === "flug") return [".ei-flug-los"];
  if (id === "klinik" ? s.k.bereit : s.k.art === "schluss") return [`.ei-zauberwahl [data-m="${n}"]`];
  if (id === "klinik") return [c === "R" ? ".ei-kessel" : `.ei-zutat[data-zutat="${n}"]`];
  if (id === "tal") return [/^[PF]/.test(c) ? `.ei-platz[data-ort="${n}"]` : c[0] === "T" ? `.ei-taste[data-x="${n}"]` : `.ei-steuer[data-code="${c}"]`];
  if (id === "grotte") return [`.ei-kristall[data-t="${n}"]`];
  if (id === "palast") return [`.ei-spiegelsaal[data-runde="${s.k.runde}"] .ei-lichtspiegel[data-i="${n}"]`];
  if (id === "baecker") return [c[0] === "R" ? `.ei-ofenknopf.ist-f${L.figurVon(s, zug[0])}` : `.ei-backbrett.ist-f${L.figurVon(s, zug[0])} .ei-backware[data-x="${n}"]`];
  const { art } = s.k;
  if (art === "laternen") return [`.ei-hebel[data-x="${n}"]`];
  if (art === "post") return [c === "N" ? ".ei-spiegel" : `.ei-zutat[data-x="${n}"]`];
  if (art === "zahlen") return [c === "O" ? ".ei-tuer.ist-knopf" : `[data-rad="${c[1]}"] .ei-rad-pfeil.ist-oben`];
  if (art === "fenster") { const [t, o] = n.split("_"); return [`.ei-scherbe[data-teil="${t}"]`, `.ei-fensterplatz[data-ort="${o}"]`]; }
  return [`.ei-farbtropfen[data-x="${n}"]`];
}

// Spielen, bis fertig(s) stimmt. geraete: { a, b } – auf einem Gerät beide
// dasselbe. Jeder Zug wird auf dem Gerät getippt, dem er gehört; danach
// müssen beide Geräte ihn kennen.
async function spiele(was, geraete, fertig, { ms = 90000, beiEtappe = null, magien } = {}) {
  const allein = geraete.a === geraete.b;
  const bisWann = Date.now() + ms;
  let klicks = 0;
  let letzteEtappe = "";
  while (Date.now() < bisWann) {
    const { s, z } = await lage(geraete.a);
    if (fertig(s)) return klicks;
    const etappe = `${s.phase}/${s.w}/${s.e}`;
    if (etappe !== letzteEtappe) { letzteEtappe = etappe; if (s.phase === "kapitel") { await bis(async () => (await lage(geraete.b)).z === z); await beiEtappe?.(s); } }
    if (s.phase === "insel" || (s.phase === "kapitel" && L.WELTEN[s.w].art !== "aufgabe" && !s.ergebnis)) throw new Error(`${was}: unerwartet ${etappe}`);
    const zug = partieZug(L, s, { magien });
    if (!zug) throw new Error(`${was}: kein Zug bei ${etappe}`);
    const g = geraete[zug[0]];
    if (allein && s.phase === "kapitel" && !["flug", "grotte", "baecker", "palast"].includes(L.WELTEN[s.w].id) && !s.ergebnis) {
      const da = await g.seite.locator(".ei-rolle.ist-da").getAttribute("data-sitz");
      if (da !== zug[0]) { await klick(g, `.ei-rolle[data-sitz="${zug[0]}"]`); klicks += 1; }
    }
    if (!allein) await bis(async () => (await lage(g)).z === z, { ms: 5000, schritt: 30 });
    // Aus dem Ofen: Der Zeiger muss im goldenen Feld sein.
    const ofen = L.WELTEN[s.w]?.id === "baecker" && zug[1] === "R" && !s.ergebnis;
    if (ofen) { await bis(async () => !(await sichtbar(g, ".ei-ofen.ist-gold")), { ms: 4000, schritt: 15 }); await bis(() => sichtbar(g, ".ei-ofen.ist-gold"), { ms: 4000, schritt: 15 }); }
    for (const w of knoepfe(s, zug)) { await klick(g, w); klicks += 1; }
    if (!await bis(async () => (await lage(geraete.a)).z > z, { ms: 5000, schritt: 40 })) throw new Error(`${was}: ${g.name} tippt ${zug}, und nichts geschieht (${etappe})`);
  }
  throw new Error(`${was}: nicht fertig in ${ms / 1000} s (${letzteEtappe})`);
}

async function paar(namen, { bis: orte = null, viewports = [undefined, undefined], magien = [0, 2, 4] } = {}) {
  const [papa, lena] = await Promise.all([
    geraet(namen[0], { stand: orte === null ? null : standBis(orte, { maehne: 3, magien }), viewport: viewports[0] }),
    geraet(namen[1], { stand: orte === null ? null : standBis(orte, { maehne: 1, magien }), viewport: viewports[1] }),
  ]);
  await papa.seite.goto(`${BASIS}/einhorninsel`);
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
const sichtbar = (g, wahl) => g.seite.locator(wahl).count().then((n) => n > 0);
const zu2 = (p) => Promise.all([p.a, p.b].map((g) => g.kontext.close()));

// --- Die freie Welt ------------------------------------------------------------------
// Was in der Welt eines Geräts steht.
const welt = (g) => g.seite.evaluate(() => {
  const h = document.querySelector(".ei")?.einhorn;
  const W = h?.szene()?.bu?.W;
  return W && { zeit: W.zeit, fertig: W.fertig, spieler: W.spieler.map((p) => ({ x: p.x, y: p.y, da: p.da, muede: p.muede, herz: p.herz, gewirkt: Math.max(p.gewirkt, p.gewirktGesehen || 0) })), reg: [...W.reg.entries()].map(([k, v]) => `${k}=${typeof v === "object" ? v.w ?? v.wert ?? JSON.stringify(v) : v}`).sort(), tot: W.monster.map((m) => (m.tot ? 1 : 0)).join("") };
});
// Der Automat lenkt ab jetzt das eigene Einhorn (allein: beide).
const lenke = (g) => g.seite.evaluate(`(() => {
  const automat = ${automat.toString()};
  const seeKurs = ${seeKurs.toString()};
  window.clearInterval(window.__bot);
  let fuer = null; let takt = null; let n = 0;
  window.__bot = window.setInterval(() => {
    const h = document.querySelector(".ei")?.einhorn;
    const sz = h?.szene(); const s = h?.s();
    if (!sz || s.phase !== "kapitel" || s.ergebnis) { fuer = null; return; }
    if (sz.bu) {
      if (fuer !== sz.bu) { fuer = sz.bu; takt = automat(sz.bu.E, sz.bu.W, sz.bu.W.karte, s.allein ? null : h.ctx.figur()); }
      if (!sz.bu.W.stumm) takt(n++);
      return;
    }
    const r = sz.innen?.fuerPruefung;
    const wir = s.allein ? [0, 1] : [h.ctx.figur()];
    const R = window.EinhornFahrt.regeln;
    if (r?.halten) r.halten(true);
    if (r?.lore) for (const f of wir) {
      const t = r.P.hindernisse.find((x) => x.x > r.lore.x && (x.fuer === f || x.fuer === 2));
      if (t && t.x - r.lore.x < r.P.tempo * (R.mussSpringen(t) ? 0.42 : 0.3) && window.__letztes !== f + "|" + t.nr) { window.__letztes = f + "|" + t.nr; r.tue(f); }
    }
    if (r?.steure) {
      const z = seeKurs(R, r.W);
      if (r.darfSteuern()) r.steure(z.kurs);
      if (r.darfSegeln() && r.W.segel !== z.segel && n++ % 6 === 0) r.segeln();
      if (r.W.art === "piraten" && n++ % 4 === 0) r.schiesse();
    }
    if (r?.flieger) for (const f of wir) {
      const t = r.P.ringe.find((x) => x.fuer === f && x.d > r.wir.d);
      if (t) r.lenke(f, t.x, t.y);
      const m = r.mauer();
      if (m && m.fuer === f && m.d - r.wir.d < r.P.tempo * 2) r.zaubere(f, m.m);
    }
    if (!r?.pferde) return;
    for (const f of s.allein ? [0, 1] : [h.ctx.figur()]) {
      const p = r.pferde[f]; const k = r.P.spruenge[p.naechster]; const tor = r.kommt();
      if (k && p.luft < 0 && p.x >= k.x + k.h.breit / 2 - (r.P.tempo * window.EinhornRitt.LUFT) / 2 - 0.15) r.springe(f);
      if (tor && tor.fuer === f && tor.x - p.x < 11) r.zaubere(f, tor.magie);
    }
  }, 30 * (document.querySelector(".ei-ritt, .ei-fahrt") ? 1 : 5));
})()`);

// Zum Ort laufen und hineingehen – mit der Karte, wie es Kinder tun.
async function hingehen(g, ort) {
  await klick(g, ".ei-kartenknopf");
  // Hochkant ist die Karte breiter als der Schirm: hinschieben.
  await warte(1700);
  await g.seite.evaluate((o) => document.querySelector(`.ei-kartenort[data-ort="${o}"]`).scrollIntoView({ inline: "center", block: "nearest" }), ort);
  await klick(g, `.ei-kartenort[data-ort="${ort}"]`);
  const da = await bis(() => sichtbar(g, ".ei-ueber .ei-welttafel"), { ms: 30000 });
  pruefe(da, `${g.name}: Ein Tipp auf der Karte, und das Einhorn läuft hin (${ort}${da ? "" : ` – ${JSON.stringify((await welt(g))?.spieler)}`})`);
  if (!da) await bild(g, `fehler-${g.name}`);
}
// Rufen und annehmen; danach stehen beide in der Geschichte oder Etappe.
async function rufen(p, ort, etappe) {
  await hingehen(p.a, ort);
  if (etappe) await klick(p.a, `.ei-etappe[data-etappe="${etappe}"]`);
  await klick(p.a, ".ei-welttafel-los");
  pruefe(await bis(() => sichtbar(p.b, ".ei-ruf.ist-da.ist-fremd")), `${p.a.name} ruft, und ${p.b.name} sieht es`);
  await klick(p.b, ".ei-ruf .ei-los:not(.ist-nein-knopf)");
  pruefe(await bis(async () => { const [a, b] = await Promise.all([lage(p.a), lage(p.b)]); return a.s.w && a.s.w === b.s.w && a.s.phase !== "insel"; }), `${p.b.name} sagt ja, und beide sind unterwegs`);
}
// Zwei Geräte laufen selbst durch eine Karte, und beide sehen dasselbe.
async function karteLaufen(p, was, { ms = 200000, fotos = "" } = {}) {
  await Promise.all([lenke(p.a), lenke(p.b)]);
  const start = Date.now();
  let weit = 0;
  let zahl = 0;
  let foto = 0;
  while (Date.now() - start < ms) {
    const [a, b] = await Promise.all([welt(p.a), welt(p.b)]);
    if ((await lage(p.a)).s.ergebnis) break;
    if (a && b) for (const f of [0, 1]) if (!a.spieler[f].muede && !b.spieler[f].muede) { zahl += 1; if (Math.hypot(a.spieler[f].x - b.spieler[f].x, a.spieler[f].y - b.spieler[f].y) > 2.6) weit += 1; }
    if (fotos && Date.now() - start > 12000 * (foto + 1) && foto < 4) { foto += 1; await Promise.all([bild(p.a, `${fotos}-${foto}-a`), bild(p.b, `${fotos}-${foto}-b`)]); }
    await warte(500);
  }
  const { s } = await lage(p.a);
  const [a, b] = await Promise.all([welt(p.a), welt(p.b)]);
  pruefe(Boolean(s.ergebnis), `${was}: in ${Math.round((Date.now() - start) / 1000)} s geschafft${s.ergebnis ? "" : ` – hängt bei ${JSON.stringify({ a: a?.spieler, b: b?.spieler })}`}`);
  pruefe(zahl > 8 && weit <= zahl * 0.06, `${was}: Beide Geräte sehen die Einhörner am selben Ort (${weit} von ${zahl} Mal weit daneben)`);
  pruefe(await bis(async () => { const [x, y] = await Promise.all([welt(p.a), welt(p.b)]); return JSON.stringify(x.reg) === JSON.stringify(y.reg); }, { ms: 4000 }), `${was}: Gesammeltes, Tore und Truhen sind auf beiden Geräten gleich`);
  pruefe(await bis(async () => (await sichtbar(p.a, ".ei-ergebnis.ist-da")) && (await sichtbar(p.b, ".ei-ergebnis.ist-da"))), `${was}: Beide sehen ihre Sterne`);
  return Math.round((Date.now() - start) / 1000);
}
const durchGeschichte = (p, was) => spiele(was, p, (s) => s.phase === "kapitel" || s.phase === "insel");

// --- 1. Von Anfang an: Prolog, Namen, Magien, Insel, der Zauberwald -------------------
async function teil1() {
  const p = await paar(["Papa", "Lena"]);
  pruefe((await lage(p.a)).s.phase === "geschichte", "Beim ersten Mal beginnt es mit der Geschichte");
  await spiele("Prolog, Namen, Magien", p, (s) => s.phase === "insel");
  const { s } = await lage(p.b);
  pruefe([...s.magien.a, ...s.magien.b].sort().join("") === "012345", "Jedes Einhorn hat drei Magien, zusammen sind es alle sechs");
  pruefe(await bis(async () => (await gemerkt(p.a)).ich?.name === s.figuren.a.name && (await gemerkt(p.b)).ich?.magien.join() === s.magien.b.join()), "Jedes Gerät merkt sich sein eigenes Einhorn und dessen Magien");

  // Frei laufen: den Finger halten – und die andere sieht es.
  pruefe(await bis(async () => (await welt(p.a))?.spieler[1].da && (await welt(p.b))?.spieler[0].da), "Auf der Insel sehen beide einander");
  await warte(1300);
  const vorher = (await welt(p.a)).spieler[0];
  const r = await p.a.seite.locator(".ei-feld canvas").first().boundingBox();
  await p.a.seite.mouse.move(r.x + r.width * 0.8, r.y + r.height * 0.55);
  await p.a.seite.mouse.down();
  await warte(1300);
  await p.a.seite.mouse.up();
  const da = (await welt(p.a)).spieler[0];
  pruefe(Math.hypot(da.x - vorher.x, da.y - vorher.y) > 1.2, `Den Finger halten, und das Einhorn läuft (${Math.hypot(da.x - vorher.x, da.y - vorher.y).toFixed(1)} Felder)`);
  pruefe(await bis(async () => { const [x, y] = await Promise.all([welt(p.a), welt(p.b)]); return Math.hypot(x.spieler[0].x - y.spieler[0].x, x.spieler[0].y - y.spieler[0].y) < 0.6; }, { ms: 5000 }), "Lena sieht Papas Einhorn dort, wo es ist");
  await bild(p.a, "1-insel-a");
  await rufen(p, "wald", 0);
  await durchGeschichte(p, "Zauberwald");
  await bis(async () => (await welt(p.a))?.spieler[1].da && (await welt(p.b))?.spieler[0].da);
  await warte(1200);
  // Zaubern mit einem Tipp: Die andere sieht es.
  const zauber = (await welt(p.b)).spieler[1].gewirkt;
  await klick(p.b, ".ei-magieleiste .ei-magietaste, .ei-magieleiste button");
  pruefe(await bis(async () => (await welt(p.b)).spieler[1].gewirkt > zauber && (await welt(p.a)).spieler[1].gewirkt > zauber, { ms: 5000 }), "Lena zaubert mit einem Tipp, und bei Papa kommt es an");
  await Promise.all([lenke(p.a), lenke(p.b)]);
  pruefe(await bis(async () => (await welt(p.b)).reg.length >= 4, { ms: 60000 }), "Der Wald: Es wird gesammelt und gezaubert");
  await p.a.seite.evaluate(() => window.clearInterval(window.__bot));
  await warte(600);
  // Neuladen mitten in der Welt: Es geht dort weiter.
  const alt = await welt(p.b);
  await p.b.seite.reload();
  pruefe(await bis(async () => { const w = await welt(p.b); return w && Math.hypot(w.spieler[1].x - alt.spieler[1].x, w.spieler[1].y - alt.spieler[1].y) < 3 && alt.reg.every((x) => w.reg.includes(x)); }), "Nach dem Neuladen steht Lena wieder am selben Ort, und nichts ist verloren");
  // Weggehen: Das andere Gerät sagt es – und kann weiterspielen.
  await p.b.seite.goto("about:blank");
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da"), { ms: 20000 }), "Geht Lena weg, steht es bei Papa");
  await p.b.seite.goto(`${BASIS}/einhorninsel?raum=${p.raum}`);
  pruefe(await bis(async () => !(await sichtbar(p.a, ".ei-weg.ist-da")) && (await welt(p.b))?.spieler[0].da), "Kommt sie zurück, geht es weiter");
  await karteLaufen(p, "Zauberwald 1", { fotos: "1-wald" });
  await bild(p.a, "1-ergebnis");
  await klick(p.a, ".ei-ergebnis-insel");
  pruefe(await bis(async () => (await lage(p.b)).s.phase === "insel"), "Danach sind beide wieder auf der Insel");
  for (const g of [p.a, p.b]) pruefe(await bis(async () => { const x = await gemerkt(g); return x.fort[1][0] > 0 && x.ich.taler > 0; }), `Das Gerät von ${g.name} merkt sich Sterne und Hufeisen`);
  await zu2(p);
}

// --- 2. Die Orte, an denen jede Person etwas anderes sieht ------------------------------
async function aufgabe(id, namen, viewports) {
  const n = L.nummer(id);
  const p = await paar(namen, { bis: n - 1, viewports });
  pruefe((await lage(p.a)).s.phase === "insel", `${id}: Wer schon Einhörner hat, beginnt auf der Insel`);
  await rufen(p, id, 0);
  await spiele(id, p, (s) => s.phase === "insel", {
    ms: 170000,
    async beiEtappe(s) {
      await warte(250);
      const rollen = await Promise.all([p.a, p.b].map((g) => g.seite.evaluate(() => [...document.querySelectorAll(".ei-rollen")].some((x) => !x.hidden && x.offsetParent))));
      pruefe(!rollen[0] && !rollen[1], `${id}, Etappe ${s.e + 1}: Auf zwei Geräten gibt es keine Köpfe zum Wechseln`);
      if (id === "klinik") {
        const [arzt, buch] = s.k.arzt === L.figurVon(s, "a") ? [p.a, p.b] : [p.b, p.a];
        pruefe(await sichtbar(arzt, ".ei-kessel") && !await sichtbar(arzt, ".ei-rezept") && await sichtbar(buch, ".ei-rezept") && !await sichtbar(buch, ".ei-kessel"), `Klinik, Etappe ${s.e + 1}: Eine Person hat das kranke Einhorn, die andere das Buch`);
      }
      if (s.k.art === "samen") {
        const [tag, nacht] = s.k.tag === L.figurVon(s, "a") ? [p.a, p.b] : [p.b, p.a];
        pruefe(await sichtbar(nacht, ".ei-platz.ist-stern") && !await sichtbar(tag, ".ei-platz.ist-stern"), `Tal, Etappe ${s.e + 1}: Den Stern sieht nur die Nacht`);
      }
      if (s.k.art === "laternen") pruefe(await sichtbar(p.a, ".ei-hebel") !== await sichtbar(p.b, ".ei-hebel"), `Schloss, Etappe ${s.e + 1}: Nur eine Person hat die Hebel`);
      await Promise.all([bild(p.a, `2-${id}${s.e + 1}-a`), bild(p.b, `2-${id}${s.e + 1}-b`)]);
    },
  });
  for (const g of [p.a, p.b]) pruefe(await bis(async () => (await gemerkt(g)).fort[n].every((x) => x > 0)), `${id} geschafft – das Gerät von ${g.name} merkt es sich`);
  await zu2(p);
}
const teil2 = () => Promise.all([
  aufgabe("klinik", ["Anna", "Beat"], [{ width: 1180, height: 820 }, { width: 390, height: 664 }]),
  aufgabe("tal", ["Cleo", "Dario"], [{ width: 820, height: 1180 }, { width: 844, height: 390 }]),
  aufgabe("schloss", ["Elin", "Finn"], [{ width: 1024, height: 768 }, { width: 1180, height: 820 }]),
]);

// --- 3. Der Flug und der Reitplatz, in echter Zeit ------------------------------------------
async function fliegen() {
  const p = await paar(["Gino", "Hanna"], { bis: 6, viewports: [{ width: 1180, height: 820 }, { width: 844, height: 390 }] });
  await rufen(p, "flug", 0);
  await durchGeschichte(p, "Flug");
  await klick(p.b, ".ei-flug-los");
  pruefe(await bis(async () => (await lage(p.a)).s.k.los && (await lage(p.b)).s.k.los), "Flug: Ein Tipp auf Los, und beide fliegen");
  const ort = (g) => g.seite.evaluate(() => { const r = document.querySelector(".ei-flug-bild").getBoundingClientRect(); return { l: r.left, t: r.top, b: r.width, h: r.height }; });
  const kaesten = { a: await ort(p.a), b: await ort(p.b) };
  // Die Höhe: ganz unten bei 88 %, ganz oben unter der Sprechblase.
  const y = (r, h) => { const oben = Math.min(0.4, ((r.h < 480 ? 54 : 82) + Math.min(r.b * 0.27, r.h * 0.3) * 0.42) / r.h); return r.t + (0.88 - (h / L.HOEHEN) * (0.88 - oben)) * r.h; };
  const zuletzt = { a: null, b: null };
  const gezaubert = new Map();
  let versatz = null;
  const start = Date.now();
  for (const sitz of ["a", "b"]) await p[sitz].seite.mouse.click(kaesten[sitz].l + kaesten[sitz].b * 0.5, y(kaesten[sitz], 5));
  let k = null;
  let fotos = 0;
  while (Date.now() - start < 110000) {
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
      const z = flugZauber(L, k, st);
      if (z && Date.now() - (gezaubert.get(z.join()) || 0) > 1500) { gezaubert.set(z.join(), Date.now()); await klick(p[L.sitzVon(s, z[0])], `.ei-flug .ei-magieleiste [data-m="${z[1]}"]`); }
    }
    if (Date.now() - start > 9000 * (fotos + 1) && fotos < 3) { fotos += 1; await Promise.all([bild(p.a, `3-flug${fotos}-a`), bild(p.b, `3-flug${fotos}-b`)]); }
    await warte(100);
  }
  pruefe(k?.geschafft, `Flug: In ${Math.round((Date.now() - start) / 1000)} s leuchten alle Dörfer`);
  pruefe(k?.aktionen.some((x) => x.m !== undefined), "Flug: Die Wolkenmauern brauchen Zauber");
  pruefe(await bis(async () => (await lage(p.b)).s.k?.geschafft), "Flug: Auch auf dem anderen Gerät ist es geschafft");
  pruefe(await bis(() => sichtbar(p.b, ".ei-ergebnis .ei-weiter")), "Flug: Danach geht es weiter");
  await zu2(p);
}
async function reiten() {
  const p = await paar(["Ida", "Jan"], { bis: 2, viewports: [{ width: 1180, height: 820 }, { width: 390, height: 664 }] });
  await rufen(p, "reitplatz", 0);
  await durchGeschichte(p, "Reitplatz");
  const ritt = (g) => g.seite.evaluate(() => { const r = document.querySelector(".ei").einhorn.szene().innen.fuerPruefung; return { zeit: r.zeit(), p: r.pferde.map((x) => ({ x: x.x, luft: x.luft, fehler: x.fehler, fertig: x.fertig, sauber: x.sauber })) }; });
  pruefe(await bis(async () => (await ritt(p.a)).zeit > 0.4 && (await ritt(p.b)).zeit > 0.4), "Reitplatz: Beide traben los");
  // Ein Tipp irgendwo aufs Bild, und das Pferd springt.
  const r = await p.b.seite.locator(".ei-ritt-bild").boundingBox();
  await p.b.seite.mouse.click(r.x + r.width * 0.6, r.y + r.height * 0.6);
  pruefe(await bis(async () => (await ritt(p.b)).p[1].luft >= 0, { ms: 1500, schritt: 30 }), "Reitplatz: Ein Tipp, und das Einhorn springt");
  await Promise.all([lenke(p.a), lenke(p.b)]);
  await warte(9000);
  await Promise.all([bild(p.a, "3-ritt-a"), bild(p.b, "3-ritt-b")]);
  const [a, b] = await Promise.all([ritt(p.a), ritt(p.b)]);
  pruefe(Math.abs(a.p[1].x - b.p[1].x) < 4 && Math.abs(a.p[0].x - b.p[0].x) < 4, `Reitplatz: Beide sehen beide Pferde etwa am selben Ort (${(a.p[1].x - b.p[1].x).toFixed(1)}, ${(a.p[0].x - b.p[0].x).toFixed(1)})`);
  pruefe(await bis(async () => (await lage(p.a)).s.ergebnis && (await lage(p.b)).s.ergebnis, { ms: 90000 }), "Reitplatz: Beide kommen durch alle Zaubertore ins Ziel");
  pruefe(((await lage(p.a)).s.ergebnis?.sterne || 0) >= 1 && await bis(() => sichtbar(p.b, ".ei-ergebnis-schleife")), "Reitplatz: Es gibt eine Schleife");
  await bild(p.b, "3-schleife-b");
  await zu2(p);
}
const teil3 = () => Promise.all([fliegen(), reiten()]);

// --- 4. Alles auf einem Gerät ------------------------------------------------------------
async function teil4() {
  await Promise.all([["klinik", { width: 320, height: 568 }], ["schloss", { width: 390, height: 664 }], ["wald", { width: 844, height: 390 }]].map(async ([id, viewport]) => {
    const n = L.nummer(id);
    const g = await geraet(`Allein ${id}`, { viewport, stand: n === 1 ? null : standBis(n - 1) });
    const p = { a: g, b: g };
    await g.seite.goto(`${BASIS}/einhorninsel`);
    pruefe(await bis(() => g.seite.locator(".vr-stufe").count().then((x) => x === 1)), "Im Menü steht «Auf einem Gerät»");
    await g.seite.locator(".vr-stufe").click();
    pruefe(await bis(async () => ["insel", "wahl", "geschichte"].includes((await lage(g)).s?.phase)), "Auf einem Gerät geht es gleich los");
    await spiele(`Allein ${id}`, p, (s) => s.phase === "insel");
    await hingehen(g, id);
    await klick(g, ".ei-welttafel-los");
    pruefe(await bis(async () => (await lage(g)).s.w === n), `Allein ${id}: Ohne Rufen geht es gleich hinein`);
    if (id === "wald") {
      await durchGeschichte(p, `Allein ${id}`);
      await lenke(g);
      pruefe(await bis(async () => (await lage(g)).s.ergebnis, { ms: 100000, schritt: 400 }), "Allein: Der Wald lässt sich mit zwei Einhörnern auf einem Gerät schaffen");
      await bild(g, "4-wald");
    } else await spiele(`Allein ${id}`, p, (s) => s.phase === "insel", { ms: 170000 });
    pruefe(await bis(async () => (await gemerkt(g)).fort[n][0] > 0), `Auf einem Gerät: ${id} ist gemerkt`);
    const m = await g.seite.evaluate(() => ({ breite: document.documentElement.scrollWidth, fenster: innerWidth }));
    pruefe(m.breite <= m.fenster, `${viewport.width} px breit: Nichts ragt seitlich hinaus (${m.breite})`);
    await g.kontext.close();
  }));
}

// --- 6. Freie Welten auf zwei Geräten ------------------------------------------------------
async function weltZuZweit(id, etappe, namen, viewports, magien) {
  const n = L.nummer(id);
  const p = await paar(namen, { bis: n === 11 ? 10 : Math.max(1, n - 1), viewports, magien });
  // Damit auch die zweite und dritte Etappe offen ist.
  await rufen(p, id, 0);
  await durchGeschichte(p, id);
  // Bis zur gewünschten Etappe die Etappen melden, statt sie zu laufen.
  for (let e = 0; e < etappe; e += 1) {
    const { s } = await lage(p.a);
    await p.a.seite.evaluate((z) => window.LernappZwei.test.zug(z), `aE${s.e}-2-10`);
    await klick(p.a, ".ei-ergebnis .ei-weiter");
    await bis(async () => (await lage(p.b)).s.e === e + 1);
  }
  await bis(async () => (await welt(p.a))?.spieler[1].da && (await welt(p.b))?.spieler[0].da);
  const zeit = await karteLaufen(p, `${id} ${etappe + 1}`, { fotos: `6-${id}${etappe + 1}` });
  if (process.env.LAUT) console.log(`  ${id} ${etappe + 1}: ${zeit} s`);
  await zu2(p);
}
const KLEIN = { width: 390, height: 664 };
const TABLET = { width: 820, height: 600 };
const teil6 = () => Promise.all([weltZuZweit("labyrinth", 0, ["Kim", "Lou"], [TABLET, KLEIN], [0, 1, 2]), weltZuZweit("frost", 1, ["Mara", "Nico"], [KLEIN, TABLET], [1, 3, 5])]);
const teil7 = () => Promise.all([weltZuZweit("turm", 1, ["Olga", "Paul"], [TABLET, KLEIN], [0, 2, 4]), weltZuZweit("feuer", 2, ["Rita", "Sven"], [KLEIN, KLEIN], [2, 3, 5])]);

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

// --- 8. Die andere fehlt: Niemand sitzt fest --------------------------------------------------
const foto = async (g, name) => { if (BILDER) { await warte(450); await bild(g, name); } };
const zieh = (g, z) => g.seite.evaluate((x) => window.LernappZwei.test.zug(x), z);
const phase = async (g) => (await lage(g)).s?.phase;
const geht8 = (g) => g.seite.goto("about:blank");
const kommt = async (g, raum) => { await g.seite.goto(`${BASIS}/einhorninsel?raum=${raum}`); await bis(async () => (await lage(g)).sitz !== null); };
const online = async (raum, sitz) => (await db(`partie/${raum}/${sitz}/online`)).json();

/*
 * Die Tafel verdeckt nichts: keinen Knopf, keine Sprechblase, keine Anzeige –
 * und wo die Szene ihr Platz macht, bleibt jeder Knopf im Bild und frei.
 * Gemessen auf Tablets und Handys, hoch und quer.
 */
const GROESSEN = [[1180, 820], [1024, 768], [820, 1180], [390, 844], [360, 640], [844, 390], [667, 375]];
const imWeg = (g) => g.seite.evaluate(() => {
  const ei = document.querySelector(".ei");
  const tafel = ei?.querySelector(".ei-weg.ist-da");
  if (!tafel) return ["keine Tafel"];
  const t = tafel.getBoundingClientRect();
  const raus = t.left < 0 || t.top < 0 || t.right > innerWidth + 1 || t.bottom > innerHeight ? ["die Tafel ragt hinaus"] : [];
  const name = (k) => (k.getAttribute("aria-label") || k.className || k.tagName).slice(0, 30);
  const zuSehen = (k) => {
    if (k.closest("[inert]") || getComputedStyle(k).visibility === "hidden") return false;
    for (let e = k; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.05) return false;
    return true;
  };
  for (const k of document.querySelectorAll("button, a, .ei-sagt, .ei-hud-herzen, .ei-hud-ziel, .ei-hud-geld, .ei-ritt-fehler, .ei-schild")) {
    const q = k.getBoundingClientRect();
    if (q.width < 4 || q.height < 4 || tafel.contains(k) || !zuSehen(k)) continue;
    if (Math.min(q.right, t.right) - Math.max(q.left, t.left) > 3 && Math.min(q.bottom, t.bottom) - Math.max(q.top, t.top) > 3) raus.push(`${name(k)} liegt unter der Tafel`);
    if (k.tagName !== "BUTTON" || k.disabled || !ei.contains(k) || getComputedStyle(k).pointerEvents === "none") continue;
    if (q.top < -6 || q.left < -6 || q.bottom > innerHeight + 6 || q.right > innerWidth + 6) { raus.push(`${name(k)} ragt aus dem Bild`); continue; }
    const oben = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)?.closest("button");
    if (oben && oben !== k) raus.push(`${name(k)} liegt unter ${name(oben)}`);
  }
  return raus;
});
async function nichtsVerdeckt(g, wo) {
  const vorher = g.seite.viewportSize();
  const befund = [];
  for (const [width, height] of GROESSEN) {
    await g.seite.setViewportSize({ width, height });
    let da = [];
    await bis(async () => { da = await imWeg(g); return !da.length; }, { ms: 2500, schritt: 150 });
    if (da.length) befund.push(`${width}×${height}: ${[...new Set(da)].slice(0, 4).join(", ")}`);
  }
  await g.seite.setViewportSize(vorher);
  pruefe(!befund.length, `${wo}: Die Tafel verdeckt nichts, und alles bleibt erreichbar (${befund.join(" / ")})`);
}

// Aus jedem Ort führt ein Tipp auf die Insel, auch wenn die andere weg ist.
async function ausJedemOrt() {
  const p = await paar(["Noe", "Lou"], { bis: 12 });
  // Eine alte Verbindung reisst erst ab, wenn das Gerät schon wieder da ist:
  // Die Datenbank sagt «weg», obwohl es da ist. Es widerspricht selbst.
  await db(`partie/${p.raum}/b/online`, { method: "PUT", body: "false" });
  pruefe(await bis(async () => (await online(p.raum, "b")) === true, { ms: 4000 }), "Steht ein Gerät zu Unrecht als «weg», meldet es sich von selbst wieder");
  pruefe(!await sichtbar(p.a, ".ei-weg.ist-da"), "Und das andere Gerät wartet nicht auf jemanden, der da ist");
  // Das Tablet hat zwanzig Sekunden geschlafen: Es verbindet sich frisch.
  await p.b.seite.evaluate(() => {
    let zustand = "hidden";
    let vor = 0;
    let neu = 0;
    const echt = Date.now;
    window.firebase.database().ref(".info/connected").on("value", (x) => { if (x.val() === false) neu += 1; window.__neuVerbunden = neu; });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => zustand });
    Date.now = () => echt() + vor;
    document.dispatchEvent(new Event("visibilitychange"));
    vor = 20000;
    zustand = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    Date.now = echt;
    delete document.visibilityState;
  });
  pruefe(await bis(async () => (await p.b.seite.evaluate(() => window.__neuVerbunden)) > 0 && (await online(p.raum, "b")) === true, { ms: 8000 }), "Nach dem Schlafen verbindet sich das Tablet frisch und ist wieder da");
  // Reisst die Leitung mitten im Melden ab, kommt auf das onDisconnect nie
  // eine Antwort. Trotzdem muss das Gerät sich danach wieder melden können.
  await p.b.seite.evaluate(() => {
    const db = window.firebase.database();
    const Echt = Object.getPrototypeOf(db.ref("partie").onDisconnect());
    const update = Echt.update;
    window.__stumm = 0;
    Echt.update = function stumm() { window.__stumm += 1; return new Promise(() => {}); };
    window.__wiederEcht = () => { Echt.update = update; };
  });
  await db(`partie/${p.raum}/b/online`, { method: "PUT", body: "false" });
  pruefe(await bis(() => p.b.seite.evaluate(() => window.__stumm > 0), { ms: 4000 }), "Das Gerät meldet sich und bekommt keine Antwort mehr");
  await p.b.seite.evaluate(() => {
    window.__wiederEcht();
    const db = window.firebase.database();
    db.goOffline();
    db.goOnline();
    db.ref(".info/connected").on("value", (x) => { window.__leitung = x.val(); });
  });
  pruefe(await bis(() => p.b.seite.evaluate(() => window.__leitung === true)), "Die Leitung steht wieder");
  await warte(400);
  await db(`partie/${p.raum}/b/online`, { method: "PUT", body: "false" });
  pruefe(await bis(async () => (await online(p.raum, "b")) === true, { ms: 5000 }), "Auch nach einem Abriss mitten im Melden steht das Gerät wieder als da");
  for (const id of ["wald", "klinik", "tal", "flug", "schloss", "reitplatz"]) {
    const n = L.nummer(id);
    await zieh(p.a, `aR${n}-0-0`);
    await bis(async () => (await lage(p.b)).s.ruft);
    await zieh(p.b, "bJ");
    pruefe(await bis(async () => (await phase(p.a)) === "kapitel" && (await phase(p.b)) === "kapitel"), `${id}: Beide sind drin`);
    await geht8(p.b);
    pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-heim"), { ms: 20000 }), `${id}: Fehlt die andere, zeigt die Tafel den Weg auf die Insel`);
    await foto(p.a, `8-${id}`);
    // Einmal mit dem Weg zurück oben links – auch der führt auf die Insel.
    if (id === "tal") await klick(p.a, ".vr-kopf-links > *"); else await klick(p.a, id === "flug" ? ".ei-heim" : ".ei-weg .ist-heim");
    if (id === "wald") { await klick(p.a, ".ei-frage .ist-nein-knopf"); await klick(p.a, ".ei-weg .ist-heim"); }
    await klick(p.a, ".ei-frage .ei-los:not(.ist-nein-knopf)");
    pruefe(await bis(async () => (await phase(p.a)) === "insel"), `${id}: Ein Tipp auf das Haus, und man ist auf der Insel, allein`);
    await kommt(p.b, p.raum);
    pruefe(await bis(async () => (await phase(p.b)) === "insel" && !(await sichtbar(p.a, ".ei-weg.ist-da"))), `${id}: Kommt sie zurück, ist sie auch dort, und die Tafel ist weg`);
  }
  // Magien neu verteilen, und die andere geht: zurück, mit den alten Magien.
  const vorher = (await lage(p.a)).s.magien;
  await zieh(p.a, "aP");
  await bis(async () => (await phase(p.b)) === "magie");
  await zieh(p.a, `aG${vorher.a[0]}`);
  await geht8(p.b);
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-heim"), { ms: 20000 }), "Magien verteilen: Auch hier geht es zurück");
  await foto(p.a, "8-magie-zurueck");
  await klick(p.a, ".ei-weg .ist-heim");
  await klick(p.a, ".ei-frage .ei-los:not(.ist-nein-knopf)");
  pruefe(await bis(async () => (await phase(p.a)) === "insel") && JSON.stringify((await lage(p.a)).s.magien) === JSON.stringify(vorher), "Danach hat jede wieder ihre drei Magien von vorher");
  // Der Weg zurück: aus dem Ort auf die Insel, von der Insel ins Menü – und
  // wer zweimal tippt, kommt immer hinaus.
  await klick(p.a, ".vr-kopf-links > *");
  pruefe(await bis(() => sichtbar(p.a, ".vr-menue")), "Von der Insel führt der Weg zurück ins Menü");
  await zu2(p);
}

// Die Liste der Züge ist lang geworden, und die andere ist nicht da: Die
// frische Partie wartet nicht auf ihren Spielstand.
async function frischePartie() {
  const p = await paar(["Uma", "Jon"], { bis: 3, viewports: [{ width: 390, height: 844 }, undefined] });
  const lang = async () => {
    const alt = await (await db(`partie/${p.raum}/stand/zuege`)).json();
    await db(`partie/${p.raum}/stand/zuege`, { method: "PUT", body: JSON.stringify(`${alt}${".aC".repeat(1750)}`) });
    await bis(async () => (await lage(p.a)).z > 1700 && (await lage(p.b)).z > 1700);
  };
  await zieh(p.a, "aR1-0-0");
  await bis(async () => (await lage(p.b)).s.ruft);
  await zieh(p.b, "bJ");
  await bis(async () => (await phase(p.a)) === "kapitel");
  await lang();
  await geht8(p.b);
  await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-heim"), { ms: 20000 });
  await foto(p.a, "8-hochkant");
  const { takt } = (await lage(p.a)).s;
  await zieh(p.a, `aU${takt}`);
  pruefe(await bis(async () => (await phase(p.a)) === "profil", { ms: 6000 }), "Nach einer langen Liste beginnt eine frische Partie");
  await foto(p.a, "8-frisch");
  pruefe(await bis(async () => (await phase(p.a)) === "insel", { ms: 15000 }), "Fehlt die andere dabei, geht es ohne sie auf die Insel weiter – der dunkle Stall bleibt nicht stehen");
  pruefe((await lage(p.a)).s.ersatz.b, "Sie ist solange vertreten");
  await foto(p.a, "8-insel-allein");
  await kommt(p.b, p.raum);
  pruefe(await bis(async () => { const { s } = await lage(p.a); return !s.ersatz.b && s.figuren.b.name === 1 && s.figuren.b.maehne === 1; }), "Kommt sie zurück, ist sie wieder sie selbst");
  pruefe((await gemerkt(p.b)).ich.name === 1, "Und ihr Gerät hat nichts vergessen");
  // Da, aber stumm (eine alte Fassung, ein kaputter Spielstand): Auch darauf
  // wartet niemand ewig.
  await p.b.seite.evaluate(() => { window.EinhornLogik.profilText = () => "Vkaputt"; });
  await zieh(p.a, "aR1-0-0");
  await bis(async () => (await lage(p.b)).s.ruft);
  await zieh(p.b, "bJ");
  await bis(async () => (await phase(p.a)) === "kapitel");
  await lang();
  await zieh(p.b, `bU${(await lage(p.b)).s.takt}`);
  pruefe(await bis(async () => (await phase(p.a)) === "profil", { ms: 6000 }), "Noch eine frische Partie, diesmal sind beide da");
  pruefe(await bis(async () => (await phase(p.a)) === "insel" && (await phase(p.b)) === "insel", { ms: 25000 }), "Bringt ein Gerät keinen Spielstand, geht es trotzdem weiter");
  await zu2(p);
}

// Ganz am Anfang: Name, Mähne und Magien, und die andere ist schon weg.
async function allererstesMal() {
  const p = await paar(["Eli", "Kim"], { viewports: [undefined, { width: 390, height: 844 }] });
  await geht8(p.b);
  await bis(async () => { const { s } = await lage(p.a); if (s.phase === "geschichte") await zieh(p.a, `aW${s.takt}`); return s.phase === "wahl"; }, { ms: 30000, schritt: 250 });
  for (const w of [".ei-wahl.ist-1 .ei-name-knopf:nth-child(4)", '[data-farbe="2"]', ".ei-tafel .ei-los"]) await klick(p.a, w);
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-weiter"), { ms: 20000 }), "Name und Mähne sind gewählt, die andere fehlt: Der Pfeil führt weiter");
  await foto(p.a, "8-wahl");
  await klick(p.a, ".ei-weg .ist-weiter");
  pruefe(await bis(async () => (await phase(p.a)) === "magie"), "Weiter zu den Magien, ohne sie");
  for (const m of [1, 3, 5]) await klick(p.a, `.ei-magiestein.ist-m${m}`);
  await klick(p.a, ".ei-magielos");
  pruefe(await bis(async () => (await phase(p.a)) === "insel") && JSON.stringify((await lage(p.a)).s.magien) === "{\"a\":[1,3,5],\"b\":[0,2,4]}", "Drei Magien gewählt, und es geht auf die Insel – die andere bekommt den Rest");
  await kommt(p.b, p.raum);
  pruefe(await bis(() => sichtbar(p.b, ".ei-wahl.ist-1")), "Kommt sie dazu, wählt sie Name und Mähne nach");
  await foto(p.b, "8-nachgeholt");
  await klick(p.b, ".ei-wahl.ist-1 .ei-name-knopf:nth-child(9)");
  await klick(p.b, '[data-farbe="5"]');
  pruefe(await bis(async () => (await welt(p.b)) && (await welt(p.a))?.spieler[1].da), "Und läuft mit");
  pruefe((await lage(p.a)).s.figuren.b.name === 9 && (await gemerkt(p.b)).ich.name === 9, "Beide Geräte wissen, wie sie heisst");
  await zu2(p);
}

// Rufen, wenn niemand da ist: allein weiter, mit beiden Einhörnern auf einem
// Gerät – und was man dabei schafft, zählt danach auch zu zweit.
async function alleinWeiter() {
  const p = await paar(["Mio", "Ava"], { bis: 0, viewports: [{ width: 844, height: 390 }, undefined] });
  await geht8(p.b);
  await hingehen(p.a, "wald");
  await klick(p.a, ".ei-welttafel-los");
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-allein"), { ms: 20000 }), "Gerufen, und niemand ist da: Die Tafel bietet an, allein weiterzuspielen");
  await foto(p.a, "8-rufen");
  await klick(p.a, ".ei-weg .ist-allein");
  await bis(() => sichtbar(p.a, ".ei-frage"));
  await foto(p.a, "8-allein-frage");
  await klick(p.a, ".ei-frage .ei-los:not(.ist-nein-knopf)");
  pruefe(await bis(async () => new URL(p.a.seite.url()).searchParams.get("gegen") === "zusammen" && (await phase(p.a)) === "insel"), "Allein geht es gleich auf der Insel weiter");
  await foto(p.a, "8-allein");
  await zieh(p.a, "aR1-0-0");
  await bis(async () => { const { s } = await lage(p.a); if (s.phase === "geschichte") await zieh(p.a, `aW${s.takt}`); return s.phase === "kapitel"; });
  await zieh(p.a, "aE0-3-9");
  pruefe(await bis(async () => (await gemerkt(p.a)).fort[1][0] === 3), "Allein geschafft, und das Gerät merkt es sich");
  await klick(p.a, ".vr-kopf-links > *");
  await p.a.seite.locator(".vr-weiter-knopf").first().click();
  await kommt(p.b, p.raum);
  pruefe(await bis(async () => (await lage(p.a)).s?.fort[1][0] === 3 && (await lage(p.b)).s?.fort[1][0] === 3), "Zurück im gemeinsamen Spiel zählen die Sterne für beide");
  // Das eigene Netz fehlt: Auch das steht da, statt dass nichts geschieht.
  await p.a.kontext.setOffline(true);
  await p.a.seite.evaluate(() => window.firebase.database().goOffline());
  pruefe(await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-allein"), { ms: 12000 }), "Ohne Verbindung sagt es die Tafel und bietet an, allein weiterzuspielen");
  await foto(p.a, "8-ohne-netz");
  await p.a.kontext.setOffline(false);
  await p.a.seite.evaluate(() => window.firebase.database().goOnline());
  pruefe(await bis(async () => !(await sichtbar(p.a, ".ei-weg.ist-da")) && (await online(p.raum, "a")) === true), "Ist das Netz wieder da, geht es zusammen weiter");
  await zu2(p);
}
// An jeder Stelle, wo die Tafel stehen kann, auf jedem Bildschirm: am Anfang
// (Geschichte, Name, Mähne, Magien), auf der Insel und in jeder Aufgabe.
async function platzAmAnfang() {
  const p = await paar(["Pia", "Tim"]);
  await geht8(p.b);
  await bis(() => sichtbar(p.a, ".ei-weg.ist-da"), { ms: 20000 });
  await nichtsVerdeckt(p.a, "Geschichte");
  await bis(async () => { const { s } = await lage(p.a); if (s.phase === "geschichte") await zieh(p.a, `aW${s.takt}`); return s.phase === "wahl"; }, { ms: 30000, schritt: 250 });
  await nichtsVerdeckt(p.a, "Name");
  await klick(p.a, ".ei-wahl.ist-1 .ei-name-knopf:nth-child(4)");
  await klick(p.a, '[data-farbe="2"]');
  await nichtsVerdeckt(p.a, "Mähne");
  await klick(p.a, ".ei-tafel .ei-los");
  await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-weiter"));
  await nichtsVerdeckt(p.a, "Bereit");
  await klick(p.a, ".ei-weg .ist-weiter");
  await bis(async () => (await phase(p.a)) === "magie");
  for (const m of [1, 3, 5]) await klick(p.a, `.ei-magiestein.ist-m${m}`);
  await nichtsVerdeckt(p.a, "Magien wählen");
  await foto(p.a, "8-magien");
  await klick(p.a, ".ei-magielos");
  pruefe(await bis(async () => (await phase(p.a)) === "insel"), "Der Haken unter den Magien ist frei: weiter auf die Insel");
  await nichtsVerdeckt(p.a, "Insel");
  await zu2(p);
}
async function platzInDenOrten(namen, stellen, orte = 12) {
  const p = await paar(namen, { bis: orte });
  for (const [id, e] of stellen) {
    await zieh(p.a, `aR${L.nummer(id)}-${e}-0`);
    await bis(async () => (await lage(p.b)).s?.ruft);
    await zieh(p.b, "bJ");
    await bis(async () => (await phase(p.a)) === "kapitel");
    await geht8(p.b);
    await bis(() => sichtbar(p.a, ".ei-weg.ist-da .ist-heim"), { ms: 20000 });
    await nichtsVerdeckt(p.a, `${id} ${e + 1}`);
    await foto(p.a, `${orte > 12 ? 16 : 9}-${id}${e + 1}`);
    await zieh(p.a, `aU${(await lage(p.a)).s.takt}`);
    await kommt(p.b, p.raum);
    await bis(async () => (await phase(p.a)) === "insel" && (await phase(p.b)) === "insel");
  }
  await zu2(p);
}
async function teil8() {
  await Promise.all([ausJedemOrt(), frischePartie()]);
  await Promise.all([allererstesMal(), alleinWeiter()]);
}
async function teil9() {
  const orte = [["wald", 0], ["klinik", 0], ["klinik", 1], ["klinik", 2], ["reitplatz", 0], ["flug", 0]];
  const raetsel = [["tal", 0], ["tal", 1], ["tal", 2], ["schloss", 0], ["schloss", 1], ["schloss", 2], ["schloss", 3]];
  await Promise.all([platzAmAnfang(), platzInDenOrten(["Lia", "Leo"], orte), platzInDenOrten(["Nia", "Jan"], raetsel)]);
}

// --- 10. Der Regenbogen -----------------------------------------------------------------------
async function regenbogen() {
  // Überall zwei Sterne, nur in einer Etappe erst einer: Das Tor ist grau und
  // zeigt, wo er fehlt.
  const fast = standBis(12);
  for (const n of L.orte(1)) fast.fort[n].fill(2);
  fast.fort[L.TURM][2] = 1;    // hier reicht einer
  fast.fort[L.REITPLATZ][1] = 1;
  const p = { a: await geraet("Ria", { stand: fast }), b: await geraet("Tom", { stand: { ...structuredClone(fast), ich: { ...fast.ich, name: 1, maehne: 1 } }, viewport: { width: 390, height: 664 } }) };
  await p.a.seite.goto(`${BASIS}/einhorninsel`);
  await p.a.seite.locator(".vr-eroeffnen").click();
  await p.a.seite.locator(".vr-grosscode .vr-ziffer").first().waitFor();
  p.raum = new URL(p.a.seite.url()).searchParams.get("raum");
  await p.b.seite.goto(`${BASIS}/einhorninsel?raum=${p.raum}`);
  await bis(async () => (await phase(p.a)) === "insel" && (await phase(p.b)) === "insel");
  pruefe(!L.geht((await lage(p.a)).s, `aR${L.BRUECKE}-0-0`), "Hat eine Etappe nur einen Stern, führt der Regenbogen nirgends hin");
  await warte(700);
  await p.a.seite.evaluate(() => document.querySelector(".ei").einhorn.szene().bu.gehe("bruecke"));
  pruefe(await bis(() => sichtbar(p.a, ".ei-brueckentafel"), { ms: 40000 }), "Das graue Tor steht auf der Insel und öffnet eine Tafel");
  pruefe((await p.a.seite.locator(".ei-brueckenort:not(.ist-voll)").count()) === 1 && /^88 \/ 89$/.test(await p.a.seite.locator(".ei-brueckenbalken").textContent()) && (await p.a.seite.locator(".ei-brueckenort.ist-voll .ei-haken").count()) === 11, "Die Tafel zeigt, wo der letzte Stern fehlt (88 von 89), und hakt die anderen Orte ab, auch den Murrturm mit nur einem Stern in der letzten Etappe");
  await foto(p.a, "10-grau");
  await klick(p.a, ".ei-brueckenort:not(.ist-voll)");
  pruefe(await bis(() => sichtbar(p.a, ".ei-ueber.ist-reitplatz .ei-welttafel"), { ms: 40000 }), "Ein Tipp darauf, und das Einhorn läuft hin");
  await klick(p.a, '.ei-etappe[data-etappe="1"]');
  await klick(p.a, ".ei-welttafel-los");
  await bis(() => sichtbar(p.b, ".ei-ruf.ist-da.ist-fremd"));
  await klick(p.b, ".ei-ruf .ei-los:not(.ist-nein-knopf)");
  await bis(async () => (await phase(p.b)) === "kapitel");
  for (const [g, z] of [[p.a, "aS1-3-9"], [p.b, "bS1-2-9"]]) await zieh(g, z);
  pruefe(await bis(() => sichtbar(p.b, ".ei-ergebnis-tafel.hat-regenbogen")), "Überall genug Sterne: Der Regenbogen leuchtet auf");
  await foto(p.a, "10-letzter-stern");
  await klick(p.a, ".ei-ergebnis-insel");
  await bis(async () => (await phase(p.a)) === "insel");
  await foto(p.a, "10-insel-leuchtet");
  pruefe(L.alleSterne((await lage(p.a)).s.fort, 1) === 89, "Es sind 89 Sterne, nicht alle 135 – im Murrturm reicht zuletzt einer");
  // Hinüber: rufen, ja sagen, beide halten den Finger.
  await p.a.seite.evaluate(() => document.querySelector(".ei").einhorn.szene().bu.gehe("bruecke"));
  await bis(() => sichtbar(p.a, ".ei-brueckentafel .ei-welttafel-los"), { ms: 40000 });
  await foto(p.a, "10-tafel");
  await klick(p.a, ".ei-brueckentafel .ei-welttafel-los");
  pruefe(await bis(() => sichtbar(p.b, ".ei-ruf.ist-da.ist-fremd.ist-regenbogen")), "Der Ruf über den Regenbogen kommt an");
  await foto(p.b, "10-ruf");
  await klick(p.b, ".ei-ruf .ei-los:not(.ist-nein-knopf)");
  await bis(() => sichtbar(p.a, ".ei-fahrt.ist-bruecke, .ei-fahrt"));
  await warte(900);
  await foto(p.b, "10-halten");
  // Mit dem Finger, nicht über die Prüfung.
  for (const g of [p.a, p.b]) { const r = await g.seite.locator(".ei-fahrtknopf").first().boundingBox(); await g.seite.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await g.seite.mouse.down(); }
  await warte(2600);
  await foto(p.a, "10-bogen");
  const drueben = await bis(async () => (await lage(p.a)).s.land === 2 && (await lage(p.b)).s.land === 2, { ms: 30000 });
  for (const g of [p.a, p.b]) await g.seite.mouse.up();
  pruefe(drueben, "Beide halten, der Bogen wächst, und sie laufen hinüber");
  await foto(p.a, "10-geschichte");
  await spiele("Ankunft", p, (s) => s.phase === "insel");
  pruefe(await bis(async () => (await welt(p.a))?.spieler[1].da && (await welt(p.b))?.spieler[0].da), "Auf der Geheimen Insel laufen beide");
  await warte(1500);
  await Promise.all([bild(p.a, "10-geheim-a"), bild(p.b, "10-geheim-b")]);
  await klick(p.a, ".ei-kartenknopf");
  await warte(1800);
  await foto(p.a, "10-karte");
  await klick(p.a, ".ei-ueber .ei-zu");
  // Neu geladen: gleich wieder drüben, auch in einer frischen Partie.
  await p.b.seite.reload();
  pruefe(await bis(async () => (await lage(p.b)).s?.land === 2 && (await phase(p.b)) === "insel"), "Neu geladen, und man ist wieder auf der Geheimen Insel");
  pruefe((await gemerkt(p.a)).land === 2 && (await gemerkt(p.a)).fort[L.BRUECKE][0] > 0, "Das Gerät merkt sich, wo man war");
  // Und wieder heim – jetzt laufen sie von selbst.
  await bis(async () => (await online(p.raum, "b")) === true);
  await zieh(p.a, `aR${L.BRUECKE}-0-0`);
  await bis(async () => (await lage(p.b)).s.ruft);
  await zieh(p.b, "bJ");
  pruefe(await bis(async () => (await lage(p.a)).s.land === 1 && (await phase(p.b)) === "insel", { ms: 20000 }), "Zurück auf die erste Insel geht es ohne Halten");
  await zu2(p);
}
// Ist die andere nicht da, trägt der Regenbogen auch eine allein.
async function regenbogenAllein() {
  const p = await paar(["Ute", "Ole"], { bis: 12, viewports: [{ width: 844, height: 390 }, undefined] });
  await zieh(p.a, `aR${L.BRUECKE}-0-0`);
  await bis(async () => (await lage(p.b)).s.ruft);
  await zieh(p.b, "bJ");
  await bis(async () => (await phase(p.a)) === "kapitel");
  await geht8(p.b);
  await bis(() => sichtbar(p.a, ".ei-weg.ist-da"), { ms: 20000 });
  await foto(p.a, "10-allein");
  const r = await p.a.seite.locator(".ei-fahrtknopf").first().boundingBox();
  await p.a.seite.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.a.seite.mouse.down();
  pruefe(await bis(async () => (await lage(p.a)).s.land === 2, { ms: 30000 }), "Fehlt die andere, geht es auch allein über den Regenbogen");
  await p.a.seite.mouse.up();
  await kommt(p.b, p.raum);
  pruefe(await bis(async () => (await lage(p.b)).s?.land === 2), "Kommt sie zurück, ist sie auch drüben");
  await zu2(p);
}
const teil10 = () => Promise.all([regenbogen(), regenbogenAllein()]);

// --- 11. Die Knobel-Orte der Geheimen Insel ------------------------------------------------------
const teil11 = () => Promise.all([
  aufgabe("grotte", ["Ada", "Ben"], [{ width: 1180, height: 820 }, { width: 390, height: 664 }]),
  aufgabe("baecker", ["Cem", "Dea"], [{ width: 820, height: 1180 }, { width: 844, height: 390 }]),
  aufgabe("palast", ["Eva", "Fee"], [{ width: 1024, height: 768 }, { width: 390, height: 844 }]),
]);

// --- 12. Zusammen unterwegs --------------------------------------------------------------------------
async function fahren(id, etappen, namen, viewports) {
  const n = L.nummer(id);
  const p = await paar(namen, { bis: n, viewports });   // alle Etappen offen
  for (const e of etappen) {
    if ((await phase(p.a)) === "insel") {
      await zieh(p.a, `aR${n}-${e}-0`);
      await bis(async () => (await lage(p.b)).s.ruft);
      await zieh(p.b, "bJ");
    }
    await durchGeschichte(p, id);
    const wo = (g) => g.seite.evaluate(() => { const r = document.querySelector(".ei").einhorn.szene()?.innen?.fuerPruefung; return r?.lore ? [r.lore.x, 0] : r?.W ? [r.W.x, r.W.y] : r?.wir ? [r.wir.d, 0] : null; });
    if (!pruefe(await bis(async () => (await wo(p.a)) && (await wo(p.b))), `${id} ${e + 1}: Beide sitzen drin`)) break;
    await Promise.all([lenke(p.a), lenke(p.b)]);
    const start = Date.now();
    let [zahl, weit, foto2] = [0, 0, 0];
    while (Date.now() - start < 150000 && !(await lage(p.a)).s.ergebnis) {
      const [a, b] = await Promise.all([wo(p.a), wo(p.b)]);
      if (a && b) { zahl += 1; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > (id === "bucht" ? 2.5 : 5)) weit += 1; }
      if (Date.now() - start > 11000 * (foto2 + 1) && foto2 < 3) { foto2 += 1; await Promise.all([bild(p.a, `12-${id}${e + 1}-${foto2}-a`), bild(p.b, `12-${id}${e + 1}-${foto2}-b`)]); }
      await warte(400);
    }
    const { s } = await lage(p.a);
    pruefe(s.ergebnis, `${id} ${e + 1}: Zu zweit in ${Math.round((Date.now() - start) / 1000)} s ans Ziel`);
    if (process.env.LAUT) console.log(`  ${id} ${e + 1}: ${Math.round((Date.now() - start) / 1000)} s, ${s.ergebnis?.sterne} Sterne, ${weit} von ${zahl} weit`);
    pruefe(zahl > 8 && weit <= zahl * 0.08, `${id} ${e + 1}: Beide Geräte fahren am selben Ort (${weit} von ${zahl} Mal weit daneben)`);
    pruefe(await bis(async () => (await sichtbar(p.a, ".ei-ergebnis.ist-da")) && (await sichtbar(p.b, ".ei-ergebnis.ist-da"))), `${id} ${e + 1}: Beide sehen ihre Sterne`);
    await zieh(p.a, `aI${(await lage(p.a)).s.takt}`);
    await bis(async () => { const { s: x } = await lage(p.a); if (x.phase === "geschichte") await zieh(p.a, `aW${x.takt}`); return x.phase === "insel" && (await phase(p.b)) === "insel"; });
  }
  await zu2(p);
}
const teil12 = async () => {
  await Promise.all([fahren("mine", [0, 2], ["Gil", "Hal"], [TABLET, KLEIN]), fahren("drachen", [0, 2], ["Isa", "Jon"], [KLEIN, TABLET]), fahren("bucht", [1, 3], ["Max", "Nea"], [KLEIN, TABLET])]);
};

// --- 13. bis 15. Die freien Welten der Geheimen Insel ---------------------------------------------------
const teil13 = async () => {
  await Promise.all([weltZuZweit("fluester", 0, ["Ola", "Pia"], [TABLET, KLEIN], [0, 1, 2]), weltZuZweit("raeuber", 3, ["Quin", "Rea"], [KLEIN, TABLET], [1, 3, 5])]);
  await Promise.all([weltZuZweit("fluester", 2, ["Sia", "Teo"], [TABLET, KLEIN], [0, 2, 4]), weltZuZweit("dorf", 0, ["Uwe", "Vea"], [TABLET, KLEIN], [2, 3, 5])]);
};
const teil14 = async () => {
  await Promise.all([weltZuZweit("burg", 1, ["Wim", "Xia"], [TABLET, KLEIN], [0, 1, 2]), weltZuZweit("burg", 3, ["Yan", "Zoe"], [KLEIN, TABLET], [1, 3, 5])]);
  await Promise.all([weltZuZweit("zucker", 0, ["Abe", "Bea"], [TABLET, KLEIN], [0, 2, 4]), weltZuZweit("garten", 1, ["Cia", "Don"], [TABLET, KLEIN], [2, 3, 5])]);
};
const teil15 = async () => {
  await Promise.all([weltZuZweit("sternschloss", 1, ["Edi", "Fay"], [TABLET, KLEIN], [0, 1, 2]), weltZuZweit("sternschloss", 3, ["Gus", "Hed"], [KLEIN, TABLET], [1, 3, 5])]);
  await Promise.all([weltZuZweit("dorf", 2, ["Ivo", "Joy"], [TABLET, KLEIN], [0, 2, 4]), weltZuZweit("raeuber", 1, ["Kay", "Lio"], [TABLET, KLEIN], [2, 3, 5])]);
};

// --- 16. Die andere fehlt, auch hier -------------------------------------------------------------------
const teil16 = async () => {
  await Promise.all([
    platzInDenOrten(["Mia", "Nik"], [["bruecke", 0], ["fluester", 0], ["baecker", 0]], 26),
    platzInDenOrten(["Oda", "Per"], [["grotte", 0], ["grotte", 4], ["palast", 4]], 26),
    platzInDenOrten(["Rolf", "Sina"], [["baecker", 2], ["mine", 0], ["drachen", 0], ["bucht", 1]], 26),
  ]);
};

const ALLE = { 1: teil1, 2: teil2, 3: teil3, 4: teil4, 5: teil5, 6: teil6, 7: teil7, 8: teil8, 9: teil9, 10: teil10, 11: teil11, 12: teil12, 13: teil13, 14: teil14, 15: teil15, 16: teil16 };
const lauf = async (t) => { const t0 = Date.now(); try { await ALLE[t](); console.log(`Teil ${t} fertig (${Math.round((Date.now() - t0) / 1000)} s)`); } catch (fehler) { befunde.push(`Teil ${t} abgebrochen: ${fehler?.stack || fehler}`); } };
try {
  // Höchstens sechs Geräte auf einmal; die freien Welten brauchen die Uhr.
  await Promise.all(TEILE.filter((t) => ["1", "5"].includes(t)).map(lauf));
  for (const t of ["4", "2", "3", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16"].filter((x) => TEILE.includes(x))) await lauf(t);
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
