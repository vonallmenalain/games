import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const lauf = async (name, opt) => {
  const { seite, kontext } = await oeffne("klavierzuegler", { w: 390, h: 844, dpr: opt.dpr || 1, handy: true, port: 4320, suche: `?v=${JSON.stringify(opt)}`, vorher: () => {
    const opt = JSON.parse(new URLSearchParams(location.search).get("v") || "{}");
    window.requestAnimationFrame = ((r) => (f) => (window.__halt ? 0 : r(f)))(window.requestAnimationFrame.bind(window));
    const gc = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (a, o) { if (a === "webgl2" && opt.ohneAA) o = { ...o, antialias: false }; return gc.call(this, a, o); };
    if (opt.ohneAF) WebGL2RenderingContext.prototype.texParameterf = function () {};
  } });
  await seite.waitForTimeout(200);
  console.log(name, JSON.stringify(await seite.evaluate((opt) => {
    window.__halt = true;
    const H = window.LernappKlavierzuegler, gl = document.querySelector(".klz-canvas").getContext("webgl2");
    H.guete(opt.guete || 1); H.halte(7); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.state.einflug = 0; H.autopilot(true); H.losGehts();
    const px = new Uint8Array(4), l = [];
    for (let i = 0; i < 40; i += 1) { for (let j = 0; j < 40; j += 1) H.takt(1 / 60); H.zeichnen(); H.zeichnen(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t = performance.now(); H.zeichnen(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); }
    l.sort((a, b) => a - b); return { median: +l[20].toFixed(1), max: +l[39].toFixed(1), k: H.state.S.kE };
  }, opt)));
  await kontext.close();
};
await lauf("wie gebaut", {}); await lauf("ohne Kantenglättung", { ohneAA: 1 }); await lauf("ohne Anisotropie", { ohneAF: 1 }); await lauf("ohne beides", { ohneAA: 1, ohneAF: 1 }); await lauf("Güte 0.42", { guete: 0.42 });
await ende(); if (fehler.length) process.exit(1);
