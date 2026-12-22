// Vergleich: gleich grosse Bilder von Motte und zwei WebGL-Spielen, die beim Nutzer schon laufen (Software-Raster)
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
for (const [seitenName, glob, los] of [["motte", "LernappMotte", 1], ["duenneseis", "LernappDuennesEis", 1], ["schwarm", "LernappSchwarm", 1]]) {
  const { seite, kontext } = await oeffne(seitenName, { w: 390, h: 844, dpr: 1, handy: true, port: 4322 });
  await seite.waitForFunction((g) => window[g]?.view?.cssW > 0, glob, { timeout: 20000 });
  await seite.waitForTimeout(400);
  const r = await seite.evaluate(async ({ glob }) => {
    window.requestAnimationFrame = () => 0;
    const H = window[glob]; H.view.fest = true; H.halte?.(7919); document.querySelector(".cm-bar-left .cm-icon-again")?.click(); H.losGehts?.();
    const c = [...document.querySelectorAll("canvas")].find((x) => x.getContext("webgl2") || x.getContext("webgl"));
    const gl = c.getContext("webgl2") || c.getContext("webgl"), px = new Uint8Array(4), l = [];
    for (let i = 0; i < 30; i += 1) { H.takt(1 / 60); const t = performance.now(); (H.zeichnen || H.bildNeu || (() => {}))(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); }
    l.sort((a, b) => a - b);
    return { art: Boolean(H.zeichnen), pw: H.view.pw, ph: H.view.ph, mitte: +l[15].toFixed(1), p90: +l[27].toFixed(1) };
  }, { glob });
  console.log(seitenName, JSON.stringify(r));
  await kontext.close();
}
await ende();
