// Bilder zu bestimmten Spielzeiten: node .bau/bild.mjs <ziel> <hoch|quer|klein|tablet> <saat> <t1,t2,…> [suche]
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const [ziel, form, saat, zeiten, suche = ""] = process.argv.slice(2);
const G = { hoch: { w: 390, h: 844, dpr: 2 }, quer: { w: 1440, h: 900, dpr: 1, handy: false }, klein: { w: 360, h: 640, dpr: 2 }, tablet: { w: 820, h: 1180, dpr: 1 } }[form];
const { seite } = await oeffne("fuchs", { ...G, port: 4328, suche });
await seite.evaluate((s) => { const L = window.LernappFuchs; if (s > 0) { L.halte(s); document.querySelector("[data-neu], .cm-restart")?.click?.(); } }, Number(saat));
await seite.waitForTimeout(500);
const dateien = [];
let i = 0;
for (const t of zeiten.split(",")) {
  const e = await seite.evaluate((ziel) => {
    const L = window.LernappFuchs, S = () => L.state.S;
    if (ziel === "start") { for (let k = 0; k < 40; k += 1) L.takt(0.033); L.zeichnen(); return "start"; }
    const tod = ziel === "tod";
    L.autopilot(L.state.autopilot || { weit: 0.75, tiefe: 0.9 }); L.losGehts();
    const bis = tod ? 1e9 : Number(ziel) * 1000; let n = 0;
    while (S().ms < bis && !S().aus && n < 9000) { L.takt(0.0165); n += 1; }
    if (tod) { L.autopilot(false); L.lenke(0); while (!S().aus && n < 20000) { L.takt(0.0165); n += 1; } for (let k = 0; k < 18; k += 1) L.takt(0.033); }
    L.zeichnen();
    return `${(S().ms / 1000).toFixed(1)} s, ${S().punkte} P, ${S().ko} KO, ${S().aus ? S().grund : "lebt"}, Bilder ${L.bild().figuren}/${L.bild().schatten}`;
  }, t);
  const p = `${ziel}-${i}.png`; i += 1;
  await seite.screenshot({ path: p, animations: "disabled" });
  console.log(t, e);
  dateien.push(p);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nI=[Image.open(p).convert('RGB') for p in sys.argv[2:]]\nh=min(1100,I[0].size[1])\nI=[i.resize((i.size[0]*h//i.size[1],h)) for i in I]\ns=Image.new('RGB',(sum(i.size[0] for i in I),h))\nx=0\nfor i in I:\n  s.paste(i,(x,0)); x+=i.size[0]\ns.save(sys.argv[1])", `${ziel}.png`, ...dateien]);
if (fehler.length) console.log("FEHLER", fehler.length);
await ende();
