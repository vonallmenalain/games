// Echte Bildschleife über jeden Blattwechsel: wie lange rechnet das teuerste Bild?
// node .bau/wechsel.mjs <w> <h> <dpr> <handy>
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const [w, h, dpr, handy, bis = 128] = process.argv.slice(2);
const { seite } = await oeffne("musketier", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S && window.LernappMusketier.view.cssW > 0);
await seite.evaluate(() => {
  const H = window.LernappMusketier, raf = window.requestAnimationFrame.bind(window);
  window.__l = [];
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); window.__l.push([H.state.S.ms / 1000, performance.now() - a, H.state.blatt, H.view.W + "x" + H.view.H]); });
  H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot({ spaet: 30 }); H.losGehts();
});
await seite.waitForFunction((bis) => window.LernappMusketier.state.S.ms > bis * 1000 || window.LernappMusketier.state.endet, +bis, { timeout: 200000 });
console.log(await seite.evaluate(() => {
  const l = window.__l, aus = [`${l.length} Bilder, bis ${l[l.length - 1][0].toFixed(1)} s`];
  for (let b = 1; b < 6; b++) { const i = l.findIndex((x) => x[2] === b); if (i < 0) continue; const um = l.filter((x) => Math.abs(x[0] - l[i][0]) < 1); aus.push(`Wechsel zu Blatt ${b} bei ${l[i][0].toFixed(1)} s: teuerstes Bild ±1 s ${Math.max(...um.map((x) => x[1])).toFixed(1)} ms`); }
  const s = l.filter((x) => x[0] > 0).map((x) => x[1]).sort((a, b) => a - b);
  aus.push(`ganzer Lauf: Mittel ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(1)} p95 ${s[Math.floor(s.length * 0.95)].toFixed(1)} p99 ${s[Math.floor(s.length * 0.99)].toFixed(1)} max ${s[s.length - 1].toFixed(1)}`);
  aus.push("teuerste: " + l.map((x, i) => [...x, i]).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => `${x[0].toFixed(2)} s ${x[1].toFixed(0)} ms (Bild ${x[4]}, Blatt ${x[2]}, ${x[3]})`).join(" · "));
  return aus.join("\n");
}));
await ende();
