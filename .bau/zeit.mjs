import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [w, h, dpr, suche, wie] of [[390, 844, 3, "", "webgl"], [1440, 900, 2, "", "webgl"], [390, 844, 3, "?ohne-webgl=1", "2d"], [1440, 900, 2, "?ohne-webgl=1", "2d"]]) {
  const { seite, kontext } = await oeffne("motte", { w, h, dpr, handy: w < 900, port: 4322, suche });
  await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0, null, { timeout: 20000 });
  const r = await seite.evaluate(async () => {
    window.requestAnimationFrame = () => 0; window.setTimeout = () => 0;
    const H = window.LernappMotte, st = H.state; H.view.fest = true; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
    H.autopilot({ lese: 40, mut: 200 }); H.losGehts();
    const c = document.querySelector(".mot-canvas"), gl = H.mitWebgl ? c.getContext("webgl2") : null, g = gl ? null : c.getContext("2d");
    const px = new Uint8Array(4);
    const fertig = () => (gl ? gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) : g.getImageData(0, 0, 1, 1));
    const js = [], ganz = []; let n = 0, schlimm = [];
    while (!st.endet && st.S.ms < 74000) {
      const takt0 = performance.now(); H.takt(1 / 60); const takt = performance.now() - takt0; n += 1;
      if (n % 45 === 0) { const t = performance.now(); H.zeichnen(); const t1 = performance.now(); fertig(); const t2 = performance.now(); js.push(t1 - t + takt); ganz.push(t2 - t); if (t1 - t + takt > 12) schlimm.push([Math.round(st.S.ms), Math.round(t1 - t + takt)]); }
    }
    const m = (l) => { l = l.slice(3).sort((a, b) => a - b); return [l.reduce((a, b) => a + b, 0) / l.length, l[Math.floor(l.length * 0.95)], l[l.length - 1]].map((v) => +v.toFixed(1)); };
    return { pw: H.view.pw, ph: H.view.ph, js: m(js), ganz: m(ganz), bilder: js.length, ms: st.S.ms, schlimm: schlimm.slice(0, 6) };
  });
  console.log(wie, w, h, dpr, JSON.stringify(r));
  await kontext.close();
}
await ende();
