// Streifen: ein Finger zieht die Motte – Bild für Bild (16,7 ms), dazu der Zeitaufwand beim Laden
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { execFileSync } from "node:child_process";
const D = "/tmp/claude-0/s/355052759298/scratchpad/motte";
const { seite } = await oeffne("motte", { w: 390, h: 844, dpr: 2, handy: true, port: 4322 });
await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0, null, { timeout: 20000 });
await seite.evaluate(() => { window.requestAnimationFrame = () => 0; const H = window.LernappMotte; H.view.fest = true; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
const l = [], werte = [];
const zeig = (art, x, y) => seite.evaluate(({ art, x, y }) => { (art === "pointerdown" ? document.querySelector("#mot-stage") : window).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: "touch", clientX: x, clientY: y, bubbles: true })); }, { art, x, y });
await zeig("pointerdown", 200, 720);
for (let i = 0; i < 24; i += 1) {
  const k = i / 23, x = 200 + 90 * Math.sin(k * Math.PI * 1.5), y = 720 - 60 * k;
  await zeig("pointermove", x, y);
  werte.push(await seite.evaluate(() => { const H = window.LernappMotte, st = H.state; H.takt(1 / 60); H.zeichnen(); const b = H.bildVon(st.mx, st.my); return [Math.round(b.x), Math.round(b.y), +st.neig.toFixed(2), +st.blick.toFixed(2)]; }));
  if (i % 3 === 0) { const p = `gef-${i}`; await seite.screenshot({ path: `${D}/${p}.png`, clip: { x: 60, y: 330, width: 330, height: 330 } }); l.push(p); }
}
console.log(JSON.stringify(werte));
execFileSync("python3", ["/home/user/games-motte/.bau/kleben.py", "gef", "0.42", ...l]);
await ende();
