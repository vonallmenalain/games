// Mit der echten Maus: ein paar Züge, wie ein Mensch; dazu die Tafel am Schluss.
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process"; import { writeFileSync } from "node:fs";
const O = "/tmp/claude-0/s/355052759298/scratchpad/aps/h";
const { seite } = await oeffne("apfelschuss", { w: 390, h: 844, dpr: 1.5, handy: true, port: 4325 });
const l = []; const foto = async () => { const p = `${O}${l.length}.png`; writeFileSync(p, await seite.screenshot()); l.push(p); };
await seite.waitForTimeout(350); await foto(); await seite.waitForTimeout(500); await foto(); await seite.waitForTimeout(1300); await foto();
await seite.mouse.move(195, 620); await seite.mouse.down(); await seite.mouse.up(); await seite.waitForTimeout(900); await foto();
for (let i = 0; i < 90; i += 1) {
  const z = await seite.evaluate(() => { const H = window.LernappApfelschuss, S = H.state.S; if (H.state.endet) return "aus"; const X = S.schuss; if (X) { if (X.phase !== "zielen") return null; const o = H.kern.zielOrt(S); return Math.atan2(o.y + 0.15 - H.K.AY, o.x); } const d = S.dinge.find((d) => d.art === "apfel" && H.kern.zeitSeit(S, d) > 0.4); return d ? H.pilot.winkelZu(S, d, 0.3) : null; });
  if (z === "aus") break;
  if (z === null) { await seite.waitForTimeout(120); continue; }
  await seite.mouse.move(195, 640); await seite.mouse.down(); await seite.mouse.move(195 - Math.cos(z) * 80, 640 + Math.sin(z) * 80, { steps: 4 });
  if (i % 12 === 1) await foto(); else await seite.waitForTimeout(60);
  await seite.mouse.up(); await seite.waitForTimeout(i % 12 === 1 ? 120 : 350); if (i % 12 === 1) await foto();
}
console.log(await seite.evaluate(() => { const s = window.LernappApfelschuss.state; return `P${s.punkte} t${s.S.ms} ${s.grund} k${s.S.k} b${s.S.abgeschossen}`; }));
await seite.waitForSelector(".cm-result-score", { timeout: 20000 }).catch(() => {}); await seite.waitForTimeout(1500); await foto();
execFileSync("python3", [".bau/blatt.py", `${O}.png`, "250", ...l.slice(0, 7)]); execFileSync("python3", [".bau/blatt.py", `${O}-b.png`, "250", ...l.slice(-7)]);
await ende();
