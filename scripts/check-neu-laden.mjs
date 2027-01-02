#!/usr/bin/env node
/*
 * check-neu-laden.mjs – Kommt eine neue Version von selbst an?
 * ---------------------------------------------------------------------------
 * Im echten Browser, mit dem echten Service Worker und echten Builds: Aus
 * einer Kopie der Site entstehen vier Versionen hintereinander, jede mit
 * netlify/build.mjs gebaut und mit ihrem eigenen Commit. Der Server schaltet
 * um, wie Netlify beim Publish – die offenen Seiten müssen es von selbst
 * merken:
 *
 *   #1 → #2  mini-games.js und ein Spiel neu   die Startseite lädt neu, mit
 *                                              Hinweis, eine lange Seite an
 *                                              derselben Stelle;
 *                                              eine laufende Runde bleibt, bis
 *                                              sie fertig ist; geholt wird nur,
 *                                              was neu ist
 *   #2 → #3  nur ein Spiel neu                 die Startseite bleibt stehen,
 *                                              die Seite des Spiels lädt neu
 *   #3 → #4  nur der Adminbereich neu          die App merkt nichts, der
 *                                              Adminbereich lädt neu, ein
 *                                              offenes Turnierformular bleibt
 *
 * Nach aussen geht nichts: Der Browser kennt nur diesen Rechner, und cloud.js
 * ist die Attrappe aus check-spiele.mjs.
 *
 *   node scripts/check-neu-laden.mjs     (BILDER=ordner legt Bilder ab)
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const BILDER = process.env.BILDER || "";
if (BILDER) mkdirSync(BILDER, { recursive: true });

let playwright;
try { playwright = createRequire(import.meta.url)("playwright"); }
catch { console.error("Playwright fehlt – einmalig `npm i`."); process.exit(2); }

const befunde = [];
let geprueft = 0;
const pruefe = (bedingung, was) => { geprueft += 1; if (!bedingung) befunde.push(was); };
const warte = (ms) => new Promise((weiter) => setTimeout(weiter, ms));

// --- Der Server, der umschaltet ------------------------------------------------------
const ART = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".png": "image/png", ".mp3": "audio/mpeg" };
let jetzt = null;
let geholt = [];
const server = createServer((req, res) => {
  const wo = decodeURIComponent(req.url.split("?")[0]);
  // Firebase: Die Attrappe braucht es nicht.
  if (wo.startsWith("/sdk/")) { res.writeHead(200, { "Content-Type": "text/javascript" }); res.end("/* leer */"); return; }
  let datei = path.join(jetzt.ziel, wo === "/" ? "index.html" : wo);
  if (!path.extname(datei)) datei += ".html";
  geholt.push(req.url);
  let inhalt;
  try { inhalt = readFileSync(datei); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": `${ART[path.extname(datei)] || "application/octet-stream"}; charset=utf-8`, "Cache-Control": "public, max-age=0, must-revalidate" });
  res.end(inhalt);
});
await new Promise((da) => server.listen(0, "127.0.0.1", da));
const BASIS = `http://127.0.0.1:${server.address().port}`;
const publiziere = (v) => { jetzt = v; geholt = []; };

// --- Die Versionen bauen -----------------------------------------------------------
const quelle = readFileSync(path.join(HIER, "check-spiele.mjs"), "utf8");
const anfang = quelle.indexOf("const ATTRAPPE = `") + "const ATTRAPPE = `".length;
// Die Attrappe steht dort in einem Template: Rückstriche sind einmal geschützt.
const ATTRAPPE = new Function(`return \`${quelle.slice(anfang, quelle.indexOf("\n`;", anfang))}\`;`)();

const TMP = mkdtempSync(path.join(tmpdir(), "neu-laden-"));
const KOPIE = path.join(TMP, "site");
mkdirSync(KOPIE);
for (const name of readdirSync(WURZEL)) {
  const von = path.join(WURZEL, name);
  if (statSync(von).isFile() && /\.(js|css|html|webmanifest|json)$/.test(name)) cpSync(von, path.join(KOPIE, name));
}
for (const ordner of ["scripts", "netlify"]) cpSync(path.join(WURZEL, ordner), path.join(KOPIE, ordner), { recursive: true });
// Die grossen Ordner nur als Verweis – sie ändern sich hier nicht.
for (const ordner of ["icons", "filme", "bilder", "klang", "downloads", "ohne-bremsen", "loch"]) symlinkSync(path.join(WURZEL, ordner), path.join(KOPIE, ordner));
writeFileSync(path.join(KOPIE, "cloud.js"), ATTRAPPE);
const aendere = (datei, wie) => writeFileSync(path.join(KOPIE, datei), wie(readFileSync(path.join(KOPIE, datei), "utf8")));
aendere("admin.js", (t) => t.replace(/const ADMINS = \[[^\]]*\]/, 'const ADMINS = ["admin@example.invalid"]'));

