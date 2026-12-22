// Bildschirmfotos: node .bau/schau.mjs <name> <w> <h> <dpr> <ms im Lauf,…> [guete]
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const [name, w, h, dpr, zeiten, guete = "1"] = process.argv.slice(2);
mkdirSync("/tmp/claude-0/s/355052759298/scratchpad/tyl", { recursive: true });
const d = `/tmp/claude-0/s/355052759298/scratchpad/tyl/${name}`;
const { seite } = await oeffne("trychler", { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4621 });
await seite.waitForTimeout(400);
await seite.evaluate(([g, saat]) => { const L = window.LernappTrychler; L.guete(+g); L.halte(saat); L.neu(); }, [guete, Number(process.env.SAAT || 7)]);
await seite.waitForTimeout(1500);
for (const z of zeiten.split(",")) {
  if (z === "intro") { await seite.waitForTimeout(1200); writeFileSync(`${d}-intro.png`, await seite.screenshot()); continue; }
  if (z.startsWith("tod")) {
    await seite.evaluate(() => { const L = window.LernappTrychler; L.autopilot(false); });
    await seite.waitForFunction(() => window.LernappTrychler.state.endet, null, { timeout: 30000, polling: 30 });
    await seite.waitForTimeout(Number(z.slice(3)) || 300); writeFileSync(`${d}-tod.png`, await seite.screenshot());
    await seite.waitForTimeout(1800); writeFileSync(`${d}-tafel.png`, await seite.screenshot()); continue;
  }
  // Schnell bis zur Zeit vorrechnen, dann echt weiterlaufen lassen.
  await seite.evaluate((ms) => {
    const L = window.LernappTrychler;
    if (L.state.phase === "bereit") { L.autopilot(L.pilot.STUFEN && {}); L.losGehts(); }
    let n = 0;
    while (L.state.S.ms < ms && !L.state.endet && n < 20000) { L.takt(0.033); n += 1; }
  }, +z);
  await seite.waitForTimeout(260);
  writeFileSync(`${d}-${z}.png`, await seite.screenshot());
  console.log(z, await seite.evaluate(() => { const L = window.LernappTrychler, S = L.state.S; return JSON.stringify({ ms: S.ms, p: S.punkte, f: S.F.length, aus: S.aus, grund: S.grund, gl: L.licht.ok, w: L.licht.w, h: L.licht.h, ort: L.state.ort, s: L.view.s.toFixed(2) }); }));
}
console.log("Fehler:", fehler.length);
await ende();
