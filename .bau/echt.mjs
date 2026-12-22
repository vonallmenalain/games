// In Echtzeit, mit echten Fingern/Tasten: Start, die ersten Gegner, Tod, Tafel.
const { oeffne, ende, fehler } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const [name, w, h, dpr, handy, saat, denk = "300", max = "14"] = process.argv.slice(2);
const { seite } = await oeffne("musketier", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4323 });
const D = "/tmp/claude-0/s/355052759298/scratchpad/mus";
await seite.waitForFunction(() => window.LernappMusketier?.state.S);
await seite.evaluate((s) => { window.LernappMusketier.halte(s); document.querySelector(".cm-bar-left .cm-icon-again").click(); }, +saat);
await seite.waitForTimeout(250); await seite.screenshot({ path: `${D}/${name}-e0.png` });
await seite.waitForTimeout(1200); await seite.screenshot({ path: `${D}/${name}-e1.png` });
const tipp = async (d) => { if (handy === "1") await seite.touchscreen.tap(d < 0 ? w * 0.25 : w * 0.75, h * 0.6); else await seite.keyboard.press(d < 0 ? "a" : "ArrowRight"); };
await tipp(1);
const t0 = Date.now(); let bild = 2;
while (Date.now() - t0 < max * 1000) {
  const d = await seite.evaluate((denk) => { const H = window.LernappMusketier, S = H.state.S; if (H.state.endet) return 9; return H.kern.pilot(S, denk - 40); }, +denk);
  if (d === 9) break; if (d) await tipp(d);
  if (Date.now() - t0 > (bild - 1) * 3500) { await seite.screenshot({ path: `${D}/${name}-e${bild}.png` }); bild++; }
  await seite.waitForTimeout(8);
}
await seite.waitForFunction(() => window.LernappMusketier.state.endet, null, { timeout: 9000 });
await seite.waitForTimeout(500); await seite.screenshot({ path: `${D}/${name}-e8.png` });
await seite.waitForTimeout(2200); await seite.screenshot({ path: `${D}/${name}-e9.png` });
console.log(await seite.evaluate(() => { const s = window.LernappMusketier.state; return JSON.stringify({ ms: Math.round(s.S.ms), p: s.punkte, grund: s.S.grund, fehl: s.S.fehl, tipps: s.S.tipps, phase: s.phase }); }), "Fehler", fehler.length);
await ende();
