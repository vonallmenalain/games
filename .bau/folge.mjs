// Bild für Bild im Lauf: node .bau/folge.mjs ziel.png w h handy s0 n schritt breite saat
import path from "node:path"; import os from "node:os";
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende } = await import(`${BP}/seite.mjs`);
import { writeFileSync, mkdtempSync } from "node:fs"; import { execFileSync } from "node:child_process";
const [ziel, w, h, handy, s0, n, schritt, breite, saat = 21] = process.argv.slice(2);
const { seite } = await oeffne("jahreszeiten", { w: +w, h: +h, dpr: 1, handy: handy === "1", port: 4326 });
await seite.waitForTimeout(400);
await seite.evaluate(([s0, saat]) => { const J = window.LernappJahreszeiten; window.requestAnimationFrame = () => 0; J.halte(saat); document.querySelector(".cm-bar-left .cm-icon-again").click(); J.state.runden = 9; J.state.neuling = false; J.autopilot(true); J.losGehts(); for (let t = 0; t < s0; t += 0.01) { J.takt(0.01); J.vorratTakt(); } }, [+s0, +saat]);
await seite.waitForTimeout(500);
const d = mkdtempSync(path.join(os.tmpdir(), "jhz-")); const L = [];
for (let i = 0; i < +n; i += 1) { await seite.evaluate((s) => { const J = window.LernappJahreszeiten; for (let t = 0; t < s - 1e-6; t += 0.01) { J.takt(0.01); J.vorratTakt(); } J.zeichnen(); }, +schritt); const p = path.join(d, `${i}.png`); writeFileSync(p, await seite.locator(".jhz-canvas").screenshot()); L.push(p); }
const spalten = +w > +h ? 4 : 8;
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nb=int(sys.argv[2]);n=int(sys.argv[3]);I=[Image.open(p).convert('RGB') for p in sys.argv[4:]]\nI=[i.resize((b,i.size[1]*b//i.size[0]),Image.LANCZOS) for i in I]\nh=I[0].size[1]\ns=Image.new('RGB',((b+4)*n,(h+4)*((len(I)+n-1)//n)))\nfor k,i in enumerate(I): s.paste(i,((k%n)*(b+4),(k//n)*(h+4)))\ns.save(sys.argv[1])", ziel, breite, String(spalten), ...L]);
await ende(); process.exit(0);
