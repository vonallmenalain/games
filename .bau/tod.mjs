// node .bau/tod.mjs <name> <art> : ein Streifen des Todes
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const [name = "tod", grund = "funke"] = process.argv.slice(2);
const D = "/tmp/claude-0/s/355052759298/scratchpad/motte";
const { seite } = await oeffne("motte", { w: 390, h: 844, dpr: 2, handy: true, port: 4322 });
await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0, null, { timeout: 15000 });
const t = await seite.evaluate((grund) => {
  const H = window.LernappMotte, st = H.state; H.view.fest = true;
  const echt = window.requestAnimationFrame; 
  window.requestAnimationFrame = () => 0;
  H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
  H.autopilot({ lese: 40, mut: 90 }); H.losGehts();
  const bis = { funke: 24000, feuer: 9000, fledermaus: 12000, flamme: 15600 }[grund];
  while (st.S.ms < bis && !st.endet) H.takt(1 / 60);
  H.autopilot(false);
  const h = document.querySelector("#mot-stage");
  for (let n = 0; n < 1200 && !st.endet; n += 1) {
    const w = Math.atan2(st.S.y, st.S.x);
    if (grund === "feuer") { st.zx = 0; st.zy = 0; } else if (grund === "flamme") { st.zx = Math.cos(w) * 140; st.zy = Math.sin(w) * 140; } else if (grund === "fledermaus") { st.zx = Math.cos(w) * 480; st.zy = Math.sin(w) * 480; } 
    st.bild = n; H.takt(1 / 60);
  }
  H.zeichnen();
  return [st.S.ms, st.grund, st.S.punkte];
}, grund);
console.log(JSON.stringify(t));
const l = [];
for (let i = 0; i < 6; i += 1) {
  const p = `${D}/${name}-${i}.png`; await seite.screenshot({ path: p }); l.push(`${name}-${i}`);
  await seite.evaluate(() => { const H = window.LernappMotte; for (let i = 0; i < 9; i += 1) H.takt(1 / 60); H.zeichnen(); });
}
await seite.waitForTimeout(1500);
await seite.screenshot({ path: `${D}/${name}-6.png` });
execFileSync("python3", ["/home/user/games-motte/.bau/kleben.py", name, "0.4", ...l, `${name}-6`]);
await ende();
