/*
 * Zwei Tablets im Browser – für die Prüfungen der Spiele zu viert (vier.js).
 * ---------------------------------------------------------------------------
 * mitEmulator() startet den Emulator der Realtime Database mit den echten
 * Regeln (database.rules.json) und ruft das Skript darin noch einmal auf;
 * werkstatt() gibt Geräte, Finger und Fotos. Firestore wird nie angefasst:
 * cloud.js ist eine Attrappe.
 *
 * Umgebung:  PORT (Webserver, 4310), RTDB_PORT (Emulator, 9000),
 *            CHROMIUM (Browser), BILDER (Ordner für Fotos), LAUT=1
 */
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ZWEI } from "./seiten-bauen.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
export const WURZEL = path.resolve(HIER, "..");
const NAMENSRAUM = "games-a0cd4-default-rtdb";
// In einem zweiten Arbeitsordner (git worktree) fehlt node_modules: dann das
// des Hauptordners (Umgebung NODE_MODULE).
const MODULE = [path.join(WURZEL, "node_modules"), process.env.NODE_MODULE || ""].find((d) => d && existsSync(path.join(d, ".bin")));

export function mitEmulator(skript) {
  if (process.env.FIREBASE_DATABASE_EMULATOR_HOST) return;
  const firebase = MODULE && path.join(MODULE, ".bin", "firebase");
  if (!firebase || !existsSync(firebase)) { console.error("firebase-tools fehlt – einmalig `npm install` im Wurzelverzeichnis."); process.exit(2); }
  const java = spawnSync("java", ["-version"], { stdio: "ignore" });
  if (java.error || java.status !== 0) { console.error("Java fehlt – ohne Java startet der Emulator nicht."); process.exit(2); }
  const ordner = mkdtempSync(path.join(os.tmpdir(), "mini-vier-"));
  const konfig = path.join(ordner, "firebase.json");
  const port = Number(process.env.RTDB_PORT || 9000);
  writeFileSync(konfig, JSON.stringify({ emulators: { database: { host: "127.0.0.1", port }, hub: { port: port + 400 }, logging: { port: port + 500 }, ui: { enabled: false } } }));
  const innen = [process.execPath, fileURLToPath(skript), ...process.argv.slice(2)].map((t) => JSON.stringify(t)).join(" ");
  const lauf = spawnSync(firebase, ["emulators:exec", "--config", konfig, "--only", "database", "--project", "demo-mini-vier", innen], { cwd: ordner, stdio: "inherit" });
  rmSync(ordner, { recursive: true, force: true });
  process.exit(lauf.status ?? 1);
}

export const warte = (ms) => new Promise((weiter) => { setTimeout(weiter, ms); });
export async function bis(frage, { ms = 15000, schritt = 80 } = {}) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) {
    try { const x = await frage(); if (x) return x; } catch { /* gleich noch einmal */ }
    await warte(schritt);
  }
  return false;
}

