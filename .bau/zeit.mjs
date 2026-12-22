// Bildzeit: node .bau/zeit.mjs <w> <h> <dpr> <handy> – je Blatt 90 Bilder, mit erzwungenem Rastern.
const { oeffne, ende } = await import("/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs");
const [w, h, dpr, handy] = process.argv.slice(2);
const { seite } = await oeffne("musketier", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4323 });
await seite.waitForFunction(() => window.LernappMusketier?.state.S && window.LernappMusketier.view.cssW > 0);
console.log(await seite.evaluate(() => {
  const H = window.LernappMusketier, st = H.state, aus = [];
  H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
  const g = document.querySelector(".mus-canvas").getContext("2d");
  const bild = () => { const t = performance.now(); H.takt(1 / 60); H.zeichnen(); g.getImageData(0, 0, 1, 1); return performance.now() - t; };
  for (let i = 0; i < 30; i++) bild(); H.autopilot({ spaet: 30 }); H.losGehts();
  for (const T of [6, 25, 31, 42, 66, 87, 106, 122]) {
    let mx = 0; while (st.S.ms < T * 1000 && !st.endet) { H.takt(1 / 60); if (st.S.ms > (T - 0.5) * 1000) bild(); else if (st.blatt !== window.__b) { window.__b = st.blatt; bild(); } else if ((window.__n = (window.__n || 0) + 1) % 10 === 0) H.zeichnen(); }
    const l = []; for (let i = 0; i < 80; i++) l.push(bild()); l.sort((a, b) => a - b);
    aus.push(`${T}s Blatt ${st.blatt}: Mittel ${(l.reduce((a, b) => a + b) / l.length).toFixed(1)} p95 ${l[76].toFixed(1)} max ${l[79].toFixed(1)}`);
  }
  return `dpr ${H.view.dpr} ${H.view.W}x${H.view.H}\n` + aus.join("\n");
}));
// Blätter malen
console.log(await seite.evaluate(() => { const H = window.LernappMusketier; return H.malzeit ? JSON.stringify(H.malzeit()) : ""; }));
await ende();
