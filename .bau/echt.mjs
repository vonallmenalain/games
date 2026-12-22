// Echte Bildabstände mit laufender Schleife (Software-Raster), mit und ohne GL
import { oeffne, ende, bildzeit, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [name, w, h, dpr, handy, ohne] of [["hoch gl", 390, 844, 3, true, 0], ["hoch gemalt", 390, 844, 3, true, 1], ["quer gemalt", 1440, 900, 2, false, 1]]) {
  const { seite, kontext } = await oeffne("kaleidoskop", { w, h, dpr, handy, port: 4324, vorher: ohne ? "window.__kalOhneGL = true;" : null });
  await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0);
  await seite.evaluate(() => { const H = window.LernappKaleidoskop; H.halte(4711); H.autopilot({ v: 26, takt: 4, luft: 14 }); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.losGehts(); });
  await seite.waitForTimeout(ohne ? 500 : 6000);
  const b = await bildzeit(seite, 6);
  console.log(name, JSON.stringify(b), JSON.stringify(await seite.evaluate(() => { const H = window.LernappKaleidoskop, G = H.glas(); return { art: G.art, stufe: G.stufe, lang: G.zuLangsam, n: H.state.S.n, vw: H.view.pw }; })));
  if (!ohne) { await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click()); await seite.waitForTimeout(500); console.log(await seite.evaluate(() => window.LernappKaleidoskop.glas().art)); }
  await kontext.close();
}
console.log(fehler);
await ende();
