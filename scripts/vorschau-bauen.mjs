/*
 * vorschau-bauen.mjs – das Bild zu einem geteilten Link, für jedes Spiel
 * ---------------------------------------------------------------------------
 * Wer den Link eines Spiels in WhatsApp, Signal oder iMessage schickt, sieht
 * darunter dieses Spiel, nicht das Logo der arcade:
 *
 *   bilder/vorschau/<seite>.jpg   1200 × 630, das Mass der Messenger
 *
 * Woher es kommt:
 *
 *   ein Spiel mit Bestenliste     sein Bild von der Startseite und aus dem
 *                                 Wochencup (bilder/<seite>-quer.webp). Es ist
 *                                 etwas höher; oben oder unten fällt ein
 *                                 schmaler Streifen weg – dort, wo er am
 *                                 wenigsten durchschneidet (ausschnitt).
 *   ein Spiel ohne Bestenliste    das Bild seiner Kachel (mini-games.js,
 *   (zu zweit, eigene)            zweiKachel), gross gezeichnet, ohne Schrift.
 *
 * JPEG, weil nicht jeder Messenger WebP zeigt, und klein, weil WhatsApp grosse
 * Bilder (über ~300 KB) still weglässt. In jeder Datei steht als Kommentar,
 * aus welchem Bild sie entstand (herkunft): Nimmt jemand ein Spiel neu auf und
 * vergisst die Vorschau, sagt es scripts/pruefen.mjs. Die Aufnahme selbst
 * (filme-aufnehmen.mjs --standbild) baut sie gleich mit.
 *
 *   node scripts/vorschau-bauen.mjs                  alle (npm run vorschau)
 *   node scripts/vorschau-bauen.mjs turmbau schach   nur diese
 *
 * Nötig: Playwright mit Chromium (wie für die Prüfung im Browser).
 */
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EIGENE, EIGENE_ZWEI, SPIELE, ZWEI } from "./seiten-bauen.mjs";

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, "..");
const ZIEL = path.join(WURZEL, "bilder", "vorschau");
export const BREIT = 1200;
export const HOCH = 630;
const GANZ = 675; // 16:9 bei dieser Breite
const HOECHSTENS = 290 * 1024;

// Alle Seiten, die ihr Bild von der Kachel haben.
export const KACHELN = [
  ...[...ZWEI, ...EIGENE].map((s) => ({ name: s.seite, id: s.seite, zuZweit: false })),
  ...EIGENE.filter((s) => s.zwei).map((s) => ({ name: s.zwei.seite, id: s.seite, zuZweit: true })),
];

// Die Datei, aus der eine Vorschau entsteht – und ihr Abdruck. Eine Kachel
// ohne eigene Datei ist gezeichnet (mini-games.js, ZWEI_KUNST): "kachel".
const quelle = (seite) => {
  const kachel = KACHELN.find((k) => k.name === seite);
  return path.join(WURZEL, "bilder", kachel ? `${kachel.id}/kachel.webp` : `${seite}-quer.webp`);
};
export const abdruck = (seite) => (existsSync(quelle(seite))
  ? createHash("sha256").update(readFileSync(quelle(seite))).digest("hex").slice(0, 16) : "kachel");

// Der Kommentar gleich hinter dem Anfang der Datei (JPEG, FF FE).
const ZEICHEN = "arcade-vorschau ";
function mitHerkunft(jpeg, text) {
  const wort = Buffer.from(ZEICHEN + text, "latin1");
  const kopf = Buffer.from([0xff, 0xfe, 0, 0]);
  kopf.writeUInt16BE(wort.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), kopf, wort, jpeg.subarray(2)]);
}
export function herkunft(datei) {
  const anfang = readFileSync(datei).subarray(0, 120).toString("latin1");
  return new RegExp(`${ZEICHEN}([0-9a-f]{16}|kachel)`).exec(anfang)?.[1] || "";
}

// Ein Bild der Seite als JPEG, notfalls etwas gröber.
async function sichere(seite, name, text) {
  let jpeg = null;
  for (const quality of [84, 76, 68, 60]) {
    jpeg = await seite.screenshot({ type: "jpeg", quality });
    if (jpeg.length < HOECHSTENS) break;
  }
  mkdirSync(ZIEL, { recursive: true });
  writeFileSync(path.join(ZIEL, `${name}.jpg`), mitHerkunft(jpeg, text));
  return Math.round(jpeg.length / 1024);
}

/*
 * In der Seite: wie viele der 45 überzähligen Zeilen oben wegfallen. Viele
 * Spiele haben ganz oben kleine Zahlen (Meter, Punkte); mitten hindurch
 * geschnitten sähen sie kaputt aus. Darum zählt, wie unruhig das Bild entlang
 * der beiden Schnitte ist – am Rand des Bildes wird nichts zerschnitten –,
 * und bei Gleichstand die Mitte.
 */
