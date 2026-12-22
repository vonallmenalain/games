// Grossaufnahme um den Fuchs: node .bau/nah.mjs <ziel> <saat> <t…>
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const [ziel, saat, zeiten, halb = "150"] = process.argv.slice(2);
const { seite } = await oeffne("fuchs", { w: 390, h: 844, dpr: 3, port: 4328 });
await seite.evaluate((s) => { const L = window.LernappFuchs; L.halte(s); }, Number(saat));
await seite.waitForTimeout(400);
const l = []; let i = 0; const H = Number(halb);
for (const t of zeiten.split(",")) {
  const p0 = await seite.evaluate((ziel) => {
    const L = window.LernappFuchs, S = () => L.state.S;
    if (ziel !== "start") { const an = ziel.endsWith("h"); L.autopilot({ weit: 0.75, tiefe: 0.9 }); L.losGehts(); let n = 0; while (S().ms < parseFloat(ziel) * 1000 && !S().aus && n < 9000) { L.takt(0.0165); n += 1; if (n % 40 === 0) L.zeichnen(); } if (an) { let k = 0; while (S().f.hak <= 0.1 && !S().aus && k < 900) { L.takt(0.0165); k += 1; } } } else for (let k = 0; k < 40; k += 1) L.takt(0.033);
    L.zeichnen(); const b = L.bildVon(L.state.fuchs.x, L.state.fuchs.y); return b;
  }, t);
  const c = (v, a, b) => Math.max(a, Math.min(b, v));
  const p = `${ziel}-${i}.png`; i += 1;
  await seite.screenshot({ path: p, animations: "disabled", clip: { x: c(p0.x - H, 0, 390 - 2 * H), y: c(p0.y - H, 0, 844 - 2 * H), width: 2 * H, height: 2 * H } });
  l.push(p);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB').resize((760,760)) for p in sys.argv[2:]]\ns=Image.new('RGB',(760*len(I),760))\n[s.paste(i,(k*760,0)) for k,i in enumerate(I)]\ns.save(sys.argv[1])", `${ziel}.png`, ...l]);
await ende();
