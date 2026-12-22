// Bilder an bestimmten Stellen: node .bau/schau.mjs <aus.png> <w> <h> <dpr> <stelle …>
//   stelle: start | s<Sekunden> | k<Stockwerk> | tod | einflug
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const [aus, w, h, dpr, ...st] = process.argv.slice(2);
const { seite } = await oeffne("klavierzuegler", { w: +w, h: +h, dpr: +dpr, handy: +w < 1000, port: 4320, suche: process.env.SUCHE || "", vorher: () => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { if (window.__halt) { window.__spaeter = f; return 0; } return r(f); }; } });
const l = [];
let n = 0;
const klick = async () => { await seite.evaluate(() => { window.__halt = true; }); await seite.waitForTimeout(80); const p = `${aus}.${n++}.png`; writeFileSync(p, await seite.screenshot()); l.push(p); await seite.evaluate(() => { window.__halt = false; const f = window.__spaeter; window.__spaeter = null; if (f) window.requestAnimationFrame(f); }); };
await seite.waitForTimeout(300);
await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7); });
for (const s of st) {
  const t0 = Date.now();
  if (s === "einflug") { await seite.waitForTimeout(150); await klick(); continue; }
  const info = await seite.evaluate((s) => {
    const H = window.LernappKlavierzuegler;
    H.state.einflug = 0;
    if (s === "start") { for (let i = 0; i < 60; i += 1) H.takt(1 / 60); H.zeichnen(); return "start"; }
    H.autopilot(true); if (H.state.phase === "bereit") H.losGehts();
    const S = () => H.state.S;
    if (s[0] === "k") { const k = +s.slice(1); let i = 0; while (!S().aus && H.kern.stockBei(H.kern.mitte(S())) < k && i++ < 30000) { H.takt(1 / 60); if (i % 20 === 0) H.zeichnen(); } }
    else if (s[0] === "s") { const t = +s.slice(1); while (!S().aus && S().ms < t * 1000) H.takt(1 / 60); }
    else if (s === "liefer") { let i = 0; while (!S().aus && !S().lieferung && i++ < 6000) H.takt(1 / 60); for (let j = 0; j < 34; j += 1) H.takt(1 / 60); }
    else if (s.startsWith("tod")) { H.autopilot(false); const x = +(s.slice(3) || 0); if (x) { const F = S(); F.x = 3.2 * x; F.v = 2 * x; for (let j = 0; j < 30; j += 1) H.takt(1 / 60); } else { let i = 0; while (!S().aus && i++ < 4000) H.takt(1 / 60); for (let j = 0; j < 32; j += 1) H.takt(1 / 60); } }
    for (let i = 0; i < 40; i += 1) H.zeichnen();
    return `${s}: k${H.kern.stockBei(H.kern.mitte(S()))} ${S().stueck} ms${S().ms} p${S().punkte} ${S().verlust?.wie || ""}`;
  }, s);
  console.log(info, Date.now() - t0, "ms");
  await klick();
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nb=min(I[0].size[0],int(1900/len(I)))\nI=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]\ns=Image.new('RGB',(b*len(I),I[0].size[1]))\n[s.paste(i,(k*b,0)) for k,i in enumerate(I)]\ns.save(sys.argv[1])", aus, ...l]);
await ende();
if (fehler.length) { console.log("FEHLER", fehler.length); process.exit(1); }
