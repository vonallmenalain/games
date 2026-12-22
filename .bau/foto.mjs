// node .bau/foto.mjs <name> <w> <h> <dpr> <sek,sek,…> [saat] [2d]
import { oeffne, ende } from "/tmp/claude-0/s/355052759298/scratchpad/bauplan/seite.mjs";
const [name, w, h, dpr, zeiten, saat = "7919", art = ""] = process.argv.slice(2);
const D = "/tmp/claude-0/s/355052759298/scratchpad/motte";
const { seite } = await oeffne("motte", { w: +w, h: +h, dpr: +dpr, handy: +w < 900, port: 4322, suche: art === "2d" ? "?ohne-webgl=1" : "" });
await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0, null, { timeout: 15000 });
await seite.evaluate((s) => { const H = window.LernappMotte; H.view.fest = true; H.halte(s); document.querySelector(".cm-bar-left .cm-icon-again").click(); }, +saat);
for (const z of zeiten.split(",").map(Number)) {
  if (z > 0) {
    const r = await seite.evaluate((z) => {
      const H = window.LernappMotte, st = H.state;
      if (st.phase === "bereit") { H.autopilot({ lese: 40, mut: 90 }); H.losGehts(); }
      const echt = window.requestAnimationFrame;
      while (st.S.ms < z * 1000 && !st.endet) H.takt(1 / 60);
      // Nun steht es still, damit das Bild genau diesen Augenblick zeigt.
      window.requestAnimationFrame = () => 0;
      H.zeichnen();
      window.__weiter = () => { window.requestAnimationFrame = echt; };
      return [st.S.ms, st.S.punkte, st.endet, st.grund, H.kern && st.S.W.szenen.filter((s) => s.t0 <= st.S.ms && s.t1 + 1500 > st.S.ms).map((s) => s.name).join("+"), st.S.n];
    }, z);
    console.log(z, JSON.stringify(r));
  } else await seite.waitForTimeout(900);
  await seite.screenshot({ path: `${D}/${name}-${z}.png` });
}
await ende();
