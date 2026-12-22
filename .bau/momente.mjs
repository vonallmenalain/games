// Augenblicke ansehen: node .bau/momente.mjs <ziel> saat:ms,saat:ms … [form]
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const [ziel, liste, form = "hoch"] = process.argv.slice(2);
const G = { hoch: { w: 405, h: 720, dpr: 2 }, quer: { w: 1280, h: 720, dpr: 1, handy: false } }[form]; const l = [];
const { seite } = await oeffne("fuchs", { ...G, port: 4328 });
for (const [i, q] of liste.split(",").entries()) {
  const [saat, ms] = q.split(":").map(Number);
  await seite.evaluate(([saat, ms]) => { const L = window.LernappFuchs, st = L.state; if (!window.__fz) { window.__fz = 1; } L.halte(saat); L.neu(); st.neuling = false; L.autopilot(true); L.losGehts(); let n = 0; while (st.S.ms < ms && !st.endet) { L.takt(1 / 60); n += 1; if (n % 60 === 0 && st.S.ms > ms - 9000) L.zeichnen(); } L.zeichnen(); st.halt = 1e9; }, [saat, ms]);
  await seite.waitForTimeout(150);
  const p = `${ziel}-${i}.png`; await seite.screenshot({ path: p }); l.push(p);
  console.log(q, await seite.evaluate(() => `${window.LernappFuchs.state.S.punkte} ${window.LernappFuchs.state.S.grund}`));
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nh=900\nI=[i.resize((i.size[0]*h//i.size[1],h)) for i in I]\ns=Image.new('RGB',(sum(i.size[0] for i in I),h))\nx=0\nfor i in I:\n  s.paste(i,(x,0)); x+=i.size[0]\ns.save(sys.argv[1])", `${ziel}.png`, ...l]);
await ende();
