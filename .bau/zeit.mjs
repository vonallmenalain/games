// Zeit je Bild: JS allein (Aufrufe) und mit Rastern (readPixels erzwingt es). Software-Raster!
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [w, h, dpr] of [[390, 844, 1], [390, 844, 2], [1440, 900, 1]]) {
  const { seite, kontext } = await oeffne("roesselsprung", { w, h, dpr, handy: w < 1000, port: 4327 });
  await seite.waitForFunction(() => window.LernappRoesselsprung?.view.cssW > 0);
  const r = await seite.evaluate((dpr) => {
    window.requestAnimationFrame = () => 0;
    const R = window.LernappRoesselsprung, s = R.state, gl = document.querySelector(".rsp-canvas").getContext("webgl2"), px = new Uint8Array(4);
    R.halte(7); document.querySelector(".cm-bar-left .cm-icon-again")?.click(); R.guete(dpr); R.autopilot(true); R.losGehts();
    const js = [], ganz = [], tk = [], ohne = [];
    for (const reihe of [20, 60, 110, 150]) {
      while (s.S.hoch < reihe && !s.endet) R.takt(1 / 60);
      for (let i = 0; i < 25; i += 1) {
        const a = performance.now(); R.takt(1 / 60); const b = performance.now(); R.zeichnen(); const c = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const d = performance.now();
        tk.push(b - a); js.push(c - b); ganz.push(d - a);
      }
      R.spiegel(false); for (let i = 0; i < 6; i += 1) { const a = performance.now(); R.takt(1 / 60); R.zeichnen(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ohne.push(performance.now() - a); } R.spiegel(true);
    }
    const m = (l) => { const q = [...l].sort((a, b) => a - b); return `${(l.reduce((a, b) => a + b, 0) / l.length).toFixed(1)}/${q[Math.floor(q.length * 0.95)].toFixed(1)}/${q[q.length - 1].toFixed(1)}`; };
    return { takt: m(tk), js: m(js), ganz: m(ganz), ohneSpiegel: m(ohne), gl: gl.getParameter(gl.RENDERER) };
  }, dpr);
  console.log(w, h, dpr, JSON.stringify(r));
  await kontext.close();
}
await ende();