aendere("scripts/seiten-bauen.mjs", (t) => t.replaceAll(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+/g, `${BASIS}/sdk`));

const umgebung = { ...process.env };
["COMMIT_REF", "REVIEW_ID", "CONTEXT"].forEach((k) => delete umgebung[k]);
const lauf = (was, ...mit) => execFileSync(was, mit, { cwd: KOPIE, env: umgebung, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
lauf("git", "init", "-q");
function baue(nr, titel) {
  lauf(process.execPath, "scripts/seiten-bauen.mjs");
  writeFileSync(path.join(KOPIE, "stand.txt"), String(nr));
  lauf("git", "add", "stand.txt");
  lauf("git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", "commit", "-q", "-m", `${titel} (#${nr})`);
  lauf(process.execPath, "netlify/build.mjs");
  const ziel = path.join(TMP, `v${nr}`);
  renameSync(path.join(KOPIE, "dist"), ziel);
  return { nr, ziel, commit: lauf("git", "rev-parse", "HEAD").trim(), fassung: /APP_VERSION = "([^"]+)"/.exec(readFileSync(path.join(ziel, "service-worker.js"), "utf8"))[1] };
}
const SPIEL = "turmbau";
const V = [null];
V[1] = baue(1, "Die erste");
aendere("mini-games.js", (t) => `${t}\nwindow.__probe = "zwei";\n`);
aendere(`${SPIEL}.js`, (t) => `${t}\nwindow.__probeSpiel = "zwei";\n`);
V[2] = baue(2, "Startseite und ein Spiel");
aendere(`${SPIEL}.js`, (t) => t.replace('__probeSpiel = "zwei"', '__probeSpiel = "drei"'));
V[3] = baue(3, "Nur ein Spiel");
aendere("admin.js", (t) => `${t}\nwindow.__probeAdmin = "vier";\n`);
V[4] = baue(4, "Nur der Adminbereich");
pruefe(new Set([V[1], V[2], V[3]].map((x) => x.fassung)).size === 3, "Ein geändertes Spiel ergibt keine neue Fassung der App.");
pruefe(V[3].fassung === V[4].fassung, "Eine Änderung nur am Adminbereich ergibt eine neue Fassung der App.");

jetzt = V[1];
const fehler = []; // was die Seiten an Fehlern werfen
const browser = await playwright.chromium.launch({ args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--no-proxy-server"] });
try {
  const kontext = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  await kontext.route((url) => !url.href.startsWith(BASIS), (route) => route.abort());
  await kontext.addInitScript(() => {
    if (!localStorage.getItem("mini.name")) localStorage.setItem("mini.name", "Probe");
    window.firebase = { auth: Object.assign(() => ({
      getRedirectResult: async () => null,
      isSignInWithEmailLink: () => false,
      onAuthStateChanged: (fn) => fn({ email: "admin@example.invalid", emailVerified: true }),
      signOut: async () => {},
    }), { GoogleAuthProvider: function () {} }) };
  });
  const oeffne = async (wo) => {
    const seite = await kontext.newPage();
    seite.setDefaultTimeout(8000);
    seite.on("pageerror", (f) => fehler.push(`${wo}: ${f.message}`));
    await seite.goto(`${BASIS}${wo}`, { waitUntil: "load" });
    return seite;
  };
  // pwa.js fragt jede Minute; hier gleich. Das Fragen selbst prüft pruefen.mjs.
  const frage = (seite) => seite.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => true));
  const marke = (seite) => seite.evaluate(() => { window.__nochDa = true; });
  const nochDa = (seite) => seite.evaluate(() => Boolean(window.__nochDa)).catch(() => false);
  const neuDa = (seite, ms = 20000) => seite.waitForFunction(() => !window.__nochDa && document.readyState === "complete", null, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const fassung = (seite) => seite.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("mini-games-")).join());
  // Fertig ist die Installation, wenn jede Datei der Liste da ist.
  async function bereit(seite, v) {
    const liste = JSON.parse(/const CORE_ASSETS = (\[[\s\S]*?\]);/.exec(readFileSync(path.join(v.ziel, "service-worker.js"), "utf8"))[1]);
    for (let n = 0; n < 150; n += 1) {
      const fertig = await seite.evaluate(async ([name, dateien]) => {
        const r = await navigator.serviceWorker.getRegistration();
        if (!r?.active || r.installing || r.waiting || !(await caches.has(name))) return false;
        const da = new Set((await (await caches.open(name)).keys()).map((k) => k.url));
        return dateien.every((d) => da.has(new URL(d, `${location.origin}/`).href));
      }, [`mini-games-${v.fassung}`, liste]);
      if (fertig) return true;
      await warte(200);
    }
    return false;
  }

  // --- Die erste Installation: Nichts lädt neu -------------------------------------
  const start = await oeffne("/");
  await marke(start);
  pruefe(await bereit(start, V[1]), "Der Service Worker der ersten Version wurde nicht fertig.");
  await warte(500);
  pruefe(await nochDa(start), "Die erste Installation lädt die Startseite neu.");
  geholt = []; // ab hier bedient der Service Worker die Seiten
  await start.reload({ waitUntil: "load" });
  await marke(start);
  // Eine Seite, die länger ist als das Bild: Sie kommt an derselben Stelle wieder.
  const lang = await oeffne("/viererreihe");
  await lang.setViewportSize({ width: 390, height: 700 });
  await marke(lang);
  await warte(800);
  const hoehe = await lang.evaluate(() => { window.scrollTo(0, 300); return Math.round(window.scrollY); });
  const spiel = await oeffne(`/${SPIEL}`);
  await marke(spiel);
  await spiel.evaluate(() => { window.__echtBusy = window.LernappBusy; window.LernappBusy = () => true; });

  // --- #2: die Startseite und ein Spiel ---------------------------------------------
  await warte(500);
  const bilderVorher = new Set(geholt.filter((u) => u.startsWith("/bilder/")));
  publiziere(V[2]);
  const los = Date.now();
  await frage(start);
  const kam = await neuDa(start);
  const dauer = Date.now() - los;
  pruefe(kam, "Nach einem Publish lädt die Startseite nicht von selbst neu.");
  pruefe(await start.evaluate(() => window.__probe) === "zwei", "Nach dem Neuladen zeigt die Startseite noch die alte Version.");
  pruefe(await start.locator(".pwa-neu").textContent({ timeout: 2000 }).catch(() => "") === "Neue Version geladen", "Nach dem Neuladen fehlt der Hinweis «Neue Version geladen».");
  if (BILDER) await start.screenshot({ path: path.join(BILDER, "neu-start.png") });
  const nachher = await neuDa(lang) && await lang.waitForFunction((y) => Math.abs(window.scrollY - y) < 3, hoehe, { timeout: 6000 }).then(() => true, () => false);
  pruefe(hoehe > 100 && nachher, `Nach dem Neuladen steht eine lange Seite nicht mehr an derselben Stelle (${hoehe} → ${await lang.evaluate(() => window.scrollY)}).`);
  await lang.close();
  // Geholt wird nur das Neue: die zwei Skripte und die Seiten selbst.
  const skripte = [...new Set(geholt.filter((u) => /\.(js|css)\?v=/.test(u)).map((u) => u.split("?")[0]))].sort();
  pruefe(skripte.join() === `/mini-games.js,/${SPIEL}.js`, `Für die neue Version wurden auch unveränderte Dateien geholt: ${skripte.join(", ")}`);
  const nochmals = geholt.filter((u) => bilderVorher.has(u));
  pruefe(bilderVorher.size > 3 && !nochmals.length, `Bilder, die schon da waren (${bilderVorher.size}), wurden nochmals geholt: ${nochmals.slice(0, 4).join(", ")}`);
  pruefe(await fassung(start) === `mini-games-${V[2].fassung}`, `Der Speicher der alten Fassung blieb liegen: ${await fassung(start)}`);

  // Mitten in der Runde bleibt das Spiel; danach kommt es neu.
  await warte(2500);
  pruefe(await nochDa(spiel), "Die neue Version hat eine laufende Runde unterbrochen.");
  await spiel.evaluate(() => { window.LernappBusy = window.__echtBusy || (() => false); });
  pruefe(await neuDa(spiel, 8000) && await spiel.evaluate(() => window.__probeSpiel) === "zwei", "Nach der Runde kommt die neue Version nicht von selbst.");

  // --- #3: nur das Spiel ----------------------------------------------------------------
  await marke(start);
  await marke(spiel);
  publiziere(V[3]);
  await frage(start);
  pruefe(await neuDa(spiel) && await spiel.evaluate(() => window.__probeSpiel) === "drei", "Ein geändertes Spiel lädt seine offene Seite nicht neu.");
  await warte(3500);
  pruefe(await nochDa(start), "Die Startseite lädt neu, obwohl sich an ihr nichts geändert hat.");
  pruefe(await fassung(start) === `mini-games-${V[3].fassung}`, "Die neue Fassung ist nicht übernommen.");

  // --- #4: nur der Adminbereich -----------------------------------------------------------
  await marke(spiel);
  const admin = await oeffne("/admin");
  const mitFormular = await oeffne("/admin");
  const kopf = (seite) => seite.locator(".adm-version").textContent({ timeout: 10000 }).catch(() => "");
  const vorher = await kopf(admin);
  pruefe(new RegExp(`^Version #3 · ${V[3].commit.slice(0, 7)} · gebaut `).test(vorher), `Im Kopf des Adminbereichs steht nicht, welche Version geladen ist: «${vorher}»`);
  if (BILDER) await admin.screenshot({ path: path.join(BILDER, "admin-kopf.png") });
  // Ein Bereich ist offen: Nach dem Neuladen ist er es wieder.
  await admin.locator("#adm-spiele .adm-klapp-knopf").first().click();
  await mitFormular.locator("#adm-turniere .adm-klapp-knopf").first().click();
  await mitFormular.getByRole("button", { name: "Neues Turnier" }).click();
  await mitFormular.waitForSelector("form.adm-turnier-form");
  const oben = await admin.evaluate(async () => { await new Promise((r) => setTimeout(r, 500)); window.scrollTo(0, 420); return Math.round(window.scrollY); });
  const spieleOben = () => admin.evaluate(() => Math.round(document.querySelector("#adm-spiele").getBoundingClientRect().top));
  const spieleVorher = await spieleOben();
  await marke(admin);
  await marke(mitFormular);
  publiziere(V[4]);
  const schau = (seite) => seite.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await Promise.all([schau(admin), schau(mitFormular), frage(start)]);
  pruefe(await admin.waitForFunction(() => /#4 ist da/.test(document.querySelector(".adm-version")?.textContent || ""), null, { timeout: 3000 }).then(() => true, () => false), "Der Adminbereich sagt nicht, dass eine neue Version da ist.");
  if (BILDER) await mitFormular.screenshot({ path: path.join(BILDER, "admin-wartet.png") });
  pruefe(Math.abs(await spieleOben() - spieleVorher) < 3, "Der Hinweis auf die neue Version verschiebt die Seite.");
  pruefe(await neuDa(admin, 20000), "Der Adminbereich lädt die neue Version nicht von selbst.");
  const danach = await kopf(admin);
  pruefe(danach.startsWith("Version #4 · ") && !/ist da/.test(danach) && await admin.evaluate(() => window.__probeAdmin) === "vier", `Nach dem Neuladen steht im Adminbereich nicht die neue Version: «${danach}»`);
  pruefe(await admin.locator(".pwa-neu").textContent({ timeout: 2000 }).catch(() => "") === "Neue Version geladen: #4", "Im Adminbereich fehlt der Hinweis «Neue Version geladen: #4».");
  if (BILDER) await admin.screenshot({ path: path.join(BILDER, "admin-neu.png") });
  pruefe(await admin.locator("#adm-spiele.ist-offen").count() === 1, "Nach dem Neuladen ist der Bereich «Spiele» wieder zu.");
  let steht = null;
  for (let n = 0; n < 30 && steht !== spieleVorher; n += 1) { await warte(200); steht = await spieleOben(); }
  pruefe(oben > 100 && Math.abs(steht - spieleVorher) < 3, `Nach dem Neuladen steht der Adminbereich nicht mehr an derselben Stelle («Spiele» beginnt bei ${steht} statt ${spieleVorher}).`);
  await warte(3000);
  pruefe(await nochDa(mitFormular) && await mitFormular.locator("form.adm-turnier-form").count() === 1, "Ein offenes Turnierformular ging beim Neuladen verloren.");
  await mitFormular.getByRole("button", { name: "Abbrechen" }).first().click();
  pruefe(await neuDa(mitFormular, 20000), "Nach dem Schliessen des Formulars lädt der Adminbereich nicht neu.");
  pruefe(await nochDa(start) && await nochDa(spiel), "Eine Änderung nur am Adminbereich lädt die App neu.");

  pruefe(!fehler.length, `Fehler auf den Seiten: ${[...new Set(fehler)].slice(0, 5).join(" | ")}`);
  console.log(`Von «Publish» bis zur neuen Startseite: ${(dauer / 1000).toFixed(1)} s`);
} catch (f) {
  befunde.push(`Abgebrochen: ${String(f?.message || f).split("\n")[0]}${fehler.length ? ` – auf den Seiten: ${[...new Set(fehler)].slice(0, 5).join(" | ")}` : ""}`);
} finally {
  await browser.close();
  server.close();
  rmSync(TMP, { recursive: true, force: true });
}

if (befunde.length) {
  console.error(`✗ ${befunde.length} von ${geprueft} Prüfungen mit Befund:\n`);
  befunde.forEach((b) => console.error(`   · ${b}`));
  process.exit(1);
}
console.log(`✓ ${geprueft} Prüfungen: Eine neue Version kommt von selbst an.`);
