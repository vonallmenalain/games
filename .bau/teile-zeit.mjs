import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
{
  const { seite, kontext } = await oeffne("roesselsprung", { w: 390, h: 844, dpr: 1, handy: true, port: 4327 });
  await seite.waitForFunction(() => window.LernappRoesselsprung?.view.cssW > 0);
  const r = await seite.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    const R = window.LernappRoesselsprung, s = R.state, gl = document.querySelector(".rsp-canvas").getContext("webgl2"), px = new Uint8Array(4);
    R.halte(7); document.querySelector(".cm-bar-left .cm-icon-again")?.click(); R.guete(1); R.autopilot(true); R.losGehts();
    while (s.S.hoch < 20) R.takt(1 / 60);
    const a0 = gl.drawArrays.bind(gl), i0 = gl.drawArraysInstanced.bind(gl);
    let weg = () => false;
    gl.drawArrays = (m, o, n) => { if (!weg("a", n)) a0(m, o, n); };
    gl.drawArraysInstanced = (m, o, n, k) => { if (!weg("i", n)) i0(m, o, n, k); };
    const mess = (f) => { weg = f; let t = 0; for (let i = 0; i < 12; i += 1) { const a = performance.now(); R.zeichnen(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i > 1) t += performance.now() - a; } return +(t / 10).toFixed(1); };
    return { alles: mess(() => false), ohneHimmel: mess((a, n) => a === "a" && n === 3), ohneBrett: mess((a, n) => a === "i" && n > 6), ohneFiguren: mess((a, n) => a === "a" && n > 3), ohnePferd: mess((a, n) => n > 15000), nichts: mess(() => true) };
  });
  console.log("rsp", JSON.stringify(r));
  await kontext.close();
}
for (const [name, glob] of [["duenneseis", "LernappDuennesEis"], ["schwarm", "LernappSchwarm"], ["roesselsprung", "LernappRoesselsprung"]]) {
  const { seite, kontext } = await oeffne(name, { w: 390, h: 844, dpr: 1, handy: true, port: 4327 });
  await seite.waitForTimeout(1200);
  const r = await seite.evaluate(() => new Promise((ok) => { const d = []; let v = performance.now(); const t0 = v; const f = (t) => { d.push(t - v); v = t; if (t - t0 < 5000) requestAnimationFrame(f); else ok(+(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1)); }; requestAnimationFrame(f); }));
  console.log(name, "Bildabstand", r);
  await kontext.close();
}
await ende();
