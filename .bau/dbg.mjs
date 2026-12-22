import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync } from "node:fs";
const { seite } = await oeffne("fuchs", { w: 390, h: 844, dpr: 1, port: 4328 });
const r = await seite.evaluate(() => {
  const L = window.LernappFuchs; L.halte(5); L.autopilot({ weit: 0.75, tiefe: 0.9 }); L.losGehts();
  for (let i = 0; i < 200; i += 1) { L.takt(0.0165); L.zeichnen(); }
  const { gl } = L.bild(); const d = L.dbg();
  gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb); const N = d.n, px = new Uint8Array(N * N * 4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let min = 255, max = 0, an = 0; for (let i = 0; i < px.length; i += 4) { min = Math.min(min, px[i]); max = Math.max(max, px[i]); if (px[i] < 100) an += 1; }
  const c = document.createElement("canvas"); c.width = N; c.height = N; const x = c.getContext("2d"), im = x.createImageData(N, N); for (let i = 0; i < px.length; i += 4) { im.data[i] = im.data[i + 1] = im.data[i + 2] = px[i]; im.data[i + 3] = 255; } x.putImageData(im, 0, 0);
  return { min, max, an, err: gl.getError(), buch: d.buch, neu: d.neu, bild: c.toDataURL() };
});
writeFileSync("/tmp/claude-0/s/355052759298/scratchpad/fuchsbilder/spur.png", Buffer.from(r.bild.split(",")[1], "base64")); delete r.bild; console.log(r);
await ende();
