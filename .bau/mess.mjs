import { oeffne, ende, bildzeit } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [name, w, h, dpr, handy] of [["hoch", 390, 844, 3, true], ["quer", 1440, 900, 2, false]]) {
  const { seite, kontext } = await oeffne("kaleidoskop", { w, h, dpr, handy, port: 4324 });
  await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0);
  const r = await seite.evaluate(() => {
    const H = window.LernappKaleidoskop, st = H.state;
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (String(f).includes("messen()") ? 0 : raf(f));
    H.halte(4711); document.querySelector(".cm-bar-left .cm-icon-again").click();
    H.autopilot(true); H.losGehts();
    const G = H.glas(), glz = G.zeichnen, gl = G.canvas.getContext("webgl"), px = new Uint8Array(4);
    const cv = document.querySelector(".kal-canvas"), g = cv.getContext("2d");
    const z = [], k = [], gg = [];
    G.zeichnen = () => {};
    const t0 = performance.now();
    while (performance.now() - t0 < 9000 && !st.endet) {
      const a = performance.now(); H.takt(1 / 60); const b = performance.now(); H.zeichnen(); g.getImageData(0, 0, 1, 1); const c = performance.now();
      k.push(b - a); z.push(c - b);
    }
    for (let i = 0; i < 8; i += 1) { const a = performance.now(); glz.call(G); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gg.push(performance.now() - a); }
    G.zeichnen = glz;
    const f = (d) => { d.sort((a, b) => a - b); return { n: d.length, mittel: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), max: +d[d.length - 1].toFixed(1) }; };
    return { stufe: st.S.n, glas: [G.canvas.width, G.canvas.height], flaeche: [cv.width, cv.height], takt: f(k), zeichnen: f(z), glasSoftware: f(gg) };
  });
  console.log(name, JSON.stringify(r));
  await kontext.close();
}
await ende();
