// Ein Ablauf Bild um Bild: node .bau/film.mjs <aus.png> <was> <w> <h> <n> <msJeBild> [saat] [breite]
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync, mkdtempSync } from "node:fs"; import { execFileSync } from "node:child_process"; import os from "node:os"; import path from "node:path";
const [aus, was, w, h, n, ms, saat = "7", breite = "300"] = process.argv.slice(2);
const { seite } = await oeffne("roesselsprung", { w: +w, h: +h, dpr: 1, handy: +w < 1000, port: 4327 });
await seite.waitForFunction(() => window.LernappRoesselsprung?.view.cssW > 0, null, { timeout: 20000 });
await seite.evaluate(({ was, saat }) => {
  // Die Zeit steht: Nur takt() bewegt noch etwas.
  window.requestAnimationFrame = () => 0;
  const R = window.LernappRoesselsprung, s = R.state;
  R.halte(saat);
  document.querySelector(".cm-bar-left .cm-icon-again")?.click();
  R.guete(1);
  if (was === "start") { s.phase; return; }
  for (let i = 0; i < 60; i += 1) R.takt(1 / 60);
  R.autopilot(true); R.losGehts();
  let i = 0;
  const lauf = (bis) => { while (!bis() && i < 40000 && !s.endet) { R.takt(1 / 60); i += 1; } };
  const [art, zahl] = was.split("=");
  if (art === "reihe") lauf(() => s.S.hoch >= +zahl);
  if (art === "schlag") lauf(() => s.truemmer.some((x) => !x.sturz) && s.S.hoch > +zahl);
  if (art === "koenig") { lauf(() => s.S.geschlagen.k > 0); }
  if (art === "kante") { lauf(() => s.S.hoch >= +zahl); R.autopilot(false); lauf(() => s.S.kante > s.S.r - 0.7); }
  if (art === "tod") {
    lauf(() => s.S.hoch >= +zahl && !s.S.zug);
    R.autopilot(false);
    // Auf ein bedrohtes Feld springen, sobald es eines gibt.
    const { kern } = R;
    let k = -1;
    const P2 = R.pilot.pilotNeu({});
    for (let j = 0; j < 4000 && k < 0; j += 1) { if (!s.S.zug && !s.S.schlange.length) { for (let q = 0; q < 4; q += 1) { const c = s.S.c + kern.SPRUENGE[q][0], r = s.S.r + kern.SPRUENGE[q][1]; if (kern.da(s.S, c, r) === 1 && !kern.sicher(s.S, c, r)) k = q; } if (k < 0) { const g = R.pilot.pilotTipp(P2, s.S); if (g >= 0) R.tippe(g); } } if (k < 0) R.takt(1 / 60); }
    R.tippe(k);
  }
}, { was, saat: +saat });
const d = mkdtempSync(path.join(os.tmpdir(), "film-")); const l = [];
for (let i = 0; i < +n; i += 1) {
  await seite.evaluate((ms) => { const R = window.LernappRoesselsprung; let r = ms / 1000; while (r > 1e-6) { const x = Math.min(r, 1 / 60); R.takt(x); r -= x; } R.zeichnen(); }, +ms);
  const p = path.join(d, `${i}.png`); writeFileSync(p, await seite.screenshot()); l.push(p);
}
execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\nb=int(sys.argv[2]);I=[Image.open(p).convert('RGB') for p in sys.argv[3:]]\nI=[i.resize((b,i.size[1]*b//i.size[0])) for i in I]\nk=min(len(I),max(1,1800//b));z=-(-len(I)//k);h=I[0].size[1]\ns=Image.new('RGB',(b*k,h*z))\n[s.paste(i,((j%k)*b,(j//k)*h)) for j,i in enumerate(I)]\ns.save(sys.argv[1])", aus, breite, ...l]);
await ende();