function ausschnitt([breit, ganz, hoch]) {
  const bild = document.querySelector("img");
  const c = Object.assign(document.createElement("canvas"), { width: breit, height: ganz });
  const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(bild, 0, 0, breit, ganz);
  const px = g.getImageData(0, 0, breit, ganz).data;
  const hell = (x, y) => { const i = (y * breit + x) * 4; return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; };
  const unruhe = (y) => {
    if (y <= 0 || y >= ganz) return 0;
    let n = 0;
    for (let x = 1; x < breit; x += 1) if (Math.abs(hell(x, y) - hell(x - 1, y)) > 40 && Math.abs(hell(x, y - 1) - hell(x - 1, y - 1)) > 40) n += 1;
    return n;
  };
  const rest = ganz - hoch;
  let best = { oben: rest / 2, kosten: Infinity };
  for (let oben = 0; oben <= rest; oben += 1) {
    const kosten = unruhe(oben) + unruhe(oben + hoch) + Math.abs(oben - rest / 2) * 0.1;
    if (kosten < best.kosten) best = { oben, kosten };
  }
  bild.style.top = `${-best.oben}px`;
  return best.oben;
}

// Die Vorschau eines Spiels mit Bestenliste, aus seinem Bild.
export async function spielVorschau(browser, name) {
  const seite = await browser.newPage({ viewport: { width: BREIT, height: HOCH }, deviceScaleFactor: 1 });
  try {
    await seite.setContent(`<!doctype html><body style="margin:0;overflow:hidden;background:#0d0c11">
      <img style="position:absolute;left:0;top:0;width:${BREIT}px;height:${GANZ}px" src="data:image/webp;base64,${readFileSync(quelle(name)).toString("base64")}"></body>`);
    await seite.evaluate(() => document.querySelector("img").decode());
    const oben = await seite.evaluate(ausschnitt, [BREIT, GANZ, HOCH]);
    return { kb: await sichere(seite, name, abdruck(name)), oben: Math.round(oben) };
  } finally {
    await seite.close();
  }
}

/*
 * Auf der Kachel steht unten der Titel, das Gezeichnete sitzt darum oben.
 * Hier steht kein Titel: in die Mitte damit, und so gross, dass es das Bild
 * füllt. Der Grund bleibt dabei stehen. Wo er selbst das Bild ist (eine Datei,
 * kachel.webp), bleibt alles, wie es ist.
 */
async function mittig(seite) {
  const gezeichnet = await seite.evaluate(() => {
    const bild = document.querySelector("#vorschau .ar-vr-bild");
    const mitDatei = [bild, ...bild.querySelectorAll("*")].some((n) => getComputedStyle(n).backgroundImage.includes("url("));
    if (mitDatei) return false;
    const grund = document.createElement("div");
    grund.id = "vorschau-grund";
    grund.style.cssText = `position:absolute;inset:0;background:${getComputedStyle(bild).background}`;
    grund.hidden = true;
    document.querySelector("#vorschau").prepend(grund);
    document.querySelector("#vorschau").style.background = "#f0f";
    document.querySelector("#vorschau .ar-vr-kachel").style.background = "none";
    bild.style.background = "none";
    return true;
  });
  if (!gezeichnet) return;
  // Auf reinem Magenta: alles andere ist das Gezeichnete.
  const probe = (await seite.screenshot({ type: "png" })).toString("base64");
  await seite.evaluate(async ([png, breit, hoch]) => {
    const foto = Object.assign(new Image(), { src: `data:image/png;base64,${png}` });
    await foto.decode();
    const c = Object.assign(document.createElement("canvas"), { width: breit, height: hoch });
    const g = c.getContext("2d");
    g.drawImage(foto, 0, 0);
    const px = g.getImageData(0, 0, breit, hoch).data;
    let [l, o, r, u] = [breit, hoch, 0, 0];
    for (let y = 0; y < hoch; y += 1) for (let x = 0; x < breit; x += 1) {
      const i = (y * breit + x) * 4;
      // Ein Schatten ist dunkleres Magenta und zählt nicht.
      if (px[i + 1] < 24 && Math.abs(px[i] - px[i + 2]) < 12 && px[i] > 120) continue;
      l = Math.min(l, x); r = Math.max(r, x + 1); o = Math.min(o, y); u = Math.max(u, y + 1);
    }
    const bild = document.querySelector("#vorschau .ar-vr-bild");
    const rahmen = bild.getBoundingClientRect();
    if (r > l && u > o) {
      const mass = Math.min((hoch * 0.84) / (u - o), (breit * 0.82) / (r - l), 1.6);
      bild.style.transformOrigin = `${(l + r) / 2 - rahmen.left}px ${(o + u) / 2 - rahmen.top}px`;
      bild.style.transform = `translate(${breit / 2 - (l + r) / 2}px, ${hoch / 2 - (o + u) / 2}px) scale(${mass})`;
    }
    document.querySelector("#vorschau .ar-vr-kachel").style.overflow = "visible";
    document.querySelector("#vorschau-grund").hidden = false;
  }, [probe, BREIT, HOCH]);
}

