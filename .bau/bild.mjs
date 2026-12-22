// Bilder: node .bau/bild.mjs <ziel.png> w h dpr handy s1 s2 … (Sekunden im Lauf; «start» = Startbild als Streifen)
import path from "node:path";
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende } = await import(`${BP}/seite.mjs`);
import { writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
const [ziel, w, h, dpr, handy, ...zeiten] = process.argv.slice(2);
const { seite } = await oeffne("jahreszeiten", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4326 });
await seite.waitForTimeout(500);
const d = mkdtempSync(path.join(os.tmpdir(), "jhz-")); const L = [];
const nimm = async () => { const p = path.join(d, `${L.length}.png`); writeFileSync(p, await seite.screenshot()); L.push(p); };
const saat = Number(process.env.SAAT || 5);
await seite.evaluate((s) => { const J = window.LernappJahreszeiten; J.halte(s); document.querySelector("#jhz-stage"); }, saat);
let jetzt = 0, laeuft = false;
for (const z of zeiten) {
  if (z.startsWith("b")) { await seite.waitForTimeout(Number(z.slice(1))); await nimm(); continue; }
  if (!laeuft) { await seite.evaluate(() => { const J = window.LernappJahreszeiten; J.autopilot(true); J.losGehts(); }); laeuft = true; }
  const s = Number(z);
  await seite.evaluate(([s, jetzt]) => {
    const J = window.LernappJahreszeiten;
    const raf = window.requestAnimationFrame; window.__raf ||= raf; window.requestAnimationFrame = () => 0;
    for (let t = jetzt; t < s - 1e-6; t += 0.016) { J.takt(Math.min(0.016, s - t)); if (t > s - 0.6) { J.vorratTakt(); J.vorratTakt(); } }
    for (let i = 0; i < 40; i += 1) J.vorratTakt();
    J.zeichnen();
  }, [s, jetzt]);
  jetzt = s;
  await nimm();
}
const info = await seite.evaluate(() => { const S = window.LernappJahreszeiten.state.S; return { x: S.x, p: S.punkte, aus: S.aus, wie: S.verlust?.wie, ms: S.ms }; });
console.log(JSON.stringify(info));
const breite = Number(process.env.BREITE || 390);
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nb=int(sys.argv[2]);I=[Image.open(p).convert('RGB') for p in sys.argv[3:]]\nI=[i.resize((b,i.size[1]*b//i.size[0]),Image.LANCZOS) for i in I]\ns=Image.new('RGB',((b+6)*len(I),I[0].size[1]))\nfor k,i in enumerate(I): s.paste(i,(k*(b+6),0))\ns.save(sys.argv[1])", ziel, String(breite), ...L]);
await ende();
process.exit(0);
