// Gefahren ansehen: je Stufe eine Szene, die Perle steht, unverwundbar.
import { oeffne, ende, fehler } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const [name, w, h, dpr, handy, was, saat = "4711", extra = ""] = process.argv.slice(2);
const O = "/tmp/claude-0/s/355052759298/scratchpad/kal"; mkdirSync(O, { recursive: true });
const { seite } = await oeffne("kaleidoskop", { w: +w, h: +h, dpr: +dpr, handy: handy === "1", port: 4324, vorher: extra.includes("ohnegl") ? "window.__kalOhneGL = true;" : null });
await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0);
await seite.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = (f) => (String(f).includes("messen()") ? 0 : raf(f)); });
await seite.waitForTimeout(120);
for (const x of was.split(",")) {
  const [n, z, px, py, art] = x.split(":");
  const r = await seite.evaluate(([n, z, px, py, saat, art]) => {
    const H = window.LernappKaleidoskop, st = H.state, kern = H.kern;
    H.halte(saat); document.querySelector(".cm-bar-left .cm-icon-again").click();
    const G = H.glas(); if (G.stufe) { G.stufe.fest = 2; G.messen(); }
    H.losGehts();
    const S = st.S;
    S.alt = n > 1 ? kern.stufeNeu(S.W, n - 1) : null; S.altT = 2000;
    S.st = kern.stufeNeu(S.W, n); S.n = n; S.naechste = null; S.t = 0; S.lage = "lauf"; S.i = 0; S.licht = S.st.licht;
    S.x = px; S.y = py; st.zx = px; st.zy = py; st.ox = px; st.oy = py;
    const TR = kern.K.TREFF; kern.K.TREFF = -500; const ST = S.st.steine; S.st.steine = ST;
    st.hand = null;
    let i = 0;
    while (S.t < z * 1000 && i < 6000 && S.lage === "lauf") { H.takt(1 / 60); S.licht = Math.max(S.licht, S.st.licht * 0.7); i += 1; }
    if (art === "tod") { kern.K.TREFF = 300; while (!st.endet && i < 7000) { H.takt(1 / 60); i += 1; } }
    H.takt(0.0001); H.zeichnen(); kern.K.TREFF = TR;
    return { t: S.t, n: S.n, lage: S.lage, G: S.st.G.filter((q) => S.t / 1000 > q.an && S.t / 1000 < q.t1).map((q) => q.art + (q.spiegel ? "*" : "")), i };
  }, [+n, +z, +px, +py, +saat, art || ""]);
  if (art === "tod") for (const ms of [60, 200, 420, 800]) { await seite.evaluate((ms) => { const H = window.LernappKaleidoskop, st = H.state; while (st.zeit - st.endet < ms / 1000 && st.phase !== "ende") H.takt(1 / 60); H.zeichnen(); }, ms); writeFileSync(`${O}/${name}-${n}-${ms}.png`, await seite.screenshot()); }
  else writeFileSync(`${O}/${name}-${n}.png`, await seite.screenshot());
  console.log(x, JSON.stringify(r));
}
console.log("Fehler", JSON.stringify(fehler));
await ende();
