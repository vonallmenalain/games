// Ablaufstreifen: node .bau/ablauf.mjs <aus> <abschnitt|schussN|tot> <ab s> <n> <ms> [quer]
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process"; import { writeFileSync, mkdtempSync } from "node:fs";
const [aus, was, ab, n, ms, q] = process.argv.slice(2);
const { seite } = await oeffne("apfelschuss", { ...(q ? { w: 1200, h: 750, dpr: 1, handy: false } : { w: 390, h: 844, dpr: 1.5, handy: true }), port: 4325 });
await seite.waitForTimeout(900);
await seite.evaluate(({ was, ab }) => {
  const H = window.LernappApfelschuss, st = H.state; H.halte(20261222); document.querySelector(".cm-bar-left .cm-icon-again")?.click(); H.autopilot({ saat: 3 }); H.losGehts();
  window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; // von Hand weiter
  const lauf = (f) => { for (let i = 0; i < 60000 && !st.endet; i += 1) { if (f()) return; H.takt(1 / 120); H.malTakt(); } };
  if (/^\d+$/.test(was)) lauf(() => st.S.k >= +was); else if (was.startsWith("schuss")) lauf(() => st.S.schuss && st.S.schuss.B.n === +was.slice(6)); else if (was.startsWith("mehr")) lauf(() => st.lupe > 0 && st.S.punkte > 60);
  else { lauf(() => st.S.k >= +(was.slice(3) || 1)); st.autopilot = null; lauf(() => false); }
  const t0 = st.zeit; if (+ab > 0) { while (st.zeit - t0 < +ab) { H.takt(1 / 120); H.malTakt(); } }
}, { was, ab });
const d = mkdtempSync("/tmp/claude-0/s/355052759298/scratchpad/aps/str-"); const l = [];
for (let i = 0; i < +n; i += 1) {
  await seite.evaluate((ms) => { const H = window.LernappApfelschuss; for (let t = 0; t < ms; t += 1000 / 120) { H.takt(1 / 120); H.malTakt(); } H.zeichnen(); }, +ms);
  const p = `${d}/${String(i).padStart(2, "0")}.png`; writeFileSync(p, await seite.locator(".aps-canvas").screenshot()); l.push(p);
}
execFileSync("python3", [".bau/blatt.py", aus, q ? "480" : "250", ...l]);
await ende();
