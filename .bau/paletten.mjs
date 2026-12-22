import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync } from "node:fs";
const O = "/tmp/claude-0/s/355052759298/scratchpad/kal";
const { seite } = await oeffne("kaleidoskop", { w: 420, h: 420, dpr: 1, handy: true, port: 4324 });
await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0);
await seite.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (String(f).includes("messen()") ? 0 : raf(f)); });
await seite.waitForTimeout(120);
await seite.addStyleTag({ content: ".cm-bar, .kal-prompt, .gz-pillen, .kal-canvas { opacity: 0 !important }" });
for (let n = 1; n <= 12; n += 1) {
  await seite.evaluate((n) => { const H = window.LernappKaleidoskop, S = H.state.S; const G = H.glas(); G.stufe.fest = 1.5; H.messen(); G.messen(); H.state.S.st.n = n; S.st.k = [1,2,2,3,2,3,2,4,3,2,3,4][n-1]; G.basis = n * 1.37; for (let i = 0; i < 30; i += 1) H.takt(1 / 60); H.zeichnen(); }, n);
  writeFileSync(`${O}/pal-${n}.png`, await seite.screenshot());
}
await ende();