export async function werkstatt({ port = Number(process.env.PORT || 4310) } = {}) {
  const EMULATOR = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const BASIS = `http://127.0.0.1:${port}`;
  const BILDER = process.env.BILDER || "";
  if (BILDER) mkdirSync(BILDER, { recursive: true });
  const befunde = [];
  let geprueft = 0;
  const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) befunde.push(was); if (process.env.LAUT || !bedingung) console.log(`${bedingung ? "✓" : "✗"} ${was}`); return Boolean(bedingung); };

  let playwright = null;
  for (const von of [import.meta.url, path.join(MODULE || WURZEL, "x.js"), "/opt/node-tools/x.js"]) { try { playwright = createRequire(von)("playwright"); break; } catch { /* der nächste */ } }
  if (!playwright) { console.error("Playwright fehlt – einmalig `npm i`."); process.exit(2); }

  const db = (pfad, optionen = {}) => fetch(`http://${EMULATOR}/${pfad}.json?ns=${NAMENSRAUM}`, { headers: { Authorization: "Bearer owner" }, ...optionen });
  if (EMULATOR) {
    const antwort = await fetch(`http://${EMULATOR}/.settings/rules.json?ns=${NAMENSRAUM}`, { method: "PUT", headers: { Authorization: "Bearer owner" }, body: readFileSync(path.join(WURZEL, "database.rules.json"), "utf8") });
    if (!antwort.ok) { console.error(`Die Regeln liessen sich nicht laden: ${antwort.status} ${await antwort.text()}`); process.exit(2); }
    for (const p of ["partie", "partieCode", "partieOffen"]) await db(p, { method: "DELETE" });
  }
  const server = spawn(process.execPath, [path.join(HIER, "local-pwa-server.cjs"), String(port)], { cwd: WURZEL, stdio: "ignore" });
  process.on("exit", () => { if (!server.killed) server.kill(); });
  if (!await bis(async () => (await fetch(`${BASIS}/index.html`)).ok, { ms: 8000 })) { console.error(`Der Webserver antwortet nicht (Port ${port}).`); process.exit(2); }

  const SDK = new Map(["app", "firestore", "auth", "database"].map((teil) => [teil, readFileSync(path.join(MODULE, "firebase", `firebase-${teil}-compat.js`), "utf8")]));
  const TURNIER_ID = "vier-k3m9x2p7";
  const ATTRAPPE = `
(() => {
  let app = null;
  const TURNIER = { id: "${TURNIER_ID}", name: "Familienturnier", beschreibung: "", spiele: ["towerStack"], startMs: Date.now() - 3600000, endeMs: Date.now() + 86400000, versuche: 0, zaehlt: "bester", wertung: "platz",
    aufgaben: "gleich", sichtbar: "link", verdeckt: false, ohneGeist: false, ohneReplay: false, ohneLive: false, nurLive: false, viererreihe: true, zweiSpieler: ${JSON.stringify(ZWEI.map((z) => z.seite))}, aktiv: true, spitzeWartet: false };
  const basis = {
    async turnier(id) { return id === TURNIER.id ? TURNIER : null; },
    turnierHoeren(id, { beiTurnier = () => {}, beiEintraegen = () => {} } = {}) { setTimeout(() => { beiTurnier(id === TURNIER.id ? TURNIER : null); beiEintraegen([]); }, 30); return () => {}; },
    async turnierErgebnisse() { return []; }, async offeneZweiSpieler() { return window.__zweiSpieler || []; }, async turnierLive() { return []; }, async liveZeiger() { return null; },
    async offeneDuelle(id) { const d = (await (await fetch("http://${EMULATOR}/partieOffen/" + id + ".json?ns=${NAMENSRAUM}")).json()) || {}; return Object.entries(d).map(([raum, o]) => ({ raum, name: o.name, kennung: o.kennung, spiel: o.spiel, seit: o.seit })); },
    app() { if (app) return app; app = firebase.apps.length ? firebase.app() : firebase.initializeApp({ apiKey: "demo", projectId: "games-a0cd4", databaseURL: "https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app" }); return app; },
    projektId: "games-a0cd4", NAME_MAX: 24,
    async alleTurniere() { return []; }, async offeneMultiplayer() { return []; }, async ergebnisse() { return []; }, async geister() { return []; }, async offeneSpiele() { return null; }, async tiers() { return null; },
  };
  window.MiniCloud = new Proxy(basis, { get: (t, k) => (k in t ? t[k] : async () => null) });
})();`;

  const CHROMIUM = process.env.CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : "");
  const browser = await playwright.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ["--autoplay-policy=no-user-gesture-required"] });
  const fehler = [];
  const QUER = { width: 1180, height: 820 };

  async function geraet(name, { viewport = QUER, schaerfe = 1, sterne = null, spiel = "", test = null } = {}) {
    const kontext = await browser.newContext({ viewport, serviceWorkers: "block", deviceScaleFactor: schaerfe, hasTouch: true });
    await kontext.route("https://www.gstatic.com/firebasejs/**", (route) => { const teil = (route.request().url().match(/firebase-(\w+)-compat\.js/) || [])[1]; route.fulfill({ contentType: "text/javascript; charset=utf-8", body: SDK.get(teil) || "/* unbekannt */" }); });
    await kontext.route("**/cloud.js*", (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
    await kontext.addInitScript(({ name, emulator, sterne, spiel, test }) => {
      if (emulator) window.__zweiTest = { emulator, ...test };
      try {
        if (name && !localStorage.getItem("mini.name")) localStorage.setItem("mini.name", name);
        localStorage.setItem("lernapp.audioFeedback", "0");
        if (sterne && !localStorage.getItem(`vier.${spiel}.sterne`)) localStorage.setItem(`vier.${spiel}.sterne`, JSON.stringify(sterne));
      } catch { /* egal */ }
    }, { name, emulator: EMULATOR || "", sterne, spiel, test });
    const seite = await kontext.newPage();
    seite.on("pageerror", (f) => { fehler.push(`${name}: ${f.message || f}`); if (process.env.LAUT) console.log("!", name, f.stack || f); });
    // ERR_INTERNET_DISCONNECTED: Das Netz zieht check-vier.mjs selbst aus.
    seite.on("console", (n) => { if (n.type() === "error" && !/emulator/i.test(n.text()) && !/ERR_INTERNET_DISCONNECTED/.test(n.text()) && !/\/\.lp\?dframe=t/.test(n.location().url)) { fehler.push(`${name}: ${n.text()} (${n.location().url})`); if (process.env.LAUT) console.log("!", name, n.text(), n.location().url); } });
    const cdp = await kontext.newCDPSession(seite);
    const punkte = new Map();
    const touch = (type, liste = [...punkte.entries()]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: liste.map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 9, radiusY: 9, force: 1 })) });
    const g = {
      name, kontext, seite,
      // Echte Finger, auch mehrere zugleich: ab(1, x, y), zieh(1, x, y), auf(1)
      ab: (id, x, y) => { punkte.set(id, { x, y }); return touch("touchStart"); },
      zieh: (id, x, y) => { punkte.set(id, { x, y }); return touch("touchMove"); },
      // Liegen noch andere Finger da, nennt touchEnd den, der geht – nicht die,
      // die bleiben: Sonst hebt der Browser den falschen.
      auf: async (id) => { const p = punkte.get(id); punkte.delete(id); return touch("touchEnd", punkte.size && p ? [[id, p]] : []); },
      async tipp(x, y, id = 9) { await g.ab(id, x, y); await warte(25); await g.auf(id); },
      // Was gerade los ist (vier.js, test.jetzt)
      jetzt: () => seite.evaluate(() => { const j = window.LernappVier?.test?.jetzt?.(); return j ? JSON.parse(JSON.stringify(j)) : null; }),
      phase: async () => (await g.jetzt())?.phase || "",
      automat: (an = true, { tempo = 1, untaetig = [] } = {}) => seite.evaluate(({ an, tempo, untaetig }) => { Object.assign(window.LernappVier.test, { automat: an, tempo, untaetig }); }, { an, tempo, untaetig }),
      foto: async (datei) => { if (BILDER) await seite.screenshot({ path: path.join(BILDER, `${datei}.png`) }); },
      // Einen Knopf mit dem Finger antippen – nur, wenn nichts darüber liegt.
      async druck(wahl, { ms = 9000, id = 9 } = {}) {
        let m = null;
        const ok = await bis(async () => {
          m = await seite.evaluate((w) => {
            const e = [...document.querySelectorAll(w)].find((x) => x.getClientRects().length && !x.disabled);
            if (!e) return null;
            const b = e.getBoundingClientRect();
            const x = b.left + b.width / 2;
            const y = b.top + b.height / 2;
            const o = document.elementFromPoint(x, y);
            return { x, y, frei: Boolean(o) && (e.contains(o) || o.contains(e)), darueber: String(o?.className?.baseVal ?? o?.className) };
          }, wahl);
          return m?.frei;
        }, { ms });
        if (!ok) throw new Error(`${name}: ${wahl} lässt sich nicht antippen (${JSON.stringify(m)}) – Phase ${await g.phase().catch(() => "?")}`);
        await g.tipp(m.x, m.y, id);
      },
      zu: () => kontext.close(),
    };
    return g;
  }

  // Zwei Tablets über das Menü verbinden: eröffnen, Code, beitreten.
  async function paar(spiel, { a = {}, b = {} } = {}) {
    const [ga, gb] = await Promise.all([geraet("Tablet Eins", { spiel, ...a }), geraet("Tablet Zwei", { spiel, ...b })]);
    await Promise.all([ga.seite.goto(`${BASIS}/${spiel}`), gb.seite.goto(`${BASIS}/${spiel}`)]);
    await ga.seite.locator(".vr-eroeffnen").click();
    await ga.seite.locator(".vr-ziffer").first().waitFor();
    const code = (await ga.seite.locator(".vr-ziffer").allTextContents()).join("");
    await gb.seite.locator(".vr-code-feld").fill(code);
    await gb.seite.locator(".vr-code-ok").click();
    await Promise.all([ga, gb].map((g) => g.seite.locator(".v4").waitFor({ timeout: 15000 })));
    await bis(async () => (await ga.phase()) === "platz" && (await gb.phase()) === "platz");
    const raum = new URL(ga.seite.url()).searchParams.get("raum");
    return { a: ga, b: gb, raum, zu: () => Promise.all([ga.zu(), gb.zu()]) };
  }
  // Ein einziges Tablet, Robi hilft.
  async function allein(spiel, optionen = {}) {
    const g = await geraet("Nur Eins", { spiel, ...optionen });
    await g.seite.goto(`${BASIS}/${spiel}?gegen=zusammen`);
    await g.seite.locator(".v4").waitFor();
    return g;
  }
  // Tiere wählen (Nummern 0–7, null lässt den Platz frei) und «Los!».
  async function plaetze(g, tiere) {
    for (const [i, t] of tiere.entries()) if (t !== null) {
      await g.druck(`.v4-platz > .v4-halb:nth-of-type(${i + 1}) .v4-tier:nth-child(${t + 1})`);
      await bis(async () => { const j = await g.jetzt(); const p = (j.lage.allein || (await g.seite.evaluate(() => window.LernappZwei.test.sitz())) === "a" ? 0 : 2) + i; return j.lage.leute[j.lage.sitz[p]].tier === t; });
    }
    await g.druck(".v4-platz .v4-los");
  }
  // Von der Karte in die Runde: Etappe wählen, alle vier drücken «Bereit».
  async function indieRunde(geraete, etappe) {
    await bis(async () => (await geraete[0].phase()) === "karte");
    // Gleich nach dem Wechsel gilt ein Tipp noch nicht (vier.js, sperre).
    await warte(400);
    await geraete[0].druck(`.v4-ort[data-etappe="${etappe}"]`);
    await bereit(geraete);
  }
  async function bereit(geraete) {
    await bis(async () => (await Promise.all(geraete.map((g) => g.phase()))).every((p) => p === "bereit" || p === "runde"));
    await warte(500);
    for (const g of geraete) {
      const n = await g.seite.locator(".v4-hand:not(.ist-robi)").count();
      for (let i = 0; i < n; i += 1) await g.druck(".v4-hand:not(.ist-robi):not(.ist-an)");
    }
    return bis(async () => (await Promise.all(geraete.map((g) => g.jetzt()))).every((j) => j.phase === "runde" && j.runde?.laeuft), { ms: 20000 });
  }

  async function schluss(titel) {
    await browser.close();
    server.kill();
    for (const f of new Set(fehler)) befunde.push(`Fehler auf der Seite – ${f}`);
    if (befunde.length) { console.error(`\n${titel}: ${befunde.length} Befunde bei ${geprueft} Prüfungen\n- ${befunde.join("\n- ")}`); process.exit(1); }
    console.log(`${titel}: ${geprueft} Prüfungen, alles gut.`);
    process.exit(0);
  }
  return { BASIS, TURNIER_ID, QUER, browser, db, pruefe, befunde, fehler, geraet, paar, allein, plaetze, indieRunde, bereit, schluss };
}