// Die Vorschau der Spiele ohne Bestenliste: ihre Kachel, gross.
async function kachelVorschauen(browser, seiten) {
  const PORT = 4386;
  const server = spawn(process.execPath, [path.join(HIER, "local-pwa-server.cjs"), String(PORT)], { cwd: WURZEL, stdio: "ignore" });
  try {
    for (let i = 0; i < 60; i += 1) {
      try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch { /* noch nicht da */ }
      await new Promise((weiter) => setTimeout(weiter, 100));
    }
    const kontext = await browser.newContext({ viewport: { width: BREIT, height: HOCH }, deviceScaleFactor: 1, serviceWorkers: "block" });
    // Nur die Seite selbst: keine Datenbank, nichts aus dem Netz.
    await kontext.route("**/*", (r) => {
      const url = r.request().url();
      if (!url.startsWith(`http://127.0.0.1:${PORT}/`)) return r.abort();
      if (url.includes("/cloud.js")) return r.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* */" });
      return r.continue();
    });
    const seite = await kontext.newPage();
    await seite.goto(`http://127.0.0.1:${PORT}/live`, { waitUntil: "load" });
    await seite.waitForFunction(() => Boolean(window.LernappMini?.zweiKachel), null, { timeout: 10000 });
    for (const { name, id, zuZweit } of seiten) {
      const da = await seite.evaluate(async ([spiel, zwei, breit, ganz, oben]) => {
        const kachel = window.LernappMini.zweiKachel(spiel, "", { zuZweit: zwei });
        if (!kachel) return false;
        kachel.querySelectorAll(".ar-vr-titel, .ar-vr-neu").forEach((n) => n.remove());
        const rahmen = document.createElement("div");
        rahmen.id = "vorschau";
        rahmen.style.cssText = "position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:#3d2896";
        kachel.style.cssText = `--ar-kachel-b:${breit}px;position:absolute;left:0;top:${-oben}px;width:${breit}px;height:${ganz}px;max-width:none;margin:0;opacity:1;border-radius:0;box-shadow:none;animation:none;transition:none`;
        rahmen.append(kachel);
        document.querySelector("#vorschau")?.remove();
        document.body.append(rahmen);
        // Ohne den Schatten unten, auf dem sonst der Titel steht.
        if (!document.querySelector("#vorschau-stil")) {
          const stil = Object.assign(document.createElement("style"), { id: "vorschau-stil", textContent: "#vorschau .ar-vr-kachel::after { display: none !important; } #vorschau * { animation: none !important; }" });
          document.head.append(stil);
        }
        // Die Bilder darin: erst da, dann aufnehmen.
        const adressen = [...rahmen.querySelectorAll("*")].flatMap((n) => [...getComputedStyle(n).backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((t) => t[1]));
        await Promise.all(adressen.map((a) => Object.assign(new Image(), { src: a }).decode()));
        await document.fonts.ready;
        return true;
      }, [id, zuZweit, BREIT, GANZ, Math.round((GANZ - HOCH) / 2)]);
      if (!da) throw new Error(`${name}: keine Kachel (mini-games.js, zweiKachel).`);
      await seite.waitForTimeout(80);
      await mittig(seite);
      console.log(`✓ ${name}: ${await sichere(seite, name, abdruck(name))} KB (Kachel)`);
    }
    await kontext.close();
  } finally {
    server.kill();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { chromium } = createRequire(path.join(WURZEL, "package.json"))("playwright");
  const nur = process.argv.slice(2);
  const gewaehlt = (name) => !nur.length || nur.includes(name);
  const bekannt = new Set([...SPIELE, ...ZWEI, ...EIGENE, ...EIGENE_ZWEI].map((s) => s.seite));
  const fremd = nur.filter((n) => !bekannt.has(n));
  if (fremd.length) { console.error(`Kein Spiel: ${fremd.join(", ")}`); process.exit(2); }
  const browser = await chromium.launch();
  try {
    const offen = SPIELE.map((s) => s.seite).filter(gewaehlt);
    await Promise.all([1, 2, 3].map(async () => {
      for (let name = offen.shift(); name; name = offen.shift()) {
        const r = await spielVorschau(browser, name);
        console.log(`✓ ${name}: ${r.kb} KB (${r.oben} von ${GANZ - HOCH} Zeilen oben weg)`);
      }
    }));
    const kacheln = KACHELN.filter((k) => gewaehlt(k.name));
    if (kacheln.length) await kachelVorschauen(browser, kacheln);
  } finally {
    await browser.close();
  }
}
