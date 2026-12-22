// Andere Formate, die Zeichen für Neue, die Tafel und die Figur gross.
import path from "node:path"; import os from "node:os";
const BP = "/tmp/claude-0/s/355052759298/scratchpad/bauplan";
const { oeffne, ende } = await import(`${BP}/seite.mjs`);
import { writeFileSync, mkdtempSync } from "node:fs"; import { execFileSync } from "node:child_process";
const O = process.argv[2]; const d = mkdtempSync(path.join(os.tmpdir(), "jhz-")); const L = [];
const lauf = (seite, s, pilot) => seite.evaluate(([s, pilot]) => { const J = window.LernappJahreszeiten; window.requestAnimationFrame = () => 0; J.halte(11); document.querySelector(".cm-bar-left .cm-icon-again").click(); J.autopilot(pilot); J.losGehts(); for (let t = 0; t < s; t += 0.01) { J.takt(0.01); J.vorratTakt(); } J.zeichnen(); }, [s, pilot]);
const nimm = async (seite, breite) => { const p = path.join(d, `${L.length}.png`); writeFileSync(p, await seite.screenshot()); L.push(p); void breite; };
for (const [w, h, pil, s] of [[360, 640, false, 1.6], [360, 640, true, 26], [820, 1180, true, 38], [844, 390, true, 21]]) {
  const { seite, kontext } = await oeffne("jahreszeiten", { w, h, dpr: 1.5, handy: true, port: 4326 });
  await seite.waitForTimeout(400); await lauf(seite, s, pil); await seite.waitForTimeout(500); await nimm(seite); await kontext.close();
}
{ // die Tafel
  const { seite, kontext } = await oeffne("jahreszeiten", { w: 390, h: 844, dpr: 1.5, handy: true, port: 4326 });
  await seite.waitForTimeout(400);
  await seite.evaluate(() => { const J = window.LernappJahreszeiten, st = J.state; J.halte(11); document.querySelector(".cm-bar-left .cm-icon-again").click(); J.autopilot(true); J.losGehts(); for (let i = 0; i < 9000 && !st.endet; i += 1) { if (st.S.x > 160) J.autopilot(false); J.takt(0.01); if (i % 2) J.vorratTakt(); } });
  await seite.waitForSelector(".cm-result-score", { timeout: 6000 }).catch(() => {}); await seite.waitForTimeout(1500); await nimm(seite); await kontext.close();
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nI=[i.resize((i.size[0]*760//i.size[1],760),Image.LANCZOS) if i.size[1]>i.size[0] else i.resize((900,i.size[1]*900//i.size[0]),Image.LANCZOS) for i in I]\ns=Image.new('RGB',(sum(i.size[0]+6 for i in I),760))\nx=0\nfor i in I: s.paste(i,(x,0)); x+=i.size[0]+6\ns.save(sys.argv[1])", `${O}/k.png`, ...L]);
{ // die Figur gross
  const { seite } = await oeffne("jahreszeiten", { w: 1000, h: 640, dpr: 1.6, handy: false, port: 4326 });
  await seite.waitForTimeout(400); const F = [];
  for (const [s] of [[2.0], [2.12], [2.24], [3.0], [3.15], [4.3], [4.42], [4.54]]) { await lauf(seite, s, true); const r = await seite.evaluate(() => { const J = window.LernappJahreszeiten, c = document.querySelector(".jhz-canvas").getBoundingClientRect(), p = J.bildVon(J.state.S.x, J.state.S.y); return { x: c.left + p.x, y: c.top + p.y }; }); const p = path.join(d, `f${F.length}.png`); writeFileSync(p, await seite.screenshot({ clip: { x: Math.max(0, r.x - 110), y: Math.max(0, r.y - 170), width: 230, height: 210 } })); F.push(p); }
  execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nb,h=I[0].size\ns=Image.new('RGB',((b+4)*4,(h+4)*2))\nfor k,i in enumerate(I): s.paste(i,((k%4)*(b+4),(k//4)*(h+4)))\ns.save(sys.argv[1])", `${O}/f.png`, ...F]);
}
await ende(); process.exit(0);
