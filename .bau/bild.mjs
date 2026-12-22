// Bilder zum Anschauen: node .bau/bild.mjs <ordner> <liste>  (liste: name:w:h:dpr:reihe:saat[:zweid][:tod], mit Komma)
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const [ordner, liste] = process.argv.slice(2);
for (const e of liste.split(",")) {
  const [name, w, h, dpr, reihe, saat, ...rest] = e.split(":");
  const { seite, kontext } = await oeffne("roesselsprung", { w: +w, h: +h, dpr: +dpr, handy: +w < 1000, port: 4327 });
  const t0 = Date.now();
  await seite.waitForFunction(() => window.LernappRoesselsprung?.view.cssW > 0, null, { timeout: 20000 });
  const r = await seite.evaluate(({ reihe, saat, dpr, rest }) => {
    const R = window.LernappRoesselsprung, s = R.state;
    R.halte(saat);
    if (rest.includes("zweid")) R.zweid();
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    R.guete(dpr);
    if (reihe < 0) { for (let i = 0; i < -reihe; i += 1) R.takt(1 / 60); R.zeichnen(); return { art: R.bildArt() }; }
    R.autopilot(true);
    R.losGehts();
    let n = 0;
    while (s.S.hoch < reihe && !s.endet && n < 30000) { R.takt(1 / 60); n += 1; }
    if (rest.includes("tod")) { R.autopilot(false); while (!s.endet && n < 60000) { R.takt(1 / 60); n += 1; } for (let i = 0; i < 22; i += 1) R.takt(1 / 60); }
    else for (let i = 0; i < 14; i += 1) R.takt(1 / 60);
    const t = performance.now();
    R.zeichnen();
    return { art: R.bildArt(), hoch: s.S.hoch, grund: s.grund, ms: s.S.ms, punkte: s.punkte, js: +(performance.now() - t).toFixed(1) };
  }, { reihe: +reihe, saat: +saat, dpr: +dpr, rest });
  await seite.screenshot({ path: `${ordner}/${name}.png` });
  console.log(name, JSON.stringify(r), `${Date.now() - t0} ms`);
  await kontext.close();
}
await ende();
