// Hilfen für eigene Browserläufe – IMMER hierüber öffnen: cloud.js wird durch die Attrappe ersetzt,
// sonst schriebe die Seite in die echte Datenbank.
//   import { oeffne, ende, bildzeit, streifen } from "<bauplan>/seite.mjs";
//   const { seite, kontext } = await oeffne("motte", { w: 390, h: 844, dpr: 2, handy: true, port: 43xx });
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const W = process.cwd();
let browser = null, server = null, portJetzt = 0;
const quelle = readFileSync(path.join(W, "scripts/check-spiele.mjs"), "utf8");
const a0 = quelle.indexOf("const ATTRAPPE = `") + "const ATTRAPPE = `".length;
const ATTRAPPE = new Function(`return \`${quelle.slice(a0, quelle.indexOf("`;", a0))}\`;`)();
export const fehler = [];
export async function oeffne(name, { w = 390, h = 844, dpr = 2, handy = true, port = Number(process.env.PORT || 4300), suche = "", vorher = null } = {}) {
  if (!server || portJetzt !== port) {
    server = spawn(process.execPath, [path.join(W, "scripts/local-pwa-server.cjs"), String(port)], { cwd: W, stdio: "ignore" });
    portJetzt = port;
    for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`http://127.0.0.1:${port}/index.html`)).ok) break; } catch { /* noch nicht */ } await new Promise((r) => setTimeout(r, 100)); }
  }
  browser ||= await chromium.launch();
  const kontext = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: "block", ...(handy ? { hasTouch: true, isMobile: true } : {}) });
  const seite = await kontext.newPage();
  await seite.route("**/cloud.js*", (r) => r.fulfill({ contentType: "text/javascript; charset=utf-8", body: ATTRAPPE }));
  await seite.route("https://www.gstatic.com/firebasejs/**", (r) => r.fulfill({ contentType: "text/javascript; charset=utf-8", body: "/* leer */" }));
  seite.on("pageerror", (e) => { fehler.push(String(e.stack || e)); console.error("SEITENFEHLER", String(e.stack || e).slice(0, 600)); });
  seite.on("console", (m) => { if (m.type() === "error") { fehler.push(m.text()); console.error("KONSOLE", m.text().slice(0, 400)); } });
  if (vorher) await seite.addInitScript(vorher);
  await seite.goto(`http://127.0.0.1:${port}/${name}${suche}`, { waitUntil: "load" });
  return { seite, kontext };
}
export async function ende() { await browser?.close(); server?.kill(); browser = null; server = null; }
// Bildabstände in ms über `sek` Sekunden: Mittel, 95 %, schlimmstes. Mit drossel (4 = viermal langsamerer Prozessor).
// Der Spielrechner hier rastert ohne Grafikkarte – Vergleichswert, kein Handy: Kaminfeger daneben messen.
export async function bildzeit(seite, sek = 6, drossel = 1) {
  const c = await seite.context().newCDPSession(seite);
  if (drossel > 1) await c.send("Emulation.setCPUThrottlingRate", { rate: drossel });
  const r = await seite.evaluate((s) => new Promise((ok) => {
    const d = []; let v = performance.now(); const t0 = v;
    const f = (t) => { d.push(t - v); v = t; if (t - t0 < s * 1000) requestAnimationFrame(f); else { d.shift(); d.sort((a, b) => a - b); ok({ bilder: d.length, mittel: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: +d[d.length - 1].toFixed(1) }); } };
    requestAnimationFrame(f);
  }), sek);
  if (drossel > 1) await c.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  return r;
}
// n Bilder im Abstand ms nebeneinander in eine Datei (Bewegung und Ablauf auf einen Blick). Braucht python3 + Pillow.
export async function streifen(seite, datei, { n = 6, ms = 250, breite = 300 } = {}) {
  const { mkdtempSync, writeFileSync } = await import("node:fs"); const { execFileSync } = await import("node:child_process"); const os = await import("node:os");
  const d = mkdtempSync(path.join(os.tmpdir(), "streifen-")); const l = [];
  for (let i = 0; i < n; i += 1) { const p = path.join(d, `${i}.png`); writeFileSync(p, await seite.screenshot()); l.push(p); await seite.waitForTimeout(ms); }
  execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nb=int(sys.argv[2]);I=[Image.open(p).convert('RGB') for p in sys.argv[3:]]\nI=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]\ns=Image.new('RGB',(b*len(I),I[0].size[1]))\n[s.paste(i,(k*b,0)) for k,i in enumerate(I)]\ns.save(sys.argv[1])", datei, String(breite), ...l]);
}
